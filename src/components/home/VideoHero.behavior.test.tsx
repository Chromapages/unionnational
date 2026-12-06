import type { AnchorHTMLAttributes, ImgHTMLAttributes } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideoHero } from "./VideoHero";
const mocks = vi.hoisted(() => ({ desktop: false, allowed: false, events: [] as unknown[] }));
vi.mock("next-intl", () => ({ useLocale: () => "es", useTranslations: () => (key: string) => key }));
vi.mock("@/hooks/use-media-query", () => ({ useMediaQuery: () => mocks.desktop }));
vi.mock("@/lib/analytics/privacy", () => ({ canUseOptionalTracking: () => mocks.allowed }));
vi.mock("next/image", () => ({ default: ({ src, alt, onLoad, onError, className }: ImgHTMLAttributes<HTMLImageElement>) =>
    <img src={src} alt={alt} onLoad={onLoad} onError={onError} className={className} /> }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) =>
    <a {...props} onClick={event => { onClick?.(event); event.preventDefault(); }} /> }));
vi.mock("./HeroVideoPlayer", () => ({ HeroVideoPlayer: ({ src, onPlay }: { src: string; onPlay: () => void }) =>
    <button data-src={src} onClick={onPlay}>Play foreground</button> }));
beforeEach(() => { mocks.desktop = false; mocks.allowed = false; mocks.events = []; vi.useFakeTimers(); vi.stubGlobal("dataLayer", mocks.events); });
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const data = { heroTitleLocalized: "Plan wisely", heroSubtitleLocalized: "Tax strategy para dueños", heroCtaTextLocalized: "Estimate",
    heroVideoUrl: "/background.mp4", heroPlayerVideoUrl: "/foreground.mp4", heroBackgroundPosterUrl: "/poster.jpg" };
describe("homepage hero media and navigation", () => {
    it("loads mobile foreground media on request and deduplicates consented playback tracking", () => {
        mocks.allowed = true;
        const view = render(<VideoHero data={data} />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Plan wisely");
        expect(screen.getByText("Tax strategy")).toBeInTheDocument();
        expect(screen.getByText("para dueños")).toBeInTheDocument();
        expect(view.container.querySelector("video")).toBeNull();
        fireEvent.click(screen.getByTestId("mobile-hero-video-trigger"));
        expect(screen.getAllByRole("button", { name: "Play foreground" })).toHaveLength(2);
        for (const button of screen.getAllByRole("button", { name: "Play foreground" })) fireEvent.click(button);
        expect(mocks.events).toEqual([{ event: "hero_video_start", locale: "es", placement: "homepage_hero", destination: "foreground_video" }]);
        view.rerender(<VideoHero data={{ ...data, heroPlayerVideoUrl: "/new.mp4" }} />);
        expect(screen.getByTestId("mobile-hero-video-trigger")).toBeInTheDocument();
    });
    it("throttles navigation and records only consented destinations", () => {
        render(<VideoHero />);
        fireEvent.click(screen.getByRole("link", { name: "primaryCta" }));
        expect(mocks.events).toEqual([]);
        act(() => vi.advanceTimersByTime(750));
        mocks.allowed = true;
        fireEvent.click(screen.getByRole("link", { name: "primaryCta" }));
        fireEvent.click(screen.getByRole("link", { name: "secondaryCta" }));
        expect(mocks.events).toHaveLength(1);
        act(() => vi.advanceTimersByTime(750));
        fireEvent.click(screen.getByRole("link", { name: "secondaryCta" }));
        expect(mocks.events).toEqual([
            expect.objectContaining({ event: "hero_primary_cta_click", destination: "/es/scorp-estimator" }),
            expect.objectContaining({ event: "hero_secondary_cta_click", destination: "/es#services" }),
        ]);
    });
    it("controls distinct desktop background playback and tolerates failed media", async () => {
        mocks.desktop = true;
        const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
        const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
        const view = render(<VideoHero data={data} />);
        const video = view.container.querySelector("video")!;
        expect(video.muted).toBe(true);
        await act(async () => { await Promise.resolve(); });
        expect(video).toHaveClass("opacity-20");
        for (const event of ["canplay", "loadeddata", "loadedmetadata", "play"]) fireEvent(video, new Event(event));
        fireEvent.click(screen.getByRole("button", { name: "Toggle background video playback" }));
        expect(play).toHaveBeenCalledTimes(2);
        Object.defineProperty(video, "paused", { value: false });
        fireEvent.click(screen.getByRole("button", { name: "Toggle background video playback" }));
        expect(pause).toHaveBeenCalledOnce();
        const image = view.container.querySelector("img")!;
        fireEvent.load(image);
        expect(image).toHaveClass("opacity-100");
        fireEvent.error(image);
        expect(view.container.querySelector("img")).toBeNull();
        fireEvent.error(video);
        expect(view.container.querySelector("video")).toBeNull();
        expect(screen.getByRole("link", { name: "Estimate" })).toHaveAttribute("href", "/scorp-estimator");
    });
    it("honors reduced motion and does not duplicate the foreground video as a background", () => {
        mocks.desktop = true;
        const query = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() };
        vi.spyOn(window, "matchMedia").mockReturnValue(query as unknown as MediaQueryList);
        vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
        const view = render(<VideoHero data={data} />);
        expect(view.container.querySelector("video")).toBeNull();
        query.matches = false;
        act(() => query.addEventListener.mock.calls[0][1]());
        expect(view.container.querySelector("video")).not.toBeNull();
        view.rerender(<VideoHero data={{ heroVideoUrl: "/same.mp4" }} />);
        expect(view.container.querySelector("video")).toBeNull();
        expect(screen.getByRole("button", { name: "Play foreground" })).toHaveAttribute("data-src", "/same.mp4");
        view.unmount();
        expect(query.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function));
    });
});
