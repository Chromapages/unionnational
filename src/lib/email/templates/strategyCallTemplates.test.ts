import { describe, expect, it } from "vitest";
import { getAssessmentFollowUpEmail, getImmediateConsultationConfirmationEmail, getPreCallChecklistEmail } from "./strategyCallTemplates";
const confirmation = { firstName: "Taylor", businessName: "Fixture LLC", strategyCallDate: "December 10", strategyCallTime: "10 AM",
    rescheduleLink: "https://example.test/reschedule?a=1&b=2" };
describe("strategy call email rendering", () => {
    it("escapes names and businesses in HTML while preserving readable text", () => {
        const name = `<img src=x onerror="alert('x')"> & Co`;
        const result = getImmediateConsultationConfirmationEmail({ ...confirmation, firstName: name, businessName: name, advisorName: "  Alex  " });
        expect(result.subject).toBe("Confirmed: Your strategy call on December 10");
        expect(result.text).toContain(name);
        expect(result.text).toContain("with Alex about");
        expect(result.html).not.toContain("<img");
        expect(result.html).toContain("&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt; &amp; Co");
        expect(result.html).toContain('href="https://example.test/reschedule?a=1&amp;b=2"');
        expect(result.text).toContain("1. Your preparation checklist");
    });
    it.each([undefined, "", "  "])("uses the team signature for an absent advisor: %s", advisorName => {
        expect(getImmediateConsultationConfirmationEmail({ ...confirmation, advisorName }).text).toContain("the Union National Tax advisory team");
        const checklist = getPreCallChecklistEmail({ firstName: "Taylor\nOwner", strategyCallTime: "10 AM", advisorName });
        expect(checklist.html).toContain("Taylor<br />Owner");
        expect(checklist.html).not.toContain("<a ");
        expect(checklist.text).toContain("6. One sentence on your goal");
        expect(checklist.text).toContain("The Union National Tax advisory team will take it from there.");
    });
    it("includes the named advisor and optional confirmation destination", () => {
        const email = getPreCallChecklistEmail({ firstName: "Taylor", strategyCallTime: "10 AM", advisorName: " Alex ", confirmCallUrl: "https://example.test/confirm" });
        expect(email.text).toContain("you and Alex");
        expect(email.text).toContain("Alex will take it from there.");
        expect(email.html).toContain('href="https://example.test/confirm"');
    });
    it("renders a follow-up with an HTTPS booking link", () => {
        const email = getAssessmentFollowUpEmail({ firstName: "Taylor", businessName: "A & B", strategyCallBookingLink: "https://example.test/book" });
        expect(email.html).toContain("A &amp; B");
        expect(email.text).toContain("Book Your Strategy Call: https://example.test/book");
    });
    it.each(["javascript:alert(1)", "http://example.test", "/book", "", "mailto:a@example.test"])("rejects unsafe or non-HTTPS destinations: %s", link => {
        expect(() => getImmediateConsultationConfirmationEmail({ ...confirmation, rescheduleLink: link })).toThrow("absolute HTTPS");
        expect(() => getPreCallChecklistEmail({ firstName: "Taylor", strategyCallTime: "10 AM", confirmCallUrl: link })).toThrow("absolute HTTPS");
        expect(() => getAssessmentFollowUpEmail({ firstName: "Taylor", businessName: "Fixture", strategyCallBookingLink: link })).toThrow("absolute HTTPS");
    });
    it.each(["Tomorrow\r\nBcc: injected@example.test", "Tomorrow\u0000", "Tomorrow\u007f"])("rejects email subject control characters", strategyCallDate => {
        expect(() => getImmediateConsultationConfirmationEmail({ ...confirmation, strategyCallDate })).toThrow("control characters");
    });
});
