import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { assignedAccess } from './assigned-access';
import type { PortalSession } from './auth';
import { passkeyOptions, verifyPasskey } from './passkeys';

vi.mock('./passkeys', () => ({ passkeyOptions: vi.fn(), verifyPasskey: vi.fn() }));

const config = { origin: new URL('https://clients.example.test'), supabaseUrl: 'https://db.example.test', serviceKey: 'fixture' };
const approverId = '50000000-0000-4000-a000-000000000001';
const login: PortalSession = {
    userId: approverId, sessionId: '50000000-0000-4000-a000-000000000002', aal: 'aal1',
    factor: null, factorCreatedAt: null, factorVerifiedAt: null, authenticatedAt: 1_700_000_000, selfService: false,
};
const now = new Date('2026-01-01T12:00:00Z');
const cutoff = new Date('2026-01-01T00:00:00Z');
const policy = { approverId, totpCutoff: +cutoff };
const credential = { id: 'staff-key', publicKey: 'fixture-public-key', counter: 1, verified: true };
const scope = {
    p_user_id: login.userId, p_session_id: login.sessionId, p_origin: config.origin.origin,
    p_approver: approverId, p_authenticated_at: String(login.authenticatedAt),
};
const locked = {
    purpose: 'staff' as 'staff' | null, legacyDisabled: false, revoked: false, challenge: null as string | null,
    enrollment: null as boolean | null, unlocked: false, fresh: false, approved: false, pendingRequestId: null,
    credentials: [] as typeof credential[],
};
let state: typeof locked;
const write = vi.fn();

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Date, 'now').mockReturnValue(+now);
    state = { ...locked };
    write.mockReturnValue(true);
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
        const name = url.split('client_intake_').at(-1);
        if (name === 'assigned_state') return Response.json(state);
        return Response.json(write(name, JSON.parse(String(init.body))));
    });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it.each([
    ['verified original factor', '2025-12-31T00:00:00Z', 60, true, true],
    ['stale proof', '2025-12-31T00:00:00Z', 301, true, false],
    ['future proof', '2025-12-31T00:00:00Z', -10, true, false],
    ['new factor', '2026-01-01T00:00:00Z', 60, false, false],
    ['missing factor metadata', null, 60, false, false],
] as const)('limits legacy access and approvals for %s', async (_label, factorCreatedAt, secondsAgo, canRead, canApprove) => {
    const access = await assignedAccess(config, {
        ...login, aal: 'aal2', factorCreatedAt, factorVerifiedAt: (+now / 1000) - secondsAgo,
    }, policy);
    expect(access.canRead).toBe(canRead);
    expect(access.status.canApprove).toBe(canApprove);
    expect(await access.request('setup')).toBe(true);
    expect(write).toHaveBeenCalledExactlyOnceWith('access_request', {
        ...scope, p_kind: 'setup', p_existing_factor: String(canApprove),
    });
});

it('scopes challenge issuance to approved enrollment, a recently verified spare, or an existing key', async () => {
    expect(await (await assignedAccess(config, login, policy)).options(false)).toBeNull();
    state = { ...state, approved: true, revoked: true };
    expect(await (await assignedAccess(config, login, policy)).options(false)).toBeNull();
    state = { ...state, revoked: false, purpose: null };
    expect(await (await assignedAccess(config, login, policy)).options(false)).toBeNull();
    expect(write).not.toHaveBeenCalled();

    state = { ...state, purpose: 'staff' };
    vi.mocked(passkeyOptions).mockResolvedValue({ kind: 'register', options: { challenge: 'issue' } } as Awaited<ReturnType<typeof passkeyOptions>>);
    const first = await assignedAccess(config, login, policy);
    expect(await first.options(false)).toMatchObject({ kind: 'register' });
    expect(passkeyOptions).toHaveBeenLastCalledWith(config.origin, login.userId, [], true);
    expect(write).toHaveBeenLastCalledWith('assigned_begin', { ...scope, p_enrollment: 'true', p_challenge: 'issue' });

    state = { ...state, credentials: [credential] };
    const returning = await assignedAccess(config, login, policy);
    expect(await returning.options(true)).toBeNull();
    expect(await returning.options(false, 'someone-elses-key')).toBeNull();
    state = { ...state, fresh: true, unlocked: true };
    const verified = await assignedAccess(config, login, policy);
    expect(await verified.options(true)).toMatchObject({ kind: 'register' });
    expect(passkeyOptions).toHaveBeenLastCalledWith(config.origin, login.userId, [credential.id], true);
    state = { ...state, credentials: [credential, { ...credential, id: 'spare-key', verified: false }] };
    const withSpare = await assignedAccess(config, login, policy);
    expect(withSpare.status).toMatchObject({ verifiedCount: 1, unverifiedKeyId: 'spare-key', canApprove: true });
    expect(await withSpare.options(true)).toBeNull();
    vi.mocked(passkeyOptions).mockResolvedValue({ kind: 'authenticate', options: { challenge: 'issue' } } as Awaited<ReturnType<typeof passkeyOptions>>);
    expect(await withSpare.options(false, 'spare-key')).toMatchObject({ kind: 'authenticate' });
    expect(passkeyOptions).toHaveBeenLastCalledWith(config.origin, login.userId, ['spare-key'], false);
    write.mockReturnValueOnce(false);
    expect(await withSpare.options(false)).toBeNull();
});

it('forwards only verified enrollment or assertion receipts and honors denials from storage', async () => {
    expect(await (await assignedAccess(config, login, policy)).verify({ id: credential.id })).toBe(false);
    state = { ...state, challenge: 'stored-challenge', enrollment: false, credentials: [credential] };
    const access = await assignedAccess(config, login, policy);
    for (const invalid of [null, 'not-an-object', {}, { id: 'unknown-key' }]) {
        expect(await access.verify(invalid)).toBe(false);
    }
    const response = { id: credential.id };
    vi.mocked(verifyPasskey).mockResolvedValueOnce(null);
    expect(await access.verify(response)).toBe(false);
    expect(write).not.toHaveBeenCalled();
    vi.mocked(verifyPasskey).mockResolvedValue({ id: credential.id, publicKey: '', counter: 2 });
    write.mockReturnValueOnce(false);
    expect(await access.verify(response)).toBe(false);
    expect(verifyPasskey).toHaveBeenLastCalledWith(config.origin, state.challenge, response, credential);
    expect(write).toHaveBeenLastCalledWith('assigned_finish', {
        ...scope, p_challenge: state.challenge, p_key_id: credential.id, p_public_key: '',
        p_current_counter: '1', p_new_counter: '2',
    });

    state = { ...state, enrollment: true, credentials: [] };
    vi.mocked(verifyPasskey).mockResolvedValue({ id: credential.id, publicKey: credential.publicKey, counter: 0 });
    const enroll = await assignedAccess(config, login, policy);
    expect(await enroll.verify(response)).toBe(true);
    expect(verifyPasskey).toHaveBeenLastCalledWith(config.origin, state.challenge, response, null);
    expect(write).toHaveBeenLastCalledWith('assigned_finish', {
        ...scope, p_challenge: state.challenge, p_key_id: credential.id, p_public_key: credential.publicKey,
        p_current_counter: '0', p_new_counter: '0',
    });
    expect(await enroll.cutover()).toBe(true);
    expect(write).toHaveBeenLastCalledWith('passkey_cutover', scope);
});
