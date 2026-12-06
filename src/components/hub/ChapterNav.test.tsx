import type { AnchorHTMLAttributes } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChapterNav } from "./ChapterNav";
vi.mock("next/link", () => ({ default: ({ onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) =>
    <a {...props} onClick={event => { event.preventDefault(); onClick?.(event); }} /> }));
afterEach(cleanup);
const chapters = ["intro", "payroll", "filing"].map((slug, i) => ({ _id: slug, slug, title: slug, chapterNumber: i + 1 }));
describe("mobile playbook chapter navigation", () => {
    it.each(["intro", "payroll", "filing"])("shows valid neighbors for %s", slug => {
        render(<ChapterNav chapters={chapters} currentChapterSlug={slug} playbookTitle="Playbook" />);
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Chapters" }));
        expect(screen.getByText("Playbook")).toBeInTheDocument();
        expect(Boolean(screen.queryByRole("link", { name: "Previous" }))).toBe(slug !== "intro");
        expect(Boolean(screen.queryByRole("link", { name: "Next" }))).toBe(slug !== "filing");
        expect(screen.getByRole("link", { name: `${chapters.find(c => c.slug === slug)!.chapterNumber}${slug}` })).toHaveClass("text-gold-200");
        fireEvent.click(screen.getByRole("link", { name: "2payroll" }));
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    });
    it.each(["Previous", "Next"])("closes the overlay when choosing %s", name => {
        render(<ChapterNav chapters={chapters} currentChapterSlug="payroll" playbookTitle="Playbook" />);
        fireEvent.click(screen.getByRole("button", { name: "Chapters" }));
        const link = screen.getByRole("link", { name });
        expect(link).toHaveAttribute("href", `/hub/s-corp-playbook/${name === "Previous" ? "intro" : "filing"}`);
        fireEvent.click(link);
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Chapters" }));
        fireEvent.click(screen.getByRole("button", { name: "" }));
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    });
});
