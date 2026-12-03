import { join } from "node:path";
import { test, expect, type Locator, type Page } from "./fixtures";
import en from "../../messages/en.json";
import es from "../../messages/es.json";

test.use({ serviceWorkers: "block" });
test.beforeEach(async ({ context }) => {
    await context.route(url => url.pathname.startsWith("/api/contact"), route => route.abort("blockedbyclient"));
});
const app = { en, es };
type Locale = keyof typeof app;
const areas = [["en", 320, 740], ["en", 390, 844], ["en", 430, 932], ["es", 320, 740], ["es", 390, 844]] as const;

async function save(page: Page, suffix: string) {
    const scratch = process.env.ORCA_CHAT_SCRATCH_DIR;
    if (scratch) await page.screenshot({ path: join(scratch, `unt-item112-${suffix}.png`), animations: "disabled" });
}

async function enterDetails(page: Page, locale: Locale) {
    const t = app[locale].ContactPage.MultiStepForm;
    await page.getByText(t.step1.goals.taxReduction, { exact: true }).click();
    await page.getByRole("button", { name: t.step1.continueButton }).click();
    const heading = page.getByRole("heading", { name: t.step2.title });
    await expect(heading).toBeFocused();
    return heading;
}

async function checkFocus(offer: Locator) {
    await expect(offer).toBeFocused();
    const geometry = () => offer.evaluate(el => {
        const control = el.getBoundingClientRect();
        const field = el.closest("[data-contact-field]")?.getBoundingClientRect();
        const rect = control.height < 4 && field ? field : control;
        const header = document.querySelector("header.site-header")?.getBoundingClientRect();
        const top = el.closest("dialog, header") ? 0 : Math.max(0, header?.bottom ?? 0);
        const point = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        const fits = rect.bottom <= (window.visualViewport?.height ?? innerHeight) + 2 && rect.top >= top - 2;
        const hit = !!point && (el.contains(point) || !!el.closest("[data-contact-field]")?.contains(point));
        return { fits, hit, devIndicator: point?.tagName === "NEXTJS-PORTAL" };
    });
    await expect.poll(async () => (await geometry()).fits).toBe(true);
    // Local Next dev chrome can occlude the bottom-left hit point. Scroll normally;
    // do not remove the overlay or waive the hit test.
    if ((await geometry()).devIndicator) {
        const page = offer.page();
        await page.mouse.move(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2);
        await page.mouse.wheel(0, 96);
    }
    await expect.poll(async () => { const { fits, hit } = await geometry(); return fits && hit; }).toBe(true);
}

async function language(page: Page, locale: Locale, device: "mobile" | "tablet" | "desktop") {
    const t = app[locale].Header;
    const header = page.locator("header.site-header");
    const opener = device === "desktop" ? header.getByRole("button", { name: `${t.language}: ${locale.toUpperCase()}` }) : header.getByRole("button", { name: t.openMenu });
    await opener.click();
    if (device === "mobile") {
        const toggle = page.getByRole("button", { name: new RegExp(locale === "en" ? t.switchToSpanish : t.switchToEnglish) });
        await toggle.click();
    } else if (device === "tablet") {
        const panel = page.locator("#tablet-navigation");
        await panel.getByRole("button", { name: `${t.language}: ${locale.toUpperCase()}` }).click();
        await panel.getByRole("button", { name: locale === "en" ? "Español" : "English", exact: true }).click();
    } else {
        await header.getByRole("button", { name: locale === "en" ? "Español" : "English", exact: true }).click();
    }
    return opener;
}

