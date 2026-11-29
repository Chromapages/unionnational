import { describe, expect, it } from "vitest";
import { getBookingCtaText, getBookingHref, normalizeBookingReturnTo } from "./booking";

describe("normalizeBookingReturnTo", () => {
  it.each([
    ["/#contact", "/#how-it-works"],
    ["/es/#contact", "/#how-it-works"],
    ["/en#contact", "/#how-it-works"],
    ["/es#contact", "/#how-it-works"],
    ["/es#how-it-works", "/#how-it-works"],
    ["/en", "/"],
    ["/es/", "/"],
    ["/#how-it-works", "/#how-it-works"],
    ["/en/#how-it-works", "/#how-it-works"],
    ["/en/services", "/services"],
    ["/es/services#plans", "/services#plans"],
    ["/industries/construction", "/industries/construction"],
  ])("keeps safe same-site context %s", (input, expected) => {
    expect(normalizeBookingReturnTo(input)).toBe(expected);
  });

  it.each(["//", "//#how-it-works", "//evil.example", "https://evil.example", "javascript:alert(1)", "/services/../book", "/%2f%2fevil.example", "/book", "/es/book"])("rejects unsafe or recursive return %s", (input) => {
    expect(normalizeBookingReturnTo(input)).toBeNull();
  });
});

describe("getBookingCtaText", () => {
  it("uses explicitly localized CMS copy when available", () => {
    expect(getBookingCtaText("Reservar consulta personalizada", "Reservar llamada de estrategia")).toBe(
      "Reservar consulta personalizada",
    );
  });

  it("uses the active locale translation instead of unrelated CMS fallback copy", () => {
    expect(getBookingCtaText(undefined, "Reservar llamada de estrategia")).toBe(
      "Reservar llamada de estrategia",
    );
  });
});

describe("getBookingHref", () => {
  it.each(["/#how-it-works", "/services", "/industries/construction"])("preserves validated encoded booking context %s", (returnTo) => {
    const href = `/book?returnTo=${encodeURIComponent(returnTo)}`;
    expect(getBookingHref(href)).toBe(href);
  });

  it("canonicalizes the legacy booking context", () => {
    expect(getBookingHref("/book?returnTo=%2F%23contact")).toBe("/book?returnTo=%2F%23how-it-works");
  });

  it.each(["//evil.example", "/book", "/services/../book", "/%2f%2fevil.example"])("does not preserve unsafe encoded booking context %s", (returnTo) => {
    expect(getBookingHref(`/book?returnTo=${encodeURIComponent(returnTo)}`)).toBe("/book");
  });

  it("falls back for malformed or empty return context", () => {
    expect(getBookingHref("/book?returnTo=%ZZ")).toBe("/book");
    expect(getBookingHref("/book?returnTo=")).toBe("/book");
  });

  it("keeps rejecting encoded path separators outside the booking query", () => {
    expect(getBookingHref("/%2f%2fevil.example")).toBe("/book");
  });

  it.each([
    "/contact",
    "/contact/",
    "contact?source=header#form",
    "/en/contact",
    "/es/contact/",
    "https://unionnationaltax.com/contact?source=legacy",
  ])("routes stale contact-page booking destination %s to the owned booking flow", (url) => {
    expect(getBookingHref(url)).toBe("/book");
  });

  it("preserves explicitly configured third-party contact destinations", () => {
    expect(getBookingHref("https://partner.example/contact")).toBe(
      "https://partner.example/contact",
    );
  });
});
