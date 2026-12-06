import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { hex256, portalAssignedPasskeys, portalConfig, portalMacConfig } from '@/lib/client-intake/config';
import { caseIdSchema, InputError, readJson } from '@/lib/client-intake/input';
import { maxDocumentSize } from '@/lib/client-intake/limits';
import { intakeRpc, portalStorageError } from '@/lib/client-intake/rpc';
import type { CaseDetails, PortalDocument } from '@/lib/client-intake/store';

const headers = {
    'Cache-Control': 'private, no-store, max-age=0',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
};
const filedSchema = z.object({
    sha256: z.string().regex(hex256),
    path: z.string().trim().min(1).max(1024).refine((value) => !/\p{Cc}/u.test(value)),
}).strict();

type Job = {
    jobId: string; leaseId: string; caseId: string; clientId: string; taxYear: number; details: CaseDetails;
    documents: (Omit<PortalDocument, 'stored'> & { sha256: string })[];
};

function notFound() {
    return Response.json({ error: 'Job or document not available.' }, { status: 404, headers });
}

export async function handleMacJob(request: Request, worker: string[]) {
    const mac = portalMacConfig();
    if (!mac) return notFound();
    const config = portalConfig();
    if (!config || request.headers.get('host') !== config.origin.host) {
        return notFound();
    }

    const authorization = request.headers.get('authorization');
    const token = authorization?.match(/^Bearer ([0-9a-f]{64})$/i)?.[1];
    if (!token || !hex256.test(token) || !timingSafeEqual(createHash('sha256').update(token, 'ascii').digest(), Buffer.from(mac.tokenHash, 'hex'))) {
        return Response.json({ error: 'Machine authentication required.' }, { status: 401, headers: { ...headers, 'WWW-Authenticate': 'Bearer' } });
    }
    const [jobId, action, documentId] = worker;
    const confirmsFiling = request.method === 'POST' && worker.length === 3 &&
        action === 'documents' && caseIdSchema.safeParse(documentId).success;
    if (!confirmsFiling && (request.body || Number(request.headers.get('content-length')) > 0 ||
        request.headers.has('transfer-encoding'))) {
        return Response.json({ error: 'This API does not accept a request body.' }, { status: 400, headers });
    }
    const rpc = intakeRpc(config);
    try {
        if (jobId === 'access-notices' && portalAssignedPasskeys()) {
            if (request.method === 'GET' && worker.length === 1) {
                const requests = await rpc<{ id: string; kind: 'setup' | 'recovery' }[]>('access_queue', {
                    p_origin: config.origin.origin, p_include_email: 'false',
                });
                return Response.json({ requests }, { headers });
            }
            if (request.method === 'POST' && worker.length === 2 && caseIdSchema.safeParse(action).success) {
                const ok = await rpc<boolean>('access_notified', { p_origin: config.origin.origin, p_request_id: action });
                return ok === true ? Response.json({ ok: true }, { headers }) : notFound();
            }
            return notFound();
        }
        if (request.method === 'POST' && worker.length === 1 && jobId === 'claim') {
            const job = await rpc<Job | null>('mac_claim', { p_worker_id: mac.workerId });
            return Response.json({ job }, { headers });
        }

        const lease = caseIdSchema.safeParse(request.headers.get('x-intake-lease'));
        if (!caseIdSchema.safeParse(jobId).success || !lease.success) return notFound();
        const scope = { p_worker_id: mac.workerId, p_job_id: jobId, p_lease_id: lease.data };

        if (confirmsFiling) {
            if (process.env.TAX_PORTAL_MAC_PURGE_ENABLED !== 'true') return notFound();
            const input = filedSchema.safeParse(await readJson(request));
            if (!input.success) {
                return Response.json({ error: 'A SHA-256 and destination path are required.' }, { status: 400, headers });
            }
            const result = await rpc<string>('mac_filed', {
                ...scope, p_document_id: documentId, p_sha256: input.data.sha256, p_path: input.data.path,
            });
            if (result === 'filed' || result === 'duplicate') return Response.json({ ok: true }, { headers });
            if (result === 'conflict' || result === 'mismatch') {
                return Response.json({ error: 'The filing confirmation did not match the stored document.' }, { status: 409, headers });
            }
            if (result === 'invalid') {
                return Response.json({ error: 'The filing confirmation was invalid.' }, { status: 400, headers });
            }
            return notFound();
        }

        if (request.method === 'POST' && worker.length === 2 && (action === 'renew' || action === 'complete')) {
            const accepted = await rpc<boolean>('mac_' + action, scope);
            return accepted === true ? Response.json({ ok: true }, { headers }) : notFound();
        }
        if (request.method === 'GET' && worker.length === 3 && action === 'documents' && caseIdSchema.safeParse(documentId).success) {
            const file = await rpc<{ size: number; base64: string } | null>('mac_file', { ...scope, p_document_id: documentId });
            if (file === null) return notFound();
            // PostgreSQL emits base64 with a line break every 76 encoded characters.
            const cap = Math.ceil(maxDocumentSize / 3) * 4;
            if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > maxDocumentSize ||
                typeof file.base64 !== 'string' || file.base64.length > cap + Math.ceil(cap / 76)) throw portalStorageError();
            const bytes = Buffer.from(file.base64, 'base64');
            if (bytes.length !== file.size) throw portalStorageError();
            return new Response(bytes, { headers: {
                ...headers,
                'Content-Type': 'application/octet-stream',
                'Content-Length': String(bytes.length),
                'Content-Disposition': 'attachment; filename="tax-document"',
            } });
        }
        return notFound();
    } catch (error) {
        if (error instanceof InputError) return Response.json({ error: error.message }, { status: error.status, headers });
        return Response.json({ error: 'Portal job service unavailable.' }, { status: 503, headers });
    }
}
