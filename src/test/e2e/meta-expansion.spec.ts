import { test, expect, type Page } from "./fixtures";
import { metaCommands, metaSdk, metaSdkFixture } from "./meta-pixel-fixture";
import { issueReceiptCookie, purchaseReference, receiptCookieName } from "../../lib/shop/payment-security";
import en from "../../messages/en.json";
import es from "../../messages/es.json";

test.use({ serviceWorkers: "block" });
test.skip(process.env.PLAYWRIGHT_META_FIXTURE_MODE !== "expansion", "Run scripts/test-shop-privacy.mjs --meta-pixel=expansion");
test.describe.configure({ timeout: 90_000 });
const pixelId = "100000000000001";

async function intercept(page: Page) {
    const pixels: { name: string | null; source: string | null; value: string | null; currency: string | null; referer: string | undefined }[] = [];
    await page.route(metaSdk, route => route.fulfill({ contentType: "application/javascript", body: metaSdkFixture }));
    await page.context().route("https://www.facebook.com/tr?*", async route => {
        const { searchParams } = new URL(route.request().url());
        pixels.push({ name: searchParams.get("ev"), source: searchParams.get("dl"), value: searchParams.get("cd[value]"),
            currency: searchParams.get("cd[currency]"), referer: (await route.request().allHeaders()).referer });
        await route.fulfill({ status: 204 });
    });
    return pixels;
}

async function allow(page: Page, locale: "en" | "es") {
    const messages = locale === "en" ? en : es;
    await page.getByRole("button", { name: locale === "en" ? "Privacy preferences" : "Preferencias de privacidad" }).press("Enter");
    const preferences = page.locator("[data-privacy-preferences-dialog]");
    await expect(preferences.getByText(messages.MetaConsent.expansionDescription)).toBeVisible();
    await preferences.getByRole("button", { name: messages.MetaConsent.allow }).press("Enter");
    await expect(preferences.getByText(messages.MetaConsent.expansionEnabled, { exact: false })).toBeVisible();
    await preferences.getByRole("button", { name: locale === "en" ? "Close preferences" : "Cerrar preferencias" }).press("Enter");
}

for (const locale of ["en", "es"] as const) {
    test(`${locale} reviewed PageView is canonical and public contact clicks use fresh consent`, async ({ page, baseURL }) => {
        const pixels = await intercept(page);
        if (locale === "es") await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`/${locale}/about?query=private-fixture`);
        await expect.poll(() => pixels).toEqual([{ name: "PageView", source: `${baseURL}/${locale}/about`, value: null, currency: null, referer: undefined }]);
        await expect(page.locator("#meta-pixel-library")).toHaveCount(0);

        await page.goto(`/${locale}/contact`);
        await page.evaluate(() => window.addEventListener("click", event => {
            if (event.target instanceof Element && event.target.closest("a[href^='tel:'], a[href^='mailto:']")) event.preventDefault();
        }));
        await expect(page.locator("#meta-pixel-library")).toHaveCount(0);
        await allow(page, locale);
        await expect.poll(() => metaCommands(page)).toContainEqual([`/${locale}/contact`, "init", pixelId]);
        const links = page.locator("[data-meta-office-links]");
        await links.locator("a[href^='tel:']").press("Enter");
        await links.locator("a[href^='mailto:']").press("Enter");
        await expect.poll(async () => (await metaCommands(page))?.filter(command => command[1] === "trackSingleCustom")).toEqual([
            [`/${locale}/contact`, "trackSingleCustom", pixelId, "PhoneLinkClick"],
            [`/${locale}/contact`, "trackSingleCustom", pixelId, "EmailLinkClick"],
        ]);
    });
}

test("a book view uses its approved code and direct checkout never reports a cart addition", async ({ page, baseURL }) => {
    const pixels = await intercept(page);
    const slug = "the-s-corp-playbook";
    const path = `/en/shop/${slug}`;
    await page.goto(path);
    expect(pixels).toEqual([]);
    await allow(page, "en");
    await expect.poll(() => pixels).toEqual([{ name: "ViewContent", source: `${baseURL}${path}`, value: null, currency: null, referer: undefined }]);
    await expect.poll(() => metaCommands(page)).toContainEqual([path, "init", pixelId]);
    // This bundle goes straight to checkout. Only an actual cart addition may emit AddToCart.
    const add = page.getByRole("button", { name: /^add to cart$/i });
    if (await add.count()) {
        await add.first().click();
        await expect.poll(async () => (await metaCommands(page))?.filter(command => command[3] === "AddToCart")).toEqual([
            [path, "trackSingle", pixelId, "AddToCart", { content_type: "product", content_ids: [slug] }],
        ]);
        return;
    }
    await page.route("**/api/shop/checkout", route => route.fulfill({ status: 503, json: { success: false, code: "CHECKOUT_ERROR" } }));
    await page.getByRole("button", { name: /Continue to checkout/ }).click();
    await expect(page.getByRole("alert").filter({ hasText: en.ConstructionBlueprint.offerCheckoutError })).toBeVisible();
    expect((await metaCommands(page))?.filter(command => command[3] === "AddToCart" || command[3] === "Purchase")).toEqual([]);
});

test("a paid receipt sends Purchase through an isolated document without exposing the receipt", async ({ page, baseURL, context }) => {
    const secret = process.env.PLAN_A_RECEIPT_FIXTURE_KEY;
    if (!secret || !baseURL) throw new Error("This test requires the local Stripe receipt fixture");
    const pixels = await intercept(page);
    await page.goto("/en/about");
    await allow(page, "en");
    pixels.length = 0;
    const session = "cs_test_local_fixture";
    const reference = purchaseReference(session, secret);
    const origin = new URL(baseURL);
    origin.protocol = "https:";
    await context.addCookies([{ name: receiptCookieName(reference)!, value: issueReceiptCookie(session, secret),
        url: origin.href, httpOnly: true, secure: true, sameSite: "Lax" }]);
    let claims = 0;
    const browserErrors: string[] = [];
    page.on("console", message => { if (message.type() === "error") browserErrors.push(message.text()); });
    page.on("pageerror", error => browserErrors.push(error.message));
    await page.route("**/api/analytics/meta/purchase/claim", async route => {
        claims++;
        expect(route.request().postDataJSON()).toBe(reference);
        const headers = await route.request().allHeaders();
        expect(headers.origin).toBe(baseURL);
        await route.fulfill({ json: { amount: 6900, currency: "USD" } });
    });
    await page.goto(`/en/shop/success?receipt=${reference}`);
    await expect(page.getByRole("heading", { name: en.Shop.Success.paidTitle })).toBeVisible();
    await expect.poll(() => claims).toBeGreaterThan(0);
    await expect(page.locator("iframe[data-meta-purchase-frame]")).toHaveCount(1);
    await expect(page.frameLocator("iframe[data-meta-purchase-frame]").locator("img")).toHaveCount(1);
    await expect.poll(() => ({ pixels, violations: browserErrors.filter(error => /srcdoc|frame-src|connect-src|Content Security Policy/.test(error)) }))
        .toEqual({ pixels: [{ name: "Purchase", source: `${baseURL}/en/shop`, value: "69.00", currency: "USD", referer: undefined }], violations: [] });
    await expect(page.locator("#meta-pixel-library")).toHaveCount(0);
});
