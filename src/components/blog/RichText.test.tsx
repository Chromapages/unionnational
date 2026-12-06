import type { ImgHTMLAttributes } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RichText } from "./RichText";
import type { SanityBlock } from "@/types/sanity";
vi.mock("next/image", () => ({ default: ({ alt, src }: ImgHTMLAttributes<HTMLImageElement>) => <img src={src} alt={alt} /> }));
vi.mock("@/sanity/lib/image", () => ({ urlFor: () => ({ url: () => "https://cdn.example.test/photo.jpg" }) }));
afterEach(cleanup);
function block(text: string, style = "normal", extra = {}): SanityBlock {
    return { _type: "block", _key: `${style}-${text}`, style, children: [{ _type: "span", _key: "text", text, marks: [] }], markDefs: [], ...extra };
}
describe("article rich text", () => {
    it("renders semantic headings, lists, emphasized copy and unique heading anchors", () => {
        render(<RichText locale="en" value={[
            block("Title", "h1"), block("Repeated", "h2"), block("Repeated", "h3"),
            block("Paragraph"), block("Quotation", "blockquote"),
            block("Bullet", "normal", { listItem: "bullet", level: 1 }),
            block("Numbered", "normal", { listItem: "number", level: 1 }),
            block("Bold", "normal", { children: [{ _type: "span", _key: "strong", text: "Bold", marks: ["strong"] }] }),
        ]} />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Title");
        expect(screen.getByRole("heading", { level: 2 })).toHaveAttribute("id", "repeated");
        expect(screen.getByRole("heading", { level: 3 })).toHaveAttribute("id", "repeated-2");
        expect(screen.getByText("Quotation").tagName).toBe("BLOCKQUOTE");
        expect(screen.getByText("Bold").tagName).toBe("STRONG");
        expect(screen.getByText("Bullet").closest("ul")).toBeTruthy();
        expect(screen.getByText("Numbered").closest("ol")).toBeTruthy();
    });
    it("honors precomputed table-of-contents anchors across heading levels", () => {
        render(<RichText locale="es" headings={[{ id: "custom-1", text: "Uno", level: 2 }, { id: "custom-2", text: "Dos", level: 3 }]} value={[block("Uno", "h2"), block("Dos", "h3")]} />);
        expect(screen.getByRole("heading", { name: "Uno" })).toHaveAttribute("id", "custom-1");
        expect(screen.getByRole("heading", { name: "Dos" })).toHaveAttribute("id", "custom-2");
    });
    it.each([
        ["https://example.test/", true, "noreferrer noopener"],
        ["/contact", true, null], ["mailto:fixture@example.test", true, null],
        ["javascript:alert(1)", false, null], ["//evil.example", false, null],
    ])("renders only safe links: %s", (href, linked, rel) => {
        render(<RichText locale="en" value={[block("Visible label", "normal", {
            children: [{ _type: "span", _key: "linktext", text: "Visible label", marks: ["link"] }],
            markDefs: [{ _type: "link", _key: "link", href }],
        })]} />);
        expect(Boolean(screen.queryByRole("link"))).toBe(linked);
        if (linked) {
            expect(screen.getByRole("link")).toHaveAttribute("href", href);
            expect(screen.getByRole("link").getAttribute("rel")).toBe(rel);
        } else expect(screen.getByText("Visible label")).toBeVisible();
    });
    it("skips missing image assets and localizes captions", () => {
        const value = [
            { _type: "image", _key: "missing" },
            { _type: "image", _key: "captioned", asset: { _ref: "image-fixture" }, alt: "Fixture portrait", caption: { en: "English", es: "Español" } },
            { _type: "image", _key: "fallback", asset: { _ref: "image-fixture" } },
        ] as unknown as SanityBlock[];
        render(<RichText locale="es" value={value} />);
        expect(screen.getAllByRole("img")).toHaveLength(2);
        expect(screen.getByRole("img", { name: "Fixture portrait" })).toHaveAttribute("src", "https://cdn.example.test/photo.jpg");
        expect(screen.getByRole("img", { name: "Post image" })).toBeVisible();
        expect(screen.getByText("Español").tagName).toBe("FIGCAPTION");
        expect(screen.queryByText("English")).not.toBeInTheDocument();
    });
});
