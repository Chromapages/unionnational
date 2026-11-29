import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { ComponentPropsWithoutRef } from "react";
import VideoEmbed from "./VideoEmbed";
import { createTranslator } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const language = vi.hoisted(() => ({ locale: "en" }));
vi.mock("next-intl", async importOriginal => ({
    ...await importOriginal<typeof import("next-intl")>(),
    useTranslations: () => createTranslator({ locale: language.locale, messages: language.locale === "es" ? es : en, namespace: "Video" }),
}));

vi.mock("next/image", () => ({ default: ({ fill, ...props }: ComponentPropsWithoutRef<"img"> & { fill?: boolean }) => <img {...props} /> }));
vi.mock("./VideoPlayer", () => ({ VideoPlayer: ({ autoPlay }: { autoPlay: boolean }) => <div role="region" aria-label="Video Player" tabIndex={0} data-playing={autoPlay} /> }));

it("activates a native poster using Space and transfers focus into the player", async () => {
    render(<VideoEmbed videoUrl="/video.mp4" posterImage="/poster.jpg" />);
    const user = userEvent.setup();
    screen.getByRole("button", { name: "Play video" }).focus();
    await user.keyboard(" ");
    expect(screen.queryByRole("button", { name: "Play video" })).toBeNull();
    expect(screen.getByRole("region", { name: "Video Player" })).toHaveAttribute("data-playing", "true");
    expect(screen.getByRole("region", { name: "Video Player" })).toHaveFocus();
});

it("names the external player iframe", () => {
    render(<VideoEmbed videoUrl="https://www.youtube.com/watch?v=dQw4w9WgXcQ" />);
    expect(screen.getByTitle("Video player")).toHaveAttribute("src", "https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=0&rel=0");
});

it("names the external player in Spanish", () => {
    language.locale = "es";
    render(<VideoEmbed videoUrl="https://www.youtube.com/watch?v=dQw4w9WgXcQ" />);
    expect(screen.getByTitle("Reproductor de video")).toBeInTheDocument();
    language.locale = "en";
});
