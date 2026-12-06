import 'server-only';
import { createHash } from 'node:crypto';
import { checkRateLimit, contactRateLimitKey } from '@/lib/security/rate-limiter';

export type IdentityConfig = { supabaseUrl: string; publishableKey: string };
export type PortalSession = {
    userId: string; aal: 'aal1' | 'aal2'; factor: string | null; sessionId: string; selfService: boolean;
    authenticatedAt: number; factorCreatedAt: string | null; factorVerifiedAt: number | null;
};

type Operation = 'send-code' | 'verify-code' | 'send-link' | 'verify-link' | 'enroll' | 'verify-factor' | 'sign-out';
type AuthResult = { status: number; body: Record<string, unknown>; cookie?: string };

const cookieName = '__Host-tax-portal';
const linkCookieName = '__Host-tax-link-request';
const linkSessionPrefix = 'link-';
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

function requestIdentity(request: Request): { token: string; selfService: boolean } | null {
    let identity = null;
    for (const part of request.headers.get('cookie')?.split(';') ?? []) {
        const entry = part.trim();
        if (!entry.startsWith(`${cookieName}=`)) continue;
        const value = entry.slice(cookieName.length + 1);
        const selfService = value.startsWith(linkSessionPrefix);
        const token = selfService ? value.slice(linkSessionPrefix.length) : value;
        if (identity !== null || !isToken(token)) return null;
        identity = { token, selfService };
    }
    return identity;
}

function sessionCookie(value: string, maxAge: number, name = cookieName): string {
    return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

function emailFingerprint(email: string) {
    return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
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
    const otp = claims.amr.map(object).find(entry => entry?.method === 'otp');
    if (typeof otp?.timestamp !== 'number' || !Number.isSafeInteger(otp.timestamp)) return null;
    const maxAge = claims.exp - Math.ceil(Date.now() / 1000);
    if (maxAge <= 0) return null;

    let factor: string | null = null;
    let factorCreatedAt: string | null = null;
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
            if (entry.factor_type === 'totp') {
                if (factor === null) {
                    factor = entry.id;
                    factorCreatedAt = typeof entry.created_at === 'string' ? entry.created_at : null;
                } else {
                    // GoTrue's TOTP AMR claim does not identify which factor verified.
                    factorCreatedAt = null;
                }
            }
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
    const totp = claims.amr.map(object).find(entry => entry?.method === 'totp');
    const factorVerifiedAt = typeof totp?.timestamp === 'number' && Number.isSafeInteger(totp.timestamp) ? totp.timestamp : null;
    if (claims.aal === 'aal2' && (!factor || factorVerifiedAt === null)) {
        return null;
    }
    const session = { userId: user.id, aal: claims.aal, factor } as const;
    return {
        session,
        maxAge,
        sessionId: claims.session_id,
        authenticatedAt: otp.timestamp,
        factorCreatedAt,
        factorVerifiedAt,
        confirmedEmail: typeof user.email_confirmed_at === 'string' && typeof user.email === 'string' ? user.email : null,
        pendingFactor,
        canEnroll: session.aal === 'aal1' && !hasVerified && !unexpectedPending,
    };
}

export async function readSession(config: IdentityConfig, request: Request): Promise<PortalSession | null> {
    const identity = requestIdentity(request);
    if (!identity) return null;
    try {
        const verified = await verifiedSession(config, identity.token);
        return verified ? {
            ...verified.session, sessionId: verified.sessionId, selfService: identity.selfService,
            authenticatedAt: verified.authenticatedAt, factorCreatedAt: verified.factorCreatedAt,
            factorVerifiedAt: verified.factorVerifiedAt,
        } : null;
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

async function verifyEmail(config: IdentityConfig, body: Record<string, unknown>, requestedEmail?: string): Promise<AuthResult> {
    const response = await provider(config, '/verify', { method: 'POST', body });
    const accessToken = (await responseObject(response))?.access_token;
    if (!response.ok) return providerFailure(response, 401);
    if (!isToken(accessToken)) return failure(503);
    const verified = await verifiedSession(config, accessToken);
    if (!verified || verified.session.aal !== 'aal1') return failure(503);
    if (requestedEmail && (!verified.confirmedEmail || emailFingerprint(verified.confirmedEmail) !== requestedEmail)) {
        await signOut(config, accessToken);
        return failure(401);
    }
    const cookie = sessionCookie(requestedEmail ? linkSessionPrefix + accessToken : accessToken, verified.maxAge);
    if (cookie.length > 4096) return failure(503);
    return { status: 200, body: { ok: true, aal: 'aal1', factor: verified.session.factor }, cookie };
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
        if (operation === 'send-code' || operation === 'verify-code' || operation === 'send-link') {
            const email = typeof fields?.email === 'string' ? fields.email.trim().toLowerCase() : '';
            if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failure(400);
            if (operation === 'send-link') {
                const accepted = { ...success(), cookie: sessionCookie(emailFingerprint(email), 600, linkCookieName) };
                if (!(await checkRateLimit('intake:send-link:total', 60, 60_000)).success ||
                    !(await checkRateLimit(`intake:send-link:${contactRateLimitKey(email)}`, 3, 900_000)).success) return accepted;
                const response = await provider(config, '/otp', { method: 'POST', body: { email, create_user: true } });
                await response.body?.cancel();
                // Account-specific provider errors must not disclose whether an email was already registered.
                return accepted;
            }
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
            return await verifyEmail(config, { email, token: code, type: 'email' });
        }

        if (operation === 'verify-link') {
            const tokenHash = typeof fields?.tokenHash === 'string' ? fields.tokenHash : '';
            // GoTrue email token hashes are SHA-224, independent of the request cookie digest.
            if (!/^[0-9a-f]{56}$/.test(tokenHash)) return failure(400);
            // Only the browser that asked for this email may finish sign-in.
            const name = `${linkCookieName}=`;
            const pending = (request.headers.get('cookie') ?? '').split(';').map((part) => part.trim())
                .filter((part) => part.startsWith(name));
            const requestedEmail = pending[0]?.slice(name.length);
            if (pending.length !== 1 || !/^[0-9a-f]{64}$/.test(requestedEmail)) return failure(401);
            if (!(await checkRateLimit('intake:verify-link:total', 120, 60_000)).success) return failure(429);
            return await verifyEmail(config, { token_hash: tokenHash, type: 'email' }, requestedEmail);
        }

        const identity = requestIdentity(request);
        const token = identity?.token ?? null;
        if (operation === 'sign-out') return signOut(config, token);
        if (identity?.selfService) return failure(403);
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
