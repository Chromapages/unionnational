import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

const f = vi.hoisted(() => ({
    auth: vi.fn(), authStep: vi.fn(), config: vi.fn(), selfServiceYear: vi.fn(), store: vi.fn(),
    start: vi.fn(), readCase: vi.fn(), upload: vi.fn(), download: vi.fn(), scan: vi.fn(), submit: vi.fn(), save: vi.fn(),
    passkeyState: vi.fn(), assignedPolicy: vi.fn(), rateLimit: vi.fn(),
}));
vi.mock('@/lib/client-intake/config', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/lib/client-intake/config')>(),
    portalConfig: f.config,
    portalSelfServiceTaxYear: f.selfServiceYear,
    portalAssignedPasskeys: f.assignedPolicy,
}));
vi.mock('@/lib/client-intake/auth', () => ({ readSession: f.auth, authStep: f.authStep }));
vi.mock('@/lib/client-intake/store', () => ({ portalStore: f.store }));
vi.mock('@/lib/client-intake/scanner', () => ({ scanDocument: f.scan }));
vi.mock('@/lib/client-intake/passkeys', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/lib/client-intake/passkeys')>(),
    portalPasskeys: () => ({ state: f.passkeyState }),
}));
vi.mock('@/lib/security/rate-limiter', () => ({ checkRateLimit: f.rateLimit }));

const host = 'clients.example.test';
const caseId = '20000000-0000-4000-a000-000000000001';
const documentId = '30000000-0000-4000-a000-000000000001';
const params = (...portal: string[]) => ({ params: Promise.resolve({ portal }) });
const pdf = new TextEncoder().encode('%PDF-1.7 synthetic fixture');
const session = { userId: '10000000-0000-4000-a000-000000000001', aal: 'aal2' };

function upload(overrides: HeadersInit = {}, body: BodyInit | null = pdf) {
    const headers = new Headers({ host, origin: 'https://' + host, 'Content-Type': 'application/octet-stream',
        'X-Filename': 'synthetic.pdf', 'X-Document-Category': 'w2' });
    new Headers(overrides).forEach((value, key) => headers.set(key, value));
    return POST(new Request(`https://${host}/client-intake/api/cases/${caseId}/documents`, { method: 'POST', headers, body }), params('cases', caseId, 'documents'));
}

beforeEach(() => {
    vi.resetAllMocks();
    f.config.mockReturnValue({ origin: new URL('https://clients.example.test'), scannerPort: 3310 });
    f.auth.mockResolvedValue(session);
    f.selfServiceYear.mockReturnValue(null);
    f.rateLimit.mockResolvedValue({ success: true });
    f.store.mockReturnValue({ start: f.start, case: f.readCase, upload: f.upload, download: f.download, submit: f.submit, save: f.save });
    f.readCase.mockResolvedValue({ role: 'client', status: 'draft', documents: [] });
    f.scan.mockResolvedValue('clean');
    f.upload.mockResolvedValue(true);
});
afterEach(() => vi.unstubAllGlobals());

