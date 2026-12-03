import { test, expect } from "./fixtures";

const sdk = "https://connect.facebook.net/en_US/fbevents.js";
const metaHost = /(^|\.)(facebook\.com|facebook\.net|fbcdn\.net)$/;

test.use({ serviceWorkers: "block" });

test("the server Meta activation gate controls SDK loading even with stored consent", async ({ page }) => {
    test.setTimeout(120_000);
    const mode = process.env.PLAYWRIGHT_META_FIXTURE_MODE;
    if (mode !== "enabled" && mode !== "disabled") throw new Error("Run through scripts/test-shop-privacy.mjs --meta-pixel=<mode>");
    await page.addInitScript(() => {
        localStorage.setItem("unt-optional-tracking", JSON.stringify({ version: 1, allowed: true, expiresAt: Date.now() + 600_000 }));
    });
    const metaRequests: string[] = [];
    page.on("request", request => {
        if (metaHost.test(new URL(request.url()).hostname)) metaRequests.push(request.url());
    });
    if (mode === "enabled") {
        await page.route(sdk, route => route.fulfill({ contentType: "application/javascript", body: "/* Isolated Meta gate fixture. */" }));
    }

    expect((await page.goto("/en/about"))?.status()).toBe(200);
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
    if (mode === "enabled") {
        await expect.poll(() => page.evaluate(() => (window as Window & { fbq?: { queue: unknown[][] } }).fbq?.queue)).toEqual([
            ["init", "100000000000001"], ["track", "PageView"],
        ]);
        expect(metaRequests).toEqual([sdk]);
    } else {
        await page.waitForLoadState("networkidle");
        await expect(page.locator("#meta-pixel-library")).toHaveCount(0);
        expect(await page.evaluate(() => "fbq" in window || "_fbq" in window)).toBe(false);
        expect(metaRequests).toEqual([]);
    }
});
