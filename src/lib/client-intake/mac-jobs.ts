import { createHash, timingSafeEqual } from 'node:crypto';
import { portalConfig } from '@/lib/client-intake/config';
import { caseIdSchema } from '@/lib/client-intake/input';
import { maxDocumentSize } from '@/lib/client-intake/limits';
import { intakeRpc, portalStorageError } from '@/lib/client-intake/rpc';
import type { CaseDetails, PortalDocument } from '@/lib/client-intake/store';

const headers = {
    'Cache-Control': 'private, no-store, max-age=0',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
};
const hex256 = /^[0-9a-f]{64}$/;

type Job = {
    jobId: string; leaseId: string; caseId: string; clientId: string; taxYear: number; details: CaseDetails;
    documents: (PortalDocument & { sha256: string })[];
};

function notFound() {
    return Response.json({ error: 'Job or document not available.' }, { status: 404, headers });
}

export async function handleMacJob(request: Request, worker: string[]) {
    if (process.env.TAX_PORTAL_MAC_ENABLED !== 'true') return notFound();
    const config = portalConfig();
    const workerId = caseIdSchema.safeParse(process.env.TAX_PORTAL_MAC_WORKER_ID);
    const tokenHash = process.env.TAX_PORTAL_MAC_TOKEN_SHA256;
    if (!config || request.headers.get('host') !== config.origin.host || !workerId.success || !tokenHash || !hex256.test(tokenHash)) {
        return notFound();
    }

    const authorization = request.headers.get('authorization');
    const token = authorization?.match(/^Bearer ([0-9a-f]{64})$/i)?.[1];
    if (!token || !hex256.test(token) || !timingSafeEqual(createHash('sha256').update(token, 'ascii').digest(), Buffer.from(tokenHash, 'hex'))) {
        return Response.json({ error: 'Machine authentication required.' }, { status: 401, headers: { ...headers, 'WWW-Authenticate': 'Bearer' } });
    }
    if (Number(request.headers.get('content-length')) > 0 || request.headers.has('transfer-encoding')) {
        return Response.json({ error: 'This API does not accept a request body.' }, { status: 400, headers });
    }

    const [jobId, action, documentId] = worker;
    const rpc = intakeRpc(config);
    try {
        if (request.method === 'POST' && worker.length === 1 && jobId === 'claim') {
            const job = await rpc<Job | null>('mac_claim', { p_worker_id: workerId.data });
            return Response.json({ job }, { headers });
        }

        const lease = caseIdSchema.safeParse(request.headers.get('x-intake-lease'));
        if (!caseIdSchema.safeParse(jobId).success || !lease.success) return notFound();
        const scope = { p_worker_id: workerId.data, p_job_id: jobId, p_lease_id: lease.data };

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
    } catch {
        return Response.json({ error: 'Portal job service unavailable.' }, { status: 503, headers });
    }
}
