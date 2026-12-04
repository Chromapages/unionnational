import { z } from "zod";

export const META_CONSENT_KEY = "unt-meta-consent";
export const META_CONSENT_DENIAL_KEY = "unt-meta-consent-denied";
export const META_CONSENT_TTL_MS = 180 * 24 * 60 * 60 * 1000;
const CHOICE_EVENT = "unt-meta-consent-choice";
const DENIAL_FENCE = "1";

const consentSchema = z.object({
    version: z.literal(1), purpose: z.literal("meta_advertising"), allowed: z.boolean(),
    grantedAt: z.number().int().nonnegative(), expiresAt: z.number().int().nonnegative(),
}).strict();

type ConsentStatus = "default" | "undecided" | "granted" | "denied" | "unavailable";
type SaveResult = "saved" | "protected" | "unsaved";
type Store = "localStorage" | "sessionStorage";
let documentPause: "denying" | "paused" | "unavailable" | null = null;

function readItem(store: Store, key: string): string | null | undefined {
    try { return window[store].getItem(key); } catch { return undefined; }
}

function writeItem(store: Store, key: string, value: string): boolean {
    try { window[store].setItem(key, value); } catch { return false; }
    return readItem(store, key) === value;
}

function removeItem(store: Store, key: string): boolean {
    try { window[store].removeItem(key); } catch { return false; }
    return readItem(store, key) === null;
}

function parseConsent(raw: string) {
    let value: unknown;
    try { value = JSON.parse(raw); } catch { return null; }
    const parsed = consentSchema.safeParse(value);
    if (!parsed.success) return null;
    const record = parsed.data, now = Date.now();
    if (record.grantedAt > now || record.expiresAt <= record.grantedAt ||
        record.expiresAt - record.grantedAt > META_CONSENT_TTL_MS ||
        (record.allowed && record.expiresAt <= now)) return null;
    return record;
}

// A number is the expiry of a grant the current document may actually use.
function readConsent(freshGrant?: string): Exclude<ConsentStatus, "granted"> | number {
    if (typeof window === "undefined") return "undecided";
    if (documentPause === "denying") return "denied";
    const fence = readItem("sessionStorage", META_CONSENT_DENIAL_KEY);
    if (fence === DENIAL_FENCE) return "denied";
    const raw = readItem("localStorage", META_CONSENT_KEY);
    if (raw === undefined) return "unavailable";
    const record = raw === null ? null : parseConsent(raw);
    if (record?.allowed === false) return "denied";
    if (fence !== null) return "unavailable";
    if (record) return documentPause === null || raw === freshGrant ? record.expiresAt : "unavailable";
    // An absent choice is the configured default, never an affirmative consent record.
    if (raw === null && documentPause === null) return "default";
    return documentPause === "unavailable" ? "unavailable" : "undecided";
}

export function getMetaConsentStatus(): ConsentStatus {
    const choice = readConsent();
    return typeof choice === "number" ? "granted" : choice;
}

export function canUseMetaTracking(): boolean {
    const status = getMetaConsentStatus();
    return status === "default" || status === "granted";
}

export function getMetaConsentExpiry(): number | null {
    const choice = readConsent();
    return typeof choice === "number" ? choice : null;
}

export function setMetaConsent(allowed: boolean): SaveResult {
    if (typeof window === "undefined") return "unsaved";
    const wasPaused = documentPause !== null;
    documentPause = allowed ? "unavailable" : "denying";
    const grantedAt = Date.now(), expiresAt = grantedAt + META_CONSENT_TTL_MS;
    const record = { version: 1, purpose: "meta_advertising", allowed, grantedAt, expiresAt };
    const raw = JSON.stringify(record);
    let result: SaveResult = "unsaved";

    if (allowed) {
        const fence = readItem("sessionStorage", META_CONSENT_DENIAL_KEY);
        const previous = fence === undefined ? undefined : readItem("localStorage", META_CONSENT_KEY);
        // An identical stale grant must not make a no-op write look like renewal of blocked consent.
        if (previous !== undefined &&
            (previous !== raw || (!wasPaused && fence === null) || removeItem("localStorage", META_CONSENT_KEY)) &&
            writeItem("localStorage", META_CONSENT_KEY, raw) &&
            (fence === null || removeItem("sessionStorage", META_CONSENT_DENIAL_KEY)) &&
            readConsent(raw) === expiresAt) {
            documentPause = null;
            result = "saved";
        }
    } else if (writeItem("localStorage", META_CONSENT_KEY, raw)) {
        documentPause = "paused";
        result = "saved";
    }

    if (result !== "saved") {
        const removed = removeItem("localStorage", META_CONSENT_KEY);
        // If a grant reached shared storage but deletion fails, try replacing it with denial.
        const denied = allowed && !removed && writeItem("localStorage", META_CONSENT_KEY, JSON.stringify({ ...record, allowed: false }));
        const fenced = writeItem("sessionStorage", META_CONSENT_DENIAL_KEY, DENIAL_FENCE);
        // Deletion alone would resume the default on reload; only a verified denial protects it.
        documentPause = denied || fenced ? "paused" : "unavailable";
        if (!allowed && fenced) result = "protected";
    }

    window.dispatchEvent(new Event(CHOICE_EVENT));
    return result;
}

export function subscribeMetaConsent(listener: () => void): () => void {
    if (typeof window === "undefined") return () => {};
    const storageChanged = (event: StorageEvent) => {
        if (event.key === META_CONSENT_KEY || event.key === META_CONSENT_DENIAL_KEY || event.key === null) listener();
    };
    window.addEventListener(CHOICE_EVENT, listener);
    window.addEventListener("storage", storageChanged);
    return () => {
        window.removeEventListener(CHOICE_EVENT, listener);
        window.removeEventListener("storage", storageChanged);
    };
}