it('only lets the configured, freshly verified approver see and approve requests, and enforces cutover', async () => {
    const now = Math.floor(Date.now() / 1000);
    const approver = '50000000-0000-4000-a000-000000000001';
    const client = { ...session, sessionId: documentId, authenticatedAt: now, factorCreatedAt: null, factorVerifiedAt: null };
    const state = { purpose: 'staff', legacyDisabled: true, revoked: false, unlocked: false, fresh: false, credentials: [] };
    const calls: { path: string; body: Record<string, unknown> }[] = [];
    vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
        calls.push({ path, body: JSON.parse(String(init.body)) });
        return Response.json(path.endsWith('assigned_state') ? state : path.endsWith('access_queue') ? [] : true);
    });
    f.config.mockReturnValue({ origin: new URL('https://' + host), scannerPort: 3310,
        supabaseUrl: 'https://db.example.test', serviceKey: 'fixture' });
    f.assignedPolicy.mockReturnValue({ approverId: approver, totpCutoff: Date.now() });
    const read = (parts: string[]) => GET(new Request(`https://${host}/client-intake/api/${parts.join('/')}`, { headers: { host } }), params(...parts));
    const approve = () => POST(new Request(`https://${host}/client-intake/api/assigned/approve`, {
        method: 'POST',
        headers: { host, origin: 'https://' + host, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: caseId, method: 'known_number', actor: client.userId }),
    }), params('assigned', 'approve'));

    f.auth.mockResolvedValue(client);
    expect((await read(['cases', caseId])).status).toBe(403);
    expect(f.readCase).not.toHaveBeenCalled();
    state.unlocked = true;
    state.fresh = true;
    expect((await read(['assigned', 'queue'])).status).toBe(403);
    expect((await approve()).status).toBe(403);
    expect(calls.every(call => call.path.endsWith('assigned_state'))).toBe(true);
    expect((await read(['cases', caseId])).status).toBe(200);
    f.auth.mockResolvedValue({ ...client, userId: approver });
    state.fresh = false;
    expect((await approve()).status).toBe(403);
    state.fresh = true;
    expect((await approve()).status).toBe(200);
    expect(calls.at(-1)?.body).toEqual({
        p_request_id: caseId, p_approver: approver, p_origin: 'https://' + host, p_identity_check: 'known_number',
    });
    state.revoked = true;
    expect((await read(['cases', caseId])).status).toBe(403);
    expect((await approve()).status).toBe(403);
});

it('routes assigned enrollment through approval, rate limits mutations, and honors storage denials', async () => {
    const approver = '50000000-0000-4000-a000-000000000001';
    const state = {
        purpose: 'invited', credentials: [], legacyDisabled: false, revoked: false,
        fresh: false, unlocked: false, approved: false,
    };
    const requests = vi.fn();
    vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
        if (path.endsWith('assigned_state')) return Response.json(state);
        return Response.json(requests(path.split('client_intake_').at(-1), JSON.parse(String(init.body))));
    });
    f.config.mockReturnValue({ origin: new URL('https://' + host), supabaseUrl: 'https://db.example.test', serviceKey: 'fixture' });
    f.assignedPolicy.mockReturnValue({ approverId: approver, totpCutoff: Date.now() });
    f.auth.mockResolvedValue({ ...session, aal: 'aal1', selfService: false, sessionId: documentId,
        authenticatedAt: 1_700_000_000, factorCreatedAt: null, factorVerifiedAt: null });
    const mutate = (resource: string, key: string, body: unknown) => POST(new Request(
        `https://${host}/client-intake/api/${resource}/${key}`, {
            method: 'POST', headers: { host, origin: 'https://' + host, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        },
    ), params(resource, key));
    expect((await mutate('auth', 'enroll', {})).status).toBe(403);
    expect(f.authStep).not.toHaveBeenCalled();
    expect((await mutate('assigned', 'options', {})).status).toBe(403);
    expect((await mutate('assigned', 'verify', {})).status).toBe(403);
    expect((await mutate('assigned', 'request', { kind: 'unknown' })).status).toBe(400);
    f.rateLimit.mockResolvedValueOnce({ success: false });
    expect((await mutate('assigned', 'request', { kind: 'setup' })).status).toBe(429);
    expect(requests).not.toHaveBeenCalled();
    requests.mockReturnValueOnce(true).mockReturnValueOnce(false);
    expect((await mutate('assigned', 'request', { kind: 'setup' })).status).toBe(200);
    expect((await mutate('assigned', 'cutover', {})).status).toBe(403);
    expect(requests.mock.calls.map(([operation]) => operation)).toEqual(['access_request', 'passkey_cutover']);

    state.approved = true;
    requests.mockReturnValue(true);
    const options = await mutate('assigned', 'options', {});
    expect(options.status).toBe(200);
    expect(await options.json()).toMatchObject({ kind: 'register', options: { rp: { id: host } } });
    f.auth.mockResolvedValue({ ...session, selfService: true });
    expect((await mutate('assigned', 'request', { kind: 'setup' })).status).toBe(403);
});

