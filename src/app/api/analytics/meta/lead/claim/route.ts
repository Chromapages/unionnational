import { readLeadJson } from "@/lib/intake/shared";
import { claimMetaContactReceipt } from "@/lib/analytics/server/meta-contact-lead";
import { claimIndependentLead } from "@/lib/analytics/server/independent-lead";
import { z } from "zod";

const bodySchema = z.strictObject({ receipt: z.string().max(284) });
const attemptSchema = z.strictObject({ attempt: z.uuidv4(), path: z.string().max(128) });
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
    if (request.headers.get("sec-fetch-site") !== "same-origin") return new Response(null, { status: 403, headers });
    const body = await readLeadJson(request);
    if (!body.ok) return new Response(null, { status: body.status, headers });
    const independent = attemptSchema.safeParse(body.value);
    if (independent.success) {
        const result = await claimIndependentLead(request, independent.data.attempt, independent.data.path);
        if (!result) return new Response(null, { status: 403, headers });
        if (result === "wait") return new Response(null, { status: 202, headers });
        return Response.json(result, { headers });
    }
    const parsed = bodySchema.safeParse(body.value);
    if (!parsed.success) return new Response(null, { status: 400, headers });
    const eventId = await claimMetaContactReceipt(request, parsed.data.receipt);
    return eventId ? Response.json({ eventId }, { headers }) : new Response(null, { status: 409, headers });
}
