import { caseIdSchema } from './input';

export const hex256 = /^[0-9a-f]{64}$/;

export function portalMacConfig() {
    if (process.env.TAX_PORTAL_MAC_ENABLED !== 'true') return null;
    const workerId = caseIdSchema.safeParse(process.env.TAX_PORTAL_MAC_WORKER_ID);
    const tokenHash = process.env.TAX_PORTAL_MAC_TOKEN_SHA256;
    if (!workerId.success || !tokenHash || !hex256.test(tokenHash)) return null;
    return { workerId: workerId.data, tokenHash };
}

export function portalSelfServiceTaxYear() {
    if (process.env.TAX_PORTAL_SELF_SERVICE_ENABLED !== 'true') return null;
    const year = process.env.TAX_PORTAL_SELF_SERVICE_TAX_YEAR ?? '';
    return /^\d{4}$/.test(year) && +year >= 1900 && +year <= 2200 ? Number(year) : null;
}

export function portalAssignedPasskeys() {
    if (process.env.TAX_PORTAL_ASSIGNED_PASSKEYS_ENABLED !== 'true') return null;
    const approver = caseIdSchema.safeParse(process.env.TAX_PORTAL_PASSKEY_APPROVER_ID);
    const cutoff = Date.parse(process.env.TAX_PORTAL_TOTP_ENROLLED_BEFORE ?? '');
    if (!approver.success || !Number.isFinite(cutoff) || cutoff > Date.now()) return null;
    return { approverId: approver.data, totpCutoff: cutoff };
}

function url(value: string | undefined) {
    if (!value) return null;
    try { return new URL(value); } catch { return null; }
}

export function portalOrigin() {
    const origin = url(process.env.TAX_PORTAL_ORIGIN);
    if (!origin || origin.href !== origin.origin + '/') return null;
    if (origin.protocol === 'https:') return origin;
    return process.env.NODE_ENV !== 'production' && origin.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(origin.hostname) ? origin : null;
}

export function portalPublicLink() {
    const origin = url(process.env.TAX_PORTAL_PUBLIC_ORIGIN);
    if (!origin || origin.href !== origin.origin + '/' || origin.protocol !== 'https:' ||
        !origin.hostname.endsWith('.unionnationaltax.com') || origin.port) return null;
    return new URL('/client-intake', origin).href;
}

export function portalConfig() {
    if (process.env.TAX_PORTAL_ENABLED !== 'true') return null;
    if (process.env.TAX_PORTAL_ASSIGNED_PASSKEYS_ENABLED === 'true' && !portalAssignedPasskeys()) return null;
    const origin = portalOrigin();
    const backend = url(process.env.TAX_PORTAL_SUPABASE_URL);
    const publishableKey = process.env.TAX_PORTAL_SUPABASE_PUBLISHABLE_KEY;
    const serviceKey = process.env.TAX_PORTAL_SUPABASE_SERVICE_ROLE_KEY;
    const scannerPort = Number(process.env.TAX_PORTAL_CLAMD_PORT);
    if (!origin || !backend || backend.href !== backend.origin + '/' ||
        !(backend.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && backend.protocol === 'http:' && backend.hostname === '127.0.0.1')) ||
        !publishableKey || !serviceKey || serviceKey === publishableKey) return null;
    const config = { origin, supabaseUrl: backend.origin, publishableKey, serviceKey };
    if (process.env.TAX_PORTAL_MAC_QUARANTINE === 'true') {
        const mac = portalMacConfig();
        if (!mac || process.env.TAX_PORTAL_MAC_PURGE_ENABLED !== 'true') return null;
        return { ...config, macWorkerId: mac.workerId, scannerPort: null };
    }
    if (!Number.isInteger(scannerPort) || scannerPort < 1 || scannerPort > 65535) return null;
    return { ...config, macWorkerId: null, scannerPort };
}
