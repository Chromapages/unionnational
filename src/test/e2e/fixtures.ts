import { test as base, expect } from "@playwright/test";

// Every browser test is read-only unless a test installs a local mock afterward.
export const test = base.extend<{ safeNetwork: void; hydrationCheck: void }>({
    safeNetwork: [async ({ context, baseURL, browserName }, use) => {
        if (!baseURL || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseURL).hostname)) {
            throw new Error("Browser regression tests require a local preview URL.");
        }
        const origin = new URL(baseURL).origin;
        if (browserName === "webkit" && !process.env.PLAYWRIGHT_META_FIXTURE_MODE) {
            // WebKit can report a pending EventSource as a CORS error. Model the
            // idle CMS subscription without connecting to the live updates service.
            await context.addInitScript(() => {
                window.EventSource = new Proxy(window.EventSource, {
                    construct(Target, args) {
                        const url = String(args[0]);
                        if (!/^https:\/\/[a-z0-9-]+\.api\.sanity\.io\/v[^/]+\/data\/live\/events\//.test(url)) {
                            return Reflect.construct(Target, args);
                        }
                        return Object.assign(new EventTarget(), { url, readyState: Target.OPEN, close() {} });
                    },
                });
            });
        }
        await context.route("**/*", async (route) => {
            const request = route.request();
            // An idle CMS feed delivers no changes. Aborting this stream instead
            // makes Sanity reconnect and refresh the route during interactions.
            if (!process.env.PLAYWRIGHT_META_FIXTURE_MODE && request.method() === "GET"
                && /^https:\/\/[a-z0-9-]+\.api\.sanity\.io\/v[^/]+\/data\/live\/events\//.test(request.url())) return;
            if (new URL(request.url()).origin !== origin || !["GET", "HEAD"].includes(request.method())) {
                return route.abort("blockedbyclient");
            }
            // WebKit upgrades even loopback assets to HTTPS. The local Next server
            // serves HTTP only. Keep all source restrictions and nonces intact.
            if (browserName === "webkit" && origin.startsWith("http:") && request.resourceType() === "document") {
                const response = await route.fetch({ maxRedirects: 0 });
                if (response.status() >= 300 && response.status() < 400) return route.continue();
                const headers = response.headers();
                const policy = headers["content-security-policy"];
                if (policy) headers["content-security-policy"] = policy.replace(/;\s*upgrade-insecure-requests\b/, "");
                return route.fulfill({ response, headers });
            }
            return route.continue();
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
