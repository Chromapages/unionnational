import { describe, expect, it } from "vitest";
import {
  getServiceHref,
  isNavigationPathActive,
  isServicePath,
  mergeServiceNavigationData,
  mobileNavigationSections,
  siteNavigationItems,
} from "./navigationData";

describe("navigationData", () => {
  it("keeps the new tax-resolution service discoverable when CMS navigation is partial", () => {
    const services = mergeServiceNavigationData([{ title: "Tax Planning", slug: { current: "tax-planning" } }]);
    const resolution = services.find(service => service.title === "Back Taxes & IRS Tax Resolution");
    expect(resolution).toBeDefined();
    expect(getServiceHref(resolution!)).toBe("/back-taxes-irs-tax-resolution");
  });
  it("derives desktop and drawer navigation from one inventory", () => {
    const desktopIds = siteNavigationItems.map((item) => item.id);
    const mobileIds = mobileNavigationSections.flatMap((section) => section.items.map((item) => item.id));

    expect(desktopIds).toEqual(["home", "services", "industries", "resources", "about", "contact", "faq", "shop"]);
    expect(mobileNavigationSections.map((section) => ({
      id: section.id,
      items: section.items.map((item) => item.id),
    }))).toEqual([
      { id: "main", items: ["home", "services", "industries", "about"] },
      { id: "support", items: ["contact", "faq"] },
      { id: "more", items: ["resources", "shop"] },
    ]);
    expect([...mobileIds].sort()).toEqual(siteNavigationItems.map((item) => item.id).sort());
  });

  it("matches route boundaries without highlighting similarly prefixed pages", () => {
    expect(isNavigationPathActive("/about", "/about")).toBe(true);
    expect(isNavigationPathActive("/about/team", "/about")).toBe(true);
    expect(isNavigationPathActive("/about-us", "/about")).toBe(false);
    expect(isNavigationPathActive("/shopify", "/shop")).toBe(false);
  });

  it("matches encoded browser paths like server paths without decoding route separators", () => {
    expect(isNavigationPathActive("/%73hop/blueprint", "/shop")).toBe(true);
    expect(isNavigationPathActive("/%73hopify", "/shop")).toBe(false);
    expect(isNavigationPathActive("/shop%2Fblueprint", "/shop")).toBe(false);
    expect(isNavigationPathActive("/shop/%invalid", "/shop")).toBe(false);
    expect(isServicePath("/%74ax-planning")).toBe(true);
  });

  it("fills missing canonical services when CMS navigation data is partial", () => {
    const services = mergeServiceNavigationData([
      {
        _id: "cms-cfo",
        title: "CFO Leadership",
        slug: { current: "fractional-cfo" },
      },
    ]);

    expect(services.find((service) => service.slug?.current === "fractional-cfo")).toMatchObject({
      _id: "cms-cfo",
      title: "CFO Leadership",
    });
    expect(services.some((service) => service.slug?.current === "s-corp-tax-advantage")).toBe(true);
    expect(services.some((service) => service.slug?.current === "tax-planning")).toBe(true);
  });
});
