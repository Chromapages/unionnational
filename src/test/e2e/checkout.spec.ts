import { test, expect, type Page } from "./fixtures";
import en from "../../messages/en.json";

import type { CartLineItem } from "../../lib/shop/types";
import {
  issueReceiptCookie,
  purchaseReference,
  receiptCookieName,
} from "../../lib/shop/payment-security";

const print: CartLineItem = {
  id: "fixture-book::print",
  productId: "fixture-book",
  editionId: "print",
  editionLanguage: "en",
  slug: "the-s-corp-playbook",
  title: "Synthetic Print Edition",
  image: "",
  price: 19,
  quantity: 2,
  format: "physical",
  fulfillmentType: "physical",
  requiresShipping: true,
};
const audio: CartLineItem = {
  ...print,
  id: "fixture-book::audio",
  editionId: "audio",
  title: "Synthetic Audio Edition",
  price: 10,
  quantity: 1,
  format: "audio",
  fulfillmentType: "audio",
  requiresShipping: false,
};
const stripeFixture = "https://checkout.stripe.com/c/pay/cs_test_local_fixture";

function seedCart(page: Page, items: CartLineItem[]) {
  return page.addInitScript(
    ({ items }) => {
      if (!localStorage.getItem("union-national-cart")) {
        localStorage.setItem(
          "union-national-cart",
          JSON.stringify({ state: { items }, version: 3 }),
        );
      }
    },
    { items },
  );
}

function cartQuantities(page: Page) {
  return page.evaluate(() => {
    const cart = JSON.parse(
      localStorage.getItem("union-national-cart") ?? "{}",
    ) as { state?: { items: CartLineItem[] } };
    return cart.state?.items.map((item) => [item.id, item.quantity]);
  });
}

test.skip(process.env.PLAYWRIGHT_TEST_CHECKOUT !== "true", "Run node scripts/test-shop-privacy.mjs --checkout");
test.use({ serviceWorkers: "block" });
test.describe.configure({ timeout: 180_000 });

const cart = "/en/shop/cart";
const copy = en.Shop.Cart;
const bundle: CartLineItem = {
  ...print,
  id: "fixture-book::scorp",
  editionId: "scorp",
  format: "bundle",
  fulfillmentType: "bundle",
  price: 29,
  quantity: 1,
};
test.beforeEach(async ({ page, baseURL }) => {
  if (
    !baseURL?.startsWith("http://127.0.0.1:") ||
    !process.env.PLAN_A_RECEIPT_FIXTURE_KEY
  )
    throw Error("Requires local mock");
  await page
    .context()
    .route(baseURL + "/api/shop/checkout", (route) => route.continue());
});
async function openCart(page: Page, lines: CartLineItem[]) {
  await page.addInitScript(() => {
    // No content updates are emitted by the disposable catalog.
    window.EventSource = new Proxy(window.EventSource, {
      construct(Target, args) {
        if (String(args[0]).includes("fixture.api.sanity.io/")) {
          return Object.assign(new EventTarget(), {
            close() {},
            readyState: 1,
          });
        }
        return Reflect.construct(Target, args);
      },
    });
  });
  await seedCart(page, lines);
  await page.goto(cart);
  await expect(
    page.getByRole("link", { name: lines[0].title, exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await page
    .getByRole("button", { name: en.CookieConsent.essentialOnly, exact: true })
    .click();
}
test("legacy digital-only checkout is rejected without losing the item", async ({
  page,
}) => {
  await openCart(page, [audio]);
  const result = page.waitForResponse((r) =>
    r.url().endsWith("/api/shop/checkout"),
  );
  await page.getByRole("button", { name: copy.checkout, exact: true }).click();
  expect(await (await result).json()).toMatchObject({
    code: "OFFER_UNAVAILABLE",
  });
  expect(await cartQuantities(page)).toEqual([[audio.id, 1]]);
});
test("physical bundle shows shipping and reaches simulated Stripe", async ({
  page,
}) => {
  await openCart(page, [bundle]);
  await expect(
    page.getByText(copy.shipping, { exact: true }).locator(".."),
  ).toContainText(copy.shippingAtCheckout);
  await page
    .context()
    .route(stripeFixture, (r) =>
      r.fulfill({ body: "Local payment page", contentType: "text/html" }),
    );
  await page.getByRole("button", { name: copy.checkout, exact: true }).click();
  await expect(page).toHaveURL(stripeFixture, { timeout: 30000 });
});
test("cancellation keeps the cart", async ({ page, baseURL }) => {
  await openCart(page, [bundle]);
  await page.context().route(stripeFixture, (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<a href="${baseURL}${cart}?checkout=cancelled">Cancel payment</a>`,
    }),
  );
  await page.getByRole("button", { name: copy.checkout, exact: true }).click();
  await page.getByRole("link", { name: "Cancel payment" }).click();
  await expect(page.getByText(copy.cancelled, { exact: true })).toBeVisible({
    timeout: 30000,
  });
  expect(await cartQuantities(page)).toEqual([[bundle.id, 1]]);
});
test("only authenticated paid receipt clears both items", async ({
  page,
  context,
  browserName,
  baseURL,
}) => {
  await openCart(page, [print, audio]);

  await page.goto(cart + "?checkout=success");
  await expect(
    page.getByRole("link", { name: audio.title, exact: true }),
  ).toBeVisible();
  const session = "cs_test_local_fixture",
    key = process.env.PLAN_A_RECEIPT_FIXTURE_KEY!;
  const reference = purchaseReference(session, key);
  const receiptUrl = baseURL + "/en/shop/success?receipt=" + reference;
  if (browserName === "chromium") {
    await context.addCookies([
      {
        name: receiptCookieName(reference)!,
        value: issueReceiptCookie(session, key),
        url: baseURL!.replace("http:", "https:"),
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
  } else
    // Bind the signed mock grant to the single local receipt request.
    await context.route(receiptUrl, async (route) => {
      const response = await route.fetch({
        maxRedirects: 0,
        headers: {
          cookie:
            receiptCookieName(reference) +
            "=" +
            issueReceiptCookie(session, key),
        },
      });
      await route.fulfill({ response });
    });

  await page.goto(receiptUrl);
  await expect(
    page.getByRole("heading", { name: en.Shop.Success.paidTitle, exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect.poll(() => cartQuantities(page), { timeout: 20000 }).toEqual([]);
  await page.goto(cart);
  await expect(
    page.getByText(copy.empty, { exact: true }).first(),
  ).toBeVisible();
});
test("cart persists across navigation", async ({ page }) => {
  await openCart(page, [bundle]);

  await page
    .locator("main")
    .getByRole("link", { name: copy.continueShopping, exact: true })
    .click();
  await expect(page).toHaveURL(/\/en\/shop$/, { timeout: 30000 });
  await expect(
    page.locator("main a[href*=the-s-corp-playbook]").first(),
  ).toBeVisible({ timeout: 30000 });

  await page.goto(cart);
  await expect(
    page.getByRole("link", { name: bundle.title, exact: true }),
  ).toBeVisible();
  expect(await cartQuantities(page)).toEqual([[bundle.id, 1]]);
});
test("remove item", async ({ page }) => {
  await openCart(page, [bundle]);
  await page
    .locator("main")
    .getByRole("button", { name: /Remove .* from cart/i })
    .click();
  await expect(
    page.getByText(copy.empty, { exact: true }).first(),
  ).toBeVisible();
  await expect.poll(() => cartQuantities(page)).toEqual([]);
});
