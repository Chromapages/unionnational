import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authStep, readSession } from './auth';

const config = { supabaseUrl: 'https://auth.example.test', publishableKey: 'test-publishable-key' };
const userId = 'ac910e10-e2a3-4327-b42d-4489ab1a7106';
const sessionId = '67deba13-5fde-4505-b4e0-f45e4edabace';
const factorId = 'cb2bc67d-0c06-4f23-af85-9e1d79d8a0fc';
const otherFactorId = '6de0d6a0-2d67-4abf-9fe0-bc3297559392';
const challengeId = '9dfa53ea-e660-494f-8b84-8fd0a99db0cc';
const email = 'client@example.test';
const code = '012345';
const now = 1_900_000_000;
const fetchMock = vi.fn<typeof fetch>();
const quota = vi.hoisted(() => vi.fn());
vi.mock('@/lib/security/rate-limiter', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/lib/security/rate-limiter')>(),
    checkRateLimit: quota,
}));
const pendingFactor = { id: factorId, factor_type: 'totp', status: 'unverified', friendly_name: 'client-intake-totp' };
const verifiedFactor = { ...pendingFactor, status: 'verified' };

function jwt(aal: 'aal1' | 'aal2', claims: Record<string, unknown> = {}) {
    const payload = Buffer.from(JSON.stringify({
        sub: userId,
        role: 'authenticated',
        session_id: sessionId,
        is_anonymous: false,
        exp: now + 600,
        aal,
        amr: (aal === 'aal2' ? ['otp', 'totp'] : ['otp']).map(method => ({ method, timestamp: now })),
        ...claims,
    })).toString('base64url');
    return `eyJhbGciOiJIUzI1NiJ9.${payload}.fake-signature`;
}

const emailToken = jwt('aal1');
const mfaToken = jwt('aal2');

function request(token?: string) {
    return new Request('https://portal.example.test/client-intake/api/auth', {
        headers: token ? { cookie: `other=value; __Host-tax-portal=${token}` } : {},
    });
}

function user(...factors: unknown[]) {
    return Response.json({ id: userId, ...(factors.length ? { factors } : {}) });
}

function assertCall(index: number, method: string, path: string, token: string | null, body?: unknown) {
    const [url, init] = fetchMock.mock.calls[index];
    expect(String(url)).toBe(`${config.supabaseUrl}/auth/v1${path}`);
    expect(init?.method ?? 'GET').toBe(method);
    const headers = new Headers(init?.headers);
    expect(headers.get('apikey')).toBe(config.publishableKey);
    expect(headers.get('authorization')).toBe(token ? `Bearer ${token}` : null);
    if (body !== undefined) expect(JSON.parse(String(init?.body))).toEqual(body);
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now * 1000);
    fetchMock.mockReset().mockRejectedValue(new Error('Unexpected identity request'));
    quota.mockReset().mockResolvedValue({ success: true });
    vi.stubGlobal('fetch', fetchMock);
});

