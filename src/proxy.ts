import createMiddleware from "next-intl/middleware";
import { locales, defaultLocale } from "@/i18n/config";
import { NextRequest, NextResponse } from "next/server";
import { getContentSecurityPolicy } from "@/lib/security/content-security-policy";
import { portalOrigin } from "@/lib/client-intake/config";
import { getMetaContactLeadConfig } from "@/lib/analytics/meta-config";
import { isMetaContactPath } from "@/lib/analytics/meta-page-policy";

const localeMiddleware = createMiddleware({
    locales,
    defaultLocale,
    localePrefix: "always",
    localeDetection: true,
    localeCookie: {
        name: "NEXT_LOCALE",
        sameSite: "lax",
    },
});

export default function proxy(request: NextRequest) {
    const pathname = request.nextUrl.pathname;
    const portalPath = /^\/client-intake(?:\/|$)/.test(pathname);
    const origin = portalOrigin();
    const portalHost = origin !== null && request.headers.get("host") === origin.host;
    if (portalHost && !portalPath) {
        if (pathname === "/") return NextResponse.redirect(new URL("/client-intake", origin), 307);
        return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    if (/^\/api(?:\/|$)/.test(pathname)) return NextResponse.next();
    const contactConfig = isMetaContactPath(pathname) ? getMetaContactLeadConfig() : null;
    const contactOrigin = contactConfig?.meta.origin;
    const contactSdk = contactOrigin && new URL(contactOrigin).host === request.headers.get("host");
    const isDocument = request.headers.get("sec-fetch-dest") === "document" ||
        (!request.headers.has("sec-fetch-dest") && request.headers.get("accept")?.includes("text/html"));
    if (contactSdk && request.method === "GET" && isDocument &&
        (request.nextUrl.search || request.headers.get("referer"))) {
        // Redirect before the form exists. The redirect's policy clears the incoming document referrer.
        const canonical = new URL(pathname, contactOrigin);
        return NextResponse.redirect(canonical, {
            status: 307,
            headers: { "Referrer-Policy": "no-referrer", "Cache-Control": "private, no-store" },
        });
    }
    const studio = /^\/hq(?:\/|$)/.test(request.nextUrl.pathname);
    const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
    const development = process.env.NODE_ENV === "development";
    const policy = portalPath
        ? [
            "default-src 'self'",
            `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
            `style-src 'self' ${development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
            "img-src 'self' data:",
            `connect-src 'self'${development ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
            "frame-src 'none'", "frame-ancestors 'none'", "object-src 'none'",
            "base-uri 'none'", "form-action 'self'",
        ].join("; ")
        : getContentSecurityPolicy(nonce, studio);
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", policy);
    const forwardedRequest = new NextRequest(request, { headers: requestHeaders });
    const localizedAnalytics = request.nextUrl.pathname.match(/^\/(?:en|es)(\/analytics(?:\/.*)?)$/);
    if (localizedAnalytics) {
        const target = new URL(localizedAnalytics[1], request.url);
        const redirect = NextResponse.redirect(target, 307);
        redirect.headers.set("Cache-Control", "private, no-store, max-age=0");
        redirect.headers.set("Content-Security-Policy", policy);
        return redirect;
    }
    // next-intl preserves encoded ASCII. Normalize only the public shop segment,
    // keeping the original browser URL and the same nonce and privacy headers.
    const shop = pathname.match(/^\/(en|es)\/((?:s|%73)(?:h|%68)(?:o|%6[fF])(?:p|%70))(\/[-a-z0-9]+)?$/);
    if (shop && shop[2] !== "shop") {
        const target = request.nextUrl.clone();
        target.pathname = "/" + shop[1] + "/shop" + (shop[3] ?? "");
        requestHeaders.set("X-NEXT-INTL-LOCALE", shop[1]);
        const response = NextResponse.rewrite(target, { request: { headers: requestHeaders } });
        response.headers.set("Content-Security-Policy", policy);
        response.headers.set("Cache-Control", "private, no-store, max-age=0");
        return response;
    }
    const standalone = portalPath || /^\/(?:hq|analytics|healthz|readyz|scorp-advantage|scorp-estimator)(?:\/|$)/.test(pathname);
    const response = standalone ? NextResponse.next({ request: { headers: requestHeaders } }) : localeMiddleware(forwardedRequest);
    response.headers.set("Content-Security-Policy", policy);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    if (contactSdk) response.headers.set("Referrer-Policy", "same-origin");
    if (portalPath) {
        response.headers.set("Referrer-Policy", "no-referrer");
        response.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return response;
}

export const config = {
    // Dots in CMS slugs are document paths too. Exclude only known assets/metadata.
    matcher: [
        "/((?!api(?:/|$)|_next(?:/|$)|_vercel(?:/|$)|images(?:/|$)|videos(?:/|$)|fonts(?:/|$)|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$|manifest\\.(?:webmanifest|json)$|(?:icon|apple-touch-icon|icon-\\d+x\\d+)\\.png$).*)",
        "/api/:path*",
    ],
};
