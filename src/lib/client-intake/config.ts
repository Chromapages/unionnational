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
    const origin = portalOrigin();
    const backend = url(process.env.TAX_PORTAL_SUPABASE_URL);
    const publishableKey = process.env.TAX_PORTAL_SUPABASE_PUBLISHABLE_KEY;
    const serviceKey = process.env.TAX_PORTAL_SUPABASE_SERVICE_ROLE_KEY;
    const scannerPort = Number(process.env.TAX_PORTAL_CLAMD_PORT);
    if (!origin || !backend || backend.href !== backend.origin + '/' ||
        !(backend.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && backend.protocol === 'http:' && backend.hostname === '127.0.0.1')) ||
        !publishableKey || !serviceKey || serviceKey === publishableKey ||
        !Number.isInteger(scannerPort) || scannerPort < 1 || scannerPort > 65535) return null;
    return { origin, supabaseUrl: backend.origin, publishableKey, serviceKey, scannerPort };
}
