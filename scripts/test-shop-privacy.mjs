// Run the shop browser checks against a disposable, provider-isolated Next app.
import { execFileSync, spawn } from "node:child_process";
import { createHash, createHmac, randomBytes, X509Certificate } from "node:crypto";
import { once } from "node:events";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, resolve } from "node:path";

const arg = process.argv[2];
const checkout = arg === "--checkout";
const mode = arg?.startsWith("--meta-pixel=") ? arg.slice("--meta-pixel=".length) : null;
if (mode !== null && !["enabled", "disabled", "lead", "expansion"].includes(mode)) throw new Error("Expected --meta-pixel=enabled, disabled, lead or expansion");
const httpsMode = process.argv[3] === "--https";
if (process.argv.length > 4 || (process.argv.length === 4 && (!httpsMode || mode === null))) {
    throw new Error("Expected --meta-pixel=<mode> [--https] or a shop test filter");
}
const appPort = mode === "disabled" ? "3416" : mode === "expansion" ? "3418" : mode === null ? "3427" : "3417";
const appOrigin = `${httpsMode ? "https" : "http"}://127.0.0.1:${appPort}`;
const fixtureAbout = { approvedFounderTitle: "Synthetic founder" };
const fixtureFounder = { _id: "meta-fixture-founder", name: "Fixture Founder" };
const metaArticle = "construction-job-profit-calculation";
const changedArticle = "profit-versus-cash-flow";
const fixtureArticle = { _id: "meta-fixture-article", title: "Local editorial fixture", hasEnglishContent: true, hasSpanishTranslation: true, body: [] };
const digest = data => createHash("sha256").update(JSON.stringify(data), "utf8").digest("hex");
const metaDigests = {
    "/en/about": digest({ page: fixtureAbout, members: [], founder: fixtureFounder }),
    "/es/about": digest({ page: fixtureAbout, members: [], founder: fixtureFounder }),
    "/en/blog": digest([]),
    [`/en/blog/${metaArticle}`]: digest(fixtureArticle),
    [`/en/blog/${changedArticle}`]: digest({ ...fixtureArticle, title: "Original editorial fixture" }),
};

