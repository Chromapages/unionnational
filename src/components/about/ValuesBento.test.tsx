import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { ValuesBento } from "./ValuesBento";

describe("About page CMS content", () => {
    it.each([["en", en], ["es", es]] as const)("uses localized defaults for empty values in %s", (locale, messages) => {
        const copy = messages.AboutPage.ValuesBento;
        const { container } = render(<NextIntlClientProvider locale={locale} messages={messages}>
            <ValuesBento values={[]} />
        </NextIntlClientProvider>);
        expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(copy.title);
        expect(screen.getByText(copy.integrityTitle)).toBeVisible();
        for (const item of Object.values(copy.values)) expect(screen.getByText(item.title)).toBeVisible();
        expect(container.querySelector("img")).toHaveAttribute("aria-hidden", "true");
    });

    it("uses editorial fields, supports cards without icons and prefers a hosted file over an embed", () => {
        const { container } = render(<NextIntlClientProvider locale="en" messages={en}>
            <ValuesBento eyebrow="About us" title="Our commitments"
                primaryValue={{ title: "Our promise", badge: "Trust", description: "Clear advice",
                    imageUrl: "/poster.jpg", videoFileUrl: "/story.mp4", videoUrl: "https://vimeo.com/123" }}
                values={[{ _key: "local", title: "Community", description: "Local support" },
                    { title: "Clarity", description: "Plain language", iconName: "unknown" }]} />
        </NextIntlClientProvider>);
        for (const label of ["About us", "Our commitments", "Our promise", "Trust", "Clear advice", "Community", "Clarity"])
            expect(screen.getByText(label)).toBeVisible();
        expect(container.querySelector("video")).toHaveAttribute("src", "/story.mp4");
        expect(container.querySelector("video")).toHaveAttribute("poster", "/poster.jpg");
        expect(container.querySelector("iframe")).toBeNull();
    });

    it("rejects unsupported videos and keeps accessible names on accepted embeds", () => {
        const view = (videoUrl: string, title?: string, imageUrl?: string) =>
            <NextIntlClientProvider locale="es" messages={es}>
                <ValuesBento primaryValue={{ videoFileUrl: "https://example.org/video", videoUrl, title, imageUrl }} />
            </NextIntlClientProvider>;
        const { container, rerender } = render(view("https://example.org/embed", undefined, "/fallback.jpg"));
        expect(container.querySelector("video,iframe")).toBeNull();
        expect(container.querySelector("img")).toHaveAttribute("src", "/fallback.jpg");
        rerender(view("https://vimeo.com/123"));
        expect(screen.getByTitle(es.AboutPage.ValuesBento.integrityTitle)).toHaveAttribute("src", "https://player.vimeo.com/video/123?autoplay=1");
        expect(container.querySelector("img")).toBeNull();
        rerender(view("https://vimeo.com/123", "Nuestro equipo", "/team.jpg"));
        expect(screen.getByTitle("Nuestro equipo")).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        expect(container.querySelector("img")).toHaveAttribute("alt", "");
    });
});
