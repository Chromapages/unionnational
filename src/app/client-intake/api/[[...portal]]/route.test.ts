import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

const f = vi.hoisted(() => ({ auth: vi.fn(), store: vi.fn(), readCase: vi.fn(), upload: vi.fn(), download: vi.fn(), scan: vi.fn(), submit: vi.fn(), save: vi.fn() }));
vi.mock('@/lib/client-intake/config', () => ({ portalConfig: () => ({ origin: new URL('https://clients.example.test'), scannerPort: 3310 }) }));
vi.mock('@/lib/client-intake/auth', () => ({ readSession: f.auth }));
vi.mock('@/lib/client-intake/store', () => ({ portalStore: f.store }));
vi.mock('@/lib/client-intake/scanner', () => ({ scanDocument: f.scan }));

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
    f.auth.mockResolvedValue(session);
    f.store.mockReturnValue({ case: f.readCase, upload: f.upload, download: f.download, submit: f.submit, save: f.save });
    f.readCase.mockResolvedValue({ role: 'client', status: 'draft', documents: [] });
    f.scan.mockResolvedValue('clean');
    f.upload.mockResolvedValue(true);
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