describe('self-service email links', () => {
    const tokenHash = 'a'.repeat(56);

    it('applies shared quotas and returns the same response for accepted, denied and limited addresses', async () => {
        fetchMock.mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({}, { status: 422 }));
        const accepted = await authStep(config, request(), 'send-link', { email });
        expect(accepted).toMatchObject({ status: 200, body: { ok: true } });
        expect(accepted.cookie).toMatch(/^__Host-tax-link-request=[0-9a-f]{64}; .*HttpOnly; Secure; SameSite=Strict$/);
        expect(accepted.cookie).not.toContain(email);
        assertCall(0, 'POST', '/otp', null, { email, create_user: true });
        await expect(authStep(config, request(), 'send-link', { email })).resolves.toEqual(accepted);
        quota.mockResolvedValueOnce({ success: false });
        await expect(authStep(config, request(), 'send-link', { email })).resolves.toEqual(accepted);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('checks the requesting browser and confirmed address and denies provider-rejected replays', async () => {
        const input = { tokenHash };
        await expect(authStep(config, request(), 'verify-link', input)).resolves.toMatchObject({ status: 401 });
        expect(fetchMock).not.toHaveBeenCalled();
        fetchMock.mockResolvedValueOnce(Response.json({}));
        const { cookie } = await authStep(config, request(), 'send-link', { email });
        const browser = new Request('https://portal.example.test/client-intake', { headers: { cookie: cookie!.split(';')[0] } });
        fetchMock.mockResolvedValueOnce(Response.json({ access_token: emailToken }));
        fetchMock.mockResolvedValueOnce(Response.json({ id: userId, email, email_confirmed_at: 'fixture', factors: [] }));
        expect(await authStep(config, browser, 'verify-link', input)).toMatchObject({
            status: 200, body: { aal: 'aal1', factor: null }, cookie: expect.stringContaining('__Host-tax-portal=link-'),
        });
        assertCall(1, 'POST', '/verify', null, { token_hash: tokenHash, type: 'email' });
        fetchMock.mockResolvedValueOnce(Response.json({}, { status: 403 }));
        await expect(authStep(config, browser, 'verify-link', input)).resolves.toEqual({
            status: 401, body: { error: 'Unable to complete authentication.' },
        });
        fetchMock.mockResolvedValueOnce(Response.json({ access_token: emailToken }));
        fetchMock.mockResolvedValueOnce(Response.json({ id: userId, email: 'other@example.test', email_confirmed_at: 'fixture' }));
        fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
        expect(await authStep(config, browser, 'verify-link', input)).not.toHaveProperty('cookie');
        assertCall(6, 'POST', '/logout?scope=local', emailToken);
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('readSession', () => {
    it('returns the verified TOTP ID after checking the exact cookie JWT with GoTrue', async () => {
        fetchMock.mockResolvedValueOnce(user({ ...pendingFactor, id: otherFactorId }, verifiedFactor));
        await expect(readSession(config, request(mfaToken))).resolves.toEqual({
            userId, aal: 'aal2', factor: factorId, sessionId, selfService: false, authenticatedAt: now, factorCreatedAt: null, factorVerifiedAt: now,
        });
        assertCall(0, 'GET', '/user', mfaToken);
    });

    it('does not trust an AAL2 claim rejected by the provider', async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ error_code: 'bad_jwt' }, { status: 403 }));
        await expect(readSession(config, request(mfaToken))).resolves.toBeNull();
        assertCall(0, 'GET', '/user', mfaToken);
    });

    it.each([
        ['expired', jwt('aal2', { exp: now }), [verifiedFactor]],
        ['wrong subject', jwt('aal2', { sub: otherFactorId }), [verifiedFactor]],
        ['anonymous', jwt('aal2', { is_anonymous: true }), [verifiedFactor]],
        ['no session', jwt('aal2', { session_id: undefined }), [verifiedFactor]],
        ['unverified', mfaToken, [pendingFactor]],
        ['non-TOTP AAL2', jwt('aal2', { amr: [{ method: 'otp' }, { method: 'mfa/phone' }] }), [verifiedFactor]],
    ] as const)('denies a %s session even on a successful user lookup', async (_label, token, factors) => {
        fetchMock.mockResolvedValueOnce(user(...factors));
        await expect(readSession(config, request(token))).resolves.toBeNull();
    });

    it('returns no session on provider unavailability', async () => {
        fetchMock.mockRejectedValueOnce(new Error('Private provider detail'));
        await expect(readSession(config, request(mfaToken))).resolves.toBeNull();
    });
});

describe('email OTP', () => {
    it('requests an invite-only code and does not disclose an uninvited or throttled address', async () => {
        fetchMock.mockResolvedValueOnce(Response.json({}));
        const accepted = await authStep(config, request(), 'send-code', { email });
        expect(accepted).toEqual({ status: 200, body: { ok: true } });
        assertCall(0, 'POST', '/otp', null, { email, create_user: false });

        fetchMock.mockResolvedValueOnce(Response.json({ error_code: 'otp_disabled', msg: 'Private detail' }, { status: 422 }));
        fetchMock.mockResolvedValueOnce(Response.json({ error_code: 'over_email_send_rate_limit' }, { status: 429 }));
        await expect(authStep(config, request(), 'send-code', { email })).resolves.toEqual(accepted);
        await expect(authStep(config, request(), 'send-code', { email })).resolves.toEqual(accepted);
    });

    it('validates the issued email token before setting an access-only AAL1 cookie', async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ access_token: emailToken, refresh_token: 'do-not-forward' }));
        fetchMock.mockResolvedValueOnce(user(pendingFactor));
        await expect(authStep(config, request(), 'verify-code', { email, code })).resolves.toEqual({
            status: 200,
            body: { ok: true, aal: 'aal1', factor: null },
            cookie: `__Host-tax-portal=${emailToken}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Strict`,
        });
        assertCall(0, 'POST', '/verify', null, { email, token: code, type: 'email' });
        assertCall(1, 'GET', '/user', emailToken);
    });

    it('does not set a cookie when GoTrue issues a token it will not accept', async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ access_token: emailToken }));
        fetchMock.mockResolvedValueOnce(Response.json({ msg: 'Provider detail' }, { status: 403 }));
        await expect(authStep(config, request(), 'verify-code', { email, code })).resolves.toEqual({
            status: 503, body: { error: 'Unable to complete authentication.' },
        });
    });

    it('rejects malformed local input without contacting the provider', async () => {
        await expect(authStep(config, request(), 'verify-code', { email, code: 123456 })).resolves.toMatchObject({ status: 400 });
        expect(fetchMock).not.toHaveBeenCalled();
    });
});

