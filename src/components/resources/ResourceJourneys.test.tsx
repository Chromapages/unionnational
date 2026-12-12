import type { AnchorHTMLAttributes, ImgHTMLAttributes } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResourcesDesktopExperience } from "./ResourcesDesktopExperience";
import { InteractiveToolsList } from "./InteractiveToolsList";
import type { Resource } from "./resourceCatalog";
const mocks = vi.hoisted(() => ({ locale: "en" }));
vi.mock("next-intl", () => ({ useLocale: () => mocks.locale }));
vi.mock("next/image", () => ({ default: ({ src, alt }: ImgHTMLAttributes<HTMLImageElement>) =>
    // eslint-disable-next-line @next/next/no-img-element -- Preserve image alternatives without Next image loading.
    <img src={src} alt={alt} /> }));
vi.mock("@/i18n/navigation", () => ({ Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/components/health-check/HealthCheckSurvey", () => ({ HealthCheckSurvey: () => <h1>Health questionnaire</h1> }));
vi.mock("./calculators/JobCostCalculator", () => ({ JobCostCalculator: () => <h1>Job calculator</h1> }));
beforeEach(() => { mocks.locale = "en"; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const posts: Resource[] = Array.from({ length: 13 }, (_, i) => ({
    _id: `post-${i}`, _type: "blogPost", slug: `post-${i}`, title: `Article ${String(i).padStart(2, "0")}`,
    categories: [null, { title: "Tax strategy", slug: "tax-strategy" }],
    publishedAt: i === 0 ? "invalid" : `2026-11-${String(i + 1).padStart(2, "0")}`, readingTime: i ? 5 : undefined,
}));
const books: Resource[] = [{ _id: "book", _type: "playbook", slug: "llc-vs-s-corp-vs-c-corp-real-tax-impact-2026",
    title: "Entity guide", description: "Choose a structure", coverImage: { asset: { url: "/guide.jpg" } },
    categories: [{ title: "Entity planning", slug: "s-corp-guide" }] }];
const props = { officeEmail: "updates@example.test", blogPosts: posts, playbooks: books, showBlogPosts: true, showPlaybooks: true };
describe("resource discovery", () => {
    it("paginates, sorts, searches, and moves keyboard focus to the result count", async () => {
        const view = render(<ResourcesDesktopExperience {...props} />);
        const grid = () => [...view.container.querySelectorAll('[data-resource-card="grid"]')];
        expect(grid()).toHaveLength(6);
        expect(screen.getByRole("link", { name: "Read guide: Entity guide" })).toHaveAttribute("href", "/hub/playbooks/llc-vs-s-corp-vs-c-corp-real-tax-impact-2026");
        fireEvent.click(screen.getByRole("button", { name: "Load more" }));
        expect(grid()).toHaveLength(10);
        expect(screen.getByText("4 additional resources loaded. 10 catalog resources displayed.")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Sort" }));
        const sort = await screen.findByRole("combobox", { name: "Sort" });
        fireEvent.change(sort, { target: { value: "newest" } });
        expect(grid()[0]).toHaveTextContent("Article 12");
        expect(grid()).toHaveLength(6);
        fireEvent.change(sort, { target: { value: "az" } });
        expect(grid()[0]).toHaveTextContent("Article 03");
        fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Article 12" } });
        fireEvent.submit(screen.getByRole("search"));
        expect(screen.getByText("1 resource")).toHaveFocus();
        expect(grid()).toHaveLength(1);
        fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nonexistent" } });
        expect(screen.getByText("No resources match your search.")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
        expect(screen.getByRole("searchbox")).toHaveValue("");
        expect(screen.getByText("14 resources")).toBeInTheDocument();
    });
    it("recommends by intent and narrows the catalog to its topic respecting motion preferences", () => {
        vi.useFakeTimers();
        const view = render(<ResourcesDesktopExperience {...props} />);
        fireEvent.click(screen.getByRole("button", { name: /Lower my tax bill/ }));
        expect(screen.getByRole("button", { name: /Lower my tax bill/ })).toHaveAttribute("aria-pressed", "true");
        expect(view.container.querySelector("[data-load-announcement]")).toHaveTextContent("Recommended resource: Article 00");
        const catalog = view.container.querySelector("#resource-catalog") as HTMLElement;
        catalog.scrollIntoView = vi.fn();
        fireEvent.click(screen.getByRole("button", { name: "View all in this topic" }));
        act(() => vi.advanceTimersByTime(20));
        expect(catalog.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
        expect(screen.getByRole("button", { name: "Tax Strategy" })).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByText("13 resources")).toBeInTheDocument();
        vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
        fireEvent.click(screen.getByRole("button", { name: "View all in this topic" }));
        act(() => vi.advanceTimersByTime(20));
        expect(catalog.scrollIntoView).toHaveBeenLastCalledWith({ behavior: "auto", block: "start" });
        fireEvent.click(screen.getByRole("button", { name: "S-Corp" }));
        expect(screen.getByText("1 resource")).toBeInTheDocument();
        vi.useRealTimers();
    });
    it("respects source visibility and displays Spanish empty states", () => {
        mocks.locale = "es";
        render(<ResourcesDesktopExperience {...props} showBlogPosts={false} showPlaybooks={false} />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Orientación fiscal");
        expect(screen.getByText("0 recursos")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Resolver un asunto/ }));
        expect(screen.getByText("No hay recursos que coincidan con su búsqueda.")).toBeInTheDocument();
        expect(screen.queryByText("Entity guide")).not.toBeInTheDocument();
    });
    it("builds an encoded email request without contacting a provider", () => {
        const location = { href: "" };
        vi.stubGlobal("location", location);
        render(<ResourcesDesktopExperience {...props} />);
        const email = screen.getByRole("textbox", { name: "Email address" });
        fireEvent.submit(email.closest("form")!);
        expect(location.href).toBe("");
        fireEvent.change(email, { target: { value: "reader+tax@example.test" } });
        fireEvent.submit(email.closest("form")!);
        expect(location.href).toBe("mailto:updates@example.test?subject=Resource%20updates%20request&body=Please%20send%20resource%20updates%20to%20reader%2Btax%40example.test.");
    });
});
describe("interactive tool chooser", () => {
    it("opens each available tool and returns to the chooser", () => {
        render(<InteractiveToolsList />);
        const pending = screen.getByRole("heading", { name: "Deduction Finder" }).parentElement!.parentElement!;
        expect(within(pending).queryByRole("button")).not.toBeInTheDocument();
        fireEvent.click(screen.getAllByRole("button", { name: "Start Free" })[0]);
        expect(screen.getByRole("heading", { name: "Health questionnaire" })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Back to Tools" }));
        fireEvent.click(screen.getAllByRole("button", { name: "Start Free" })[1]);
        expect(screen.getByRole("heading", { name: "Job calculator" })).toBeInTheDocument();
    });
    it("embeds a selected tool without full-page navigation", () => {
        render(<InteractiveToolsList embedded />);
        fireEvent.click(screen.getAllByRole("button", { name: "Start Free" })[1]);
        expect(screen.getByRole("heading", { name: "Job calculator" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Back to Tools" })).not.toBeInTheDocument();
    });
});
