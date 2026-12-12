import { expect, test } from "./fixtures";

const viewportWidths = [375, 768, 1024, 1280, 1366, 1440, 1600, 1728, 1920];

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL as "chrome" | undefined });

test.describe("homepage late-funnel CTA", () => {
    for (const width of viewportWidths) {
        test(`keeps booking details and action adjacent at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 1000 });
            await page.goto(process.env.HOMEPAGE_URL ?? "/en", { waitUntil: "domcontentloaded" });

            const section = page.locator("section").filter({ has: page.getByRole("heading", { name: "You know the options. Now clarify the next step." }) });
            await expect(section).toBeVisible();
            await section.scrollIntoViewIfNeeded();
            const cta = section.getByRole("link", { name: "Book a Strategy Call" });
            await expect(cta).toHaveAttribute("href", /\/en\/book\?returnTo=/);
            await expect(cta).toHaveAttribute("data-analytics", "strategy_call_cta");

            const layout = await section.evaluate((element) => {
                const container = element.querySelector<HTMLElement>(":scope > div");
                const grid = container?.querySelector<HTMLElement>(":scope > div");
                const [, , details, action] = grid ? [...grid.children].map((child) => child.getBoundingClientRect()) : [];
                const button = element.querySelector<HTMLAnchorElement>("a");
                const buttonBox = button?.getBoundingClientRect();
                return {
                    containerWidth: Math.round(container?.getBoundingClientRect().width ?? 0),
                    columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0,
                    gap: details && action ? Math.round(action.x >= details.right ? action.left - details.right : action.top - details.bottom) : 0,
                    buttonHeight: Math.round(buttonBox?.height ?? 0),
                    pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
                };
            });

            expect(layout.containerWidth).toBeLessThanOrEqual(1536);
            expect(layout.columns).toBe(width >= 1440 ? 4 : width >= 768 ? 2 : 1);
            expect(layout.gap).toBe(24);
            expect(layout.buttonHeight).toBeGreaterThanOrEqual(56);
            expect(layout.pageOverflow).toBe(false);
        });
    }

    test("uses an internal booking destination with visible focus and pressed states", async ({ page }) => {
        await page.goto(process.env.HOMEPAGE_URL ?? "/en", { waitUntil: "domcontentloaded" });
        const section = page.locator("#contact");
        const cta = section.getByRole("link", { name: "Book a Strategy Call" });
        await expect(cta).toHaveClass(/focus-visible:outline-\[3px\]/);
        await expect(cta).toHaveClass(/focus-visible:ring-gold-300/);
        await expect(cta).toHaveClass(/active:bg-gold-600/);
        await expect(cta).not.toContainText(/accepting new advisory clients/i);
        await expect(section.getByText("30 minutes", { exact: true })).toBeVisible();
        await expect(cta).toHaveAccessibleDescription("No sales pressure. Just practical advice.");
    });
});
