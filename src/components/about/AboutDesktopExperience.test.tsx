import { Children, cloneElement, isValidElement, type AnchorHTMLAttributes, type ImgHTMLAttributes, type ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AboutDesktopExperience, type AboutDesktopMember } from "./AboutDesktopExperience";
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("next/image", () => ({ default: ({ alt, src }: ImgHTMLAttributes<HTMLImageElement>) => <img alt={alt} src={src} /> }));
vi.mock("@/i18n/navigation", () => ({ Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/components/home/FinalBookingCTA", () => ({ FinalBookingCTA: ({ id }: { id: string }) => <div id={id}>Booking CTA</div> }));
afterEach(cleanup);
// Resolve server-only async children; leave normal React components to the renderer.
async function resolveServerChildren(node: ReactNode): Promise<ReactNode> {
    if (Array.isArray(node)) return Promise.all(Children.toArray(node).map(resolveServerChildren));
    if (!isValidElement<{ children?: ReactNode }>(node)) return node;
    if (typeof node.type === "function" && node.type.constructor.name === "AsyncFunction") {
        const resolved = await resolveServerChildren(await (node.type as (props: unknown) => Promise<ReactNode>)(node.props));
        return isValidElement(resolved) ? cloneElement(resolved, { key: node.key }) : resolved;
    }
    return cloneElement(node, { children: await resolveServerChildren(node.props.children) });
}
const member: AboutDesktopMember = {
    _id: "fixture", name: "Alex Rivera, CPA", role: "Tax Advisor", credentials: " CPA / CPA, Tax Advisor, EA ",
    tags: ["CPA", "Planning", " Planning ", "Payroll", "Strategy", "Extra"],
    bioShort: "Approved short bio", description: "Long description",
    image: { asset: { url: "https://example.test/portrait.jpg" } },
};
describe("about team editorial selection", () => {
    it("shows approved founder details and deduplicated credentials and specialties", async () => {
        render(await resolveServerChildren(await AboutDesktopExperience({ members: [member], founder: member, approvedFounderTitle: " Founder " })));
        const founder = document.querySelector("#about-founder") as HTMLElement;
        expect(within(founder).getByRole("img", { name: "Alex Rivera, Founder" })).toBeVisible();
        expect(within(founder).getByRole("heading", { name: "Alex Rivera" })).toBeVisible();
        const team = document.querySelector("#about-team")!;
        const person = team.querySelector("article") as HTMLElement;
        expect(within(person).getByRole("heading", { name: "Alex" })).toBeVisible();
        expect(within(person).getByRole("img", { name: "Alex, Tax Advisor" })).toBeVisible();
        expect(person.querySelectorAll("[data-credential]")).toHaveLength(2);
        expect(within(person).getAllByRole("listitem").map(item => item.textContent)).toEqual(["Planning", "Payroll", "Strategy"]);
        expect(within(person).getByText("Approved short bio")).toBeVisible();
        expect(within(person).queryByText("Long description")).not.toBeInTheDocument();
        expect(within(person).getByRole("link")).toHaveAttribute("href", "/team#team-member-fixture");
    });
    it("puts current featured staff first and shows the entire roster", async () => {
        const roster = Array.from({ length: 5 }, (_, index) => ({ ...member, _id: `person-${index}`, name: `Person${index}`, credentials: undefined, certifications: ["EA"], role: "Trusted expert", image: undefined, bioShort: undefined }));
        const view = render(await resolveServerChildren(await AboutDesktopExperience({ members: roster, featuredMembers: [member, roster[2]] })));
        expect(document.querySelectorAll("#about-team article")).toHaveLength(5);
        expect(document.querySelector("#about-team article")).toHaveTextContent("Person2");
        expect(screen.getByRole("heading", { name: "Person2" })).toBeVisible();
        expect(screen.queryByText("Trusted expert")).not.toBeInTheDocument();
        expect(screen.getAllByText("Long description")).toHaveLength(5);
        view.unmount();
        render(await resolveServerChildren(await AboutDesktopExperience({ members: roster, featuredMembers: [member] })));
        expect(document.querySelectorAll("#about-team article")).toHaveLength(5);
        expect(screen.getByRole("heading", { name: "Person4" })).toBeVisible();
    });
    it("keeps incomplete profiles clearly pending instead of inventing claims", async () => {
        render(await resolveServerChildren(await AboutDesktopExperience({ members: [] })));
        expect(screen.getByText("founderRole")).toBeVisible();
        expect(screen.getByText("selectionPending")).toBeVisible();
        expect(screen.getAllByText("photoPending")).toHaveLength(5);
        expect(screen.getAllByText("profilePending")).toHaveLength(4);
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });
});
