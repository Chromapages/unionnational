import type { ComponentProps, ComponentType } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFormValue } from "sanity";
import { areaSnapshot } from "../../lib/areaApproval";
import { serviceArea } from "./serviceArea";

vi.mock("sanity", () => ({
    defineArrayMember: (value: unknown) => value,
    defineField: (value: unknown) => value,
    defineType: (value: unknown) => value,
    useFormValue: vi.fn(),
    set: (value: string) => ({ type: "set", value }),
    unset: () => ({ type: "unset" }),
}));
vi.mock("@sanity/ui", () => ({
    Button: ({ text, ...props }: ComponentProps<"button"> & { text: string }) => <button {...props}>{text}</button>,
}));

const area = {
    _id: "drafts.area-lehi", key: "lehi", locale: "en", slug: "tax-services-lehi", kind: "city",
    name: "Lehi", county: "Utah County", title: "Lehi tax support", description: "Tax services in Lehi",
    heading: "Lehi services", intro: "Introduction", localHeading: "Local questions", localText: "Local details",
    faqs: [{ question: "Where?", answer: "Lehi" }],
} as const;
const approval = areaSnapshot({ ...area, faqs: [...area.faqs] });

type Validator = (value: unknown, context: { document?: unknown; getClient?: unknown }) => unknown;
type Field = { name: string; fields?: Field[]; components?: { input: unknown }; validation?: (rule: unknown) => Validator };
const fields = serviceArea.fields as unknown as Field[];

function validator(path?: string) {
    const field = path
        ? path.split(".").reduce((parent, name) => parent.fields!.find(item => item.name === name)!,
            { name: "serviceArea", fields } as Field)
        : serviceArea as unknown as Field;
    return field.validation!({
        required() { return this; },
        unique() { return this; },
        uri() { return this; },
        custom: (validate: Validator) => validate,
    });
}

describe("Service area approval", () => {
    const Input = fields.find(field => field.name === "approval")!.components!.input as unknown as ComponentType<{
        value?: string; onChange: (patch: unknown) => void; readOnly?: boolean; elementProps: { id: string };
    }>;

    it("requires a complete document and records only the displayed version", () => {
        const props = { elementProps: { id: "approval" }, onChange: vi.fn() };
        vi.mocked(useFormValue).mockReturnValue({});
        const { rerender } = render(<Input {...props} />);
        expect(screen.queryByRole("button")).toBeNull();
        vi.mocked(useFormValue).mockReturnValue(area);
        rerender(<Input {...props} readOnly />);
        expect(screen.getByRole("button")).toBeDisabled();
        rerender(<Input {...props} />);
        fireEvent.click(screen.getByRole("button", { name: /record Jason/i }));
        expect(props.onChange).toHaveBeenCalledWith({ type: "set", value: approval });
        rerender(<Input {...props} value={approval} />);
        fireEvent.click(screen.getByRole("button", { name: /remove recorded/i }));
        expect(props.onChange).toHaveBeenLastCalledWith({ type: "unset" });
    });

    it("requires removal of outdated approval even if the edit is incomplete", () => {
        const validate = validator("approval");
        expect(validate(approval, { document: area })).toBe(true);
        expect(validate(undefined, { document: area })).toEqual(expect.any(String));
        expect(validate(approval, { document: { ...area, intro: "Edited" } })).toEqual(expect.any(String));
        expect(validate(approval, { document: {} })).toEqual(expect.any(String));
        vi.mocked(useFormValue).mockReturnValue({});
        const onChange = vi.fn();
        render(<Input value={approval} elementProps={{ id: "approval" }} onChange={onChange} />);
        fireEvent.click(screen.getByRole("button", { name: /remove outdated/i }));
        expect(onChange).toHaveBeenCalledWith({ type: "unset" });
    });
});

describe("Service area publishing", () => {
    it.each([
        ["slug", "tax-services-lehi", "servicios-de-impuestos-lehi"],
        ["cities", ["Lehi"], [" "]],
        ["nearby", ["utah-county"], ["lehi"]],
        ["nearby", ["orem"], ["Bad Key"]],
        ["resource.url", "https://utah.gov/", "https://utah.gov.example.org/"],
    ] as const)("checks %s", (path, valid, invalid) => {
        const validate = validator(path);
        expect(validate(valid, { document: area })).toBe(true);
        expect(validate(invalid, { document: area })).toEqual(expect.any(String));
    });

    it("requires the Spanish URL prefix for Spanish documents", () => {
        const validate = validator("slug");
        const context = { document: { locale: "es" } };
        expect(validate("servicios-de-impuestos-lehi", context)).toBe(true);
        expect(validate(area.slug, context)).toEqual(expect.any(String));
    });

    it("checks both draft and published conflicts in this language, excluding the document itself", async () => {
        const fetch = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockRejectedValueOnce(new Error());
        const withConfig = vi.fn(() => ({ fetch }));
        const getClient = vi.fn(() => ({ withConfig }));
        const validate = validator();
        expect(await validate({}, { getClient })).toBe(true);
        expect(getClient).not.toHaveBeenCalled();
        expect(await validate(area, { getClient })).toBe(true);
        expect(withConfig).toHaveBeenCalledWith({ useCdn: false, perspective: "raw" });
        const [query, params] = fetch.mock.calls[0];
        expect(query).toContain("!(_id in $ids)");
        expect(query).toContain('!(_id in path("versions.**"))');
        expect(query).toContain("locale == $locale && (key == $key || slug == $slug)");
        expect(params).toEqual({ ids: ["area-lehi", area._id], locale: "en", key: area.key, slug: area.slug });
        expect(await validate({ ...area, _id: "area-lehi" }, { getClient })).toMatch(/already uses/);
        expect(fetch.mock.calls[1][1]).toEqual(params);
        expect(await validate(area, { getClient })).toMatch(/retry before publishing/i);
    });
});
