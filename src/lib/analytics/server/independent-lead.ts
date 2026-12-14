import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import { z } from "zod";
import { logger } from "@/lib/observability/logger";
import { leadRequesterKey } from "@/lib/security/lead-ingress";
import { checkRateLimit } from "@/lib/security/rate-limiter";
import { getMetaClientConfig, getMetaContactLeadConfig } from "../meta-config";
import {
    META_ATTEMPT_HEADER, META_PATH_HEADER, META_FORM_COOKIE, META_FORM_GRANT_HEADER,
    META_LEAD_COOKIE, META_LEAD_GRANT_HEADER,
} from "../meta-lead-grant";
import { isPublicLeadPage } from "../meta-lead-pages";
import { isMetaContactPath } from "../meta-page-policy";
import { readMetaRequestGrant } from "./meta-request-grant";

const lifetime = 45;
// A present callback also tells the adapter not to issue a legacy receipt.
const suppressed = async () => undefined;

// Reconstruct the same private capability from current grants at both ends.
// Neither the transport nor the dataset is selected by the claim body.
function capability(request: Request, attempt: string, path: string) {
    if (request.method !== "POST" || request.signal.aborted ||
        request.headers.get("sec-fetch-site") !== "same-origin" ||
        !z.uuidv4().safeParse(attempt).success || !isPublicLeadPage(path)) return;
    const config = getMetaClientConfig();
    const contact = isMetaContactPath(path);
    if (!config?.independentLeads || (config.independentLeads === "contact" && !contact) ||
        request.headers.get("origin") !== config.origin) return;
    const lead = contact ? readMetaRequestGrant(request, META_LEAD_COOKIE, META_LEAD_GRANT_HEADER) : undefined;
    if (contact && !lead) return;
    const image = request.headers.has(META_FORM_GRANT_HEADER);
    const form = readMetaRequestGrant(request, META_FORM_COOKIE, META_FORM_GRANT_HEADER);
    if (image) {
        if (!config.publicFormLeads || !form) return;
    } else {
        if (!contact || request.headers.get("referer") !== config.origin + path) return;
        // Do not switch to the SDK if an expanded grant header disappears.
        if (config.publicFormLeads && request.headers.get("cookie")?.split(";")
            .some(part => part.trim().startsWith(META_FORM_COOKIE + "="))) return;
    }
    const settings = getMetaContactLeadConfig();
    if (!settings) return;
    const digest = (parts: string[]) => createHmac("sha256", Buffer.from(settings.signingKey, "hex"))
        .update(JSON.stringify(parts)).digest("hex");
    const key = "unt-independent:v1:" + digest([config.origin, config.pixelId, path, attempt, lead ?? "", form ?? ""]);
    const store = () => new Redis({
        url: settings.redisUrl, token: settings.redisToken, retry: false,
        signal: () => AbortSignal.any([request.signal, AbortSignal.timeout(750)]),
    });
    return { key, digest, store, image, pixelId: config.pixelId };
}

// No attempt header = legacy document. A malformed attempt never falls back.
export function independentAttempt(
    request: Request, expectedPath: string | readonly string[],
): ((reservation: string) => Promise<void>) | undefined {
    const attempt = request.headers.get(META_ATTEMPT_HEADER);
    if (attempt === null) return;
    const path = request.headers.get(META_PATH_HEADER);
    if (!path || !(typeof expectedPath === "string" ? expectedPath === path : expectedPath.includes(path))) return suppressed;
    const auth = capability(request, attempt, path);
    if (!auth) return suppressed;
    return async (reservation: string) => {
        const id = randomUUID();
        const expiry = Date.now() + lifetime * 1000;
        const binding = auth.digest([auth.key, reservation]);
        const signature = auth.digest([auth.key, binding, id, String(expiry)]);
        const saved = await auth.store().set(auth.key, [id, expiry, binding, signature].join("."), { nx: true, ex: lifetime });
        logger.info("Independent Lead", { outcome: saved === "OK" ? "authorized" : "suppressed" });
    };
}

export async function claimIndependentLead(request: Request, attempt: string, path: string) {
    const auth = capability(request, attempt, path);
    if (!auth) return null;
    try {
        // Five polls per attempt, isolated from form ingress quotas.
        const requester = leadRequesterKey(request);
        if (requester !== "anonymous" &&
            !(await checkRateLimit("meta-poll:" + requester, 100, 60_000)).success) return null;
        if (!(await checkRateLimit("meta-poll:global", 600, 60_000)).success) return null;
        const value = await auth.store().getdel<string>(auth.key);
        if (value === null) return "wait";
        const [id, expiry, binding, signature] = value.split(".");
        if (!z.uuid().safeParse(id).success || !(Number(expiry) > Date.now()) ||
            signature !== auth.digest([auth.key, binding, id, expiry]) ||
            capability(request, attempt, path)?.key !== auth.key) return null;
        logger.info("Independent Lead", { outcome: "claimed", route: auth.image ? "pixel" : "sdk" });
        return auth.image ? { pixelId: auth.pixelId } : { eventId: id };
    } catch {
        logger.warn("Independent Lead claim unavailable");
        return null;
    }
}
