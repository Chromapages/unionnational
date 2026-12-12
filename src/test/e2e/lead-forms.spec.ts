import { test, expect } from "./fixtures";
import { IntakeFormPage } from "./pages/lead-forms.pages";

test.describe("Lead Form Submission", () => {
  let intakeFormPage: IntakeFormPage;

  test.beforeEach(async ({ page }) => {
    intakeFormPage = new IntakeFormPage(page);
  });

  test("primary lead form submit path - complete intake and verify success", async ({ page }) => {
    await intakeFormPage.goto();

    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Alexandra",
      lastName: "Rivera",
      companyName: "Rivera Financial Group",
      email: "alexandra@riverafinancialgroup.com",
      phone: "(305) 555-0147",
    });

    await expect(intakeFormPage.firstNameInput).toHaveValue("Alexandra");
    await expect(intakeFormPage.lastNameInput).toHaveValue("Rivera");
    await expect(intakeFormPage.companyNameInput).toHaveValue("Rivera Financial Group");

    await intakeFormPage.next("Operating Scale");

    await intakeFormPage.fillStep2(
      "Professional Services",  // industry
      "Florida",                 // state
      "Service-Based",          // businessType
      "$100k-$500k"             // revenueRange
    );

    await intakeFormPage.next("Financial Health");

    await intakeFormPage.fillStep3(
      "LLC (Single)",           // entityType
      "Yes, I have an accountant", // hasAccountant
      "Books are current"        // booksStatus
    );

    await intakeFormPage.next("Strategic Priorities");

    await intakeFormPage.fillStep4(
      "I'm making great revenue but I need better tax planning to keep more of what I earn.",
      ["S-Corp Advantage", "Proactive Tax Planning"]
    );

    await intakeFormPage.next("Deployment Urgency");

    await intakeFormPage.fillStep5(
      "Immediate (This month)",  // urgency
      "Yes, ready to invest in strategy", // investmentWillingness
      "Receive Email Summary"   // preferredNextStep
    );

    const payload = await intakeFormPage.submit();
    expect(payload).toMatchObject({
      contact: { first_name: "Alexandra", last_name: "Rivera" },
      business: { revenue_range_label: "$100k-$500k", entity_type: "LLC_SINGLE" },
      intent: { services_of_interest: ["S-Corp Advantage", "Proactive Tax Planning"] },
      answers: { books_status: "Books are current" },
    });
    await expect(intakeFormPage.scheduleCallButton).toBeVisible();
    await expect(intakeFormPage.homepageButton).toBeVisible();
  });

  test("lead form step 1 validation - requires mandatory fields", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await page.getByRole("button", { name: "Continue Path" }).click();

    await expect(intakeFormPage.firstNameInput).toBeVisible();
    for (const message of [
      "First name is required", "Last name is required", "Company name is required",
      "Valid email required", "Valid phone required",
    ]) {
      await expect(page.getByText(message, { exact: true })).toBeVisible();
    }
  });

  test("lead form multi-step navigation - back and forth through steps", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Michael",
      lastName: "Torres",
      companyName: "Torres Consulting",
      email: "michael@torresconsulting.com",
      phone: "(512) 555-0199",
    });

    await intakeFormPage.next("Operating Scale");
    await intakeFormPage.fillStep2("Construction", "Texas", "Service-Based", "$500k-$1M");

    await intakeFormPage.next("Financial Health");
    await intakeFormPage.fillStep3("LLC (Multi)", "I do it myself", "Books are current");

    await intakeFormPage.next("Strategic Priorities");
    await expect(intakeFormPage.painPointTextarea).toBeVisible();
    await intakeFormPage.back("Financial Health");
    const entity = page.getByRole("button", { name: "LLC (Multi)", exact: true });
    await expect(entity).toHaveAttribute("aria-pressed", "true");
    await expect(entity).toHaveClass(/bg-brand-900/);

    await intakeFormPage.back("Operating Scale");

    await expect(intakeFormPage.industrySelect).toHaveValue("Construction");
    await expect(intakeFormPage.stateInput).toHaveValue("Texas");

    await intakeFormPage.back("Core Profile");

    await expect(intakeFormPage.firstNameInput).toHaveValue("Michael");
    await expect(intakeFormPage.lastNameInput).toHaveValue("Torres");
  });

  test("lead form service interest selection - multi-select checkboxes", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Jennifer",
      lastName: "Walsh",
      companyName: "Walsh Digital Agency",
      email: "jennifer@walshdigital.com",
      phone: "(415) 555-0288",
    });

    await intakeFormPage.next("Operating Scale");
    await intakeFormPage.fillStep2("Other", "California", "Service-Based", "$100k-$500k");

    await intakeFormPage.next("Financial Health");
    await intakeFormPage.fillStep3("Sole Proprietorship", "I have a bookkeeper only", "Somewhat behind");

    await intakeFormPage.next("Strategic Priorities");
    await intakeFormPage.fillStep4(
      "Need help understanding my tax situation as I scale.",
      ["S-Corp Advantage", "Fractional CFO Strategy", "Strategic Visibility/Books"]
    );

    const checkedBoxes = page.locator("input[type='checkbox']:checked");
    const count = await checkedBoxes.count();
    expect(count).toBe(3);

    await intakeFormPage.next("Deployment Urgency");
    await intakeFormPage.fillStep5("1-3 Months", "Maybe, depending on ROI", "Receive Email Summary");

    const payload = await intakeFormPage.submit();
    expect(payload.intent.services_of_interest).toEqual([
      "S-Corp Advantage", "Fractional CFO Strategy", "Strategic Visibility/Books",
    ]);
  });

  test("lead form urgency selection - immediate booking choice", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Robert",
      lastName: "Kim",
      companyName: "Kim & Associates",
      email: "robert@kimassociates.com",
      phone: "(206) 555-0334",
    });

    await intakeFormPage.next("Operating Scale");
    await intakeFormPage.fillStep2("Real Estate", "Washington", "Brick & Mortar", "$1M-$3M");

    await intakeFormPage.next("Financial Health");
    await intakeFormPage.fillStep3("S-Corp", "Yes, I have an accountant", "Books are current");

    await intakeFormPage.next("Strategic Priorities");
    await intakeFormPage.fillStep4("Need comprehensive tax strategy for growing real estate portfolio.", ["Proactive Tax Planning"]);

    await intakeFormPage.next("Deployment Urgency");

    await intakeFormPage.fillStep5("Immediate (This month)", "Yes, ready to invest in strategy", "Book Strategy Call Now");

    const payload = await intakeFormPage.submit("booking");
    expect(payload.intent).toMatchObject({ urgency: "IMMEDIATE", preferred_next_step: "BOOK_STRATEGY_CALL" });
    await expect(page.getByRole("heading", { level: 1, name: /strategy call/i })).toBeVisible();
  });

  test("lead form revenue range selection - all options selectable", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Lisa",
      lastName: "Chang",
      companyName: "Chang E-commerce",
      email: "lisa@changecomm.com",
      phone: "(323) 555-0445",
    });

    await intakeFormPage.next("Operating Scale");

    const revenueRanges = ["$0-$100k", "$100k-$500k", "$500k-$1M", "$1M-$3M", "$3M-$5M", "$5M+"];
    for (const range of revenueRanges) {
      const option = page.getByRole("button", { name: range, exact: true });
      await option.press("Enter");
      await expect(option).toHaveClass(/bg-brand-950/);
      await expect(option).toHaveAttribute("aria-pressed", "true");
    }
  });

  test("lead form entity type selection - sole proprietor path", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "James",
      lastName: "Wilson",
      companyName: "Wilson Freelance",
      email: "james@wilsonfreelance.com",
      phone: "(617) 555-0566",
    });

    await intakeFormPage.next("Operating Scale");
    await intakeFormPage.fillStep2("Professional Services", "Massachusetts", "Service-Based", "$0-$100k");

    await intakeFormPage.next("Financial Health");

    await intakeFormPage.fillStep3("Sole Proprietorship", "I do it myself", "Books are current");
    await intakeFormPage.next("Strategic Priorities");

    await intakeFormPage.fillStep4("Just starting out and need tax guidance.", ["S-Corp Advantage"]);

    await intakeFormPage.next("Deployment Urgency");
    await intakeFormPage.fillStep5("Looking for next year", "Mostly looking for free advice", "Receive Email Summary");

    const payload = await intakeFormPage.submit();
    expect(payload.business.entity_type).toBe("SOLE_PROP");
  });

  test("lead form books status - accurate tracking", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Patricia",
      lastName: "Mendez",
      companyName: "Mendez Restaurant Group",
      email: "patricia@mendezrestaurant.com",
      phone: "(713) 555-0677",
    });

    await intakeFormPage.next("Operating Scale");
    await intakeFormPage.fillStep2("Restaurant", "Texas", "Brick & Mortar", "$500k-$1M");

    await intakeFormPage.next("Financial Health");

    const bookStatuses = ["Books are current", "Somewhat behind", "Major cleanup needed", "I don't know"];

    for (const status of bookStatuses) {
      const option = page.getByRole("button", { name: status, exact: true });
      await option.press("Enter");
      await expect(option).toHaveClass(/bg-brand-900/);
      await expect(option).toHaveAttribute("aria-pressed", "true");
    }
  });

  test("lead form investment willingness - affects routing", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Thomas",
      lastName: "Brown",
      companyName: "Brown Startup",
      email: "thomas@brownstartup.com",
      phone: "(404) 555-0788",
    });

    await intakeFormPage.next("Operating Scale");
    await intakeFormPage.fillStep2("E-commerce", "Georgia", "Product/E-commerce", "$100k-$500k");

    await intakeFormPage.next("Financial Health");
    await intakeFormPage.fillStep3("LLC (Single)", "I do it myself", "Somewhat behind");

    await intakeFormPage.next("Strategic Priorities");
    await intakeFormPage.fillStep4("Need help organizing my business finances.", ["Strategic Visibility/Books"]);

    await intakeFormPage.next("Deployment Urgency");
    await intakeFormPage.fillStep5("Just researching", "Mostly looking for free advice", "Receive Email Summary");

    const payload = await intakeFormPage.submit();
    expect(payload.answers.investment_willingness).toBe("Mostly looking for free advice");
    expect(payload.intent).toMatchObject({ urgency: "JUST_CURIOUS", preferred_next_step: "EMAIL_SUMMARY_REQUESTED" });
  });

  test("lead form pain point textarea - accepts free text", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Sophia",
      lastName: "Lee",
      companyName: "Lee Creative Agency",
      email: "sophia@leeagency.com",
      phone: "(213) 555-0899",
    });

    await intakeFormPage.next("Operating Scale");
    await intakeFormPage.fillStep2("Other", "California", "Service-Based", "$100k-$500k");

    await intakeFormPage.next("Financial Health");
    await intakeFormPage.fillStep3("LLC (Single)", "Yes, I have an accountant", "Books are current");

    await intakeFormPage.next("Strategic Priorities");

    const longPainText = "I am experiencing significant cash flow issues despite having strong revenue. " +
      "I believe my estimated tax payments are wrong and I may be overpaying. " +
      "My current CPA has not been proactive and I need a second opinion on my tax strategy. " +
      "Looking for someone who can help me understand my numbers better.";

    await intakeFormPage.fillStep4(longPainText, ["Proactive Tax Planning"]);

    const textareaValue = await intakeFormPage.painPointTextarea.inputValue();
    expect(textareaValue).toContain("cash flow issues");
    expect(textareaValue).toContain("estimated tax payments");
  });

  test("lead form page load performance - form renders within acceptable time", async ({ page }) => {
    const startTime = Date.now();
    await intakeFormPage.goto();

    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 5000 });

    expect(Date.now() - startTime).toBeLessThan(10000);
  });

  test("lead form reload - form remains available", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.fillStep1({
      firstName: "Daniel",
      lastName: "Park",
      companyName: "Park Consulting",
      email: "daniel@parkconsulting.com",
      phone: "(312) 555-0900",
    });

    await page.reload();

    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 5000 });
  });

  test("lead form step indicator - shows current step accurately", async ({ page }) => {
    await intakeFormPage.goto();
    await expect(intakeFormPage.firstNameInput).toBeVisible({ timeout: 10000 });

    await intakeFormPage.expectStep(1);

    await intakeFormPage.fillStep1({
      firstName: "Emily",
      lastName: "Watson",
      companyName: "Watson Studios",
      email: "emily@watsonstudios.com",
      phone: "(503) 555-0111",
    });
    await intakeFormPage.next("Operating Scale");

    await intakeFormPage.expectStep(2);

    await intakeFormPage.fillStep2("E-commerce", "Oregon", "Product/E-commerce", "$500k-$1M");
    await intakeFormPage.next("Financial Health");

    await intakeFormPage.expectStep(3);

    await intakeFormPage.fillStep3("LLC (Multi)", "I have a bookkeeper only", "Somewhat behind");
    await intakeFormPage.next("Strategic Priorities");

    await intakeFormPage.expectStep(4);

    await intakeFormPage.fillStep4("Need better financial visibility.", ["Fractional CFO Strategy"]);
    await intakeFormPage.next("Deployment Urgency");

    await intakeFormPage.expectStep(5);
  });
});
