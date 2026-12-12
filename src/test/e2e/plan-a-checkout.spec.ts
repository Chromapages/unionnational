import { createHash } from "node:crypto";
import { test, expect, type Page } from "./fixtures";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import type { CartLineItem } from "../../lib/shop/types";
import { issueReceiptCookie, purchaseReference, receiptCookieName } from "../../lib/shop/payment-security";

type CheckoutRequest = {
    locale: string;
    requestId: string;
    items: { productId: string; editionId?: string; slug: string; quantity: number; expectedUnitAmount: number }[];
};

const print: CartLineItem = {
    id: "fixture-book::print", productId: "fixture-book", editionId: "print", editionLanguage: "en",
    slug: "the-s-corp-playbook", title: "Synthetic Print Edition", image: "", price: 19, quantity: 2,
    format: "physical", fulfillmentType: "physical", requiresShipping: true,
};
const audio: CartLineItem = {
    ...print, id: "fixture-book::audio", editionId: "audio", title: "Synthetic Audio Edition",
    price: 10, quantity: 1, format: "audio", fulfillmentType: "audio", requiresShipping: false,
};
const stripeFixture = "https://checkout.stripe.com/c/pay/cs_test_local_fixture";

function seedCart(page: Page, items: CartLineItem[]) {
    return page.addInitScript(({ items }) => {
        if (!localStorage.getItem("union-national-cart")) {
            localStorage.setItem("union-national-cart", JSON.stringify({ state: { items }, version: 3 }));
        }
    }, { items });
}

function cartQuantities(page: Page) {
    return page.evaluate(() => {
        const cart = JSON.parse(localStorage.getItem("union-national-cart") ?? "{}") as { state?: { items: CartLineItem[] } };
        return cart.state?.items.map(item => [item.id, item.quantity]);
    });
}

test.use({ serviceWorkers: "block" });
test.describe.configure({ timeout: 180_000 });

