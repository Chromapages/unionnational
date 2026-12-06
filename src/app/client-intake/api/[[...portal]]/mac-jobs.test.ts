import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

vi.mock('@/lib/client-intake/config', async (importOriginal) => ({ ...await importOriginal<typeof import('@/lib/client-intake/config')>(), portalConfig: () => ({
    origin: new URL('https://clients.example.test'), supabaseUrl: 'https://intake-db.example.test', serviceKey: 'synthetic-backend-key',
}) }));

const workerId = '10000000-0000-4000-a000-000000000001';
const jobId = '20000000-0000-4000-a000-000000000001';
const leaseId = '30000000-0000-4000-a000-000000000001';
const docId = '40000000-0000-4000-a000-000000000001';
const token = '12'.repeat(32);
const host = 'clients.example.test';
const upstream = vi.fn<typeof fetch>();

function request(method: 'GET' | 'POST', worker: string[], extras?: HeadersInit, body?: string) {
    const headers = new Headers({ host, Authorization: 'Bearer ' + token });
    new Headers(extras).forEach((value, key) => headers.set(key, value));
    return (method === 'GET' ? GET : POST)(new Request('https://' + host + '/client-intake/api/jobs/' + worker.join('/'), {
        headers, method, body,
    }), { params: Promise.resolve({ portal: ['jobs', ...worker] }) });
}

