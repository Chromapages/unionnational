import { test as base, expect } from "@playwright/test";

// Every browser test is read-only unless a test installs a local mock afterward.
export const test = base.extend<{ safeNetwork: void; hydrationCheck: void }>({
    safeNetwork: [async ({ context, baseURL }, use) => {
        if (!baseURL || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseURL).hostname)) {
            throw new Error("Browser regression tests require a local preview URL.");
        }
        const origin = new URL(baseURL).origin;
        await context.route("**/*", (route) => {
            const request = route.request();
            return new URL(request.url()).origin === origin && ["GET", "HEAD"].includes(request.method())
                ? route.continue()
                : route.abort("blockedbyclient");
        });
        await use();
    }, { auto: true }],
    hydrationCheck: [async ({ page }, use) => {
        const errors: string[] = [];
        const hydration = /hydration|hydrated|Minified React error #(418|423|425)\b/i;
        page.on("console", message => {
            if (message.type() === "error" && hydration.test(message.text())) errors.push(message.text());
        });
        page.on("pageerror", error => {
            if (hydration.test(error.message)) errors.push(error.message);
        });
        await use();
        expect(errors, "Pages must hydrate without server/client markup mismatches").toEqual([]);
    }, { auto: true }],
});

export { expect, type Page, type Locator } from "@playwright/test";
