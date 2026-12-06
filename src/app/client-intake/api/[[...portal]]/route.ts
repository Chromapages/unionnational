import { portalConfig } from '@/lib/client-intake/config';
import { authStep, readSession } from '@/lib/client-intake/auth';
import { portalStore } from '@/lib/client-intake/store';
import { caseIdSchema, categorySchema, detailsSchema, documentFilename, documentMime, InputError, readBody, readJson } from '@/lib/client-intake/input';
import { maxDocumentSize } from '@/lib/client-intake/limits';
import { handleMacJob } from '@/lib/client-intake/mac-jobs';
import { scanDocument } from '@/lib/client-intake/scanner';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const responseHeaders = {
    'Cache-Control': 'private, no-store, max-age=0',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
};

function json(body: unknown, status = 200, cookie?: string) {
    return Response.json(body, { status, headers: cookie ? { ...responseHeaders, 'Set-Cookie': cookie } : responseHeaders });
}

const operations = ['send-code', 'verify-code', 'enroll', 'verify-factor', 'sign-out'] as const;
const unavailable = 'Client intake is temporarily unavailable. Try again later or contact our office.';

async function handle(request: Request, { params }: { params: Promise<{ portal?: string[] }> }) {
    const { portal = [] } = await params;
    if (portal[0] === 'jobs') return handleMacJob(request, portal.slice(1));
    const config = portalConfig();
    if (!config || request.headers.get('host') !== config.origin.host) return json({ error: unavailable }, 503);
    if (request.method !== 'GET' && request.headers.get('origin') !== config.origin.origin) {
        return json({ error: 'Open client intake from the portal and try again.' }, 403);
    }

    const [resource, key, action, document] = portal;
    try {
        if (resource === 'auth' && portal.length === 2 && request.method === 'POST') {
            const operation = operations.find((op) => op === key);
            if (!operation) return json({ error: 'This action was not found.' }, 404);
            const input = operation === 'sign-out' || operation === 'enroll' ? null : await readJson(request);
            const result = await authStep(config, request, operation, input);
            return json(result.body, result.status, result.cookie);
        }
        const session = await readSession(config, request);
        if (resource === 'session' && portal.length === 1 && request.method === 'GET') {
            return json({ aal: session?.aal ?? null, factor: Boolean(session?.factor) });
        }
        if (!session) return json({ error: 'Sign in again to continue.' }, 401);
        if (session.aal !== 'aal2') return json({ error: 'Complete authenticator verification to continue.' }, 403);

        const store = portalStore(config, session.userId);
        if (resource === 'cases' && portal.length === 1 && request.method === 'GET') {
            return json({ cases: await store.list() });
        }
        if (resource !== 'cases' || !caseIdSchema.safeParse(key).success) {
            return json({ error: 'This intake was not found.' }, 404);
        }
        if (portal.length === 2 && request.method === 'GET') {
            const intake = await store.case(key);
            return intake ? json({ intake }) : json({ error: 'This intake was not found.' }, 404);
        }
        if (portal.length === 3 && (action === 'details' || action === 'submit') && request.method === 'POST') {
            const result = detailsSchema.safeParse(await readJson(request));
            if (!result.success) return json({ error: 'Check the contact details and filing status. Notes must be 1,500 characters or fewer.' }, 400);
            if (action === 'submit') {
                return await store.submit(key, result.data) ? json({ ok: true })
                    : json({ error: 'This intake is unavailable or was already submitted with different details. Reopen it from All intakes to check.' }, 409);
            }
            return await store.save(key, result.data) ? json({ ok: true }) : json({ error: 'This draft is not available for editing.' }, 409);
        }
        if (portal.length === 3 && action === 'documents' && request.method === 'POST') {
            const intake = await store.case(key);
            if (intake?.role !== 'client' || intake.status !== 'draft') return json({ error: 'This draft is not available for uploads.' }, 409);
            const name = documentFilename(request.headers.get('x-filename'));
            const category = categorySchema.safeParse(request.headers.get('x-document-category'));
            if (!name || !category.success) return json({ error: 'Choose a document type and a valid filename.' }, 400);
            if (request.headers.get('content-type') !== 'application/octet-stream') return json({ error: 'Select a PDF, JPG, or PNG file.' }, 415);
            const bytes = await readBody(request, maxDocumentSize);
            const mime = documentMime(bytes, name);
            if (!mime) return json({ error: 'Select a valid PDF, JPG, or PNG file.' }, 415);
            const scan = await scanDocument(config.scannerPort, bytes);
            if (scan === 'unavailable') return json({ error: 'Document scanning is unavailable. Your file was not saved. Try again later.' }, 503);
            if (scan === 'rejected') return json({ error: 'This document could not be accepted. Contact our office if you need help.' }, 422);
            return await store.upload(key, { name, category: category.data, mime, bytes })
                ? json({ ok: true }, 201)
                : json({ error: 'This draft is closed or has reached its document limit.' }, 409);
        }
        if (portal.length === 4 && action === 'documents' && caseIdSchema.safeParse(document).success) {
            if (request.method === 'DELETE') {
                return await store.remove(key, document) ? json({ ok: true }) : json({ error: 'This document cannot be removed.' }, 409);
            }
            if (request.method === 'GET') {
                const file = await store.download(key, document);
                if (!file || !documentMime(file.bytes, file.name)) return json({ error: 'This document was not found.' }, 404);
                const name = encodeURIComponent(file.name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16));
                return new Response(file.bytes as Uint8Array<ArrayBuffer>, { headers: {
                    ...responseHeaders, 'Content-Type': 'application/octet-stream',
                    'Content-Disposition': `attachment; filename="tax-document"; filename*=UTF-8''${name}`,
                    'Content-Security-Policy': "default-src 'none'; sandbox",
                } });
            }
        }
        return json({ error: 'This action was not found.' }, 404);
    } catch (error) {
        return error instanceof InputError ? json({ error: error.message }, error.status) : json({ error: unavailable }, 503);
    }
}

export { handle as GET, handle as POST, handle as DELETE };
