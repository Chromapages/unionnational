import { z } from "zod";
import { META_FORM_COOKIE, META_LEAD_COOKIE, META_EXPANSION_COOKIE, META_CONSENT_TTL_MS } from "./meta-lead-grant";

export const META_CONSENT_KEY = "unt-meta-consent";
export const META_CONSENT_DENIAL_KEY = "unt-meta-consent-denied";
export { META_CONSENT_TTL_MS };
const CHOICE_EVENT = "unt-meta-consent-choice";
const DENIAL_FENCE = "1";

const consentFields = {
    purpose: z.literal("meta_advertising"), allowed: z.boolean(),
    grantedAt: z.number().int().nonnegative(), expiresAt: z.number().int().nonnegative(),
};
const consentSchema = z.discriminatedUnion("version", [
    z.strictObject({ ...consentFields, version: z.literal(1) }),
    z.strictObject({ ...consentFields, version: z.union([z.literal(2), z.literal(3), z.literal(4)]), allowed: z.literal(true), grantId: z.uuid() }),
    z.strictObject({
        ...consentFields, version: z.literal(5), allowed: z.literal(true), grantId: z.uuid(),
        contactLead: z.strictObject({ id: z.uuid(), expiresAt: z.number().int().nonnegative() }).optional(),
    }),
    z.strictObject({
        ...consentFields, version: z.literal(6), allowed: z.literal(true), grantId: z.uuid(),
        publicForms: z.literal(true), expansion: z.boolean(),
        contactLead: z.strictObject({ id: z.uuid(), expiresAt: z.number().int().nonnegative() }).optional(),
    }),
]);

type ConsentStatus = "default" | "undecided" | "granted" | "denied" | "unavailable";
type SaveResult = "saved" | "protected" | "unsaved" | "forms-unsaved" | "lead-unsaved" | "expansion-unsaved";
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

function grantCookie(name: string, grant = "", maxAge = 0) {
    try {
        document.cookie = `${name}=${grant}; Max-Age=${maxAge}; Path=/; Secure; SameSite=Strict`;
        return document.cookie.split("; ").includes(`${name}=${grant}`);
    } catch {
        return false;
    }
}

function getGrant(purpose: "lead" | "expansion" | "forms"): string | null {
    if (getMetaConsentStatus() !== "granted") return null;
    const raw = readItem("localStorage", META_CONSENT_KEY);
    const record = raw && parseConsent(raw);
    if (!record || record.version === 1) return null;
    const lead = purpose === "lead" && (record.version === 5 || record.version === 6) ? record.contactLead : undefined;
    if (purpose === "lead" && record.version !== 4 && !lead) return null;
    if (purpose === "expansion" && record.version !== 5 && !(record.version === 6 && record.expansion)) return null;
    if (purpose === "forms" && record.version !== 6) return null;
    const name = purpose === "lead" ? META_LEAD_COOKIE : purpose === "forms" ? META_FORM_COOKIE : META_EXPANSION_COOKIE;
    if (lead && lead.expiresAt <= Date.now()) return null;
    const grant = `${lead?.id ?? record.grantId}.${lead?.expiresAt ?? record.expiresAt}`;
    try {
        return document.cookie.split("; ").includes(`${name}=${grant}`) ? grant : null;
    } catch {
        return null;
    }
}

export const getMetaLeadGrant = () => getGrant("lead");
export const getMetaExpansionGrant = () => getGrant("expansion");

export const getMetaFormGrant = () => getGrant("forms");

export function setMetaConsent(allowed: boolean, includesContactLead = false, includesExpansion = false, includesForms = false): SaveResult {
    if (typeof window === "undefined") return "unsaved";
    const wasPaused = documentPause !== null;
    const currentLeadGrant = allowed && includesContactLead && (includesExpansion || includesForms) ? getMetaLeadGrant() : null;
    documentPause = allowed ? "unavailable" : "denying";
    const grantedAt = Date.now(), expiresAt = grantedAt + META_CONSENT_TTL_MS;
    const record = { version: 1, purpose: "meta_advertising", allowed, grantedAt, expiresAt };
    const grantId = allowed && (includesContactLead || includesExpansion || includesForms) ? globalThis.crypto?.randomUUID?.() : undefined;
    const [leadId, leadExpiry] = currentLeadGrant?.split(".") ?? [];
    const contactLead = includesContactLead ? { id: leadId ?? grantId, expiresAt: leadExpiry ? Number(leadExpiry) : expiresAt } : undefined;
    const raw = JSON.stringify(grantId
        ? includesForms ? { ...record, version: 6, grantId, contactLead, publicForms: true, expansion: includesExpansion }
        : includesExpansion ? { ...record, version: 5, grantId, contactLead } : { ...record, version: 4, grantId }
        : record);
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

    const grant = grantId && result === "saved" ? `${grantId}.${expiresAt}` : "";
    const age = META_CONSENT_TTL_MS / 1_000;
    const leadSaved = contactLead?.id && grant
        ? grantCookie(META_LEAD_COOKIE, `${contactLead.id}.${contactLead.expiresAt}`, Math.ceil((contactLead.expiresAt - grantedAt) / 1_000))
        : grantCookie(META_LEAD_COOKIE);
    const expansionSaved = includesExpansion && grant ? grantCookie(META_EXPANSION_COOKIE, grant, age) : grantCookie(META_EXPANSION_COOKIE);
    const formsSaved = includesForms && grant ? grantCookie(META_FORM_COOKIE, grant, age) : grantCookie(META_FORM_COOKIE);
    if (result === "saved" && allowed) {
        if (includesForms && (!grant || !formsSaved)) result = "forms-unsaved";
        else if (includesContactLead && (!grant || !leadSaved)) result = "lead-unsaved";
        else if (includesExpansion && (!grant || !expansionSaved)) result = "expansion-unsaved";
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
