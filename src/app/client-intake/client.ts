export const control = 'min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';
export const primary = 'inline-flex min-h-11 items-center justify-center rounded-md bg-gold-500 px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-gold-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60';
export const secondary = 'inline-flex min-h-11 items-center justify-center rounded-md border border-brand-700 px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60';
export const panel = 'rounded-xl border border-slate-200 bg-white p-5 sm:p-7';

export class PortalError extends Error {
    constructor(readonly status: number, message: string) { super(message); }
}

export async function portalRequest<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try { response = await fetch('/client-intake/api/' + path, { ...init, cache: 'no-store' }); }
    catch { throw new PortalError(0, 'The portal could not be reached. Check your connection and try again.'); }
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload) throw new PortalError(response.status, payload?.error ?? 'The portal is unavailable. Try again later.');
    return payload;
}

export function post(body?: unknown): RequestInit {
    return body === undefined ? { method: 'POST' } : {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    };
}
