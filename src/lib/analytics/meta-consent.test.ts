import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as metaConsent from "./meta-consent";

const { META_CONSENT_KEY, META_CONSENT_DENIAL_KEY, META_CONSENT_TTL_MS } = metaConsent;
let consent = metaConsent;

async function reloadConsent() {
    vi.resetModules();
    return import("./meta-consent");
}

function grantRecord() {
    return {
        version: 1, purpose: "meta_advertising", allowed: true,
        grantedAt: Date.now(), expiresAt: Date.now() + META_CONSENT_TTL_MS,
    };
}

beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T12:00:00Z"));
    localStorage.clear();
    sessionStorage.clear();
    consent = await reloadConsent();
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("independent Meta consent", () => {
    it("requires a new grant for public forms and does not silently add book tracking", () => {
        const cookies = new Map<string, string>();
        vi.spyOn(document, "cookie", "get").mockImplementation(() => [...cookies.values()].join("; "));
        vi.spyOn(document, "cookie", "set").mockImplementation(value => {
            const pair = value.split(";")[0];
            cookies.set(pair.split("=")[0], pair);
        });
        for (const expansion of [false, true]) {
            expect(consent.setMetaConsent(true, true, expansion)).toBe("saved");
            expect(consent.getMetaFormGrant()).toBeNull();
        }
        const oldContact = consent.getMetaLeadGrant();
        expect(consent.setMetaConsent(true, true, false, true)).toBe("saved");
        expect(consent.getMetaFormGrant()).toBeTruthy();
        expect(consent.getMetaLeadGrant()).toBe(oldContact);
        expect(consent.getMetaExpansionGrant()).toBeNull();
        consent.setMetaConsent(false);
        expect(consent.getMetaFormGrant()).toBeNull();
    });
    it("has no choice on the server", () => {
        vi.stubGlobal("window", undefined);
        expect(consent.getMetaConsentStatus()).toBe("undecided");
        expect(consent.getMetaConsentExpiry()).toBeNull();
        expect(consent.setMetaConsent(true)).toBe("unsaved");
    });

    it("enables a fresh browser without writing a consent grant", () => {
        expect(consent.getMetaConsentStatus()).toBe("default");
        expect(consent.canUseMetaTracking()).toBe(true);
        expect(consent.getMetaConsentExpiry()).toBeNull();
        expect(localStorage.getItem(META_CONSENT_KEY)).toBeNull();
        expect(sessionStorage.getItem(META_CONSENT_DENIAL_KEY)).toBeNull();
    });

    it.each(["localStorage", "sessionStorage"] as const)("keeps the default off when %s cannot be read", (store) => {
        vi.spyOn(window, store, "get").mockImplementation(() => { throw new Error("storage blocked"); });
        expect(consent.getMetaConsentStatus()).toBe("unavailable");
        expect(consent.canUseMetaTracking()).toBe(false);
    });

    it("preserves an old saved opt-out on a new document and only resumes on explicit enable", async () => {
        localStorage.setItem(META_CONSENT_KEY, JSON.stringify({ ...grantRecord(), allowed: false }));
        vi.advanceTimersByTime(META_CONSENT_TTL_MS + 1);
        consent = await reloadConsent();
        expect(consent.getMetaConsentStatus()).toBe("denied");
        expect(consent.canUseMetaTracking()).toBe(false);
        expect(consent.setMetaConsent(true)).toBe("saved");
        expect(consent.canUseMetaTracking()).toBe(true);
    });

    it("neither migrates nor changes GA4 or legacy chat consent", () => {
        const ga4 = JSON.stringify({ ...grantRecord(), purpose: "ga4_analytics" });
        const chat = JSON.stringify({ version: 1, allowed: true, expiresAt: grantRecord().expiresAt });
        localStorage.setItem("unt-ga4-consent", ga4);
        localStorage.setItem("unt-optional-tracking", chat);
        expect(consent.getMetaConsentStatus()).toBe("default");
        expect(consent.getMetaConsentExpiry()).toBeNull();
        expect(consent.setMetaConsent(true)).toBe("saved");
        expect(JSON.parse(localStorage.getItem("unt-meta-consent")!)).toEqual(grantRecord());
        expect(consent.setMetaConsent(false)).toBe("saved");
        expect(localStorage.getItem("unt-ga4-consent")).toBe(ga4);
        expect(localStorage.getItem("unt-optional-tracking")).toBe(chat);
    });

    it.each([true, false])("expires grants but preserves denials at 180 days (allowed=%s)", (allowed) => {
        const expiry = Date.now() + 180 * 24 * 60 * 60 * 1000;
        expect(consent.setMetaConsent(allowed)).toBe("saved");
        vi.setSystemTime(expiry - 1);
        expect(consent.getMetaConsentStatus()).toBe(allowed ? "granted" : "denied");
        expect(consent.getMetaConsentExpiry()).toBe(allowed ? expiry : null);
        vi.setSystemTime(expiry);
        expect(consent.getMetaConsentStatus()).toBe(allowed ? "undecided" : "denied");
        expect(consent.getMetaConsentExpiry()).toBeNull();
    });

    it("does not recognize malformed, extra, fractional, expired, future, or overlong records", () => {
        const valid = grantRecord();
        for (const raw of ["{malformed", ...[
            null, { ...valid, version: 2 }, { ...valid, purpose: "ga4_analytics" },
            { ...valid, visitor: "extra" }, { ...valid, allowed: "true" },
            { ...valid, grantedAt: valid.grantedAt - 0.5 }, { ...valid, expiresAt: valid.expiresAt - 0.5 },
            { ...valid, grantedAt: valid.grantedAt + 1 }, { ...valid, expiresAt: valid.expiresAt + 1 },
            { ...valid, expiresAt: valid.grantedAt },
        ].map((record) => JSON.stringify(record))]) {
            localStorage.setItem(META_CONSENT_KEY, raw);
            expect(consent.getMetaConsentStatus()).toBe("undecided");
            expect(consent.canUseMetaTracking()).toBe(false);
            expect(consent.getMetaConsentExpiry()).toBeNull();
        }
    });

    it.each(["localStorage", "sessionStorage"] as const)("cannot use a grant when %s is blocked", (store) => {
        expect(consent.setMetaConsent(true)).toBe("saved");
        vi.spyOn(window, store, "get").mockImplementation(() => { throw new Error("storage blocked"); });
        expect(consent.getMetaConsentStatus()).toBe("unavailable");
        expect(consent.getMetaConsentExpiry()).toBeNull();
    });

    it("blocks the current document before touching denial storage", () => {
        expect(consent.setMetaConsent(true)).toBe("saved");
        const set = Storage.prototype.setItem;
        const duringWrite: string[] = [];
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
            if (this === localStorage && key === META_CONSENT_KEY) duringWrite.push(consent.getMetaConsentStatus());
            set.call(this, key, value);
        });
        expect(consent.setMetaConsent(false)).toBe("saved");
        expect(duringWrite).toEqual(["denied"]);
        expect(consent.getMetaConsentStatus()).toBe("denied");
        expect(consent.getMetaConsentExpiry()).toBeNull();
    });

    it("reports failed withdrawal when deletion succeeds but neither store can persist denial", async () => {
        expect(consent.setMetaConsent(true)).toBe("saved");
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("no writes"); });
        expect(consent.setMetaConsent(false)).toBe("unsaved");
        expect(consent.getMetaConsentStatus()).toBe("unavailable");
        expect(consent.canUseMetaTracking()).toBe(false);
        expect(localStorage.getItem(META_CONSENT_KEY)).toBeNull();
        expect((await reloadConsent()).getMetaConsentStatus()).toBe("default");
    });

    it("requires local write and removal readback, and uses the verified session fence instead", async () => {
        expect(consent.setMetaConsent(true)).toBe("saved");
        const get = Storage.prototype.getItem;
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key) {
            if (this === localStorage && key === META_CONSENT_KEY) throw new Error("cannot verify local changes");
            return get.call(this, key);
        });
        expect(consent.setMetaConsent(false)).toBe("protected");
        expect(consent.getMetaConsentStatus()).toBe("denied");
        expect((await reloadConsent()).getMetaConsentStatus()).toBe("denied");
    });

    it("keeps a stale local grant fenced across reload and clears it only on verified renewal", async () => {
        expect(consent.setMetaConsent(true)).toBe("saved");
        const set = Storage.prototype.setItem;
        const remove = Storage.prototype.removeItem;
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
            if (this !== localStorage) set.call(this, key, value);
        });
        vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (this: Storage, key) {
            if (this !== localStorage) remove.call(this, key);
        });
        expect(consent.setMetaConsent(false)).toBe("protected");
        expect(localStorage.getItem(META_CONSENT_KEY)).toBe(JSON.stringify(grantRecord()));
        consent = await reloadConsent();
        expect(consent.getMetaConsentStatus()).toBe("denied");
        expect(consent.setMetaConsent(true)).toBe("unsaved");
        expect(sessionStorage.getItem(META_CONSENT_DENIAL_KEY)).toBe("1");
        expect(consent.getMetaConsentExpiry()).toBeNull();
        vi.restoreAllMocks();
        vi.advanceTimersByTime(1000);
        expect(consent.setMetaConsent(true)).toBe("saved");
        expect(sessionStorage.getItem(META_CONSENT_DENIAL_KEY)).toBeNull();
        expect(consent.getMetaConsentExpiry()).toBe(grantRecord().expiresAt);
        expect((await reloadConsent()).getMetaConsentStatus()).toBe("granted");
    });

    it("reports unavailable when neither fallback can be verified", () => {
        expect(consent.setMetaConsent(true)).toBe("saved");
        const set = Storage.prototype.setItem;
        const get = Storage.prototype.getItem;
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
            if (this === sessionStorage) set.call(this, key, value);
        });
        vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {});
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key) {
            if (this === sessionStorage && key === META_CONSENT_DENIAL_KEY) throw new Error("cannot verify fence");
            return get.call(this, key);
        });
        expect(consent.setMetaConsent(false)).toBe("unsaved");
        expect(consent.getMetaConsentStatus()).toBe("unavailable");
        expect(consent.getMetaConsentExpiry()).toBeNull();
        expect(localStorage.getItem(META_CONSENT_KEY)).toBe(JSON.stringify(grantRecord()));
    });

    it("does not persist a grant when the prior fence cannot be read or written", async () => {
        const get = Storage.prototype.getItem;
        const set = Storage.prototype.setItem;
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key) {
            if (this === sessionStorage) throw new Error("fence unreadable");
            return get.call(this, key);
        });
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
            if (this === sessionStorage) throw new Error("fence unwritable");
            set.call(this, key, value);
        });
        vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("no removal"); });
        expect(consent.setMetaConsent(true)).toBe("unsaved");
        expect(consent.getMetaConsentExpiry()).toBeNull();
        vi.restoreAllMocks();
        expect((await reloadConsent()).getMetaConsentStatus()).not.toBe("granted");
    });

    it("rolls back a written grant if fence clearing becomes unverifiable and removal fails", async () => {
        sessionStorage.setItem(META_CONSENT_DENIAL_KEY, "1");
        const get = Storage.prototype.getItem;
        const remove = Storage.prototype.removeItem;
        const set = Storage.prototype.setItem;
        let fenceRemoved = false;
        vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (this: Storage, key) {
            if (this === localStorage) return;
            remove.call(this, key);
            fenceRemoved = true;
        });
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key) {
            if (this === sessionStorage && fenceRemoved) throw new Error("fence unreadable after clearing");
            return get.call(this, key);
        });
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
            if (this === sessionStorage && fenceRemoved) throw new Error("fence could not be restored");
            set.call(this, key, value);
        });
        expect(consent.setMetaConsent(true)).toBe("unsaved");
        expect(consent.getMetaConsentExpiry()).toBeNull();
        vi.restoreAllMocks();
        expect((await reloadConsent()).getMetaConsentStatus()).toBe("denied");
    });

    it("does not let another tab revive a locally withdrawn choice", () => {
        expect(consent.setMetaConsent(false)).toBe("saved");
        vi.advanceTimersByTime(1);
        localStorage.setItem(META_CONSENT_KEY, JSON.stringify(grantRecord()));
        const listener = vi.fn(() => consent.getMetaConsentStatus());
        const stop = consent.subscribeMetaConsent(listener);
        try {
            window.dispatchEvent(new StorageEvent("storage", { key: META_CONSENT_KEY }));
            expect(listener).toHaveLastReturnedWith("unavailable");
            expect(consent.getMetaConsentExpiry()).toBeNull();
            expect(consent.setMetaConsent(true)).toBe("saved");
            expect(listener).toHaveLastReturnedWith("granted");
        } finally { stop(); }
    });

    it("reports same-document and relevant cross-tab changes, then unsubscribes", () => {
        const listener = vi.fn(() => consent.getMetaConsentStatus());
        const stop = consent.subscribeMetaConsent(listener);
        try {
            expect(consent.setMetaConsent(true)).toBe("saved");
            expect(listener).toHaveLastReturnedWith("granted");
            window.dispatchEvent(new StorageEvent("storage", { key: "unt-ga4-consent" }));
            window.dispatchEvent(new StorageEvent("storage", { key: "unt-optional-tracking" }));
            expect(listener).toHaveBeenCalledTimes(1);
            localStorage.setItem(META_CONSENT_KEY, JSON.stringify({ ...grantRecord(), allowed: false }));
            window.dispatchEvent(new StorageEvent("storage", { key: META_CONSENT_KEY }));
            expect(listener).toHaveLastReturnedWith("denied");
            localStorage.clear();
            window.dispatchEvent(new StorageEvent("storage", { key: null }));
            expect(listener).toHaveLastReturnedWith("default");
            sessionStorage.setItem(META_CONSENT_DENIAL_KEY, "1");
            window.dispatchEvent(new StorageEvent("storage", { key: META_CONSENT_DENIAL_KEY }));
            expect(listener).toHaveLastReturnedWith("denied");
        } finally { stop(); }
        consent.setMetaConsent(false);
        window.dispatchEvent(new StorageEvent("storage", { key: META_CONSENT_KEY }));
        expect(listener).toHaveBeenCalledTimes(4);
    });
});
