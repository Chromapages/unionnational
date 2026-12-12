import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "./fixtures";
import { metaCommands, metaHost, metaSdk, metaSdkFixture } from "./meta-pixel-fixture";
import en from "../../messages/en.json";
import es from "../../messages/es.json";

const article = "/en/blog/construction-job-profit-calculation";
const blog = "/en/blog";
const view = (path: string) => [path, "track", "PageView"];
const bootstrap = (path: string) => [[path, "set", "autoConfig", false, "100000000000001"], [path, "init", "100000000000001"]];
const mode = process.env.PLAYWRIGHT_META_FIXTURE_MODE;
const localSdkFile = process.env.PLAYWRIGHT_LOCAL_META_SDK;
type BrowserPixel = { callMethod?: (...args: unknown[]) => void; queue: unknown[][] };
type SdkWindow = Window & { fbq?: BrowserPixel; __metaFixtureCommands?: unknown[][] };

test.use({ serviceWorkers: "block" });
test.describe.configure({ timeout: 120_000 });

async function observeMeta(page: Page, grant = true, { seedOptionalChoice = true } = {}) {
    if (mode !== "enabled" && mode !== "disabled") throw new Error("Run through scripts/test-shop-privacy.mjs --meta-pixel=<mode>");
    await page.addInitScript(({ grant, seedOptionalChoice }) => {
        const grantedAt = Date.now(), expiresAt = grantedAt + 600_000;
        if (seedOptionalChoice && !localStorage.getItem("unt-optional-tracking")) {
            localStorage.setItem("unt-optional-tracking", JSON.stringify({ version: 1, allowed: !grant, expiresAt }));
        }
        if (grant && !localStorage.getItem("unt-meta-consent")) {
            localStorage.setItem("unt-meta-consent", JSON.stringify({ version: 1, purpose: "meta_advertising", allowed: true, grantedAt, expiresAt }));
        }
    }, { grant, seedOptionalChoice });
    const requests: string[] = [];
    page.on("request", request => {
        if (metaHost.test(new URL(request.url()).hostname)) requests.push(request.url());
    });
    return requests;
}

async function visitBlog(page: Page) {
    await page.locator(`main a[href="${blog}"]:visible`).first().click();
    await expect(page).toHaveURL(new RegExp(`${blog}$`), { timeout: 20_000 });
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
}

async function expectNoMeta(page: Page) {
    await page.waitForLoadState("networkidle");
    await expect(page.locator("#meta-pixel-library")).toHaveCount(0);
    expect(await page.evaluate(() => "fbq" in window || "_fbq" in window)).toBe(false);
}

for (const locale of ["en", "es"]) {
    test(`${locale}: homepage, contact and booking send only a canonical page view`, async ({ page, baseURL }) => {
        test.slow(); // The isolated dev server compiles three routes on the first visit.
        const requests = await observeMeta(page, false);
        const pixel = "https://www.facebook.com/tr";
        const events: { url: URL; referrer?: string; hiddenImage: boolean }[] = [];
        await page.route(`${pixel}?*`, async route => {
            const request = route.request();
            const hiddenImage = await page.evaluate(src =>
                Array.from(document.images).some(image => image.src === src && image.hidden && image.alt === ""), request.url());
            events.push({ url: new URL(request.url()), referrer: (await request.allHeaders()).referer, hiddenImage });
            await route.fulfill({ status: 204 });
        });

        const home = `/${locale}`;
        const paths = [home, `${home}/contact`, `${home}/book`];
        for (const [index, path] of paths.entries()) {
            await page.goto(`${path}?returnTo=%2F%23how-it-works&fbclid=private-fixture#private`, {
                referer: `${baseURL}/client-intake?token=private-fixture`,
            });
            await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
            if (mode === "enabled") {
                await expect.poll(() => events.length).toBe(index + 1);
                const event = events[index];
                expect(event.referrer).toBeUndefined();
                expect(event.hiddenImage).toBe(true);
                expect(Object.fromEntries(event.url.searchParams)).toEqual({
                    id: "100000000000001", ev: "PageView", dl: `${baseURL}${path}`, ts: expect.stringMatching(/^\d+$/), noscript: "1",
                });
            }
            await expectNoMeta(page);
        }
        expect(requests).toEqual(events.map(event => event.url.href));

        await page.evaluate(() => localStorage.setItem("unt-meta-consent", JSON.stringify({
            version: 1, purpose: "meta_advertising", allowed: false, grantedAt: 1, expiresAt: 1000,
        })));
        await page.reload();
        await expectNoMeta(page);
        expect(events).toHaveLength(mode === "enabled" ? paths.length : 0);
        expect(requests).toEqual(events.map(event => event.url.href));
    });
}

