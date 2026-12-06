import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProductCard } from "./ProductCard";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, ...props }: React.ComponentPropsWithoutRef<"a">) => <a {...props}>{children}</a>,
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("next/image", () => ({ default: ({ src, alt, onLoad, onError, placeholder, blurDataURL }: React.ComponentPropsWithoutRef<"img"> & { placeholder?: string; blurDataURL?: string }) => <img src={src} alt={alt} onLoad={onLoad} onError={onError} data-placeholder={placeholder} data-blur={blurDataURL} /> }));

describe("ProductCard", () => {
  const props = { title: "Published resource", slug: "published-resource", shortDescription: "Approved description", price: 20, format: "ebook" };
  it.each([{ slug: "" }, { slug: "   " }, { slug: "undefined" }, { shortDescription: "Coming soon" }, { shortDescription: "" }])("does not advertise invalid/unpublished catalog input %j", invalid => {
    const { container } = render(<ProductCard {...props} {...invalid} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("uses the cover fallback and removes its skeleton only after image load", () => {
    render(<ProductCard {...props} coverImage="/images/fixture-cover.png" imageMetadata={{ lqip: "data:image/png;base64,fixture" }} />);
    const image = screen.getByRole("img", { name: props.title });
    expect(image).toHaveAttribute("src", "/images/fixture-cover.png");
    expect(image).toHaveAttribute("data-placeholder", "blur");
    expect(image.parentElement).toHaveAttribute("aria-busy", "true");
    fireEvent.load(image);
    expect(image.parentElement).not.toHaveAttribute("aria-busy");
  });
  it("ends the loading state after a failed cover and starts again if the source changes", () => {
    const { rerender } = render(<ProductCard {...props} imageUrl="/images/unavailable.png" />);
    const image = screen.getByRole("img", { name: props.title });
    const cover = image.parentElement;

    fireEvent.error(image);
    expect(screen.queryByRole("img", { name: props.title })).not.toBeInTheDocument();
    expect(cover).not.toHaveAttribute("aria-busy");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/shop/published-resource");

    rerender(<ProductCard {...props} imageUrl="/images/replacement.png" />);
    const replacement = screen.getByRole("img", { name: props.title });
    expect(replacement).toHaveAttribute("src", "/images/replacement.png");
    expect(replacement.parentElement).toHaveAttribute("aria-busy", "true");
    fireEvent.load(replacement);
    expect(replacement.parentElement).not.toHaveAttribute("aria-busy");
  });
  it("prefers a published image URL without a fabricated blur placeholder", () => {
    render(<ProductCard {...props} imageUrl="/images/primary.png" coverImage="/images/fallback.png" />);
    expect(screen.getByRole("img", { name: props.title })).toHaveAttribute("src", "/images/primary.png");
    expect(screen.getByRole("img", { name: props.title })).toHaveAttribute("data-placeholder", "empty");
  });
  it("renders a related-resource action, approved category and actual price discount", () => {
    const { container } = render(<ProductCard {...props} layout="related" category="Approved category" badge="Approved promotion" price={20.5} compareAtPrice={30} imageUrl="  " />);
    expect(screen.getByRole("link", { name: `viewBook: ${props.title}` })).toHaveAttribute("href", "/shop/published-resource");
    expect(screen.getByText("Approved category")).toBeInTheDocument();
    expect(screen.getByText("$20.50")).toBeInTheDocument();
    expect(container.querySelector(".line-through")).toHaveTextContent("$30");
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector(".lucide-star")).not.toBeNull();
  });
  it.each([undefined, 0, 10, 20])("does not invent a discount from compareAtPrice %j", compareAtPrice => {
    const { container } = render(<ProductCard {...props} compareAtPrice={compareAtPrice} />);
    expect(container.querySelector(".line-through")).toBeNull();
  });
  it.each(["bestseller", "new", "limited", "custom"])("retains configured badge %s with an unknown-format fallback", badge => {
    const { container } = render(<ProductCard {...props} badge={badge} format="Unrecognized resource" />);
    expect(screen.getByText(badge)).toBeInTheDocument();
    expect(container.querySelector(".lucide-file-text")).not.toBeNull();
  });
  it("links the published product to its canonical storefront detail", () => {
    render(<ProductCard {...props} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/shop/published-resource");
  });
  it("shows the product without a perpetual image skeleton when its image is missing", () => {
    const { container } = render(
      <ProductCard
        title="Test resource"
        slug="test-resource"
        shortDescription="A resource description."
        imageUrl={null}
        price={20}
        format="ebook"
        rating={5}
      />
    );

    expect(screen.getByRole("heading", { name: "Test resource" })).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
    expect(container.querySelector(".lucide-star")).toBeNull();
  });
});