const workspace = mkdtempSync(resolve(".next-shop-privacy-"));
const scratch = join(workspace, "app");
const privateBooks = join(workspace, "books");
const slug = "the-s-corp-playbook";
const blueprintSlug = "the-money-making-blueprint-for-construction-companies";
const edition = (name, key, price, format, language) => ({
    _key: key, name, price, format, language, stripePriceId: `price_${key}`, stripeProductId: `prod_${key}`,
});
const print = edition("Synthetic Print Edition", "print", 24, "physical", "en");
const audio = edition("Synthetic Audio Edition", "audio", 10, "audio", "en");
const scorp = edition("Synthetic S-Corp Bundle", "scorp", 29, "bundle", "en");
const bundle = edition("Synthetic Construction Bundle", "bundle", 29, "bundle", "en");
const product = {
    _id: "fixture-book", slug, title: "Synthetic S-Corp Book", price: 29,
    shortDescription: "Synthetic published catalog description.",
    shopDescriptions: { en: "Synthetic published catalog description.", es: "Descripción sintética publicada." },
    format: "physical", editions: [print, audio, scorp, edition("Unapproved Fixture PDF", "pdf", 29, "digital", "es")],
    buyLink: "https://buy.stripe.com/synthetic-unapproved",
    hasMetaLocalizedCopy: true,
};
const blueprint = { ...product, _id: "fixture-blueprint", slug: blueprintSlug, title: "Synthetic Construction Book", price: 29, format: "bundle", editions: [bundle] };
const catalog = [product, blueprint];
const offers = [print, audio, scorp].map(({ _key, price, format, language, stripePriceId, stripeProductId }) => ({
    slug, editionId: _key, unitAmount: price * 100, format, language, stripePriceId, stripeProductId,
    ...((format === "physical" || format === "bundle") && { shipping: "included-us-ca" }),
}));
const copy = JSON.parse(readFileSync(resolve("src/messages/en.json"), "utf8"));
const expansionDigests = {
    "/en/about": metaDigests["/en/about"],
    "/es/about": metaDigests["/es/about"],
    [`/en/shop/${slug}`]: digest({
        product: { ...product, videoFileUrl: undefined },
        promise: copy.Shop.Desktop.books.scorp.description,
        constructionOverview: null, related: [],
        offers: [scorp].map(edition => ({
            "@type": "Offer", name: copy.ConstructionBlueprint.offerFormat, priceCurrency: "USD", price: edition.price, availability: "https://schema.org/InStock",
            url: `https://unionnationaltax.com/en/shop/${slug}`,
        })),
    }),
};
const receiptKey = randomBytes(32).toString("hex");
const webhookKey = `whsec_${randomBytes(32).toString("hex")}`;
const receiptLines = [
    { edition: "print", title: "Synthetic Print Edition", format: "physical", cents: 2400, quantity: 2, shipping: true },
    { edition: "audio", title: "Synthetic Audio Edition", format: "audio", cents: 1000, quantity: 1, shipping: false },
];
const items = JSON.stringify(receiptLines.map(({ edition, format, quantity, shipping }) => ({
    p: "fixture-book", s: slug, e: edition, t: format, sh: shipping, pr: `price_${edition}`, q: quantity,
})));
const paidSession = {
    id: "cs_test_local_fixture", mode: "payment", payment_status: "paid", status: "complete", currency: "usd",
    amount_subtotal: 5800, amount_total: 6900,
    total_details: { amount_discount: 0, amount_shipping: 600, amount_tax: 500 },
    metadata: {
        order_source: "unt_bookstore", fulfillment_status: "pending", items_version: "1", items,
        items_signature: createHmac("sha256", webhookKey).update(`unt-order-metadata:v1:${items}`).digest("hex"),
    },
    line_items: { has_more: false, data: receiptLines.map(({ edition, title, cents, quantity }) => ({
        id: `li_${edition}`, description: title, currency: "usd", quantity, amount_total: cents * quantity,
        price: { id: `price_${edition}`, unit_amount: cents },
    })) },
};
const stripeSessions = new Map();
const mock = createServer(async (request, response) => {
    const url = new URL(request.url, "http://fixture.invalid");
    const json = (value, status = 200) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
    if (request.method === "GET" && url.pathname.startsWith("/v1/prices/")) {
        const price = [print, audio, scorp, bundle].find(row => url.pathname === `/v1/prices/${row.stripePriceId}`);
        return price
            ? json({ id: price.stripePriceId, active: true, type: "one_time", currency: "usd", unit_amount: price.price * 100, tax_behavior: "exclusive", product: { id: price.stripeProductId, active: true } })
            : json({ error: { code: "resource_missing" } }, 404);
    }
    if (request.method === "POST" && url.pathname === "/v1/checkout/sessions") {
        const key = request.headers["idempotency-key"];
        let body = "";
        for await (const chunk of request) body += chunk;
        const form = new URLSearchParams(body);
        if (typeof key !== "string" || !key.startsWith("unt-shop-checkout:") || form.get("mode") !== "payment") {
            return json({ error: { type: "invalid_request_error" } }, 400);
        }
        const previous = stripeSessions.get(key);
        if (previous && previous !== body) return json({ error: { type: "idempotency_error" } }, 409);
        stripeSessions.set(key, body);
        return json({ id: paidSession.id, url: `https://checkout.stripe.com/c/pay/${paidSession.id}` });
    }
    const session = /^\/v1\/checkout\/sessions\/(cs_test_local_fixture|cs_test_local_pending)$/.exec(url.pathname)?.[1];
    if (request.method === "GET" && session) {
        const result = session === paidSession.id ? paidSession : { ...paidSession, id: session, status: "open", payment_status: "unpaid" };
        response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(result));
        return;
    }
    if (request.method === "GET" && url.pathname === "/css2") {
        const family = url.searchParams.get("family")?.split(":", 1)[0] || "Inter";
        response.writeHead(200, { "content-type": "text/css" }).end(`@font-face { font-family: '${family}'; src: local('Arial'); }`);
        return;
    }
    if (request.method !== "GET" || !url.pathname.endsWith("/data/query/production")) {
        response.writeHead(404).end("Unexpected fixture request");
        return;
    }
    const query = url.searchParams.get("query") || "";
    const result = query.includes('"aboutPage"') ? fixtureAbout
        : query.includes('"teamMember"') ? (query.includes("isFounder == true") ? fixtureFounder : [])
        : query.includes('"blogPost"') && query.includes("slug.current == $slug")
            ? [metaArticle, changedArticle].some(slug => url.searchParams.get("$slug") === JSON.stringify(slug)) ? fixtureArticle : null
            : query.includes('"product"') && query.includes("slug.current == $slug")
                ? catalog.find(book => url.searchParams.get("$slug") === JSON.stringify(book.slug)) ?? null
                : query.includes('"product"') && query.includes("slug.current in $slugs")
                    ? catalog.filter(book => JSON.parse(url.searchParams.get("$slugs") || "[]").includes(book.slug))
                    : query.includes('"product"') && query.includes("order(isFeatured desc") ? catalog
                        : /^\s*\*[\s\S]*\[0\]/.test(query) ? null : [];
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ query, result, syncTags: [], ms: 0 }));
});

