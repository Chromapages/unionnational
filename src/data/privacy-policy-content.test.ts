import { describe, expect, it } from "vitest";
import { PRIVACY_POLICY_DATA as en } from "./privacy-policy-content";
import { PRIVACY_POLICY_DATA_ES as es, PRIVACY_POLICY_ES_TEXT } from "./privacy-policy-content.es";

describe("Spanish privacy fallback clause parity", () => {
    it("translates every existing block without dropping structure, emphasis, or changing dates", () => {
        expect(es.lastUpdated).toBe(en.lastUpdated);
        for (const field of ["intro", "body"] as const) {
            expect(es[field]).toHaveLength(en[field].length);
            en[field].forEach((block, index) => {
                const translated = es[field][index];
                expect(PRIVACY_POLICY_ES_TEXT[block._key]).toBeTruthy();
                expect(translated).toEqual({ ...block, children: block.children.map(span => ({ ...span, text: PRIVACY_POLICY_ES_TEXT[block._key] })) });
                expect(translated.children[0].text).not.toBe(block.children[0].text);
                // Legal deadlines, ages, statutory references and contact digits must survive translation.
                expect(translated.children[0].text.match(/\d+/g)).toEqual(block.children[0].text.match(/\d+/g));
            });
        }
        expect(Object.keys(PRIVACY_POLICY_ES_TEXT).sort()).toEqual([...en.intro, ...en.body].map(block => block._key).sort());
    });

    it("retains contact facts, opt-out command and template disclaimer", () => {
        expect(PRIVACY_POLICY_ES_TEXT.block28).toContain("hello@unionnationaltax.com");
        expect(PRIVACY_POLICY_ES_TEXT.block29).toContain("285 E 950 S, Orem, UT 84058");
        expect(PRIVACY_POLICY_ES_TEXT.block9).toContain("STOP");
        expect(PRIVACY_POLICY_ES_TEXT.disclaimer).toContain("no constituye asesoramiento legal");
        expect(es.body.at(-1)?.children[0]).toHaveProperty("marks", ["strong"]);
    });
});