describe('TOTP', () => {
    it('denies enrollment and challenge without a session', async () => {
        await expect(authStep(config, request(), 'enroll', null)).resolves.toMatchObject({ status: 401 });
        await expect(authStep(config, request(), 'verify-factor', { code })).resolves.toMatchObject({ status: 401 });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        ['a verified factor', [verifiedFactor, { ...pendingFactor, id: otherFactorId }]],
        ['ambiguous pending factors', [pendingFactor, { ...pendingFactor, id: otherFactorId }]],
        ['a pending factor not owned by portal setup', [{ ...pendingFactor, friendly_name: 'another setup' }]],
    ] as const)('does not change factors at AAL1 when there is %s', async (_label, factors) => {
        fetchMock.mockResolvedValueOnce(user(...factors));
        await expect(authStep(config, request(emailToken), 'enroll', null)).resolves.toMatchObject({ status: 409 });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('replaces only the single pending enrollment when its setup secret was lost', async () => {
        fetchMock.mockResolvedValueOnce(user(pendingFactor));
        fetchMock.mockResolvedValueOnce(Response.json({ id: factorId }));
        const secret = 'ABCDEFGHIJKLMNO234567PQRSTUVWXYZ';
        fetchMock.mockResolvedValueOnce(Response.json({ id: otherFactorId, type: 'totp', totp: { secret, qr_code: '<svg/>' } }));
        await expect(authStep(config, request(emailToken), 'enroll', null)).resolves.toEqual({
            status: 200, body: { ok: true, secret, factorId: otherFactorId },
        });
        assertCall(1, 'DELETE', `/factors/${factorId}`, emailToken);
        assertCall(2, 'POST', '/factors', emailToken, { factor_type: 'totp', friendly_name: 'client-intake-totp' });
    });

    it('does not enroll another factor when removal of abandoned setup was rejected', async () => {
        fetchMock.mockResolvedValueOnce(user(pendingFactor));
        fetchMock.mockResolvedValueOnce(Response.json({ msg: 'Concurrent factor change' }, { status: 422 }));
        await expect(authStep(config, request(emailToken), 'enroll', null)).resolves.toMatchObject({ status: 409 });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it.each([undefined, otherFactorId])('denies pending verification without the matching enrollment ID (%s)', async (id) => {
        fetchMock.mockResolvedValueOnce(user(pendingFactor));
        await expect(authStep(config, request(emailToken), 'verify-factor', { code, factorId: id })).resolves.toMatchObject({ status: 409 });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it.each([false, true])('promotes only a provider-validated AAL2 JWT (first setup: %s)', async (firstSetup) => {
        fetchMock.mockResolvedValueOnce(user(firstSetup ? pendingFactor : verifiedFactor));
        fetchMock.mockResolvedValueOnce(Response.json({ id: challengeId }));
        fetchMock.mockResolvedValueOnce(Response.json({ access_token: mfaToken, refresh_token: 'do-not-forward' }));
        fetchMock.mockResolvedValueOnce(user(verifiedFactor));
        await expect(authStep(config, request(emailToken), 'verify-factor', firstSetup ? { code, factorId } : { code })).resolves.toEqual({
            status: 200, body: { ok: true },
            cookie: `__Host-tax-portal=${mfaToken}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Strict`,
        });
        assertCall(1, 'POST', `/factors/${factorId}/challenge`, emailToken, {});
        assertCall(2, 'POST', `/factors/${factorId}/verify`, emailToken, { challenge_id: challengeId, code });
        assertCall(3, 'GET', '/user', mfaToken);
    });

    it('ignores a supplied pending factor when a verified factor exists and redacts code rejection', async () => {
        fetchMock.mockResolvedValueOnce(user(verifiedFactor, { ...pendingFactor, id: otherFactorId }));
        fetchMock.mockResolvedValueOnce(Response.json({ id: challengeId }));
        fetchMock.mockResolvedValueOnce(Response.json({ msg: 'Internal challenge details' }, { status: 422 }));
        await expect(authStep(config, request(emailToken), 'verify-factor', { code, factorId: otherFactorId })).resolves.toEqual({
            status: 401, body: { error: 'Unable to complete authentication.' },
        });
        assertCall(1, 'POST', `/factors/${factorId}/challenge`, emailToken, {});
    });

    it.each([
        ['unpromoted', emailToken],
        ['different session', jwt('aal2', { session_id: otherFactorId })],
    ])('does not replace the cookie when verification returns a %s JWT', async (_label, issued) => {
        fetchMock.mockResolvedValueOnce(user(verifiedFactor));
        fetchMock.mockResolvedValueOnce(Response.json({ id: challengeId }));
        fetchMock.mockResolvedValueOnce(Response.json({ access_token: issued }));
        fetchMock.mockResolvedValueOnce(user(verifiedFactor));
        await expect(authStep(config, request(emailToken), 'verify-factor', { code })).resolves.toEqual({
            status: 503, body: { error: 'Unable to complete authentication.' },
        });
    });
});

describe('sign-out', () => {
    const cleared = '__Host-tax-portal=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict';

    it('signs out only this session and clears the cookie', async () => {
        fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
        await expect(authStep(config, request(mfaToken), 'sign-out', null)).resolves.toEqual({
            status: 200, body: { ok: true }, cookie: cleared,
        });
        assertCall(0, 'POST', '/logout?scope=local', mfaToken);
    });

    it('still clears the browser cookie on remote failure', async () => {
        fetchMock.mockRejectedValueOnce(new Error('Provider connection detail'));
        await expect(authStep(config, request(mfaToken), 'sign-out', null)).resolves.toEqual({
            status: 503, body: { error: 'Unable to complete authentication.' }, cookie: cleared,
        });
    });
});