test("visiting contact from a page with the Meta SDK opens a clean document", async ({ page }) => {
    test.skip(mode === "disabled", "Requires the enabled local fixture");
    const requests = await observeMeta(page);
    await page.route(metaSdk, route => route.fulfill({ contentType: "application/javascript", body: metaSdkFixture }));
    await page.route("https://www.facebook.com/tr?*", route => route.fulfill({ status: 204 }));
    await page.goto("/en/about");
    await expect.poll(() => metaCommands(page)).toContainEqual(view("/en/about"));
    const [event] = await Promise.all([
        page.waitForRequest(request => new URL(request.url()).pathname === "/tr" && request.url().startsWith("https://www.facebook.com/")),
        page.locator('a[href="/en/contact"]:visible').first().click(),
    ]);
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoMeta(page);
    expect(requests).toEqual([metaSdk, event.url()]);
});

test("server gate and reviewed editorial content control SDK loading and ready views", async ({ page }) => {
    const requests = await observeMeta(page, false);
    if (mode === "enabled") await page.route(metaSdk, route => route.fulfill({ contentType: "application/javascript", body: metaSdkFixture }));
    expect((await page.goto(article))?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Local editorial fixture" })).toBeVisible();
    if (mode === "enabled") {
        await expect.poll(() => metaCommands(page)).toEqual([...bootstrap(article), view(article)]);
        await visitBlog(page);
        await expectNoMeta(page);
        expect(requests).toEqual([metaSdk]);
    } else {
        await expectNoMeta(page);
        expect(requests).toEqual([]);
    }
});

for (const [locale, title, disclosure, link] of [
    ["en", "Privacy Policy", "4.C. Meta advertising measurement", "Meta Privacy Policy"],
    ["es", "Política de privacidad", "4.C. Medición publicitaria de Meta", "Política de privacidad de Meta"],
] as const) {
    test(`${locale}: the updated privacy policy is readable without exposing the document to Meta`, async ({ page }) => {
        const requests = await observeMeta(page);
        if (locale === "es") await page.setViewportSize({ width: 390, height: 844 });
        expect((await page.goto(`/${locale}/legal/privacy-policy`))?.status()).toBe(200);
        await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
        await expect(page.getByRole("heading", { name: disclosure, exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: link, exact: true })).toHaveAttribute("href", "https://www.facebook.com/privacy/policy/");
        await expectNoMeta(page);
        expect(requests).toEqual([]);
    });
}

test("a pending or blocked SDK stays out of the blog index", async ({ page }) => {
    test.skip(mode === "disabled", "Requires the enabled local fixture");
    const requests = await observeMeta(page);
    const release = Promise.withResolvers<void>();
    const requested = Promise.withResolvers<void>();
    await page.route(metaSdk, async route => {
        requested.resolve();
        await release.promise;
        await route.fulfill({ contentType: "application/javascript", body: metaSdkFixture });
    });
    try {
        expect((await page.goto(article, { waitUntil: "domcontentloaded" }))?.status()).toBe(200);
        await requested.promise;
        await visitBlog(page);
        expect(await metaCommands(page)).toBeUndefined();
    } finally {
        release.resolve();
    }
    await expectNoMeta(page);
    expect(requests).toEqual([metaSdk]);

    await page.unroute(metaSdk);
    await page.route(metaSdk, route => route.abort("blockedbyclient"));
    const failed = page.waitForEvent("requestfailed", request => request.url() === metaSdk);
    expect((await page.goto(article))?.status()).toBe(200);
    await failed;
    await visitBlog(page);
    expect(await metaCommands(page)).toBeUndefined();
    expect(requests).toEqual([metaSdk, metaSdk]);
});

test("changed content and a unique ad-click identifier remain blocked with consent", async ({ page }) => {
    test.skip(mode === "disabled", "Requires the enabled local fixture");
    const requests = await observeMeta(page);
    for (const path of ["/en/blog/profit-versus-cash-flow", "/en/about?fbclid=synthetic-click", "/en/team"]) {
        expect((await page.goto(path))?.status()).toBe(200);
        await expectNoMeta(page);
    }
    expect(requests).toEqual([]);
});

test("only reviewed tags and an origin-only referral qualify", async ({ page, baseURL }) => {
    test.skip(mode === "disabled", "Requires the enabled local fixture");
    const requests = await observeMeta(page);
    const referrer = "https://referral.example.test";
    const landing = `${baseURL}/en/about?utm_source=meta&utm_medium=paid_social&utm_campaign=public-site`;
    await page.route(metaSdk, route => route.fulfill({ contentType: "application/javascript", body: metaSdkFixture }));
    await page.route(`${referrer}/*`, route => route.fulfill({
        contentType: "text/html",
        headers: { "Referrer-Policy": route.request().url().endsWith("/origin") ? "origin" : "unsafe-url" },
        body: `<a href="${landing.replaceAll("&", "&amp;")}">About fixture</a>`,
    }));
    await page.goto(`${referrer}/origin`);
    await page.getByRole("link", { name: "About fixture" }).click();
    await expect(page).toHaveURL(landing);
    expect(await page.evaluate(() => document.referrer)).toBe(`${referrer}/`);
    await expect.poll(() => metaCommands(page)).toEqual([...bootstrap("/en/about"), view("/en/about")]);
    await expect(page.locator("main a[data-analytics='strategy_call_cta']").first()).toHaveAttribute("href", /[?&]utm_campaign=public-site(?:&|$)/);
    await page.goto(`${referrer}/full`);
    await page.getByRole("link", { name: "About fixture" }).click();
    await expect(page).toHaveURL(landing);
    expect(await page.evaluate(() => document.referrer)).toBe(`${referrer}/full`);
    await expectNoMeta(page);
    expect(requests).toEqual([metaSdk]);
});

for (const { locale, messages, opener } of [
    { locale: "en", messages: en, opener: "Privacy preferences" },
    { locale: "es", messages: es, opener: "Preferencias de privacidad" },
]) {
    test(`${locale}: default-on Meta, keyboard opt-out and re-enable leave chat consent intact`, async ({ page }) => {
        test.skip(mode === "disabled", "Requires the enabled local fixture");
        const requests = await observeMeta(page, false);
        const path = `/${locale}/about`;
        if (locale === "es") await page.setViewportSize({ width: 390, height: 900 });
        await page.route(metaSdk, route => route.fulfill({ contentType: "application/javascript", body: metaSdkFixture }));
        expect((await page.goto(path))?.status()).toBe(200);
        await expect.poll(() => metaCommands(page)).toEqual([...bootstrap(path), view(path)]);
        expect(requests).toEqual([metaSdk]);
        expect(await page.evaluate(() => localStorage.getItem("unt-meta-consent"))).toBeNull();
        await expect(page.locator("#cookie-consent-description")).toHaveCount(0);
        await page.getByRole("button", { name: opener }).first().press("Enter");
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("heading", { name: messages.MetaConsent.heading })).toBeVisible();
        await expect(dialog.getByRole("region", { name: messages.MetaConsent.heading }).getByRole("status")).toContainText(messages.MetaConsent.defaultEnabled);
        await expect(dialog.getByRole("button", { name: messages.MetaConsent.allow })).toHaveCount(0);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("unt-optional-tracking") || "null").allowed)).toBe(true);
        await Promise.all([
            page.waitForEvent("framenavigated", frame => frame === page.mainFrame()),
            dialog.getByRole("button", { name: messages.MetaConsent.deny }).press("Enter"),
        ]);
        await expectNoMeta(page);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("unt-meta-consent") || "null").allowed)).toBe(false);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("unt-optional-tracking") || "null").allowed)).toBe(true);
        expect(requests).toEqual([metaSdk]);
        await page.getByRole("button", { name: opener }).first().press("Enter");
        await page.getByRole("dialog").getByRole("button", { name: messages.MetaConsent.allow }).press("Enter");
        await expect.poll(() => metaCommands(page)).toEqual([...bootstrap(path), view(path)]);
        expect(requests).toEqual([metaSdk, metaSdk]);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("unt-optional-tracking") || "null").allowed)).toBe(true);
    });

    test(`${locale}: Essential Only stops default tracking and preserves the denial on reload`, async ({ page }) => {
        test.skip(mode === "disabled", "Requires the enabled local fixture");
        const requests = await observeMeta(page, false, { seedOptionalChoice: false });
        const path = `/${locale}/about`;
        if (locale === "es") await page.setViewportSize({ width: 390, height: 900 });
        await page.route(metaSdk, route => route.fulfill({ contentType: "application/javascript", body: metaSdkFixture }));
        await page.goto(path);
        await expect.poll(() => metaCommands(page)).toEqual([...bootstrap(path), view(path)]);
        await expect(page.locator("#cookie-consent-description")).toHaveText(messages.CookieConsent.description);
        await Promise.all([
            page.waitForEvent("framenavigated", frame => frame === page.mainFrame()),
            page.getByRole("button", { name: messages.CookieConsent.essentialOnly, exact: true }).click(),
        ]);
        await expectNoMeta(page);
        await page.reload();
        await expectNoMeta(page);
        expect(requests).toEqual([metaSdk]);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("unt-optional-tracking") || "null").allowed)).toBe(false);
    });
}

