import { describe, expect, it } from "vitest";
import { defaultOffice, resolveOffice } from "./office";

const site = {
    contactDetailsVerified: true,
    phone: "(801) 555-0100",
    email: "site@example.org",
    address: { street: "123 Example St", city: "Orem", state: "UT", zip: "84057" },
    businessHours: [{ day: "Lunes", hours: "10 a 5" }],
};
const contact = {
    contactPhone: "+1 801 555 0101",
    contactEmail: "contact@example.org",
    officeHours: [{ day: "Martes", hours: "11 a 4" }],
};

describe("public office details", () => {
    it.each([false, undefined, "true"])("requires explicit verification for both sources (%s)", contactDetailsVerified => {
        expect(resolveOffice("es", { ...site, contactDetailsVerified }, contact)).toEqual(defaultOffice("es"));
        expect(defaultOffice("es").hours).toBe("");
        expect(defaultOffice("es", true).hours).toContain("Lunes");
    });

    it("uses Site Settings first, keeping the address and phone link consistent", () => {
        expect(resolveOffice("es", site, contact)).toMatchObject({
            phone: site.phone, phoneHref: "tel:+18015550100", email: site.email,
            address: "123 Example St, Orem, UT 84057", officeAddress: site.address, hours: "Lunes, 10 a 5",
        });
    });

    it("falls back per field and rejects incomplete or unsafe details", () => {
        expect(resolveOffice("es", {
            ...site, phone: "tel:+18015550100", email: "site@example.org?cc=user@example.org",
            address: { city: "Orem" }, businessHours: [null],
        }, contact)).toMatchObject({
            phoneHref: "tel:+18015550101", email: contact.contactEmail,
            address: defaultOffice("es").address, hours: "Martes, 11 a 4",
        });
    });
});
