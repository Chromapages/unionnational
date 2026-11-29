import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MultiStepContactForm } from "./MultiStepContactForm";
import { submitContactForm } from "@/app/[locale]/contact/actions";
import { DEFAULT_GHL_CALENDAR_URL } from "@/lib/booking";

const translationLocale = vi.hoisted(() => ({ industry: "en" as "en" | "es" }));
vi.mock("next-intl", async (importOriginal) => {
    const { createTranslator } = await importOriginal<typeof import("next-intl")>();
    const { default: messages } = await import("@/messages/en.json");
    const { default: spanishMessages } = await import("@/messages/es.json");
    return {
    useLocale: () => "es",
    useTranslations: (namespace: string) => namespace === "IndustryContact" ? createTranslator({ locale: translationLocale.industry, messages: translationLocale.industry === "es" ? spanishMessages : messages, namespace: "IndustryContact" }) : Object.assign((key: string) => ({
        "step1.fallbackTitle": "Choose your goal",
        "step1.continueButton": "Continue",
        "step1.errorMessage": "Choose a goal",
        "step1.goals.taxReduction": "Tax reduction",
        "progressLabel": "Consultation request progress",
        "progressGoal": "Step 1 of 2 · Goal",
        "progressDetails": "Step 2 of 2 · Details",
        "changeGoal": "Change goal",
        "step1.goals.auditDefense": "Audit defense",
        "step1.goals.restructure": "Restructure",
        "step1.goals.partnership": "Partnership",
        "validation.nameTooLong": "Use 100 characters or fewer.",
        "validation.emailTooLong": "Use an email address with 254 characters or fewer.",
        "step2.title": "Your details",
        "step2.submitButton": "Submit",
        "step2.retryButton": "Retry this request",
        "step2.sending": "Sending…",
        "step2.labels.firstName": "First name",
        "step2.labels.lastName": "Last name",
        "step2.labels.email": "Email",
        "step2.labels.phone": "Phone",
        "step2.labels.message": "Message",
        "messageWarning": messages.ContactPage.MultiStepForm.messageWarning,
        "validation.firstNameRequired": "First name required",
        "validation.lastNameRequired": "Last name required",
        "validation.emailInvalid": "Valid email required",
        "validation.privacyRequired": "Privacy agreement required",
    } as Record<string, string>)[key] || key, { rich: () => "I agree to the privacy policy" }),
    };
});
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) => <a href={href} className={className}>{children}</a> }));
vi.mock("@/app/[locale]/contact/actions", () => ({ submitContactForm: vi.fn() }));
vi.mock("@/components/seo/MetaPixel", () => ({ trackMetaEvent: vi.fn() }));

