import { test, expect, type Page } from "./fixtures";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import { metaCommands, metaHost, metaSdk, metaSdkFixture } from "./meta-pixel-fixture";

const book = "the-s-corp-playbook";

test.use({ serviceWorkers: "block" });
test.describe.configure({ timeout: 150_000 });

async function isolateMeta(page: Page, publicPath: string, allow: boolean | null) {
    const unexpected: string[] = [];
    await page.addInitScript(({ allow }) => {
        localStorage.setItem("unt-optional-tracking", JSON.stringify({ version: 1, allowed: false, expiresAt: Date.now() + 600_000 }));
        if (allow !== null && !localStorage.getItem("unt-meta-consent")) {
            const grantedAt = Date.now();
            localStorage.setItem("unt-meta-consent", JSON.stringify({ version: 1, purpose: "meta_advertising", allowed: allow, grantedAt, expiresAt: grantedAt + 600_000 }));
        }
    }, { allow });
    await page.context().route(url => metaHost.test(url.hostname), route => {
        const request = route.request();
        const source = new URL(request.frame().url()).pathname;
        if (allow !== false && source === publicPath && request.url() === metaSdk) {
            return route.fulfill({ contentType: "application/javascript", body: metaSdkFixture });
        }
        unexpected.push(source);
        return route.abort("blockedbyclient");
    });
    return unexpected;
}

async function expectNoMeta(page: Page, unexpected: string[]) {
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("script[src*='fbevents.js']")).toHaveCount(0);
    expect(await page.evaluate(() => "fbq" in window || "_fbq" in window)).toBe(false);
    expect(unexpected).toEqual([]);
}

for (const { locale, width, messages } of [{ locale: "en", width: 1440, messages: en }, { locale: "es", width: 390, messages: es }]) {
    test.describe(`${locale} storefront privacy`, () => {
        test.use({ viewport: { width, height: 900 } });
        for (const allow of [true, false, null]) {
            test(`isolates direct and linked shop pages and history with consent ${allow === null ? "default" : allow ? "on" : "off"}`, async ({ page }) => {
                const home = `/${locale}`;
                const approved = `${home}/about`;
                const shop = `${home}/shop`;
                const detail = `${shop}/${book}`;
                const unexpected = await isolateMeta(page, approved, allow);
                const encoded = `${home}/%73hop/${book}`;
                expect((await page.goto(encoded))?.status()).toBe(200);
                await expect(page).toHaveURL(new RegExp(`${encoded}$`));
                await expectNoMeta(page, unexpected);

                await page.goto(approved);
                if (allow !== false) {
                    await expect.poll(() => metaCommands(page)).toContainEqual([approved, "track", "PageView"]);
                } else {
                    await expectNoMeta(page, unexpected);
                }
                const footer = page.locator("#site-footer");
                if (width < 1024) await footer.getByRole("button", { name: messages.Footer.resourcesTitle, exact: true }).press("Enter");
                await footer.locator(`a[href="${shop}"]:visible`).press("Enter");
                await expect(page).toHaveURL(new RegExp(`${shop}$`), { timeout: 20_000 });
                await expectNoMeta(page, unexpected);
                await page.locator(`main a[href="${detail}"]:visible`).first().press("Enter");
                await expect(page).toHaveURL(new RegExp(`${detail}$`), { timeout: 20_000 });
                await expectNoMeta(page, unexpected);
                await page.goBack();
                await expect(page).toHaveURL(new RegExp(`${shop}$`));
                await expectNoMeta(page, unexpected);
                await page.goBack();
                await expect(page).toHaveURL(new RegExp(`${approved}$`));
                await page.goForward();
                await expect(page).toHaveURL(new RegExp(`${shop}$`));
                await expectNoMeta(page, unexpected);

                if (allow !== false) {
                    for (const path of [`${shop}/cart`, `${shop}/success`, `${home}/construction/profit-blueprint`]) {
                        expect((await page.goto(path))?.status()).toBe(200);
                        await expectNoMeta(page, unexpected);
                    }
                }
            });
        }
    });
}
