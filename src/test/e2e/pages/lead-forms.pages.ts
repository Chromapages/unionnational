import { expect, type Page } from "../fixtures";

export class IntakeFormPage {
  constructor(private readonly page: Page) {}

  get firstNameInput() { return this.page.locator('input[name="firstName"]'); }
  get lastNameInput() { return this.page.locator('input[name="lastName"]'); }
  get companyNameInput() { return this.page.locator('input[name="companyName"]'); }
  get industrySelect() { return this.page.locator("#intake-industry"); }
  get stateInput() { return this.page.locator('input[name="state"]'); }
  get painPointTextarea() { return this.page.locator('textarea[name="primaryPainPoint"]'); }
  get scheduleCallButton() { return this.page.getByRole("button", { name: "Schedule Strategy Call Now" }); }
  get homepageButton() { return this.page.getByRole("button", { name: "Return to Homepage" }); }

  async goto(path = "/en/intake", heading = "Core Profile") {
    await this.page.goto(path);
    const essentialOnly = this.page.getByRole("button", { name: "Essential Only" });
    await essentialOnly.press("Enter");
    await expect(essentialOnly).toBeHidden();
    await this.waitForPanel(heading);
  }

  async fillStep1(profile: Record<"firstName" | "lastName" | "companyName" | "email" | "phone", string>) {
    for (const [name, value] of Object.entries(profile)) {
      await this.page.locator(`input[name="${name}"]`).fill(value);
    }
  }

  async fillStep2(industry: string, state: string, businessType: string, revenueRange: string) {
    await this.industrySelect.selectOption({ value: industry });
    await this.stateInput.fill(state);
    await this.choose(businessType, revenueRange);
  }

  async fillStep3(entityType: string, accountant: string, booksStatus: string) {
    await this.choose(entityType, accountant, booksStatus);
  }

  async fillStep4(painPoint: string, services: string[]) {
    await this.painPointTextarea.fill(painPoint);
    for (const service of services) {
      const checkbox = this.page.getByRole("checkbox", { name: service });
      await checkbox.press("Space");
      await expect(checkbox).toBeChecked();
    }
  }

  async fillStep5(urgency: string, investment: string, nextStep: string) {
    await this.choose(urgency, investment, nextStep);
  }

  private async choose(...choices: string[]) {
    for (const choice of choices) {
      const option = this.page.locator("form").getByRole("button", { name: choice });
      await option.press("Enter");
      await expect(option).toHaveAttribute("aria-pressed", "true");
    }
  }

  async waitForPanel(heading: string) {
    // The previous step stays mounted until its exit animation ends.
    const panel = this.page.locator("form > div").filter({ has: this.page.getByRole("heading", { name: heading }) });
    await expect(panel).toHaveCSS("opacity", "1");
  }

  async next(heading: string) {
    await this.page.getByRole("button", { name: "Continue Path" }).press("Enter");
    await this.waitForPanel(heading);
  }

  async back(heading: string) {
    await this.page.getByRole("button", { name: "Roll Back Step" }).press("Enter");
    await this.waitForPanel(heading);
  }

  async submit(destination: "confirmation" | "booking" = "confirmation") {
    const endpoint = new URL("/api/ghl/intake", this.page.url()).href;
    await this.page.route(endpoint, route => route.fulfill({ json: { success: true } }));
    const request = this.page.waitForRequest(endpoint);
    await this.page.getByRole("button", { name: "Submit Assessment" }).press("Enter");
    const submission = await request;
    expect(submission.method()).toBe("POST");
    if (destination === "confirmation") {
      await expect(this.page.getByRole("heading", { name: "Assessment Received" })).toBeVisible();
    } else {
      await expect(this.page).toHaveURL(/\/book\/?$/);
    }
    return submission.postDataJSON();
  }

  async expectStep(step: number) {
    await expect(this.page.getByText(`Lifecycle Stage: Intake (${step}/5)`, { exact: true })).toBeVisible();
  }
}
