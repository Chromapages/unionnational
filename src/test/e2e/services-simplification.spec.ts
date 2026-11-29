import { expect, test } from "./fixtures";

const firstSteps = [
  { slug: "tax-planning", en: "Plan ahead for taxes", es: "Planificar mis impuestos", heading: /filing is not a strategy|tax|fiscal|impuestos/i },
  { slug: "strategic-bookkeeping", en: "Catch up on books", es: "Poner al día mis libros", heading: /bookkeeping|books|contabilidad|libros/i },
  { slug: "back-taxes-irs-tax-resolution", en: "Get help with an IRS notice", es: "Aviso del IRS", heading: { en: "Back Taxes & IRS Tax Resolution", es: "Impuestos atrasados y resolución de deudas con el IRS." } },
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
    test(`Services offers localized first steps and preserves recommendations: ${locale}, ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}/services`);
      const experience = page.getByTestId("services-experience");
      const chooser = experience.locator("#construction-services");
      const tabs = chooser.getByRole("tab");
      const panel = chooser.getByRole("tabpanel");
      const essentialOnly = page.getByRole("button", { name: /^(Essential Only|Solo Esenciales)$/i });
      await essentialOnly.waitFor({ timeout: 4_000 }).catch(() => {});
      if (await essentialOnly.isVisible()) {
        await essentialOnly.press("Enter");
        await expect(essentialOnly).toBeHidden();
      }
      await expect(tabs).toHaveCount(5);
      await expect(panel).toHaveCount(1);
      for (const step of firstSteps) {
        const tab = chooser.getByRole("tab", { name: step[locale], exact: true });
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
        await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveText(step.heading instanceof RegExp ? step.heading : step.heading[locale]);
        await page.goBack();
        await expect(chooser).toBeVisible();
      }
      for (const [index, slugs] of recommendations.entries()) {
        await tabs.nth(index).click();
        const comparison = panel.locator("details");
        if (index < 2) {
          await expect(comparison).not.toHaveAttribute("open", "");
          await comparison.locator("summary").press("Enter");
          await expect(comparison).toHaveAttribute("open", "");
        } else {
          await expect(comparison).toHaveCount(0);
        }
        const hrefs = await panel.getByRole("link").and(panel.locator("a[data-service-href]")).evaluateAll(elements => elements.map(element => element.getAttribute("href")));
        expect(hrefs).toEqual(slugs.map(slug => `/${locale}/${slug}`));
      }
      await tabs.last().press("Home");
      await expect(tabs.first()).toBeFocused();
      await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
      await tabs.first().press("ArrowRight");
      await expect(tabs.nth(1)).toBeFocused();
      await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
      await tabs.nth(1).press("End");
      await expect(tabs.last()).toBeFocused();
      await tabs.last().press("ArrowRight");
      await expect(tabs.first()).toBeFocused();
      const assessment = experience.getByRole("region", { name: locale === "en" ? "Not sure where to start?" : "¿No sabe por dónde empezar?" });
      await expect(assessment.getByRole("link", { name: locale === "en" ? "Take the free assessment" : "Realice la evaluación gratuita" })).toHaveAttribute("href", `/${locale}/health-check`);
      await expect(experience.locator(`#services-process-results a[href="/${locale}/industries#torres-story"]`)).toBeVisible();
      await expect(experience.locator("#services-common-questions details")).toHaveCount(4);
      await expect(experience.locator('a[data-analytics="strategy_call_cta"]')).toHaveCount(3);
      await expect(experience.locator("#support-plans")).toContainText(locale === "en" ? "annual tax-return filing" : "declaración anual");
      expect(await page.evaluate(() => document.body.scrollWidth > innerWidth)).toBe(false);
    });
  }
}

test("Services FAQ keeps a single open answer and updates its decision guide", async ({ page }) => {
  await page.goto("/en/services");
  // Dismiss the client-rendered notice before testing React's FAQ guidance.
  await page.getByRole("button", { name: "Essential Only", exact: true }).click();
  const faq = page.locator("#services-common-questions");
  const cards = faq.locator("details");
  const guide = faq.locator("#services-faq-guide ul");
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(0)).toHaveAttribute("open", "");
  const originalGuidance = await guide.textContent();
  const summary = cards.nth(1).locator("summary");
  await summary.focus();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cards.nth(1)).toHaveAttribute("open", "");
  await expect(cards.nth(0)).not.toHaveAttribute("open", "");
  await expect(guide).not.toHaveText(originalGuidance || "");
  await expect(faq.locator('a[data-analytics="strategy_call_cta"]')).toHaveCount(1);
  await expect(faq.locator('a[href="#support-plans"]')).toBeVisible();
});