let app;
try {
    for (const [book, edition] of [[slug, scorp], [blueprintSlug, bundle]]) {
        const dir = join(privateBooks, book, edition._key, edition.language);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, "book.pdf"), "%PDF-fixture");
        writeFileSync(join(dir, "book.mp3"), "ID3-fixture");
    }
    for (const file of ["src", "public", "package.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs", "playwright.config.ts"]) {
        cpSync(resolve(file), join(scratch, file), { recursive: true });
    }
    const tlsArgs = [];
    let tlsPin;
    if (httpsMode) {
        const key = join(scratch, "loopback-key.pem");
        const cert = join(scratch, "loopback-cert.pem");
        execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=127.0.0.1",
            "-addext", "subjectAltName=IP:127.0.0.1,DNS:localhost", "-addext", "basicConstraints=critical,CA:TRUE",
            "-keyout", key, "-out", cert], { stdio: "pipe" });
        // Next rewrites encoded paths through its own HTTPS listener.
        tlsArgs.push("--experimental-https", "--experimental-https-key", key, "--experimental-https-cert", cert, "--experimental-https-ca", cert);
        const { publicKey } = new X509Certificate(readFileSync(cert));
        tlsPin = createHash("sha256").update(publicKey.export({ type: "spki", format: "der" })).digest("base64");
    }
    mock.listen(0, "127.0.0.1");
    await once(mock, "listening");
    const port = mock.address().port;
    const preload = join(scratch, "network.cjs");
    writeFileSync(preload, `
const http = require('node:http');
const https = require('node:https');
const loopback = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const mocks = new Set(['fixture.api.sanity.io', 'fixture.apicdn.sanity.io', 'fonts.googleapis.com', 'api.stripe.com']);
const fetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    if (mocks.has(url.hostname)) return fetch('http://127.0.0.1:${port}' + url.pathname + url.search, { ...init, redirect: 'error' });
    if (loopback.has(url.hostname)) return fetch(input, init);
    return Promise.reject(new Error('Non-fixture outbound fetch blocked'));
};
for (const transport of [http, https]) {
    const original = transport.request;
    transport.request = function(input, options, callback) {
        const url = typeof input === 'string' || input instanceof URL ? new URL(input) : null;
        const host = url?.hostname ?? input.hostname ?? input.host;
        if (loopback.has(host)) return original.apply(this, arguments);
        if (!mocks.has(host)) throw new Error('Non-fixture outbound request blocked');
        const opts = url ? options || {} : input;
        const req = http.request({
            hostname: '127.0.0.1', port: ${port}, path: url ? url.pathname + url.search : opts.path, method: opts.method, headers: opts.headers,
        }, typeof options === 'function' ? options : callback);
        // Stripe's HTTPS client waits for secureConnect before writing its body.
        if (transport === https && host === 'api.stripe.com') {
            req.once('socket', socket => socket.once('connect', () => socket.emit('secureConnect')));
        }
        return req;
    };
    transport.get = (...args) => { const req = transport.request(...args); req.end(); return req; };
}
`);
    const system = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
        /^(path|pathext|systemroot|windir|temp|tmp|localappdata|userprofile|home|comspec)$/i.test(key)));
    app = spawn(process.execPath, [resolve("node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", appPort, ...tlsArgs], {
        cwd: scratch,
        env: { ...system, NODE_ENV: "development", NODE_OPTIONS: `--require "${preload.replaceAll("\\", "/")}"`, NEXT_TELEMETRY_DISABLED: "1",
            META_TRACKING_ENABLED: mode === "disabled" ? "false" : "true",
            META_PRIVACY_APPROVED: "true", META_PROVIDER_SETTINGS_CONFIRMED: "true",
            META_PIXEL_ID: "100000000000001", META_APPROVED_PAGE_KEYS: [...Object.keys(metaDigests), "/en", "/es", "/en/contact", "/es/contact", "/en/book", "/es/book"].join(","), META_APPROVED_ORIGIN: appOrigin,
            META_APPROVED_CONTENT_DIGESTS: JSON.stringify(metaDigests),
            META_APPROVED_CAMPAIGNS: JSON.stringify([{ source: "meta", medium: "paid_social", campaign: "public-site" }]),
            META_APPROVED_REFERRER_ORIGINS: '["https://referral.example.test"]',
            ...(["lead", "expansion"].includes(mode) && {
                META_CONTACT_SDK_ENABLED: "true",
                META_CONTACT_SDK_SIGNING_KEY: "a".repeat(64),
                UPSTASH_REDIS_REST_URL: "https://redis-fixture.invalid", UPSTASH_REDIS_REST_TOKEN: "synthetic",
            }),
            ...(mode === "expansion" && {
                META_EXPANSION_APPROVED_PAGE_KEYS: Object.keys(expansionDigests).join(","),
                META_EXPANSION_APPROVED_CONTENT_DIGESTS: JSON.stringify(expansionDigests),
                META_PUBLIC_PAGE_VIEWS_ENABLED: "true",
                META_BOOK_VIEWS_ENABLED: "true", META_BOOK_CART_ENABLED: "true", META_BOOK_PURCHASE_ENABLED: "true",
                META_CONTACT_CLICKS_ENABLED: "true",
            }),
            NEXT_PUBLIC_SANITY_PROJECT_ID: "fixture", NEXT_PUBLIC_SANITY_DATASET: "production", NEXT_PUBLIC_BASE_URL: "https://fixture.test",
            SHOP_PAYMENTS_ENABLED: "true", STRIPE_SECRET_KEY: `sk_test_${randomBytes(20).toString("hex")}`, STRIPE_WEBHOOK_SECRET: webhookKey, SHOP_RECEIPT_SIGNING_SECRET: receiptKey,
            SHOP_VERIFIED_OFFERS: JSON.stringify(offers), BLUEPRINT_CHECKOUT_PRICE_ID: bundle.stripePriceId,
            BLUEPRINT_CHECKOUT_PRODUCT_ID: bundle.stripeProductId, BLUEPRINT_CHECKOUT_SHIPPING: "flat-5-us-ca",
            BLUEPRINT_CHECKOUT_ENABLED: "true", SCORP_CHECKOUT_ENABLED: "true", SHOP_PRINT_OWNER: "fixture",
            SHOP_PRIVATE_BOOK_ROOT: privateBooks, SCORP_CHECKOUT_SHIPPING: "flat-5-us-ca",
            SCORP_CHECKOUT_PRICE_ID: scorp.stripePriceId, SCORP_CHECKOUT_PRODUCT_ID: scorp.stripeProductId,
            SANITY_PAYMENT_PROJECT_ID: "fixture", SANITY_PAYMENT_DATASET: "localfixture", SANITY_PAYMENT_AUTH_TOKEN: "localfixture", SANITY_PAYMENT_PRIVATE_CONFIRMED: "true",
            SANITY_PAYMENT_MIGRATION_CONFIRMED: "true", GHL_SHOP_PURCHASE_WEBHOOK_URL: "https://receiver.invalid/order",
            GHL_SHOP_FULFILLMENT_ALLOWED_HOSTS: "receiver.invalid", GHL_SHOP_FULFILLMENT_SECRET: "fixture-not-a-provider-credential",
            GHL_SHOP_FULFILLMENT_CONTRACT_CONFIRMED: "true" },
        stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    const ready = Promise.withResolvers();
    const record = chunk => {
        output = (output + chunk).slice(-8_000);
        const origin = output.match(/Local:\s+(https?:\/\/127\.0\.0\.1:\d+)/)?.[1];
        if (origin && origin !== appOrigin) ready.reject(new Error(`Unexpected fixture origin: ${origin}`));
        else if (origin && /Ready in/.test(output)) ready.resolve(origin);
    };
    app.stdout.on("data", record);
    app.stderr.on("data", record);
    app.once("error", ready.reject);
    app.once("exit", code => ready.reject(new Error(`Fixture Next exited ${code}: ${output}`)));
    const timeout = setTimeout(() => ready.reject(new Error(`Fixture startup timed out: ${output}`)), 60_000);
    const origin = await ready.promise.finally(() => clearTimeout(timeout));
    if (checkout) {
        // Compile storefront pages before concurrent browser navigation triggers dev reloads.
        for (const path of ["/en/shop", "/en/shop/cart", "/en/shop/success"]) {
            const response = await fetch(origin + path, { redirect: "error", signal: AbortSignal.timeout(90000) });
            if (!response.ok) throw new Error("Checkout fixture failed to load " + path);
            await response.text();
        }
    }
    const specs = checkout ? ["/checkout.spec.ts"] : mode === "lead" ? ["meta-contact-lead.spec.ts"]
        : mode === "expansion" ? ["meta-expansion.spec.ts"]
        : mode === "disabled" ? ["meta-pixel.spec.ts"]
        : mode === "enabled" ? ["meta-pixel.spec.ts", "shop-privacy.spec.ts"]
        : ["shop-privacy.spec.ts", "plan-a-checkout.spec.ts"];
    const filter = mode === null && arg && !checkout ? ["--grep", arg]
        : process.env.PLAYWRIGHT_FIXTURE_GREP ? ["--grep", process.env.PLAYWRIGHT_FIXTURE_GREP] : [];
    const runner = spawn(process.execPath, [resolve("node_modules/@playwright/test/cli.js"), "test", ...specs, ...filter, ...(checkout ? ["--workers=3"] : ["--project=chromium", "--workers=1"]), "--reporter=line", `--output=${join(scratch, "results")}`], {
        cwd: scratch,
        env: { ...system, PLAYWRIGHT_EXTERNAL_SERVER: "true", PLAYWRIGHT_BASE_URL: origin, PLAYWRIGHT_CHANNEL: "chrome", PLAN_A_RECEIPT_FIXTURE_KEY: receiptKey,
            PLAYWRIGHT_TEST_CHECKOUT: checkout ? "true" : "", PLAYWRIGHT_META_FIXTURE_MODE: checkout ? "" : mode ?? "enabled", PLAYWRIGHT_LOCAL_TLS_PIN: tlsPin,
            PLAYWRIGHT_LOCAL_META_SDK: process.env.PLAYWRIGHT_LOCAL_META_SDK && resolve(process.env.PLAYWRIGHT_LOCAL_META_SDK) },
        stdio: "inherit",
    });
    const [code] = await once(runner, "exit");
    if (code !== 0) { process.stderr.write(output); process.exitCode = code ?? 1; }
} finally {
    if (app?.pid && app.exitCode === null && app.signalCode === null) {
        const exited = once(app, "exit");
        if (process.platform === "win32") {
            try { execFileSync("taskkill.exe", ["/PID", String(app.pid), "/T", "/F"], { stdio: "ignore" }); } catch { app.kill(); }
        } else app.kill();
        await exited;
    }
    if (mock.listening) {
        const closed = once(mock, "close");
        mock.close();
        mock.closeAllConnections();
        await closed;
    }
    rmSync(workspace, { force: true, recursive: true, maxRetries: 5, retryDelay: 200 });
}
