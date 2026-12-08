import { test, expect } from "./fixtures";
import { metaCommands, metaHost, metaSdk, metaSdkFixture } from "./meta-pixel-fixture";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import { META_LEAD_COOKIE, META_LEAD_GRANT_HEADER } from "../../lib/analytics/meta-lead-grant";

test.use({ serviceWorkers: "block" });
test.skip(process.env.PLAYWRIGHT_META_FIXTURE_MODE !== "lead", "Run scripts/test-shop-privacy.mjs --meta-pixel=lead");
test.describe.configure({ timeout: 120_000 });

const choices = {
    "tax-reduction": "taxReduction", "audit-defense": "auditDefense", restructure: "restructure", partnership: "partnership",
} as const;
const accepted = ([["en", en], ["es", es]] as const).flatMap(([locale, messages]) =>
    (Object.keys(choices) as (keyof typeof choices)[]).map(goal => [locale, messages, "granted", goal] as const));

for (const [locale, messages, scenario, goal] of [
    ...accepted, ["en", en, "withdraw before CRM", "restructure"], ["en", en, "withdraw during claim", "restructure"],
    ["en", en, "claim unavailable", "restructure"], ["en", en, "prior consent only", "restructure"],
    ["en", en, "script blocked", "restructure"],
] as const) {
    test(`${locale} Contact ${goal}: ${scenario}`, async ({ page, baseURL }) => {
        await page.setViewportSize(locale === "en" ? { width: 1440, height: 900 } : { width: 390, height: 844 });
        await page.addInitScript(() => {
            const grantedAt = Date.now(), expiresAt = grantedAt + 600_000;
            if (!localStorage.getItem("unt-meta-consent")) {
                localStorage.setItem("unt-meta-consent", JSON.stringify({ version: 3, purpose: "meta_advertising", allowed: true, grantedAt, expiresAt, grantId: crypto.randomUUID() }));
            }
            localStorage.setItem("unt-optional-tracking", JSON.stringify({ version: 1, allowed: false, expiresAt }));
        });
        const contact = messages.ContactPage.MultiStepForm;
        const metaRequests: { event: string | null; url: string }[] = [];
        const claims: unknown[] = [];
        const eventId = "a4db41e9-5595-4f04-96fc-f24e3749bfc7";
        let submittedGrant: string | undefined;
        const crmReply = Promise.withResolvers<void>();
        const claimReply = Promise.withResolvers<void>();
        if (scenario !== "withdraw before CRM") crmReply.resolve();
        if (scenario !== "withdraw during claim" && scenario !== "granted") claimReply.resolve();
        page.on("request", request => {
            const url = new URL(request.url());
            if (metaHost.test(url.hostname)) metaRequests.push({ event: url.searchParams.get("ev"), url: request.url() });
        });
        await page.route(metaSdk, async route => {
            expect((await route.request().allHeaders()).referer).toBeUndefined();
            if (scenario === "script blocked") return route.abort("blockedbyclient");
            await route.fulfill({ contentType: "application/javascript", body: metaSdkFixture });
        });
        await page.route("https://www.facebook.com/tr?*", route => route.fulfill({ status: 204 }));
        await page.route("**/api/contact", async route => {
            const headers = await route.request().allHeaders();
            submittedGrant = headers[META_LEAD_GRANT_HEADER];
            if (scenario === "prior consent only") expect(submittedGrant).toBeUndefined();
            else expect(headers.cookie).toContain(`${META_LEAD_COOKIE}=${submittedGrant}`);
            expect(route.request().postDataJSON()).toMatchObject({ goal, locale, privacy: "true" });
            await crmReply.promise;
            await route.fulfill({ json: { acknowledged: true, measurementReceipt: "fixture-receipt" } });
        });
        await page.route("**/api/analytics/meta/lead/claim", async route => {
            claims.push({ body: route.request().postDataJSON(), grant: route.request().headers()[META_LEAD_GRANT_HEADER] });
            await claimReply.promise;
            if (scenario === "claim unavailable") await route.fulfill({ status: 409 });
            else await route.fulfill({ json: { eventId } });
        });
        const path = `/${locale}/contact?fbclid=synthetic-not-for-meta`;
        await page.goto(path, locale === "en" && goal === "tax-reduction" ? { referer: `${baseURL}/en/book?private=fixture` } : undefined);
        await expect(page).toHaveURL(new RegExp(`/${locale}/contact$`));
        expect(await page.evaluate(() => document.referrer)).toBe("");
        await expect(page.locator("#meta-pixel-library")).toHaveCount(0);
        const preferences = page.getByRole("button", { name: locale === "en" ? "Privacy preferences" : "Preferencias de privacidad" });
        const close = locale === "en" ? "Close preferences" : "Cerrar preferencias";
        await preferences.press("Enter");
        const dialog = page.locator("[data-privacy-preferences-dialog]");
        await expect(dialog.getByRole("region", { name: messages.MetaConsent.heading })).toContainText(messages.MetaConsent.leadDescription);
        await expect(dialog.getByText(messages.MetaConsent.leadOff, { exact: false })).toBeVisible();
        if (scenario !== "prior consent only") {
            const allow = dialog.getByRole("button", { name: messages.MetaConsent.allow });
            await allow.press("Enter");
            await expect(dialog.getByText(messages.MetaConsent.leadEnabled, { exact: false })).toBeVisible();
            await expect(allow).toBeFocused();
            if (scenario === "script blocked") await expect.poll(() => metaRequests.some(request => request.url === metaSdk)).toBe(true);
            else await expect.poll(() => metaCommands(page)).toEqual([
                [`/${locale}/contact`, "set", "autoConfig", false, "100000000000001"],
                [`/${locale}/contact`, "init", "100000000000001"],
            ]);
        }
        await dialog.getByRole("button", { name: close }).press("Enter");
        await expect(preferences).toBeFocused();

        const goals = page.locator("[data-contact-inquiry]").getByRole("radio");
        await expect(goals).toHaveCount(4);
        const choice = page.getByRole("radio", { name: new RegExp(contact.step1.goals[choices[goal]]) });
        await choice.press("Space");
        await expect(choice).toBeChecked();
        await page.getByRole("button", { name: contact.step1.continueButton }).press("Enter");
        await expect(page.getByRole("heading", { name: contact.step2.title })).toBeFocused();
        await page.getByLabel(contact.step2.labels.firstName).fill("Synthetic");
        await page.getByLabel(contact.step2.labels.lastName).fill("Inquiry");
        await page.getByLabel(contact.step2.labels.email).fill("contact@example.test");
        await expect(page.getByLabel(contact.step2.labels.message, { exact: true })).toBeVisible();
        const leadCommands = async () => ((await metaCommands(page)) ?? []).filter(args => args[1] === "trackSingle");
        expect(await leadCommands()).toEqual([]);
        const agreement = page.locator("[data-contact-inquiry]").getByRole("checkbox");
        await expect(agreement).toHaveCount(1);
        await agreement.press("Space");
        await page.getByRole("button", { name: contact.step2.submitButton, exact: true }).press("Enter");
        if (scenario !== "prior consent only") await expect.poll(() => submittedGrant).toEqual(expect.stringMatching(/^[\da-f-]{36}\.\d+$/));
        const withdraw = async () => {
            await preferences.press("Enter");
            await dialog.getByRole("button", { name: messages.MetaConsent.deny }).press("Enter");
            await expect(dialog.getByText(messages.MetaConsent.disabled, { exact: true })).toBeVisible();
            await dialog.getByRole("button", { name: close }).press("Enter");
        };
        if (scenario === "withdraw before CRM") {
            try { await withdraw(); } finally { crmReply.resolve(); }
        }
        await expect(page.getByRole("heading", { name: contact.schedule.title })).toBeVisible();
        const shouldClaim = !["withdraw before CRM", "prior consent only", "script blocked"].includes(scenario);
        if (shouldClaim) await expect.poll(() => claims).toEqual([{ body: { receipt: "fixture-receipt" }, grant: submittedGrant }]);
        expect(await leadCommands()).toEqual([]);
        if (scenario === "withdraw during claim") {
            try { await withdraw(); } finally { claimReply.resolve(); }
        } else if (scenario === "granted") {
            claimReply.resolve();
            await expect.poll(leadCommands).toEqual([
                [`/${locale}/contact`, "trackSingle", "100000000000001", "Lead", {}, { eventID: eventId }],
            ]);
        }
        if (scenario.startsWith("withdraw")) {
            await expect.poll(() => metaCommands(page)).toContainEqual([`/${locale}/contact`, "consent", "revoke"]);
        }
        await page.getByRole("button", { name: contact.schedule.later, exact: true }).click();
        const pageViewCount = () => metaRequests.filter(request => request.event === "PageView" && new URL(request.url).searchParams.get("dl")?.endsWith(`/${locale}/contact`)).length;
        await expect.poll(pageViewCount).toBe(1);
        await page.locator(`a[href="/${locale}"]:visible`).first().click();
        await expect(page).toHaveURL(new RegExp(`/${locale}$`));
        expect(await leadCommands()).toEqual([]);
        await page.goBack();
        await expect(page.getByRole("heading", { name: contact.success.title })).toBeVisible();
        await page.reload();
        await expect(page.getByRole("heading", { name: contact.success.title })).toBeVisible();
        expect(claims).toHaveLength(shouldClaim ? 1 : 0);
        expect(await leadCommands()).toEqual([]);
        expect(metaRequests.every(request => request.event === "PageView" || request.url === metaSdk)).toBe(true);
        expect(await page.locator("[data-contact-inquiry]").evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    });
}