for (const [locale, width, height] of areas) {
    test(`${locale} ${width}: fresh inline privacy and each goal retains Details`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const t = app[locale].ContactPage.MultiStepForm;
        const consent = app[locale].CookieConsent;
        const response = await page.goto(`/${locale}/contact`, { waitUntil: "domcontentloaded" });
        expect(response?.status()).toBe(200);
        const title = page.locator("#cookie-consent-title");
        await expect(title).toHaveCount(1);
        const notice = page.getByRole("region", { name: consent.title });
        expect(await notice.evaluate(el => getComputedStyle(el).position)).toBe("static");
        for (const name of [consent.essentialOnly, consent.acceptAll]) {
            const button = notice.getByRole("button", { name });
            expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        }
        await save(page, `${locale}-${width}-fresh`);
        await notice.getByRole("button", { name: consent.essentialOnly }).click();
        await expect(notice).toHaveCount(0);
        await expect(page.locator('[data-contact-intro]')).toBeFocused();
        await expect(page.locator('main a[href="tel:+13854255410"]').first()).toBeVisible();
        await expect(page.locator('main a[href="mailto:hello@unionnationaltax.com"]').first()).toBeVisible();
        const progress = page.getByRole("list", { name: t.progressLabel });
        await expect(progress.getByRole("listitem")).toHaveCount(2);
        await expect(progress.locator('[aria-current="step"]')).toHaveText(t.progressGoal);
        await enterDetails(page, locale);
        const name = page.getByRole("textbox", { name: t.step2.labels.firstName });
        const email = page.getByRole("textbox", { name: t.step2.labels.email });
        const message = page.getByRole("textbox", { name: t.step2.labels.message });
        const privacy = page.getByRole("checkbox");
        await email.fill("invalid");
        await name.focus();
        await expect(email).toHaveAttribute("aria-invalid", "true");
        await expect(page.getByText(t.validation.emailInvalid)).toBeVisible();
        await email.fill("review@example.test");
        await name.fill("Á");
        await page.getByRole("textbox", { name: t.step2.labels.lastName }).fill("B");
        await message.fill("Synthetic fixture.");
        await privacy.focus();
        await page.keyboard.press("Space");
        await expect(privacy).toBeChecked();
        await checkFocus(privacy);
        await expect(message).toHaveAccessibleDescription(t.messageWarning);
        await expect(email).toHaveAttribute("aria-invalid", "false");
        await expect(page.getByRole("textbox", { name: t.step2.labels.phone })).not.toHaveAttribute("required", "");
        for (const goal of Object.values(t.step1.goals)) {
            await page.getByRole("button", { name: t.changeGoal }).click();
            await expect(progress.locator('[aria-current="step"]')).toHaveText(t.progressGoal);
            await page.getByText(goal, { exact: true }).click();
            await page.getByRole("button", { name: t.step1.continueButton }).click();
            await expect(progress.locator('[aria-current="step"]')).toHaveText(t.progressDetails);
            await expect(page.getByText(`${t.selectedGoal} ${goal}`, { exact: true })).toBeVisible();
            await expect(name).toHaveValue("Á");
            await expect(email).toHaveValue("review@example.test");
            await expect(message).toHaveValue("Synthetic fixture.");
            await expect(privacy).toBeChecked();
        }
        await expect(page.getByRole("button", { name: t.step2.submitButton })).toBeEnabled();
        await expect(page.getByRole("heading", { name: t.schedule.title })).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        await name.focus();
        await checkFocus(name);
        await save(page, `${locale}-${width}-details`);
        const prefs = locale === "en" ? ["Privacy preferences", "Close preferences", "Changing this preference reloads", "Optional analytics and chat"] : ["Preferencias de privacidad", "Cerrar preferencias", "Cambiar esta preferencia recarga", "Analítica y chat opcionales"];
        const preferencesButton = page.getByRole("button", { name: prefs[0] });
        await preferencesButton.click();
        const preferences = page.getByRole("dialog", { name: prefs[3], exact: true });
        await expect(preferences).toBeVisible();
        await expect(preferences).toHaveAccessibleDescription(new RegExp(prefs[2]));
        await preferences.getByRole("button", { name: prefs[1] }).click();
        await expect(preferencesButton).toBeFocused();
        await expect(name).toHaveValue("Á");
        if (locale === "es") {
            await page.getByRole("button", { name: app.es.Footer.complianceTitle }).click();
            const taxResolution = page.locator("#site-footer").getByRole("link", { name: app.es.Footer.complianceLinks.taxResolution, exact: true });
            await expect(taxResolution).toHaveAttribute("href", /\/es\/back-taxes-irs-tax-resolution$/);
        }
        await expect(page.locator("#site-footer")).toContainText("2027");
    });
}

