import { test, expect, type Page } from "./fixtures";

for (const locale of ["en", "es"]) {
  test(`${locale} estimator shortcut opens the localized S-Corp evaluation`, async ({ page }) => {
    await page.goto(`/${locale}/scorp-estimator`);
    await expect(page).toHaveURL(`/${locale}/s-corp-tax-advantage`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(
      locale === "es" ? "¿Una S-Corp es realmente adecuada para su negocio?" : "Is an S-Corp actually right for your business?"
    );
    const booking = main.getByRole("link", {
      name: locale === "es" ? "Reservar una evaluación S-Corp" : "Book an S-Corp Evaluation",
    }).first();
    await expect(booking).toHaveAttribute("href", `/${locale}/book`);
    await main.locator('a[href="#included"]').first().click();
    await expect(main.locator("#included")).toBeInViewport();
    await booking.press("Enter");
    await expect(page).toHaveURL(`/${locale}/book`);
  });
}

async function continueTo(page: Page, step: number) {
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText(`Step ${step} of 4`, { exact: true })).toBeVisible();
  await expect(page.getByText(`${step * 25}%`, { exact: true })).toBeVisible();
}

async function completeBusinessSteps(page: Page, entity: string) {
  await page.goto("/scorp-estimator");
  await expect(page.getByText("Step 1 of 4")).toBeVisible();
  await expect(page.getByRole("button", { name: "Back", exact: true })).toBeDisabled();
  await page.getByRole("radio", { name: entity }).check();
  await page.getByLabel("Niche vertical").selectOption("CONSTRUCTION");
  await continueTo(page, 2);
  await page.getByRole("radio", { name: "$250K - $500K" }).check();
  await page.getByLabel("Estimated annual net profit as a number").fill("200000");
  await continueTo(page, 3);
  await page.getByRole("radio", { name: /plan better year-round/ }).check();
  await page.getByRole("radio", { name: /address this right away/ }).check();
  await continueTo(page, 4);
}

async function fillContact(page: Page) {
  await page.getByLabel("First name").fill("Test");
  await page.getByLabel("Last name").fill("Owner");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
}

test("invalid contact and profit block progress and edits survive back navigation", async ({ page }) => {
  await completeBusinessSteps(page, "Sole Proprietor");
  const submit = page.getByRole("button", { name: "See My Estimate" });
  await submit.click();
  await expect(page.getByText("First name, last name, and email are required.")).toBeVisible();
  await fillContact(page);
  const back = page.getByRole("button", { name: "Back", exact: true });
  await back.click();
  await expect(page.getByRole("radio", { name: /plan better year-round/ })).toBeChecked();
  await back.click();
  const profit = page.getByLabel("Estimated annual net profit as a number");
  await expect(profit).toHaveValue("200000");
  await profit.fill("1000001");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Estimated net profit must be between $0 and $1,000,000.")).toBeVisible();
  await profit.fill("150000");
  await back.click();
  await expect(page.getByRole("radio", { name: "Sole Proprietor" })).toBeChecked();
  await expect(page.getByLabel("Niche vertical")).toHaveValue("CONSTRUCTION");
  await continueTo(page, 2);
  await expect(profit).toHaveValue("150000");
  await continueTo(page, 3);
  await continueTo(page, 4);
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("test@example.com");
});

for (const entity of ["Single-Member LLC", "Already an S-Corp"]) {
  test(`${entity} receives the appropriate estimate and booking option`, async ({ page }) => {
    const existing = entity === "Already an S-Corp";
    if (existing) await page.setViewportSize({ width: 375, height: 812 });
    await completeBusinessSteps(page, entity);
    await fillContact(page);
    await page.route("/api/ghl-intake", route => route.fulfill({ json: { success: true } }));
    const sent = page.waitForRequest(request => request.url().endsWith("/api/ghl-intake") && request.method() === "POST");
    await page.getByRole("button", { name: "See My Estimate" }).click();
    expect((await sent).postDataJSON()).toMatchObject({
      contact: { firstName: "Test", lastName: "Owner", email: "test@example.com" },
      business: { entityType: existing ? "S_CORP" : "LLC", estimatedNetProfit: 200000, nicheVertical: "CONSTRUCTION", annualRevenueBand: "250K_500K" },
      intent: { primaryPainPoint: "YEAR_ROUND_PLANNING", urgencyLevel: "HIGH" },
      results: { highIntentFlag: true, fitScore: existing ? 80 : 100, scorpEstimatedSavings: existing ? 0 : 9874 },
    });
    await expect(page).toHaveURL("/scorp-estimator/results");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      existing ? "Your corporation calls for a structure review" : "Proper S-Corp structure"
    );
    if (existing) await expect(page.getByText("Annual Estimate")).toHaveCount(0);
    else await expect(page.getByText("$9,874", { exact: true }).first()).toBeVisible();
    const booking = page.getByRole("link", { name: existing ? "Book a Discovery Call" : "Book Your S-Corp Evaluation" });
    await expect(booking).toHaveAttribute("href", "/book");
    await booking.click();
    await expect(page).toHaveURL("/en/book");
    expect(await page.evaluate(() => sessionStorage.getItem("scorp-estimator-result"))).toBeNull();
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
    // A copied results link must not expose a previous visitor's estimate.
    const revisit = await page.context().newPage();
    await revisit.goto("/scorp-estimator/results");
    await expect(revisit.getByRole("heading", { name: "Start your S-Corp estimate" })).toBeVisible();
  });
}
