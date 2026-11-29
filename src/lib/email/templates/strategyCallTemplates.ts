import { safeHref } from "@/lib/security/content-urls";

export type StrategyCallEmail = {
    subject: string;
    text: string;
    html: string;
};

export type ImmediateConsultationConfirmationEmailParams = {
    firstName: string;
    businessName: string;
    strategyCallDate: string;
    strategyCallTime: string;
    advisorName?: string;
    rescheduleLink: string;
};

export type PreCallChecklistEmailParams = {
    firstName: string;
    strategyCallTime: string;
    advisorName?: string;
    confirmCallUrl?: string;
};

export type AssessmentFollowUpEmailParams = {
    firstName: string;
    businessName: string;
    strategyCallBookingLink: string;
};

function escapeHtml(value: string): string {
    return value.replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function createEmail(
    subject: string,
    blocks: (string | string[])[],
    cta?: { label: string; href: string },
): StrategyCallEmail {
    if (/[\u0000-\u001f\u007f]/.test(subject)) {
        throw new TypeError("Email subjects must not contain control characters.");
    }

    const href = cta ? safeHref(cta.href) : null;
    if (cta && !href?.startsWith("https://")) {
        throw new TypeError("Email links must be absolute HTTPS URLs.");
    }

    const text = blocks.map((block) => typeof block === "string"
        ? block
        : block.map((item, index) => `${index + 1}. ${item}`).join("\n")
    ).join("\n\n");
    const html = blocks.map((block) => typeof block === "string"
        ? `<p>${escapeHtml(block).replace(/\n/g, "<br />")}</p>`
        : `<ol>${block.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>`
    ).join("\n");

    return {
        subject,
        text: cta ? `${text}\n\n${cta.label}: ${href}` : text,
        html: `<html lang="en"><body>${html}${cta && href ? `<p><a href="${escapeHtml(href)}">${escapeHtml(cta.label)}</a></p>` : ""}</body></html>`,
    };
}

export function getImmediateConsultationConfirmationEmail({
    firstName,
    businessName,
    strategyCallDate,
    strategyCallTime,
    advisorName,
    rescheduleLink,
}: ImmediateConsultationConfirmationEmailParams): StrategyCallEmail {
    const advisor = advisorName?.trim() || "the Union National Tax advisory team";

    return createEmail(`Confirmed: Your strategy call on ${strategyCallDate}`, [
        `${firstName},`,
        "Your strategy call is confirmed.",
        `${strategyCallDate} at ${strategyCallTime}`,
        `You'll be speaking with ${advisor} about ${businessName}, your current structure, and what you want the next year — and the next five — to look like financially. It is a working conversation, not a sales pitch: we start with your situation, and the recommendation comes after the review, not before it.`,
        "Next steps:",
        [
            "Your preparation checklist arrives a day before the call.",
            "Bring whatever documents you have; nothing is disqualifying if you don't have it all.",
            `If the time stops working, reschedule any time here: ${rescheduleLink}`,
        ],
        "We'll see you then.",
        "Union National Tax",
    ], { label: "Add to Calendar / Reschedule", href: rescheduleLink });
}

export function getPreCallChecklistEmail({
    firstName,
    strategyCallTime,
    advisorName,
    confirmCallUrl,
}: PreCallChecklistEmailParams): StrategyCallEmail {
    const advisor = advisorName?.trim() || "the Union National Tax advisory team";
    const signature = advisorName?.trim() || "The Union National Tax advisory team";

    return createEmail("6 documents that make your strategy call twice as useful", [
        `${firstName},`,
        `Tomorrow at ${strategyCallTime}, you and ${advisor} map your tax position. A short document list makes that hour genuinely count:`,
        [
            "Last two years of federal tax returns — personal, and business returns if you have them filed.",
            "Year-to-date profit and loss statement — from your bookkeeping software or CPA; a bank-statement summary works if that's what exists.",
            "Any IRS notice or letter you've received — all pages, including the ones that look routine.",
            "Payroll records, if owners or staff are already on payroll.",
            "Your business structure paperwork — your LLC or corporation formation documents.",
            "One sentence on your goal for the next 12 months. We will use it.",
        ],
        "Don't have everything? Come anyway. The review works with what you have, and gaps are themselves useful findings — they tell us where the structure needs attention first.",
        `${signature} will take it from there.`,
        "Union National Tax",
    ], confirmCallUrl === undefined ? undefined : { label: "Confirm Tomorrow's Call", href: confirmCallUrl });
}

export function getAssessmentFollowUpEmail({
    firstName,
    businessName,
    strategyCallBookingLink,
}: AssessmentFollowUpEmailParams): StrategyCallEmail {
    return createEmail("Your results are waiting — one conversation finishes the picture", [
        `${firstName},`,
        `You completed the Financial Health Assessment for ${businessName} — and your results are more useful with someone standing in front of them than you reading them alone.`,
        "That's not because the numbers are buried in jargon. It's because two owners can share a score for very different reasons: one is a structure question, one is a cash-flow question, and the fix is different every time.",
        "A strategy call is a working review of your specifics — your structure, your compensation, your filings — and a clear set of options at the end. No obligation to act on any of them.",
        "Book while the details are still fresh.",
        strategyCallBookingLink,
        "Union National Tax",
    ], { label: "Book Your Strategy Call", href: strategyCallBookingLink });
}