const sizes = [["en", 320, 740, "mobile", "no-preference"], ["es", 390, 844, "mobile", "reduce"], ["en", 768, 700, "tablet", "no-preference"], ["es", 768, 700, "tablet", "reduce"], ["en", 1440, 900, "desktop", "no-preference"], ["es", 1440, 900, "desktop", "reduce"]] as const;
for (const [locale, width, height, device, reducedMotion] of sizes) {
    test(`${locale} ${width}: ${device} hands off to native dialog with ${reducedMotion} motion`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ reducedMotion });
        const t = app[locale].ContactPage;
        const other = locale === "en" ? "es" : "en";
        await page.goto(`/${locale}/contact?review=fixture#consultation-form`, { waitUntil: "domcontentloaded" });
        await expect(page.locator("#cookie-consent-title")).toBeVisible();
        await enterDetails(page, locale);
        const name = page.getByRole("textbox", { name: t.MultiStepForm.step2.labels.firstName });
        await name.fill("A");
        const opener = await language(page, locale, device);
        const warning = page.getByRole("dialog", { name: locale === "en" ? t.localeWarning.switchToSpanish : t.localeWarning.switchToEnglish });
        await expect(warning).toBeVisible();
        await expect(page.locator("dialog[open]")).toHaveCount(1);
        await expect(page.locator("[aria-modal=true]:not(dialog)")).toHaveCount(0);
        expect(await page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
        const keep = warning.getByRole("button", { name: t.localeWarning.keepEditing });
        const confirm = warning.getByRole("button", { name: t.localeWarning.switchAndClear });
        await expect(keep).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(confirm).toBeFocused();
        await page.keyboard.press("Shift+Tab");
        await expect(keep).toBeFocused();
        await save(page, `${locale}-${width}-warning`);
        await page.keyboard.press("Escape");
        await expect(warning).toHaveCount(0);
        await expect(opener).toBeFocused();
        await expect(name).toHaveValue("A");
        await expect(page).toHaveURL(new RegExp(`/${locale}/contact\\?review=fixture#consultation-form$`));
        await language(page, locale, device);
        await expect(warning).toBeVisible();
        await confirm.click();
        await expect(page).toHaveURL(new RegExp(`/${other}/contact\\?review=fixture#consultation-form$`));
        await expect(page.getByRole("list", { name: app[other].ContactPage.MultiStepForm.progressLabel }).locator('[aria-current="step"]')).toHaveText(app[other].ContactPage.MultiStepForm.progressGoal);
        await expect(page.locator("#firstName")).toHaveCount(0);
    });
}

for (const [locale, width, height] of [["en", 667, 375], ["es", 667, 375], ["en", 844, 390]] as const) {
    test(`${locale} ${width}×${height}: short-height rotation retains draft and exposes choices`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        expect((await page.goto(`/${locale}/contact`, { waitUntil: "load" }))?.status()).toBe(200);
        await expect(page.locator("#cookie-consent-title")).toBeVisible({ timeout: 15_000 });
        const t = app[locale].ContactPage;
        await enterDetails(page, locale);
        const name = page.getByRole("textbox", { name: t.MultiStepForm.step2.labels.firstName });
        await name.fill("A");
        await page.setViewportSize({ width, height });
        await checkFocus(name);
        const opener = await language(page, locale, width >= 768 ? "tablet" : "mobile");
        const warning = page.getByRole("dialog", { name: locale === "en" ? t.localeWarning.switchToSpanish : t.localeWarning.switchToEnglish });
        await expect(warning).toBeVisible();
        const box = await warning.boundingBox();
        expect(box?.height).toBeLessThan(height);
        const keep = warning.getByRole("button", { name: t.localeWarning.keepEditing });
        await checkFocus(keep);
        await save(page, `${locale}-${width}-short`);
        await keep.press("Space");
        await expect(opener).toBeFocused();
        await expect(name).toHaveValue("A");
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(name).toHaveValue("A");
    });
}