beforeEach(() => {
    vi.stubEnv('TAX_PORTAL_MAC_ENABLED', 'true');
    vi.stubEnv('TAX_PORTAL_MAC_WORKER_ID', workerId);
    vi.stubEnv('TAX_PORTAL_MAC_TOKEN_SHA256', createHash('sha256').update(token).digest('hex'));
    upstream.mockReset();
    vi.stubGlobal('fetch', upstream);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('keeps jobs disabled by default or on the wrong host and denies browser-cookie-only access', async () => {
    vi.stubEnv('TAX_PORTAL_MAC_ENABLED', '');
    expect((await request('POST', ['claim'])).status).toBe(404);
    vi.stubEnv('TAX_PORTAL_MAC_ENABLED', 'true');
    expect((await request('POST', ['claim'], { host: 'marketing.example.test' })).status).toBe(404);
    expect((await request('POST', ['claim'], { Authorization: '', Cookie: '__Host-tax-portal=synthetic' })).status).toBe(401);
    expect((await request('POST', ['claim'], { Authorization: 'Bearer ' + '34'.repeat(32) })).status).toBe(401);
    expect((await request('POST', ['claim'], { 'Content-Length': '20' })).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
});

it('returns an empty queue without borrowing a caller-supplied worker identity', async () => {
    upstream.mockResolvedValueOnce(Response.json(null));
    const response = await request('POST', ['claim'], { 'X-Worker-ID': docId });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.json()).toEqual({ job: null });
    const [url, init] = upstream.mock.calls[0];
    expect(url).toBe('https://intake-db.example.test/rest/v1/rpc/client_intake_mac_claim');
    expect(JSON.parse(String(init?.body))).toEqual({ p_worker_id: workerId });
});

it('requires a lease for reads and does not expose a document the lease cannot read', async () => {
    expect((await request('GET', [jobId, 'documents', docId])).status).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
    upstream.mockResolvedValueOnce(Response.json(null));
    expect((await request('GET', [jobId, 'documents', docId], { 'X-Intake-Lease': leaseId })).status).toBe(404);
    expect(JSON.parse(String(upstream.mock.calls[0][1]?.body))).toEqual({
        p_worker_id: workerId, p_job_id: jobId, p_lease_id: leaseId, p_document_id: docId,
    });
});

it('serves exactly the stored bytes as a private attachment and fails closed for corrupt responses', async () => {
    const bytes = Buffer.from([0, 128, 255, 34]);
    upstream.mockResolvedValueOnce(Response.json({ size: 4, base64: 'AI\nD/Ig==' }))
        .mockResolvedValueOnce(Response.json({ size: 4, base64: 'AA==' }));
    const args = [jobId, 'documents', docId];
    const auth = { 'X-Intake-Lease': leaseId };
    const accepted = await request('GET', args, auth);
    expect(accepted.headers.get('content-type')).toBe('application/octet-stream');
    expect(accepted.headers.get('content-length')).toBe('4');
    expect(accepted.headers.get('content-disposition')).toContain('attachment');
    expect(accepted.headers.get('cache-control')).toContain('no-store');
    expect(Buffer.from(await accepted.arrayBuffer())).toEqual(bytes);
    expect((await request('GET', args, auth)).status).toBe(503);
});

it('distinguishes an accepted completion from an expired lease and masks backend errors', async () => {
    upstream.mockResolvedValueOnce(Response.json(true)).mockResolvedValueOnce(Response.json(false))
        .mockResolvedValueOnce(Response.json({ diagnostic: 'private info' }, { status: 500 }));
    const auth = { 'X-Intake-Lease': leaseId };
    expect(await (await request('POST', [jobId, 'complete'], auth)).json()).toEqual({ ok: true });
    expect((await request('POST', [jobId, 'renew'], auth)).status).toBe(404);
    const failure = await request('POST', ['claim']);
    expect(failure.status).toBe(503);
    expect(await failure.json()).toEqual({ error: 'Portal job service unavailable.' });
});

it('exposes only enabled machine notices, with a separate acknowledgment and no approval route', async () => {
    expect((await request('GET', ['access-notices'])).status).toBe(404);
    vi.stubEnv('TAX_PORTAL_ASSIGNED_PASSKEYS_ENABLED', 'true');
    vi.stubEnv('TAX_PORTAL_PASSKEY_APPROVER_ID', workerId);
    vi.stubEnv('TAX_PORTAL_TOTP_ENROLLED_BEFORE', '2025-01-01T00:00:00Z');
    expect((await request('GET', ['access-notices'], { Authorization: '' })).status).toBe(401);
    expect((await request('POST', ['access-notices', 'approve'])).status).toBe(404);
    upstream.mockResolvedValueOnce(Response.json([{ id: jobId, kind: 'setup' }]))
        .mockResolvedValueOnce(Response.json(true))
        .mockResolvedValueOnce(Response.json(false));
    expect(await (await request('GET', ['access-notices'])).json()).toEqual({ requests: [{ id: jobId, kind: 'setup' }] });
    expect(await (await request('POST', ['access-notices', jobId])).json()).toEqual({ ok: true });
    expect((await request('POST', ['access-notices', docId])).status).toBe(404);
    expect(upstream.mock.calls.map(([url, init]) => [String(url).split('client_intake_').at(-1), JSON.parse(String(init?.body))])).toEqual([
        ['access_queue', { p_origin: 'https://clients.example.test', p_include_email: 'false' }],
        ['access_notified', { p_origin: 'https://clients.example.test', p_request_id: jobId }],
        ['access_notified', { p_origin: 'https://clients.example.test', p_request_id: docId }],
    ]);
});

it('requires an enabled filing route, lease and exact evidence before removing a file', async () => {
    const args = [jobId, 'documents', docId];
    const headers = { 'X-Intake-Lease': leaseId, 'Content-Type': 'application/json' };
    const proof = { sha256: 'ab'.repeat(32), path: `docs/2026/documents/${docId}.pdf` };
    const body = JSON.stringify(proof);
    expect((await request('POST', args, headers, body)).status).toBe(404);
    vi.stubEnv('TAX_PORTAL_MAC_PURGE_ENABLED', 'true');
    expect((await request('POST', args, { ...headers, 'X-Intake-Lease': '' }, body)).status).toBe(404);
    expect((await request('POST', args, headers, '{}')).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    upstream.mockResolvedValueOnce(Response.json('mismatch')).mockResolvedValueOnce(Response.json('duplicate'));
    expect((await request('POST', args, headers, body)).status).toBe(409);
    expect(await (await request('POST', args, headers, body)).json()).toEqual({ ok: true });
    expect(upstream.mock.calls[0][0]).toBe('https://intake-db.example.test/rest/v1/rpc/client_intake_mac_filed');
    expect(JSON.parse(String(upstream.mock.calls[0][1]?.body))).toEqual({
        p_worker_id: workerId, p_job_id: jobId, p_lease_id: leaseId, p_document_id: docId,
        p_sha256: proof.sha256, p_path: proof.path,
    });
});
