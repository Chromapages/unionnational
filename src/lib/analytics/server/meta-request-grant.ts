import "server-only";
import { z } from "zod";
import { META_CONSENT_TTL_MS } from "../meta-lead-grant";

export function readMetaRequestGrant(request: Request, cookie: string, header: string) {
    const grant = request.headers.get(header);
    if (!grant || !/^[\da-f-]{36}\.\d{13}$/.test(grant)) return;
    const [id, expiry] = grant.split(".");
    const remaining = Number(expiry) - Date.now();
    if (!z.uuid().safeParse(id).success || remaining <= 0 || remaining > META_CONSENT_TTL_MS) return;
    const cookies = request.headers.get("cookie")?.split(";").map(value => value.trim()) ?? [];
    const matches = cookies.filter(value => value.startsWith(`${cookie}=`));
    if (matches.length === 1 && matches[0] === `${cookie}=${grant}`) return grant;
}