test.describe("Contact hero document scroll", () => {
    test.beforeEach(async ({ context, baseURL }) => {
        const origin = new URL(baseURL!);
        await context.route("**/*", route => {
            const request = route.request();
            const url = new URL(request.url());
            const contactOrAsset = /^\/(?:en|es)\/contact$/.test(url.pathname)
                || url.pathname.startsWith("/_next/") || /\.(?:ico|png|jpe?g|svg|webp|woff2?|css|js)$/.test(url.pathname);
            return url.origin === origin.origin && ["GET", "HEAD"].includes(request.method())
                && !url.pathname.startsWith("/api/") && contactOrAsset ? route.fallback() : route.abort("blockedbyclient");
        });
        await context.routeWebSocket("**/*", socket => {
            const url = new URL(socket.url());
            if (url.host === origin.host && url.pathname.startsWith("/_next/")) socket.connectToServer();
            else socket.close();
        });
    });

    for (const [locale, width, height] of [["en", 320, 740], ["en", 390, 844], ["es", 320, 740], ["es", 390, 844], ["en", 1440, 900]] as const) {
        test(`${locale} ${width}: stage and field focus do not scroll the hero away from its background`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            const apiRequests: string[] = [];
            page.on("request", request => {
                if (new URL(request.url()).pathname.startsWith("/api/contact")) apiRequests.push(request.method());
            });
            const { ContactPage, CookieConsent } = app[locale];
            const t = ContactPage.MultiStepForm;
            expect((await page.goto(`/${locale}/contact`, { waitUntil: "load" }))?.status()).toBe(200);
            const notice = page.getByRole("region", { name: CookieConsent.title });
            await expect(notice).toBeVisible({ timeout: 15_000 });
            await notice.getByRole("button", { name: CookieConsent.essentialOnly }).click();
            await expect(notice).toHaveCount(0);
            const form = page.locator("#consultation-form");
            const hero = page.locator("main section").filter({ has: form });
            const stages = form.locator("h2[data-contact-stage]");
            const dir = process.env.ITEM121_EVIDENCE_DIR;
            async function checkHero(checkpoint: string) {
                const geometry = await hero.evaluate(section => {
                    const bounds = section.getBoundingClientRect();
                    const [wash, lines, layout] = Array.from(section.children);
                    return {
                        innerScroll: section.scrollTop,
                        uncoveredBottom: bounds.bottom - Math.min(...[wash, lines, layout].map(el => el.getBoundingClientRect().bottom)),
                        pageScroll: window.scrollY,
                        pageWidth: document.documentElement.scrollWidth,
                    };
                });
                expect(geometry.innerScroll, checkpoint).toBe(0);
                expect(geometry.uncoveredBottom, checkpoint).toBeLessThan(1);
                expect(geometry.pageWidth).toBe(width);
                if (dir) console.log(locale, width, checkpoint, JSON.stringify(geometry));
            }
            async function checkStage(checkpoint: string, title: string) {
                await expect(stages).toHaveText(title);
                await expect(stages).toBeFocused();
                const ring = await stages.evaluate(el => {
                    const style = getComputedStyle(el);
                    const top = el.getBoundingClientRect().top;
                    const headerBottom = document.querySelector("header.site-header")!.getBoundingClientRect().bottom;
                    return { visible: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2, clearance: top - headerBottom - parseFloat(style.outlineWidth) - parseFloat(style.outlineOffset) };
                });
                expect(ring.visible).toBe(true);
                expect(ring.clearance).toBeGreaterThanOrEqual(4);
                if (dir) console.log(locale, width, checkpoint, JSON.stringify(ring));
                await checkHero(checkpoint);
            }

            const next = form.getByRole("button", { name: t.step1.continueButton });
            const change = form.getByRole("button", { name: t.changeGoal });
            await next.click();
            const tax = form.getByRole("radio", { name: new RegExp(t.step1.goals.taxReduction) });
            await expect(tax).toBeFocused();
            await expect(form.getByRole("alert")).toBeVisible();
            await checkHero("goal validation");
            await form.getByText(t.step1.goals.taxReduction, { exact: true }).click();
            await next.click();
            await checkStage("pointer Continue", t.step2.title);

            const name = form.getByRole("textbox", { name: t.step2.labels.firstName });
            const email = form.getByRole("textbox", { name: t.step2.labels.email });
            const phone = form.getByRole("textbox", { name: t.step2.labels.phone });
            const privacy = form.getByRole("checkbox");
            await name.fill(" Á ");
            await email.click();
            await email.fill("invalid");
            await page.keyboard.press("Tab");
            await expect(phone).toBeFocused();
            await expect(email).toHaveAccessibleDescription(t.validation.emailInvalid);
            await checkHero("field blur and Tab");
            await email.fill("focus@example.test");
            await privacy.press("Space");
            await expect(privacy).toBeChecked();
            await checkHero("checkbox keyboard focus");
            await change.press("Enter");
            await checkStage("keyboard Change", t.step1.fallbackTitle);
            await expect(tax).toBeChecked();
            await next.press("Enter");
            await checkStage("keyboard Continue", t.step2.title);
            await change.click();
            await checkStage("pointer Change", t.step1.fallbackTitle);
            await next.click();
            await checkStage("Details restored", t.step2.title);
            await expect(name).toHaveValue(" Á ");
            await expect(email).toHaveValue("focus@example.test");
            await expect(email).toHaveAttribute("aria-invalid", "false");
            await expect(privacy).toBeChecked();
            await expect(notice).toHaveCount(0);
            if (dir) await page.screenshot({ path: join(dir, `${locale}-${width}-details.png`) });
            await page.getByRole("heading", { name: ContactPage.details.title, exact: true }).scrollIntoViewIfNeeded();
            await checkHero("office boundary");
            if (dir) await page.screenshot({ path: join(dir, `${locale}-${width}-office-boundary.png`) });
            expect(apiRequests).toEqual([]);
        });
    }
});