test("an opt-out older than 180 days still prevents default Meta loading", async ({ page }) => {
    const requests = await observeMeta(page, false);
    await page.addInitScript(() => localStorage.setItem("unt-meta-consent", JSON.stringify({
        version: 1, purpose: "meta_advertising", allowed: false, grantedAt: 1, expiresAt: 1000,
    })));
    await page.goto(article);
    await expectNoMeta(page);
    expect(requests).toEqual([]);
});

for (const timing of ["loaded", "pending"] as const) {
    test(`failed withdrawal stops dispatch with the ${localSdkFile ? "real" : "stub"} SDK ${timing}`, async ({ page }) => {
        test.skip(mode === "disabled", "Requires the enabled local fixture");
        const requests = await observeMeta(page);
        const body = localSdkFile ? await readFile(localSdkFile) : metaSdkFixture;
        const waitForSdk = () => page.waitForFunction(() => typeof (window as SdkWindow).fbq?.callMethod === "function");
        const requested = Promise.withResolvers<void>();
        const release = Promise.withResolvers<void>();
        await page.route(metaSdk, async route => {
            requested.resolve();
            if (timing === "pending") await release.promise;
            await route.fulfill({ contentType: "application/javascript", body });
        });
        const navigations: string[] = [];
        const before = timing === "loaded" && !localSdkFile ? [...bootstrap(article), view(article)] : [];
        const after = [...before, [article, "consent", "revoke"]];
        try {
            expect((await page.goto(article, { waitUntil: "domcontentloaded" }))?.status()).toBe(200);
            await requested.promise;
            if (timing === "loaded") {
                if (localSdkFile) {
                    await waitForSdk();
                    await page.evaluate(() => {
                        const win = window as SdkWindow;
                        const pixel = win.fbq!;
                        const dispatch = pixel.callMethod!;
                        const commands: unknown[][] = win.__metaFixtureCommands = [];
                        pixel.callMethod = function (...args) {
                            commands.push([location.pathname, ...args]);
                            dispatch.apply(this, args);
                        };
                    });
                } else await expect.poll(() => metaCommands(page)).toEqual(before);
            }
            await page.evaluate(() => {
                const { setItem, removeItem } = Storage.prototype;
                Storage.prototype.setItem = function (key, value) {
                    if (key === "unt-meta-consent" || key === "unt-meta-consent-denied") throw new DOMException("Tested storage failure", "SecurityError");
                    setItem.call(this, key, value);
                };
                Storage.prototype.removeItem = function (key) {
                    if (key === "unt-meta-consent") throw new DOMException("Tested storage failure", "SecurityError");
                    removeItem.call(this, key);
                };
            });
            page.on("request", request => {
                // Next can report same-document history updates as frame navigations.
                if (request.isNavigationRequest() && request.frame() === page.mainFrame()) navigations.push(request.url());
            });
            await page.getByRole("button", { name: "Privacy preferences" }).first().press("Enter");
            const dialog = page.getByRole("dialog");
            await dialog.getByRole("button", { name: en.MetaConsent.deny }).press("Enter");
            await expect(dialog.getByRole("alert")).toHaveText(en.MetaConsent.unavailable);
            if (localSdkFile && timing === "pending") {
                expect(await page.evaluate(() => (window as SdkWindow).fbq?.queue)).toEqual([["consent", "revoke"]]);
            }
        } finally {
            release.resolve();
        }
        if (localSdkFile) await waitForSdk();
        if (!localSdkFile || timing === "loaded") await expect.poll(() => metaCommands(page)).toEqual(after);
        await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(en.MetaConsent.unavailable);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("unt-meta-consent") || "null").allowed)).toBe(true);
        expect(navigations).toEqual([]);
        await page.keyboard.press("Escape");
        // The blog opens in a clean document. Preserve the old SDK log up to pagehide.
        await page.evaluate(() => window.addEventListener("pagehide", () => {
            sessionStorage.setItem("fixture-last-commands", JSON.stringify((window as SdkWindow).__metaFixtureCommands ?? []));
        }, { once: true }));
        await visitBlog(page);
        await expectNoMeta(page);
        if (!localSdkFile || timing === "loaded") {
            expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("fixture-last-commands") ?? "null"))).toEqual(after);
        }
        if (!localSdkFile) expect(requests).toEqual([metaSdk]);
    });
}
