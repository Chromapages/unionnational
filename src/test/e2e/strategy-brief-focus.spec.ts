import { expect, test } from "./fixtures";

const noticeSelector = "section[aria-labelledby='cookie-consent-title']";

for (const { locale, width, height, linkName } of [
    { locale: "en", width: 667, height: 375, linkName: "Book a Tax Strategy Call" },
    { locale: "en", width: 320, height: 568, linkName: "Book a Tax Strategy Call" },
    { locale: "es", width: 320, height: 568, linkName: "Reserve una llamada de estrategia fiscal" },
]) {
    test(`first-visit Tab exposes the ${locale} strategy link at ${width}×${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(`/${locale}#how-it-works`, { waitUntil: "domcontentloaded" });
        const notice = page.locator(noticeSelector);
        const link = page.locator("#how-it-works").getByRole("link", { name: linkName, exact: true });
        await expect(notice).toBeVisible();
        await expect(notice.getByRole("button")).toHaveCount(2);
        for (const button of await notice.getByRole("button").all()) await expect(button).toBeEnabled();
        await expect(link).toHaveAttribute("href", `/${locale}/book?returnTo=%2F%23how-it-works`);
        await expect(link).toHaveAttribute("data-analytics", "strategy_call_cta");

        // A fragment load can put the browser's tab cursor at the end of
        // the document. Start at the skip link, then use the real tab order.
        await page.locator('a[href="#main-content"]').focus();
        for (let i = 0; i < 80; i++) {
            await page.keyboard.press("Tab");
            if (await link.evaluate((element) => element === document.activeElement)) break;
        }
        await expect(link).toBeFocused();
        expect(await link.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
        await expect.poll(() => link.evaluate((element, selector) => {
            const linkBox = element.getBoundingClientRect();
            const banner = document.querySelector(selector)!.getBoundingClientRect();
            const header = document.querySelector(".site-header")!.getBoundingClientRect();
            const points = [0.2, 0.5, 0.8].map((fraction) => linkBox.left + fraction * linkBox.width).flatMap((x) =>
                [linkBox.top + 2, linkBox.y + linkBox.height / 2, linkBox.bottom - 2].map((y) => [x, y] as const),
            );
            return {
                aboveNotice: linkBox.bottom <= banner.top,
                belowHeader: linkBox.top >= header.bottom,
                clearHitPoints: points.filter(([x, y]) => element.contains(document.elementFromPoint(x, y))).length,
            };
        }, noticeSelector)).toEqual({ aboveNotice: true, belowHeader: true, clearHitPoints: 9 });
        await expect(notice).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/${locale}#how-it-works$`));
    });
}

test("updates the first-visit inset on resize and removes it on dismissal", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 667, height: 375 });
    await page.goto("/es#how-it-works", { waitUntil: "domcontentloaded" });
    const notice = page.locator(noticeSelector);
    const link = page.locator("#how-it-works").getByRole("link", { name: "Reserve una llamada de estrategia fiscal", exact: true });
    await expect(notice).toBeVisible();
    const expectInset = () => expect.poll(() => link.evaluate((element, selector) => {
        const rect = document.querySelector(selector)!.getBoundingClientRect();
        return Math.round(Number.parseFloat(getComputedStyle(element).scrollMarginBottom) - (innerHeight - rect.top));
    }, noticeSelector)).toBe(8);
    await expectInset();
    const originalHeight = (await notice.boundingBox())!.height;
    await page.setViewportSize({ width: 320, height: 568 });
    await expect.poll(async () => (await notice.boundingBox())!.height).toBeGreaterThan(originalHeight);
    await expectInset();
    await notice.getByRole("button", { name: "Solo Esenciales" }).click();
    await expect(notice).toBeHidden();
    await expect(link).toHaveCSS("scroll-margin-bottom", "8px");
});