it('allows a link session to start a draft without exposing tax data until a passkey is verified', async () => {
    const call = (parts: string[], body?: unknown, origin = 'https://' + host) => POST(new Request(
        `https://${host}/client-intake/api/${parts.join('/')}`, {
            method: 'POST', headers: { host, origin, 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body),
        },
    ), params(...parts));
    const start = ['cases', 'start'];
    const link = ['auth', 'send-link'];
    const email = { email: 'fixture@example.test' };
    expect((await call(link, email)).status).toBe(404);
    expect((await call(start)).status).toBe(404);
    expect(f.authStep).not.toHaveBeenCalled();
    expect(f.start).not.toHaveBeenCalled();
    f.selfServiceYear.mockReturnValue(2026);
    expect((await call(link, email, 'https://other.example.test')).status).toBe(403);
    f.authStep.mockResolvedValue({ status: 200, body: { ok: true } });
    expect((await call(link, email)).status).toBe(200);
    expect(f.authStep).toHaveBeenCalledWith(expect.anything(), expect.any(Request), 'send-link', email);
    f.auth.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...session, aal: 'aal1' });
    expect((await call(start)).status).toBe(401);
    expect((await call(start)).status).toBe(403);
    expect(f.start).not.toHaveBeenCalled();
    f.auth.mockResolvedValue({ ...session, aal: 'aal1', selfService: true });
    f.start.mockResolvedValue(caseId);
    expect(await (await call(start, { userId: documentId, taxYear: 2022 })).json()).toEqual({ caseId });
    expect(f.store).toHaveBeenLastCalledWith(expect.anything(), session.userId);
    expect(f.start).toHaveBeenCalledWith(2026);
    expect((await GET(new Request(`https://${host}/client-intake/api/cases`, { headers: { host } }), params('cases'))).status).toBe(403);
    const read = () => GET(new Request(`https://${host}/client-intake/api/cases/${caseId}`, { headers: { host } }), params('cases', caseId));
    f.passkeyState.mockResolvedValueOnce({ unlocked: false });
    expect((await read()).status).toBe(403);
    expect(f.readCase).not.toHaveBeenCalled();
    f.passkeyState.mockResolvedValue({ unlocked: true });
    f.readCase.mockResolvedValueOnce({ role: 'client', selfService: false });
    expect((await read()).status).toBe(404);
    f.readCase.mockResolvedValueOnce({ role: 'client', selfService: true });
    expect((await read()).status).toBe(200);
});

it("validates final details before submitting atomically and reports conflicting retries", async () => {
    const details = {
        fullName: 'Synthetic Client', phone: '5551234567', email: 'client@example.test',
        street: '1 Fixture Street', city: 'Test City', region: 'UT', postalCode: '84000',
        filingStatus: 'Single', notes: '',
    };
    const submit = (body: unknown) => POST(new Request(`https://${host}/client-intake/api/cases/${caseId}/submit`, {
        method: 'POST', headers: { host, origin: 'https://' + host, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    }), params('cases', caseId, 'submit'));
    expect((await submit({})).status).toBe(400);
    expect(f.submit).not.toHaveBeenCalled();
    f.submit.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect((await submit(details)).status).toBe(200);
    expect(f.submit).toHaveBeenCalledWith(caseId, details);
    expect(f.save).not.toHaveBeenCalled();
    expect((await submit(details)).status).toBe(409);
    f.auth.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...session, aal: 'aal1' });
    expect((await submit(details)).status).toBe(401);
    expect((await submit(details)).status).toBe(403);
    expect(f.submit).toHaveBeenCalledTimes(2);
});

