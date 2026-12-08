import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import { z } from "zod";
import { logger } from "@/lib/observability/logger";
import { getMetaContactLeadConfig } from "../meta-config";
import { META_CONSENT_TTL_MS, META_LEAD_COOKIE, META_LEAD_GRANT_HEADER } from "../meta-lead-grant";

type Config = NonNullable<ReturnType<typeof getMetaContactLeadConfig>>;
const contactPath = z.enum(["/en/contact", "/es/contact"]);
const receiptSchema = z.strictObject({ id: z.uuid(), path: contactPath, expiresAt: z.number().int() });
const receiptLifetime = 45_000;

function matchesContact(request: Request, path: z.infer<typeof contactPath>, { meta }: Config) {
    return meta.approvedPageKeys.includes(path) &&
        request.headers.get("sec-fetch-site") === "same-origin" &&
        request.headers.get("origin") === meta.origin &&
        request.headers.get("referer") === meta.origin + path;
}

function getGrant(request: Request) {
    const grant = request.headers.get(META_LEAD_GRANT_HEADER);
    if (!grant || !/^[\da-f-]{36}\.\d{13}$/.test(grant)) return;
    const [id, expiry] = grant.split(".");
    const remaining = Number(expiry) - Date.now();
    if (!z.uuid().safeParse(id).success || remaining <= 0 || remaining > META_CONSENT_TTL_MS) return;
    const cookies = request.headers.get("cookie")?.split(";").map(value => value.trim()) ?? [];
    const matches = cookies.filter(value => value.startsWith(`${META_LEAD_COOKIE}=`));
    if (matches.length === 1 && matches[0] === `${META_LEAD_COOKIE}=${grant}`) return grant;
}

function sign(receipt: string, grant: string, { meta, signingKey }: Config) {
    return createHmac("sha256", Buffer.from(signingKey, "hex"))
        .update(JSON.stringify(["unt-contact-sdk:v4", meta.origin, meta.pixelId, grant, receipt]))
        .digest();
}

export function issueMetaContactReceipt(request: Request, locale: FormDataEntryValue | null) {
    const config = getMetaContactLeadConfig();
    if (!config || request.signal.aborted) return;
    const path = contactPath.safeParse(`/${locale}/contact`);
    if (!path.success || !matchesContact(request, path.data, config)) return;
    const grant = getGrant(request);
    if (!grant) return;
    const receipt = Buffer.from(JSON.stringify({ id: randomUUID(), path: path.data, expiresAt: Date.now() + receiptLifetime })).toString("base64url");
    return `${receipt}.${sign(receipt, grant, config).toString("base64url")}`;
}

function verifyReceipt(receipt: string, grant: string, config: Config) {
    if (!/^[\w-]{1,240}\.[\w-]{43}$/.test(receipt)) return;
    const [encoded, signature] = receipt.split(".");
    const supplied = Buffer.from(signature, "base64url");
    if (supplied.length !== 32 || !timingSafeEqual(supplied, sign(encoded, grant, config))) return;
    try {
        return receiptSchema.parse(JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")));
    } catch {
        return;
    }
}

function fresh(expiresAt: number) {
    const remaining = expiresAt - Date.now();
    return remaining > 0 && remaining <= receiptLifetime;
}

export async function claimMetaContactReceipt(request: Request, receipt: string): Promise<string | null> {
    const config = getMetaContactLeadConfig();
    if (!config || request.signal.aborted) return null;
    const grant = getGrant(request);
    if (!grant) return null;
    const event = verifyReceipt(receipt, grant, config);
    if (!event || !fresh(event.expiresAt) || !matchesContact(request, event.path, config)) return null;

    try {
        const redis = new Redis({
            url: config.redisUrl, token: config.redisToken, retry: false,
            signal: () => AbortSignal.any([request.signal, AbortSignal.timeout(1_500)]),
        });
        const claimed = await redis.set(`unt-contact-sdk:v4:${config.meta.pixelId}:${event.id}`, 1, { nx: true, ex: 120 });
        return claimed === "OK" && !request.signal.aborted && fresh(event.expiresAt) && getGrant(request) === grant ? event.id : null;
    } catch {
        logger.warn("Meta Contact Lead claim unavailable");
        return null;
    }
}