for (const { locale, width, messages } of [{ locale: "en", width: 1440, messages: en }, { locale: "es", width: 390, messages: es }]) {
    test.describe(`${locale} storefront checkout`, () => {
        test.use({ viewport: { width, height: 900 } });
        test("adds only an approved edition and keeps both Blueprint entry points on the same offer", async ({ page, baseURL }) => {
            const home = `/${locale}`;
            const detail = `${home}/shop/${print.slug}`;
            const blueprintSlug = "the-money-making-blueprint-for-construction-companies";
            const buy = messages.ConstructionBlueprint.offerBuy.replace("{price}", "29");
            const blueprintRequests: CheckoutRequest[] = [];
            await page.context().route(new URL("/api/shop/checkout", baseURL).href, async route => {
                if (route.request().method() !== "POST") return route.abort("blockedbyclient");
                blueprintRequests.push(route.request().postDataJSON() as CheckoutRequest);
                await route.fulfill({ status: 503, json: { ok: false, code: "CHECKOUT_ERROR" } });
            });

            expect((await page.goto(`${home}/shop`))?.status()).toBe(200);
            await page.getByRole("button", { name: messages.CookieConsent.essentialOnly, exact: true }).click();
            await expect(page.locator("#cookie-consent-title")).toBeHidden();
            await page.locator(`main a[href="${detail}"]:visible`).first().click();
            await expect(page).toHaveURL(new RegExp(`${detail}$`), { timeout: 60_000 });
            const selector = page.getByRole("radiogroup", { name: messages.Shop.ProductPage.chooseFormat, exact: true });
            await expect(selector.getByRole("radio")).toHaveCount(1, { timeout: 30_000 });
            await expect(selector.getByRole("radio", { name: /Unapproved Fixture PDF/ })).toHaveCount(0);
            await expect(page.locator("main a[href^='https://buy.stripe.com']")).toHaveCount(0);
            const radio = selector.getByRole("radio", { name: /Synthetic S-Corp Bundle/ });
            await radio.check();
            await expect(radio).toBeChecked();
            await page.locator("#product-add-to-cart").click();
            const drawer = page.getByRole("dialog", { name: messages.Shop.Cart.title, exact: true });
            await expect(drawer.getByText(messages.Shop.Cart.bundleEdition, { exact: true })).toBeVisible();
            await expect(drawer.getByText(messages.Shop.Cart.editionEnglish, { exact: true })).toBeVisible();
            await expect(drawer.locator("[data-cart-cover-fallback]")).toBeVisible();
            await page.keyboard.press("Escape");
            await expect(drawer).toBeHidden();
            await expect.poll(() => cartQuantities(page)).toEqual([["fixture-book::scorp", 1]]);

            for (const path of [`${home}/shop/${blueprintSlug}`, `${home}/construction/profit-blueprint#book-sales`]) {
                expect((await page.goto(path))?.status()).toBe(200);
                await page.getByRole("button", { name: buy, exact: true }).click();
                await expect(page.getByRole("alert").filter({ hasText: messages.ConstructionBlueprint.offerCheckoutError })).toBeVisible();
            }
            expect(blueprintRequests.map(({ locale, items }) => ({ locale, items }))).toEqual(Array.from({ length: 2 }, () => ({
                locale, items: [{ productId: "fixture-blueprint", editionId: "bundle", slug: blueprintSlug, quantity: 1, expectedUnitAmount: 2900 }],
            })));
        });

        test("reconfirms a changed quote, retries the same attempt and retains the cart on cancel", async ({ page, baseURL }) => {
            const cartUrl = new URL(`/${locale}/shop/cart`, baseURL);
            const checkoutUrl = new URL("/api/shop/checkout", cartUrl);
            const copy = messages.Shop.Cart;
            await seedCart(page, [print, audio]);
            const attempts: CheckoutRequest[] = [];
            const statuses: number[] = [];
            await page.context().route(checkoutUrl.href, async route => {
                if (route.request().method() !== "POST") return route.abort("blockedbyclient");
                attempts.push(route.request().postDataJSON() as CheckoutRequest);
                // Exercise the real loopback checkout route before simulating a dropped browser response.
                const response = await route.fetch({ maxRedirects: 0 });
                statuses.push(response.status());
                if (attempts.length === 2 && response.ok()) return route.abort("connectionreset");
                return route.fulfill({ response });
            });
            const cancelled = new URL(cartUrl);
            cancelled.searchParams.set("checkout", "cancelled");
            await page.context().route(stripeFixture, route => route.fulfill({ status: 303, headers: { location: cancelled.href } }));

            expect((await page.goto(cartUrl.href))?.status()).toBe(200);
            await expect(page.getByRole("link", { name: print.title, exact: true })).toBeVisible();
            await expect(page.getByRole("link", { name: audio.title, exact: true })).toBeVisible();
            await expect(page.locator("main [data-cart-cover-fallback]")).toHaveCount(2);
            await expect(page.getByText(copy.editionEnglish, { exact: true })).toHaveCount(2);
            await expect(page.getByText(copy.shipping, { exact: true }).locator("..")).toContainText(copy.shippingAtCheckout);
            await page.getByRole("button", { name: copy.checkout, exact: true }).click();
            const review = page.getByRole("status").filter({ hasText: copy.quoteReview });
            await expect(review).toBeVisible({ timeout: 20_000 }); // The first POST compiles the checkout route.
            await expect(review).toContainText("$19.00");
            await expect(review).toContainText("$24.00");
            await expect(review).toContainText("$58.00");
            expect(attempts).toHaveLength(1);
            await expect(page).toHaveURL(cartUrl.href);

            await page.getByRole("button", { name: copy.confirmQuote, exact: true }).click();
            const error = page.getByRole("alert").filter({ hasText: copy.checkoutError });
            await expect(error).toBeVisible();
            await expect(error.locator(`a[href="/${locale}/contact"]`)).toBeVisible();
            await page.reload();
            await page.getByRole("button", { name: copy.checkout, exact: true }).click();
            await expect(page).toHaveURL(cancelled.href, { timeout: 30_000 });
            await expect(page.getByText(copy.cancelled, { exact: true })).toBeVisible({ timeout: 30_000 });
            await expect(page.getByRole("link", { name: print.title, exact: true })).toBeVisible();
            await expect(page.getByRole("link", { name: audio.title, exact: true })).toBeVisible();
            expect(attempts.map(r => ({ locale: r.locale, lines: r.items.map(({ expectedUnitAmount, quantity }) => [expectedUnitAmount, quantity]) }))).toEqual([
                { locale, lines: [[1900, 2], [1000, 1]] }, { locale, lines: [[2400, 2], [1000, 1]] }, { locale, lines: [[2400, 2], [1000, 1]] },
            ]);
            expect(statuses).toEqual([409, 200, 200]);
            expect(attempts[1].requestId).not.toBe(attempts[0].requestId);
            expect(attempts[2].requestId).toBe(attempts[1].requestId);
        });

        test("strips a raw session ID and does not render a receipt without a matching grant", async ({ page }) => {
            const base = `/${locale}/shop/success`;
            await page.goto(`${base}?session_id=cs_test_local_fixture`);
            await expect(page).toHaveURL(new RegExp(`${base}$`));
            await expect(page.getByRole("heading", { name: messages.Shop.Success.missingTitle, exact: true })).toBeVisible();
            await page.goto(`${base}?receipt=order_0123456789abcdef0123456789abcdef`);
            await expect(page.getByRole("heading", { name: messages.Shop.Success.missingTitle, exact: true })).toBeVisible();
            await expect(page.getByRole("heading", { name: messages.Shop.Success.paidTitle, exact: true })).toHaveCount(0);
        });

        test("shows pending and paid receipts separately and clears only paid quantities once", async ({ page, baseURL, context }) => {
            const secret = process.env.PLAN_A_RECEIPT_FIXTURE_KEY;
            if (!secret || !baseURL) throw new Error("Run this test with scripts/test-shop-privacy.mjs");
            const copy = messages.Shop.Success;
            const base = `/${locale}/shop/success`;
            const pending = "cs_test_local_pending";
            const paid = "cs_test_local_fixture";
            const reference = purchaseReference(paid, secret);
            await seedCart(page, [{ ...print, quantity: 3 }, audio]);
            // Playwright derives Secure from the cookie URL. Chrome sends it to trustworthy localhost.
            const cookieOrigin = new URL(baseURL);
            cookieOrigin.protocol = "https:";
            await context.addCookies([pending, paid].map(session => ({
                name: receiptCookieName(purchaseReference(session, secret))!,
                value: issueReceiptCookie(session, secret),
                url: cookieOrigin.href,
                secure: true,
                httpOnly: true,
                sameSite: "Lax" as const,
            })));

            await page.goto(`${base}?session_id=${pending}`);
            await expect(page).toHaveURL(new RegExp(`\\?receipt=${purchaseReference(pending, secret)}$`));
            await expect(page.getByRole("heading", { name: copy.pendingTitle, exact: true })).toBeVisible();
            await expect(page.getByRole("link", { name: copy.tryAgain, exact: true })).toBeVisible();
            expect(await cartQuantities(page)).toEqual([[print.id, 3], [audio.id, 1]]);

            await page.goto(`${base}?session_id=${paid}`);
            await expect(page).toHaveURL(new RegExp(`\\?receipt=${reference}$`));
            await expect(page.getByRole("heading", { name: copy.paidTitle, exact: true })).toBeVisible();
            await expect(page.getByText(copy.fulfillmentPending, { exact: true })).toBeVisible();
            await expect(page.getByText(copy.physicalNote, { exact: true })).toBeVisible();
            await expect(page.getByText(copy.digitalNote, { exact: true })).toBeVisible();
            const summary = page.getByRole("heading", { name: copy.orderSummary, exact: true }).locator("../..");
            const support = `order_${createHash("sha256").update(paid).digest("hex")}`;
            await expect(summary.getByText(copy.receiptReference.replace("{reference}", support), { exact: true })).toBeVisible();
            await expect(summary).not.toContainText(reference);
            const printLine = summary.getByRole("listitem").filter({ hasText: print.title });
            await expect(printLine).toContainText(copy.receiptItem.replace("{title}", print.title).replace("{quantity}", "2"));
            await expect(printLine).toContainText("$48.00");
            const audioLine = summary.getByRole("listitem").filter({ hasText: audio.title });
            await expect(audioLine).toContainText(copy.receiptItem.replace("{title}", audio.title).replace("{quantity}", "1"));
            await expect(summary).toContainText("$69.00");
            await expect(summary.locator("dd").filter({ hasText: "$6.00" })).toBeVisible();
            await expect(summary.locator("dd").filter({ hasText: "$5.00" })).toBeVisible();
            await expect(summary).not.toContainText(paid);
            await expect.poll(() => cartQuantities(page), { timeout: 30_000 }).toEqual([[print.id, 1]]);
            await page.reload();
            await expect(page.getByRole("heading", { name: copy.paidTitle, exact: true })).toBeVisible();
            await page.waitForLoadState("networkidle");
            expect(await cartQuantities(page)).toEqual([[print.id, 1]]);
        });
    });
}