describe('document access and admission', () => {
    it('rejects uploads from another origin and rejects an incorrect host before reading a session', async () => {
        expect((await upload({ origin: 'https://marketing.example.test' })).status).toBe(403);
        expect((await upload({ host: 'marketing.example.test' })).status).toBe(503);
        expect(f.auth).not.toHaveBeenCalled();
    });
    it('requires a session and MFA before accepting documents', async () => {
        f.auth.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...session, aal: 'aal1' });
        expect((await upload()).status).toBe(401);
        expect((await upload()).status).toBe(403);
        expect(f.store).not.toHaveBeenCalled();
    });
    it('rejects unassigned, submitted, or preparer cases without scanning them', async () => {
        f.readCase.mockResolvedValueOnce(null).mockResolvedValueOnce({ role: 'client', status: 'submitted' })
            .mockResolvedValueOnce({ role: 'preparer', status: 'draft' });
        expect((await upload()).status).toBe(409);
        expect((await upload()).status).toBe(409);
        expect((await upload()).status).toBe(409);
        expect(f.scan).not.toHaveBeenCalled();
    });
    it('rejects unsafe filenames, disguised content, missing bodies and oversized payloads', async () => {
        expect((await upload({ 'X-Filename': 'a%2Fb.pdf' })).status).toBe(400);
        expect((await upload({}, 'not a pdf')).status).toBe(415);
        expect((await upload({}, null)).status).toBe(400);
        expect((await upload({ 'Content-Length': '5242881' })).status).toBe(413);
        expect(f.scan).not.toHaveBeenCalled();
    });
    it('stores only clean documents and returns private response headers', async () => {
        f.scan.mockResolvedValueOnce('rejected').mockResolvedValueOnce('unavailable');
        expect((await upload()).status).toBe(422);
        expect((await upload()).status).toBe(503);
        expect(f.upload).not.toHaveBeenCalled();
        const accepted = await upload();
        expect(accepted.status).toBe(201);
        expect(accepted.headers.get('cache-control')).toContain('no-store');
        expect(f.upload).toHaveBeenCalledWith(caseId, { name: 'synthetic.pdf', category: 'w2', mime: 'application/pdf', bytes: Buffer.from(pdf) });
    });
    it('sends validated files to private holding for the configured Mac without a Hostinger scanner', async () => {
        const macWorkerId = '40000000-0000-4000-a000-000000000001';
        f.config.mockReturnValue({ origin: new URL('https://clients.example.test'), scannerPort: null, macWorkerId });
        expect((await upload({}, 'not a pdf')).status).toBe(415);
        expect(f.upload).not.toHaveBeenCalled();
        expect((await upload()).status).toBe(201);
        expect(f.scan).not.toHaveBeenCalled();
        expect(f.upload).toHaveBeenCalledWith(caseId, {
            name: 'synthetic.pdf', category: 'w2', mime: 'application/pdf', bytes: Buffer.from(pdf),
        }, macWorkerId);
        f.upload.mockResolvedValueOnce(false);
        expect((await upload()).status).toBe(409);
    });
    it('downloads only authorized files, as attachments rather than same-origin documents', async () => {
        const request = new Request(`https://${host}/client-intake/api/cases/${caseId}/documents/${documentId}`, { headers: { host } });
        const context = params('cases', caseId, 'documents', documentId);
        f.download.mockResolvedValueOnce(null).mockResolvedValueOnce({ name: 'tax form.pdf', bytes: pdf });
        expect((await GET(request, context)).status).toBe(404);
        const res = await GET(request, context);
        expect(res.headers.get('content-disposition')).toBe(`attachment; filename="tax-document"; filename*=UTF-8''tax%20form.pdf`);
        expect(res.headers.get('content-type')).toBe('application/octet-stream');
        expect(res.headers.get('cache-control')).toContain('no-store');
        expect(Buffer.from(await res.arrayBuffer())).toEqual(Buffer.from(pdf));
    });
});
