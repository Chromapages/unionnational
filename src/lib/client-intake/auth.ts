import 'server-only';

export type IdentityConfig = { supabaseUrl: string; publishableKey: string };
export type PortalSession = { userId: string; aal: 'aal1' | 'aal2'; factor: string | null };

type Operation = 'send-code' | 'verify-code' | 'enroll' | 'verify-factor' | 'sign-out';
type AuthResult = { status: number; body: Record<string, unknown>; cookie?: string };

const cookieName = '__Host-tax-portal';
const factorName = 'client-intake-totp';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function object(value: unknown): Record<string, unknown> | null {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value as Record<string, unknown>
        : null;
}

function isId(value: unknown): value is string {
    return typeof value === 'string' && uuid.test(value);
}

function isToken(value: unknown): value is string {
    return typeof value === 'string' && value.length <= 4096 && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(value);
}

function requestToken(request: Request): string | null {
    let token = null;
    for (const part of request.headers.get('cookie')?.split(';') ?? []) {
        const entry = part.trim();
        if (!entry.startsWith(`${cookieName}=`)) continue;
        const value = entry.slice(cookieName.length + 1);
        if (token !== null || !isToken(value)) return null;
        token = value;
    }
    return token;
}

function sessionCookie(value: string, maxAge: number): string {
    return `${cookieName}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

async function provider(
    config: IdentityConfig,
    path: string,
    options: { token?: string; method?: 'POST' | 'DELETE'; body?: Record<string, unknown> } = {},
) {
    const { token, method, body } = options;
    return fetch(new URL(`/auth/v1${path}`, config.supabaseUrl), {
        method,
        headers: {
            apikey: config.publishableKey,
            ...(token && { Authorization: `Bearer ${token}` }),
            ...(body && { 'Content-Type': 'application/json' }),
        },
        body: body && JSON.stringify(body),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
    });
}

async function responseObject(response: Response) {
    if (response.ok) return object(await response.json());
    await response.body?.cancel();
    return null;
}

async function verifiedSession(config: IdentityConfig, token: string) {
    const response = await provider(config, '/user', { token });
    const user = await responseObject(response);
    if (response.status >= 500 || response.status === 429) throw new Error('Identity service unavailable');
    if (!user || !isId(user.id) || user.is_anonymous === true) return null;

    // /user has validated this exact JWT and looked up the user and session.
    const claims = object(JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')));
    if (!claims || claims.sub !== user.id || claims.role !== 'authenticated' || claims.is_anonymous !== false ||
        !isId(claims.session_id) || claims.session_id === '00000000-0000-0000-0000-000000000000' ||
        (claims.aal !== 'aal1' && claims.aal !== 'aal2') || typeof claims.exp !== 'number' ||
        !Number.isSafeInteger(claims.exp) || !Array.isArray(claims.amr)) return null;
    if (!claims.amr.some((entry: unknown) => object(entry)?.method === 'otp')) return null;
    const maxAge = claims.exp - Math.ceil(Date.now() / 1000);
    if (maxAge <= 0) return null;

    let factor: string | null = null;
    let pendingFactor: string | null = null;
    let hasVerified = false;
    let unexpectedPending = false;
    const factors: unknown = user.factors === undefined ? [] : user.factors;
    if (!Array.isArray(factors)) return null;
    for (const value of factors) {
        const entry = object(value);
        if (!entry || !isId(entry.id) || typeof entry.factor_type !== 'string') return null;
        if (entry.status === 'verified') {
            hasVerified = true;
            if (entry.factor_type === 'totp') factor ??= entry.id;
        } else if (entry.status === 'unverified') {
            if (entry.factor_type === 'totp' && entry.friendly_name === factorName && pendingFactor === null) {
                pendingFactor = entry.id;
            } else {
                unexpectedPending = true;
            }
        } else {
            return null;
        }
    }
    if (claims.aal === 'aal2' && (!factor || !claims.amr.some((entry: unknown) => object(entry)?.method === 'totp'))) {
        return null;
    }
    const session: PortalSession = { userId: user.id, aal: claims.aal, factor };
    return {
        session,
        maxAge,
        sessionId: claims.session_id,
        pendingFactor,
        canEnroll: session.aal === 'aal1' && !hasVerified && !unexpectedPending,
    };
}

export async function readSession(config: IdentityConfig, request: Request): Promise<PortalSession | null> {
    const token = requestToken(request);
    if (!token) return null;
    try {
        return (await verifiedSession(config, token))?.session ?? null;
    } catch {
        return null;
    }
}

function failure(status: number): AuthResult {
    return { status, body: { error: 'Unable to complete authentication.' } };
}

function success(body: Record<string, unknown> = { ok: true }): AuthResult {
    return { status: 200, body };
}

function providerFailure(response: Response, denied: number): AuthResult {
    if (response.status === 429) return failure(429);
    return failure(response.status >= 400 && response.status < 500 ? denied : 503);
}

async function signOut(config: IdentityConfig, token: string | null): Promise<AuthResult> {
    const cookie = sessionCookie('', 0);
    try {
        if (!token) return { ...success(), cookie };
        const response = await provider(config, '/logout?scope=local', { token, method: 'POST' });
        await response.body?.cancel();
        return { ...(response.ok ? success() : failure(503)), cookie };
    } catch {
        return { ...failure(503), cookie };
    }
}

/** `verify-code` returns `aal` and the verified TOTP `factor` (if any).
 * `enroll` returns `secret` and `factorId`; pass that ID with `verify-factor` only during setup.
 */
export async function authStep(
    config: IdentityConfig,
    request: Request,
    operation: Operation,
    input: unknown,
): Promise<AuthResult> {
    const fields = object(input);
    const code = typeof fields?.code === 'string' ? fields.code.trim() : '';
    try {
        if (operation === 'send-code' || operation === 'verify-code') {
            const email = typeof fields?.email === 'string' ? fields.email.trim().toLowerCase() : '';
            if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failure(400);
            if (operation === 'send-code') {
                const response = await provider(config, '/otp', { method: 'POST', body: { email, create_user: false } });
                if (response.status === 422) {
                    const error = object(await response.json());
                    if (error?.error_code === 'otp_disabled' || error?.code === 'otp_disabled') return success();
                } else {
                    await response.body?.cancel();
                }
                // Don't distinguish not-invited or email-specific rate limiting from acceptance.
                return response.ok || response.status === 429 ? success() : failure(503);
            }
            if (!/^\d{6}$/.test(code)) return failure(400);
            const response = await provider(config, '/verify', { method: 'POST', body: { email, token: code, type: 'email' } });
            const accessToken = (await responseObject(response))?.access_token;
            if (!response.ok) return providerFailure(response, 401);
            if (!isToken(accessToken)) return failure(503);
            const verified = await verifiedSession(config, accessToken);
            if (!verified || verified.session.aal !== 'aal1') return failure(503);
            const cookie = sessionCookie(accessToken, verified.maxAge);
            if (cookie.length > 4096) return failure(503);
            return { status: 200, body: { ok: true, aal: 'aal1', factor: verified.session.factor }, cookie };
        }

        const token = requestToken(request);
        if (operation === 'sign-out') return signOut(config, token);
        if (operation === 'verify-factor' && !/^\d{6}$/.test(code)) return failure(400);
        if (!token) return failure(401);
        const current = await verifiedSession(config, token);
        if (!current) return failure(401);

        if (operation === 'enroll') {
            if (!current.canEnroll) return failure(409);
            if (current.pendingFactor) {
                // GoTrue won't disclose the old secret. Replace only our sole, unverified setup.
                const removed = await provider(config, `/factors/${current.pendingFactor}`, { token, method: 'DELETE' });
                const body = await responseObject(removed);
                if (!removed.ok) return providerFailure(removed, 409);
                if (body?.id !== current.pendingFactor) return failure(503);
            }
            // GoTrue's per-user unique friendly name bounds concurrent enrollment attempts to one slot.
            const response = await provider(config, '/factors', { token, method: 'POST', body: { factor_type: 'totp', friendly_name: factorName } });
            const enrolled = await responseObject(response);
            if (!response.ok) return providerFailure(response, 409);
            const secret = object(enrolled?.totp)?.secret;
            if (!enrolled || !isId(enrolled.id) || enrolled.type !== 'totp' || typeof secret !== 'string' || !/^[A-Z2-7]+$/.test(secret)) {
                return failure(503);
            }
            return success({ ok: true, secret, factorId: enrolled.id });
        }

        let factor = current.session.factor;
        if (!factor && current.canEnroll && fields?.factorId === current.pendingFactor) factor = current.pendingFactor;
        if (!factor) return failure(409);
        const path = `/factors/${factor}`;
        const challengeResponse = await provider(config, `${path}/challenge`, { token, method: 'POST', body: {} });
        const challengeId = (await responseObject(challengeResponse))?.id;
        if (!challengeResponse.ok) return providerFailure(challengeResponse, 401);
        if (!isId(challengeId)) return failure(503);

        const response = await provider(config, `${path}/verify`, { token, method: 'POST', body: { challenge_id: challengeId, code } });
        const accessToken = (await responseObject(response))?.access_token;
        if (!response.ok) return providerFailure(response, 401);
        if (!isToken(accessToken)) return failure(503);
        const verified = await verifiedSession(config, accessToken);
        if (!verified || verified.session.aal !== 'aal2' || verified.session.userId !== current.session.userId ||
            verified.sessionId !== current.sessionId) return failure(503);
        const cookie = sessionCookie(accessToken, verified.maxAge);
        if (cookie.length > 4096) return failure(503);
        return { ...success(), cookie };
    } catch {
        return failure(503);
    }
}
