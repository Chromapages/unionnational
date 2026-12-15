import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { GuideDirectory } from "./GuideDirectory";

afterEach(cleanup);

it.each(["en", "es"])("keeps the %s directory and structured links in sync", locale => {
    const { container } = render(<GuideDirectory locale={locale} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(4);
    const schema = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(schema["@type"]).toBe("ItemList");
    expect(schema.itemListElement).toHaveLength(links.length);
    links.forEach((link, index) => {
        const path = link.getAttribute("href");
        expect(path).toMatch(new RegExp(`^/${locale}/industries/`));
        const item = schema.itemListElement[index];
        expect(item.position).toBe(index + 1);
        expect(item.url).toBe(`https://unionnationaltax.com${path}`);
        expect(link).toHaveTextContent(item.name);
    });
});
