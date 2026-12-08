import { readLeadJson } from "@/lib/intake/shared";
import { claimMetaContactReceipt } from "@/lib/analytics/server/meta-contact-lead";
import { z } from "zod";

const bodySchema = z.strictObject({ receipt: z.string().max(284) });
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
    if (request.headers.get("sec-fetch-site") !== "same-origin") return new Response(null, { status: 403, headers });
    const body = await readLeadJson(request);
    if (!body.ok) return new Response(null, { status: body.status, headers });
    const parsed = bodySchema.safeParse(body.value);
    if (!parsed.success) return new Response(null, { status: 400, headers });
    const eventId = await claimMetaContactReceipt(request, parsed.data.receipt);
    return eventId ? Response.json({ eventId }, { headers }) : new Response(null, { status: 409, headers });
}
