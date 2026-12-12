import { expect, test } from "./fixtures";

const viewports = [
    { width: 320, columns: 0, padding: 24 },
    { width: 375, columns: 0, padding: 24 },
    { width: 768, columns: 1, padding: 24 },
    { width: 1024, columns: 3, padding: 32 },
    { width: 1280, columns: 3, padding: 32 },
    { width: 1440, columns: 3, padding: 32 },
];

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL as "chrome" | undefined });

test.describe("Client Results responsive layout", () => {
    for (const viewport of viewports) {
        test(`uses ${viewport.columns ? `${viewport.columns} grid columns` : "a horizontal carousel"} at ${viewport.width}px`, async ({ page }) => {
            await page.setViewportSize({ width: viewport.width, height: 1000 });
            await page.goto(process.env.HOMEPAGE_URL ?? "/en", { waitUntil: "domcontentloaded" });

            const section = page.locator("#client-results");
            const grid = section.getByRole("region");
            await expect(grid).toBeVisible();
            await expect(grid.locator("figure")).toHaveCount(3);

            const layout = await grid.evaluate((element) => {
                const style = getComputedStyle(element);
                const card = element.querySelector<HTMLElement>("figure")!;
                return {
                    display: style.display,
                    columns: style.gridTemplateColumns.split(" ").length,
                    scrollable: style.overflowX === "auto" && element.scrollWidth > element.clientWidth,
                    padding: Number.parseFloat(getComputedStyle(card).paddingLeft),
                    documentScrollWidth: document.documentElement.scrollWidth,
                };
            });

            expect(layout.display).toBe(viewport.columns ? "grid" : "flex");
            if (viewport.columns) expect(layout.columns).toBe(viewport.columns);
            expect(layout.scrollable).toBe(!viewport.columns);
            expect(layout.padding).toBe(viewport.padding);
            expect(layout.documentScrollWidth).toBeLessThanOrEqual(viewport.width);
        });
    }

    for (const width of [375, 768]) {
        test(`keeps long review and caption content contained at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 1000 });
            await page.goto(process.env.HOMEPAGE_URL ?? "/en", { waitUntil: "domcontentloaded" });

            const section = page.locator("#client-results");
            await expect(section).toBeVisible();
            await section.evaluate((element) => {
                element.querySelectorAll("figcaption p").forEach((item) => {
                    item.textContent = "A detailed explanation of the business change, financial decisions, and ongoing implementation work needed to support a complex multi-state operating plan.";
                });
                element.querySelectorAll("blockquote").forEach((item) => {
                    item.textContent = "The team gave us a detailed roadmap that made our financial priorities clear, coordinated the operational work, and helped us make confident decisions throughout a complicated growth period.";
                });
            });

            const measurements = await section.evaluate((element) => ({
                overflow: element.scrollWidth > document.documentElement.clientWidth,
                cards: [...element.querySelectorAll<HTMLElement>("figure")].map((card) => {
                    const caption = card.querySelector<HTMLElement>("figcaption");
                    const cardBox = card.getBoundingClientRect();
                    const captionBox = caption?.getBoundingClientRect();
                    return {
                        overflow: card.scrollHeight > card.clientHeight || card.scrollWidth > card.clientWidth,
                        captionInset: captionBox ? Math.round(cardBox.bottom - captionBox.bottom) : null,
                    };
                }),
            }));

            expect(measurements.overflow).toBe(false);
            expect(measurements.cards).toHaveLength(3);
            for (const card of measurements.cards) {
                expect(card.overflow).toBe(false);
                expect(card.captionInset).toBeGreaterThanOrEqual(24);
            }
        });
    }
});
