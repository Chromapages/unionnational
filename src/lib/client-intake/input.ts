import { z } from 'zod';
import { filingStatuses } from './limits';

const field = (maximum: number) => z.string().trim().min(1).max(maximum);
export const detailsSchema = z.object({
    fullName: field(120), phone: field(40).regex(/^[+()0-9 .-]+$/).refine((s) => s.replace(/\D/g, '').length >= 7),
    email: z.email().trim().max(254), street: field(160), city: field(100), region: field(80),
    postalCode: field(24), filingStatus: z.enum(filingStatuses), notes: z.string().trim().max(1500),
}).strict();
export const caseIdSchema = z.uuid();
export const categorySchema = z.enum(['w2', '1099', 'prior-return', 'supporting']);

export function documentFilename(header: string | null) {
    if (!header || header.length > 1920) return null;
    try {
        const name = decodeURIComponent(header).normalize('NFC').trim();
        return name && Buffer.byteLength(name) <= 160 && !/[\p{C}/\\]/u.test(name) ? name : null;
    } catch { return null; }
}

export function documentMime(bytes: Uint8Array, name: string) {
    const ext = name.split('.').at(-1)?.toLowerCase();
    if (ext === 'pdf' && bytes.length >= 8 && [37,80,68,70,45].every((byte, i) => bytes[i] === byte)) return 'application/pdf';
    if ((ext === 'jpg' || ext === 'jpeg') && bytes.length >= 5 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
    if (ext === 'png' && bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((byte, i) => bytes[i] === byte)) return 'image/png';
    return null;
}

export class InputError extends Error {
    constructor(readonly status: number, message: string) { super(message); }
}

export async function readBody(request: Request, limit: number) {
    const tooLarge = () => new InputError(413, 'The submitted file or form exceeds the size limit.');
    const declared = request.headers.get('content-length');
    if (declared && Number(declared) > limit) throw tooLarge();
    if (!request.body) throw new InputError(400, 'The request did not include any data.');
    const reader = request.body.getReader();
    let expired = false;
    const timer = setTimeout(() => { expired = true; void reader.cancel().catch(() => {}); }, 20_000);
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (expired) throw new InputError(408, 'The upload timed out. Try again.');
            if (done) return Buffer.concat(chunks, length);
            length += value.byteLength;
            if (length > limit) throw tooLarge();
            chunks.push(value);
        }
    } finally {
        clearTimeout(timer);
        void reader.cancel().catch(() => {});
        reader.releaseLock();
    }
}

export async function readJson(request: Request): Promise<unknown> {
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
        throw new InputError(415, 'This request requires JSON.');
    }
    const bytes = await readBody(request, 12 * 1024);
    try { return JSON.parse(bytes.toString('utf8')); }
    catch { throw new InputError(400, 'The form could not be read.'); }
}
