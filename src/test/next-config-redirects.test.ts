import { describe, expect, it, vi } from "vitest";
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import nextConfig from "../../next.config";

vi.mock("next-intl/plugin", () => ({ default: () => (config: unknown) => config }));

it("caps build workers at Hostinger's supported concurrency", () => {
    expect(nextConfig.experimental?.cpus).toBe(2);
});

describe("canonical host redirects in Next config", () => {
    it.each([
        ["https://www.unionnationaltax.com/", {}, "https://unionnationaltax.com/"],
        ["https://www.unionnationaltax.com/es/industries/construction?utm_source=test", {}, "https://unionnationaltax.com/es/industries/construction?utm_source=test"],
        ["https://www.unionnationaltax.com/services/tax-filing-and-preparation-services", {}, "https://unionnationaltax.com/services/tax-filing-and-preparation-services"],
        ["http://localhost/", { "x-forwarded-host": "www.unionnationaltax.com" }, "https://unionnationaltax.com/"],
        ["http://localhost/es/industries/construction?utm_source=test", { "x-forwarded-host": " WwW.UnionNationalTax.Com:443 , preview.unionnationaltax.com" }, "https://unionnationaltax.com/es/industries/construction?utm_source=test"],
    ])("canonicalizes %s with %j", async (url, headers, destination) => {
        const response = await unstable_getResponseFromNextConfig({ url, headers, nextConfig });
        expect(response.status).toBe(301);
        expect(response.headers.get("location")).toBe(destination);
    });

    it.each([
        "unionnationaltax.com", "localhost", "127.0.0.1", "preview.unionnationaltax.com",
        "www.unionnationaltax.com.invalid", "wwwXunionnationaltaxYcom", "www.unionnationaltax.com:8443",
        "unionnationaltax.com, www.unionnationaltax.com",
    ])("does not canonicalize unrelated forwarded host %s", async host => {
        const response = await unstable_getResponseFromNextConfig({
            url: "http://localhost/es/industries/construction",
            headers: { "x-forwarded-host": host }, nextConfig,
        });
        expect(response.headers.get("location")).toBeNull();
    });

    it.each(["unionnationaltax.com", "localhost", "127.0.0.1", "preview.unionnationaltax.com", "www.unionnationaltax.com.invalid", "wwwXunionnationaltaxYcom"])("does not canonicalize unrelated direct host %s", async host => {
        const response = await unstable_getResponseFromNextConfig({
            url: `https://${host}/es/industries/construction`, nextConfig,
        });
        expect(response.headers.get("location")).toBeNull();
    });
});

describe("canonical service redirects in Next config", () => {
    it.each([
        ["/services/tax-filing-and-preparation-services", "/tax-preparation-and-filing"],
        ["/en/services/tax-filing-and-preparation-services", "/en/tax-preparation-and-filing"],
        ["/es/services/tax-filing-and-preparation-services", "/es/tax-preparation-and-filing"],
    ])("sends %s directly to %s", async (source, destination) => {
        const redirects = await nextConfig.redirects?.();
        expect(redirects).toContainEqual({ source, destination, permanent: true });
    });
});
