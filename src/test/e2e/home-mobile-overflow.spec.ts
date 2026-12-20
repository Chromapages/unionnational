import { expect, test } from "./fixtures";

const mobileWidths = [320, 375, 414, 428];

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL as "chrome" | undefined });

test.describe("homepage mobile viewport", () => {
    for (const width of mobileWidths) {
        test(`does not overflow horizontally at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 844 });
            await page.goto(process.env.HOMEPAGE_URL ?? "/en", { waitUntil: "domcontentloaded" });
            await page.getByRole("heading", { level: 1 }).waitFor();

            await page.evaluate(() => document.fonts.ready);
            const logos = page.locator("#home-client-logos button");
            if (await logos.count()) {
                await expect(logos).toHaveCSS("overflow-x", "hidden");
                expect(await logos.evaluate(button => button.clientWidth)).toBeLessThanOrEqual(width);
            }
            const overflowingElements = await page.evaluate(() => {
                const viewportWidth = document.documentElement.clientWidth;

                return [...document.querySelectorAll<HTMLElement>("*")]
                    .filter((element) => {
                        // The logo marquee and decorative circles intentionally extend inside clipped containers.
                        if (element.closest("#home-client-logo-names, #home-client-logos button, #back-taxes-irs-tax-resolution > [aria-hidden=true]")) return false;
                        const overflowX = window.getComputedStyle(element).overflowX;
                        if (element.id === "back-taxes-irs-tax-resolution" && overflowX === "hidden") return false;
                        return element.scrollWidth > viewportWidth && !["auto", "scroll"].includes(overflowX);
                    })
                    .map((element) => ({
                        tag: element.tagName.toLowerCase(),
                        className: element.className,
                        id: element.id,
                        scrollWidth: element.scrollWidth,
                    }));
            });

            const documentScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
            const clearanceViolations = await page.evaluate(() => {
                const viewportWidth = document.documentElement.clientWidth;
                const selectors = [
                    "#hero-heading",
                    "#hero-heading + p",
                    'section[aria-labelledby="hero-heading"] a[href*="unionnationaltaxsolution.com/application-"]',
                    '#hero-heading ~ p:last-child',
                    "header button",
                ];

                return selectors.flatMap((selector) => [...document.querySelectorAll<HTMLElement>(selector)]
                    .map((element) => {
                        const { left, right, width: elementWidth } = element.getBoundingClientRect();
                        return { selector, left, right, elementWidth };
                    })
                    .filter(({ left, right, elementWidth }) => elementWidth > 0 && (left < 16 || right > viewportWidth - 16)));
            });

            expect(documentScrollWidth).toBeLessThanOrEqual(width);
            expect(overflowingElements).toEqual([]);
            expect(clearanceViolations).toEqual([]);
        });
    }
});
