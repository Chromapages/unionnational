import { expect, test, type Page } from "./fixtures";

async function openServices(page: Page, locale: "en" | "es") {
  await page.goto(`${process.env.SERVICES_TEST_ORIGIN ?? ""}/${locale}/services`);
  const essentialOnly = page.getByRole("button", { name: /^(Essential Only|Solo Esenciales)$/i });
  await essentialOnly.press("Enter");
  await expect(essentialOnly).toBeHidden();
}

const firstSteps = [
  { slug: "tax-planning", en: "Plan ahead for taxes", es: "Planificar mis impuestos", heading: /filing|presentar impuestos/i },
  { slug: "strategic-bookkeeping", en: "Catch up on books", es: "Poner al día mis libros", heading: /bookkeeping|books|contabilidad|libros/i },
  { slug: "back-taxes-irs-tax-resolution", en: "Get help with an IRS notice", es: "Aviso del IRS", heading: /IRS/i },
];

const recommendations = [
  ["tax-planning", "s-corp-tax-advantage", "tax-preparation-and-filing"],
  ["strategic-bookkeeping", "fractional-cfo", "payroll-services"],
  [],
  ["fractional-cfo", "strategic-bookkeeping", "tax-planning"],
  ["new-business-formation", "payroll-services", "tax-preparation-and-filing"],
];

for (const locale of ["en", "es"] as const) {
  for (const width of [390, 1280]) {
    test(`Services supports quick paths and keeps all recommendations: ${locale}, ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openServices(page, locale);
      const experience = page.getByTestId("services-experience");
      const chooser = experience.locator("#construction-services");
      const tabs = chooser.getByRole("tab");
      const panel = chooser.getByRole("tabpanel");
      await expect(tabs).toHaveCount(5);
      for (const step of firstSteps) {
        const tab = chooser.getByRole("tab", { name: step[locale] });
        await tab.click();
        await expect(tab).toHaveAttribute("aria-selected", "true");
        await expect(panel).toContainText(locale === "en" ? "What we’ll discuss first" : "De qué hablaremos primero");
        const action = panel.getByRole("link");
        await expect(action).toHaveCount(1);
        await expect(action).toHaveAttribute("href", `/${locale}/${step.slug}`);
        await page.keyboard.press("Tab");
        await expect(panel).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(action).toBeFocused();
        await action.press("Enter");
        await expect(page).toHaveURL(new RegExp(`/${locale}/${step.slug}$`), { timeout: 20_000 });
        await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveText(step.heading);
        await page.goBack();
        await expect(chooser).toBeVisible();
      }

      for (const [index, slugs] of recommendations.entries()) {
        if (!slugs.length) continue;
        await tabs.nth(index).click();
        if (index < 2) await panel.locator("summary").press("Enter");
        const hrefs = await panel.locator("a[data-service-href]:visible").evaluateAll(elements => elements.map(element => element.getAttribute("href")));
        expect(hrefs).toEqual(slugs.map(slug => `/${locale}/${slug}`));
      }
      await tabs.last().press("Home");
      await expect(tabs.first()).toBeFocused();
      await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
      await tabs.nth(0).press("ArrowRight");
      await expect(tabs.nth(1)).toBeFocused();
      await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
      await tabs.nth(1).press("End");
      await expect(tabs.last()).toBeFocused();
      await tabs.last().press("ArrowRight");
      await expect(tabs.first()).toBeFocused();
      await expect(experience.locator("#services-common-questions [data-slot=accordion-trigger]")).toHaveCount(4);
      await expect(experience.locator('a[data-analytics="strategy_call_cta"]')).toHaveCount(3);
      await expect(experience.locator("#support-plans").getByRole("link", { name: locale === "en" ? "View all pricing" : "Ver todos los precios" })).toHaveAttribute("href", `/${locale}/pricing`);
      expect(await page.evaluate(() => document.body.scrollWidth > innerWidth)).toBe(false);
    });
  }
}

test("Services FAQ keeps a single open answer and updates its decision guide", async ({ page }) => {
  await openServices(page, "en");
  const faq = page.locator("#services-common-questions");
  const questions = faq.locator("[data-slot=accordion-trigger]");
  const guide = faq.locator("#services-faq-guide ul");
  await expect(questions).toHaveCount(4);
  await expect(questions.nth(0)).toHaveAttribute("aria-expanded", "true");
  const originalGuidance = await guide.textContent();
  await questions.first().scrollIntoViewIfNeeded();
  await questions.first().focus();
  await expect(questions.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(questions.nth(1)).toBeFocused();
  await questions.nth(1).press("Enter");
  await expect(questions.nth(1)).toHaveAttribute("aria-expanded", "true");
  await expect(questions.nth(0)).toHaveAttribute("aria-expanded", "false");
  await expect(guide).not.toHaveText(originalGuidance || "");
  await questions.nth(1).press("Space");
  await expect(questions.nth(1)).toHaveAttribute("aria-expanded", "false");
  await expect(guide).not.toHaveText(originalGuidance || "");
  await expect(faq.locator('a[data-analytics="strategy_call_cta"]')).toHaveCount(1);
  await expect(faq.locator('a[href="#support-plans"]')).toBeVisible();
});