describe("MultiStepContactForm", () => {
    beforeEach(() => vi.mocked(submitContactForm).mockReset());
    afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

    it("opens the calendar only after acknowledgment and keeps the receipt after skipping and remounting", async () => {
        const user = userEvent.setup();
        const send = vi.fn().mockResolvedValueOnce(Response.json({ acknowledged: false })).mockResolvedValueOnce(Response.json({ acknowledged: true }));
        vi.stubGlobal("fetch", send);
        const view = render(<MultiStepContactForm calendarUrl={`${DEFAULT_GHL_CALENDAR_URL}?email=not-for-widget@example.test#private`} />);
        try {
            await user.click(screen.getByRole("radio", { name: /Tax reduction/ }));
            await user.click(screen.getByRole("button", { name: "Continue" }));
            await user.type(screen.getByRole("textbox", { name: "First name" }), "Alex");
            await user.type(screen.getByRole("textbox", { name: "Last name" }), "Rivera");
            await user.type(screen.getByRole("textbox", { name: "Email" }), "alex@example.test");
            await user.click(screen.getByRole("checkbox", { name: /privacy policy/i }));
            await user.click(screen.getByRole("button", { name: "Submit" }));
            expect(await screen.findByRole("alert")).toHaveTextContent("errorMessage");
            expect(screen.queryByTitle("iframeTitle")).toBeNull();
            expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("alex@example.test");

            await user.click(screen.getByRole("button", { name: "Submit" }));
            await screen.findByRole("heading", { name: "schedule.title" });
            expect(screen.queryByRole("list", { name: "Consultation request progress" })).not.toBeInTheDocument();
            expect(screen.getByRole("heading", { name: "schedule.title" })).toHaveFocus();
            expect(screen.getByTitle("iframeTitle")).toHaveAttribute("src", DEFAULT_GHL_CALENDAR_URL);
            const calls = send.mock.calls;
            expect(JSON.parse(calls[1][1].body)).toEqual(JSON.parse(calls[0][1].body));
            await user.click(screen.getByRole("button", { name: "schedule.later" }));
            expect(screen.queryByRole("list", { name: "Consultation request progress" })).not.toBeInTheDocument();
            view.unmount();
            render(<MultiStepContactForm />);
            expect(await screen.findByRole("heading", { name: "success.title" })).toBeInTheDocument();
            expect(screen.queryByRole("list", { name: "Consultation request progress" })).not.toBeInTheDocument();
            expect(screen.queryByTitle("iframeTitle")).toBeNull();
            expect(send).toHaveBeenCalledTimes(2);
        } finally {
            sessionStorage.removeItem("unt-contact-receipt:v1");
        }
    });

    it("keeps optional scheduling available when storage is blocked and creates a new identity only on Start a new request", async () => {
        const user = userEvent.setup();
        const send = vi.fn(async (_url: string, request: RequestInit) => {
            expect(JSON.parse(String(request.body)).email).toBe("alex@example.test");
            return Response.json({ acknowledged: true });
        });
        vi.stubGlobal("fetch", send);
        const blocked = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Synthetic storage restriction", "SecurityError"); });
        try {
            render(<MultiStepContactForm />);
            async function sendNewInquiry() {
                await user.click(screen.getByRole("radio", { name: /Tax reduction/ }));
                await user.click(screen.getByRole("button", { name: "Continue" }));
                await user.type(screen.getByRole("textbox", { name: "First name" }), "Á");
                await user.type(screen.getByRole("textbox", { name: "Last name" }), "B");
                await user.type(screen.getByRole("textbox", { name: "Email" }), "alex@example.test");
                await user.click(screen.getByRole("checkbox"));
                await user.click(screen.getByRole("button", { name: "Submit" }));
                await screen.findByRole("heading", { name: "schedule.title" });
            }
            await sendNewInquiry();
            await user.click(screen.getByRole("button", { name: "schedule.later" }));
            await user.click(screen.getByRole("button", { name: "schedule.reopen" }));
            await screen.findByRole("heading", { name: "schedule.title" });
            expect(send).toHaveBeenCalledOnce();
            await user.click(screen.getByRole("button", { name: "schedule.later" }));
            await user.click(screen.getByRole("button", { name: "schedule.another" }));
            expect(screen.getByRole("radio", { name: /Tax reduction/ })).not.toBeChecked();
            await sendNewInquiry();
            expect(send).toHaveBeenCalledTimes(2);
            const ids = send.mock.calls.map(([, request]) => JSON.parse(String(request.body)).submissionId);
            expect(ids).toEqual([expect.any(String), expect.any(String)]);
            expect(ids[0]).not.toBe(ids[1]);
            expect(sessionStorage.getItem("unt-contact-receipt:v1")).toBeNull();
        } finally {
            blocked.mockRestore();
        }
    });
    it("focuses step headings and associates validation messages with fields", async () => {
        const user = userEvent.setup();
        render(<MultiStepContactForm />);
        await user.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByRole("radio", { name: /Tax reduction/ })).toHaveFocus();
        expect(screen.getByRole("radiogroup")).toHaveAttribute("aria-describedby", "consultation-goal-error");
        await user.click(screen.getByRole("radio", { name: /Tax reduction/ }));
        await user.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByRole("heading", { name: "Your details" })).toHaveFocus();
        const message = screen.getByRole("textbox", { name: "Message" });
        expect(message).toHaveAccessibleDescription(/Do not include Social Security numbers.*tax documents/);
        expect(screen.getByText(/Do not include Social Security numbers/)).toBeVisible();
        expect(screen.getByText(/Do not include Social Security numbers/).compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        fireEvent.change(message, { target: { value: "x".repeat(2_001) } });
        fireEvent.blur(message);
        await waitFor(() => expect(message).toHaveAttribute("aria-describedby", "message-warning message-error"));
        await user.click(screen.getByRole("button", { name: "Submit" }));
        const firstName = screen.getByRole("textbox", { name: "First name" });
        expect(firstName).toHaveAttribute("aria-invalid", "true");
        expect(firstName).toHaveAttribute("aria-describedby", "firstName-error");
        expect(screen.getByText("First name required")).toHaveAttribute("id", "firstName-error");
        expect(firstName).toBeRequired();
        expect(firstName).toHaveFocus();
    });

    it("forwards the selected locale with the complete contact form", async () => {
        const user = userEvent.setup();
        const send = vi.fn().mockResolvedValueOnce(Response.json({ acknowledged: false }, { status: 400 }));
        vi.stubGlobal("fetch", send);
        render(<MultiStepContactForm />);
        await user.click(screen.getByRole("radio", { name: /Tax reduction/ }));
        await user.click(screen.getByRole("button", { name: "Continue" }));
        await user.type(screen.getByRole("textbox", { name: "First name" }), "É");
        await user.type(screen.getByRole("textbox", { name: "Last name" }), "A");
        await user.type(screen.getByRole("textbox", { name: "Email" }), "alex@example.com");
        await user.click(screen.getByRole("checkbox", { name: /privacy policy/i }));
        await user.click(screen.getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(send).toHaveBeenCalled());
        expect(JSON.parse(send.mock.lastCall?.[1].body)).toMatchObject({ firstName: "É", lastName: "A", phone: "", message: "", locale: "es", submissionId: expect.any(String) });
    });

    it("keeps changed answers after an ordinary rejection, then stops a conflicting identity without minting another", async () => {
        const user = userEvent.setup();
        const send = vi.fn()
            .mockResolvedValueOnce(Response.json({ acknowledged: false }, { status: 400 }))
            .mockResolvedValueOnce(Response.json({ acknowledged: false }, { status: 409 }));
        vi.stubGlobal("fetch", send);
        render(<MultiStepContactForm />);
        await user.click(screen.getByRole("radio", { name: /Tax reduction/ }));
        await user.click(screen.getByRole("button", { name: "Continue" }));
        await user.type(screen.getByRole("textbox", { name: "First name" }), "Alex");
        await user.type(screen.getByRole("textbox", { name: "Last name" }), "Rivera");
        await user.type(screen.getByRole("textbox", { name: "Email" }), "synthetic@example.test");
        await user.click(screen.getByRole("checkbox"));
        await user.click(screen.getByRole("button", { name: "Submit" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("errorMessage");
        const message = screen.getByRole("textbox", { name: "Message" });
        expect(message).toBeEnabled();
        await user.type(message, "Changed answer retained for office review");
        await user.click(screen.getByRole("button", { name: "Change goal" }));
        await user.click(screen.getByRole("radio", { name: /Audit defense/ }));
        await user.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("Changed answer retained for office review");
        expect(screen.getByRole("checkbox")).toBeChecked();
        await user.click(screen.getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("conflictMessage"));
        expect(screen.getByRole("alert")).toHaveFocus();
        expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("Changed answer retained for office review");
        expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
        expect(JSON.parse(send.mock.calls[1][1].body)).toMatchObject({
            submissionId: JSON.parse(send.mock.calls[0][1].body).submissionId,
            goal: "audit-defense",
            message: "Changed answer retained for office review",
        });
        fireEvent.submit(screen.getByRole("button", { name: "Submit" }).closest("form")!);
        expect(send).toHaveBeenCalledTimes(2);
        expect(screen.queryByTitle("iframeTitle")).toBeNull();
    });

    it("bounds a pending reply, announces recovery, and retries the exact unanswered request", async () => {
        const user = userEvent.setup();
        const send = vi.fn()
            .mockImplementationOnce((_url, options: RequestInit) => {
                const pending = Promise.withResolvers<Response>();
                options.signal?.addEventListener("abort", () => pending.reject(options.signal?.reason), { once: true });
                return pending.promise;
            })
            .mockResolvedValueOnce(Response.json({ acknowledged: true }));
        vi.stubGlobal("fetch", send);
        render(<MultiStepContactForm />);
        await user.click(screen.getByRole("radio", { name: /Tax reduction/ }));
        await user.click(screen.getByRole("button", { name: "Continue" }));
        await user.type(screen.getByRole("textbox", { name: "First name" }), "Alex");
        await user.type(screen.getByRole("textbox", { name: "Last name" }), "Rivera");
        const email = screen.getByRole("textbox", { name: "Email" });
        await user.type(email, "alex@example.test");
        await user.click(screen.getByRole("checkbox"));
        vi.useFakeTimers();
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
        expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
        await act(async () => { await vi.advanceTimersByTimeAsync(19_999); });
        expect(screen.queryByRole("alert")).toBeNull();
        await act(async () => { await vi.advanceTimersByTimeAsync(1); });
        expect(screen.getByRole("alert")).toHaveFocus();
        expect(email).toHaveValue("alex@example.test");
        expect(email).toBeDisabled();
        expect(screen.queryByTitle("iframeTitle")).toBeNull();
        vi.useRealTimers();
        try {
            await user.click(screen.getByRole("button", { name: "Retry this request" }));
            await screen.findByRole("heading", { name: "schedule.title" });
            expect(send).toHaveBeenCalledTimes(2);
            expect(send.mock.calls[0][1].body).toBe(send.mock.calls[1][1].body);
        } finally {
            sessionStorage.removeItem("unt-contact-receipt:v1");
        }
    });

    it.each([
        ["Tax reduction", "tax-reduction"], ["Audit defense", "audit-defense"],
        ["Restructure", "restructure"], ["Partnership", "partnership"],
    ])("shows two steps and retains the %s priority and raw details through Change", async (label, goal) => {
        const user = userEvent.setup();
        const send = vi.fn().mockResolvedValue(Response.json({ acknowledged: false }, { status: 400 }));
        vi.stubGlobal("fetch", send);
        render(<MultiStepContactForm />);
        const progress = screen.getByRole("list", { name: "Consultation request progress" });
        expect(progress.children).toHaveLength(2);
        expect(screen.getByText("Step 1 of 2 · Goal")).toHaveAttribute("aria-current", "step");
        const radio = screen.getByRole("radio", { name: new RegExp(label) });
        await user.click(radio);
        fireEvent.submit(radio.closest("form")!);
        expect(send).not.toHaveBeenCalled();
        expect(screen.getByText("Step 2 of 2 · Details")).toHaveAttribute("aria-current", "step");
        await user.type(screen.getByRole("textbox", { name: "First name" }), " X ");
        await user.type(screen.getByRole("textbox", { name: "Last name" }), "R");
        await user.type(screen.getByRole("textbox", { name: "Email" }), "alex@example.test");
        await user.click(screen.getByRole("checkbox"));
        await user.click(screen.getByRole("button", { name: "Change goal" }));
        expect(screen.getByRole("radio", { name: new RegExp(label) })).toBeChecked();
        await user.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByRole("textbox", { name: "First name" })).toHaveValue(" X ");
        expect(screen.getByRole("checkbox")).toBeChecked();
        await user.click(screen.getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
        expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({ goal, firstName: "X", privacy: "true" });
    });

    it("distinguishes blank and length errors and accepts the exact maximum inputs", async () => {
        const user = userEvent.setup();
        const send = vi.fn().mockResolvedValue(Response.json({ acknowledged: false }, { status: 400 }));
        vi.stubGlobal("fetch", send);
        render(<MultiStepContactForm />);
        await user.click(screen.getByRole("radio", { name: /Tax reduction/ }));
        await user.click(screen.getByRole("button", { name: "Continue" }));
        const first = screen.getByRole("textbox", { name: "First name" });
        const last = screen.getByRole("textbox", { name: "Last name" });
        const email = screen.getByRole("textbox", { name: "Email" });
        const maxEmail = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(56)}.test`;
        fireEvent.change(first, { target: { value: "   " } });
        fireEvent.change(last, { target: { value: "R".repeat(101) } });
        fireEvent.change(email, { target: { value: `a${maxEmail}` } });
        await user.click(screen.getByRole("checkbox"));
        await user.click(screen.getByRole("button", { name: "Submit" }));
        expect(await screen.findByText("First name required")).toBeVisible();
        expect(screen.getByText("Use 100 characters or fewer.")).toBeVisible();
        expect(screen.getByText("Use an email address with 254 characters or fewer.")).toBeVisible();
        expect(send).not.toHaveBeenCalled();
        fireEvent.change(first, { target: { value: "É" } });
        fireEvent.change(last, { target: { value: "R".repeat(100) } });
        fireEvent.change(email, { target: { value: maxEmail } });
        await user.click(screen.getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(send).toHaveBeenCalledOnce());
    });
});

describe("industry inquiries", () => {
    beforeEach(() => {
        vi.mocked(submitContactForm).mockReset();
        translationLocale.industry = "en";
    });

    async function fillInquiry(user: ReturnType<typeof userEvent.setup>) {
        await user.type(screen.getByRole("textbox", { name: "First name (required)" }), "Alex");
        await user.type(screen.getByRole("textbox", { name: "Last name (required)" }), "Rivera");
        await user.type(screen.getByRole("textbox", { name: "Email (required)" }), "synthetic@audit.example.test");
        await user.click(screen.getByRole("checkbox", { name: /privacy policy/i }));
    }

    it.each(["restaurants", "construction"] as const)("sends a minimal %s inquiry and confirms receipt only", async (industry) => {
        vi.mocked(submitContactForm).mockResolvedValueOnce({ status: "success" });
        const user = userEvent.setup();
        render(<MultiStepContactForm industry={industry} title="Ask about your business" subtitle="Share your question." />);
        expect(screen.getByRole("heading", { name: "Ask about your business" })).toBeInTheDocument();
        expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
        expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/legal/privacy-policy");
        expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveClass("inline-flex", "min-h-11", "items-center");
        expect(screen.getByRole("checkbox", { name: /privacy policy/i }).closest("label")).toHaveClass("min-h-11");
        expect(screen.getByRole("textbox", { name: "Your question (optional)" })).toHaveAttribute("aria-describedby", "message-warning");
        expect(screen.getByText(/Do not include Social Security numbers/)).toBeInTheDocument();
        expect(screen.getByText(/This form does not schedule/)).toHaveClass("text-slate-700");
        expect(screen.getByRole("textbox", { name: "First name (required)" })).toHaveClass("border-slate-700", "focus-visible:ring-brand-900");
        expect(screen.getByRole("button", { name: "Send inquiry" })).toHaveClass("focus-visible:outline-brand-900");
        expect(document.querySelector('input[type="file"]')).toBeNull();
        expect(screen.queryByText(/2 business hours|45 seconds|free|30-minute|match you/i)).not.toBeInTheDocument();
        await fillInquiry(user);
        await user.click(screen.getByRole("button", { name: "Send inquiry" }));
        await screen.findByRole("heading", { name: "Inquiry received." });
        expect(screen.getByRole("heading", { name: "Inquiry received." })).toHaveFocus();
        const submitted = vi.mocked(submitContactForm).mock.lastCall?.[1];
        expect(submitted?.get("industry")).toBe(industry);
        expect(submitted?.get("goal")).toBe("industry-inquiry");
        expect(submitted?.get("locale")).toBe("es");
        expect(submitted?.get("phone")).toBe("");
        expect(submitted?.get("message")).toBe("");
        expect(submitted?.get("submissionId")).toEqual(expect.any(String));
        expect(screen.queryByText(/2 business hours|30-minute|match you/i)).not.toBeInTheDocument();
    });

    it("focuses validation errors and requires consent before delivery", async () => {
        const user = userEvent.setup();
        render(<MultiStepContactForm industry="restaurants" />);
        await user.click(screen.getByRole("button", { name: "Send inquiry" }));
        const firstName = screen.getByRole("textbox", { name: "First name (required)" });
        expect(firstName).toHaveAttribute("aria-invalid", "true");
        expect(firstName).toHaveAttribute("aria-describedby", "firstName-error");
        expect(firstName).toHaveFocus();
        expect(submitContactForm).not.toHaveBeenCalled();
        await fillInquiry(user);
        await user.click(screen.getByRole("checkbox", { name: /privacy policy/i }));
        await user.click(screen.getByRole("button", { name: "Send inquiry" }));
        expect(screen.getByText("Agree to the privacy policy before sending your inquiry.")).toHaveAttribute("id", "privacy-error");
        expect(submitContactForm).not.toHaveBeenCalled();
    });

    it("blocks duplicate sends and preserves details and identity for a retry", async () => {
        let rejectDelivery!: (reason: Error) => void;
        vi.mocked(submitContactForm).mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectDelivery = reject; }));
        const user = userEvent.setup();
        render(<MultiStepContactForm industry="construction" />);
        await fillInquiry(user);
        await user.type(screen.getByRole("textbox", { name: "Your question (optional)" }), "Synthetic job-costing inquiry.");
        await user.dblClick(screen.getByRole("button", { name: "Send inquiry" }));
        expect(submitContactForm).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("button", { name: "Sending inquiry…" })).toBeDisabled();
        const firstId = vi.mocked(submitContactForm).mock.lastCall?.[1].get("submissionId");
        rejectDelivery(new Error("Synthetic provider failure"));
        await screen.findByRole("alert");
        expect(screen.getByRole("textbox", { name: "First name (required)" })).toHaveValue("Alex");
        expect(screen.getByRole("textbox", { name: "Your question (optional)" })).toHaveValue("Synthetic job-costing inquiry.");
        expect(screen.queryByRole("heading", { name: "Inquiry received." })).not.toBeInTheDocument();
        vi.mocked(submitContactForm).mockResolvedValueOnce({ status: "error", message: "Synthetic provider details" });
        await user.click(screen.getByRole("button", { name: "Retry inquiry" }));
        await screen.findByRole("button", { name: "Retry inquiry" });
        expect(submitContactForm).toHaveBeenCalledTimes(2);
        expect(vi.mocked(submitContactForm).mock.lastCall?.[1].get("submissionId")).toBe(firstId);
        expect(screen.queryByText("Synthetic provider details")).not.toBeInTheDocument();
    });

    it("announces Spanish field and delivery errors without exposing English schema messages", async () => {
        translationLocale.industry = "es";
        const user = userEvent.setup();
        render(<MultiStepContactForm industry="restaurants" />);
        await user.click(screen.getByRole("button", { name: "Enviar consulta" }));
        const firstName = screen.getByRole("textbox", { name: "Nombre (obligatorio)" });
        expect(firstName).toHaveFocus();
        expect(screen.getByText("Ingrese su nombre.")).toHaveAttribute("role", "alert");
        expect(screen.getByText("Ingrese un correo electrónico válido.")).toHaveAttribute("id", "email-error");
        expect(screen.getByText("Acepte la política de privacidad antes de enviar su consulta.")).toHaveAttribute("id", "privacy-error");
        expect(screen.queryByText(/First name is required|valid email address|must agree/i)).not.toBeInTheDocument();
        expect(screen.getByRole("textbox", { name: "Su pregunta (opcional)" })).toHaveAttribute("aria-describedby", "message-warning");
        await user.type(firstName, "Alex");
        await user.type(screen.getByRole("textbox", { name: "Apellido (obligatorio)" }), "R");
        await user.type(screen.getByRole("textbox", { name: "Correo electrónico (obligatorio)" }), "synthetic@audit.example.test");
        await user.click(screen.getByRole("checkbox", { name: /Política de privacidad/i }));
        fireEvent.change(screen.getByRole("textbox", { name: "Teléfono (opcional)" }), { target: { value: "1".repeat(31) } });
        fireEvent.change(screen.getByRole("textbox", { name: "Su pregunta (opcional)" }), { target: { value: "a".repeat(2_001) } });
        await user.click(screen.getByRole("button", { name: "Enviar consulta" }));
        expect(screen.getByText("Use un máximo de 30 caracteres para su teléfono.")).toHaveAttribute("id", "phone-error");
        expect(screen.getByText("Use un máximo de 2.000 caracteres para su pregunta.")).toHaveAttribute("id", "message-error");
        expect(submitContactForm).not.toHaveBeenCalled();
        fireEvent.change(screen.getByRole("textbox", { name: "Teléfono (opcional)" }), { target: { value: "" } });
        fireEvent.change(screen.getByRole("textbox", { name: "Su pregunta (opcional)" }), { target: { value: "Consulta sintética." } });
        vi.mocked(submitContactForm).mockResolvedValueOnce({ status: "error", message: "Invalid form data." });
        await user.click(screen.getByRole("button", { name: "Enviar consulta" }));
        await screen.findByRole("button", { name: "Reintentar consulta" });
        expect(screen.getByRole("alert")).toHaveTextContent("No pudimos confirmar la entrega.");
        expect(screen.queryByText("Invalid form data.")).not.toBeInTheDocument();
        expect(screen.getByRole("textbox", { name: "Su pregunta (opcional)" })).toHaveValue("Consulta sintética.");
    });
});
