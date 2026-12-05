import { getMediaUrl } from "@/lib/security/content-urls";

type StrategyVideoSectionProps = {
    url?: string;
    posterUrl?: string;
    posterAlt?: string;
    eyebrow?: string;
    heading: string;
    description?: string;
    captionsUrl?: string;
    caption?: string;
    unavailableMessage: string;
};

function approvedHttpsMedia(value: string | undefined): URL | undefined {
    const safe = getMediaUrl(value);
    if (!safe?.startsWith("https://")) return;
    const url = new URL(safe);
    if (!url.port) return url;
}

export function StrategyVideoSection({
    url,
    posterUrl,
    posterAlt,
    eyebrow,
    heading,
    description,
    captionsUrl,
    caption,
    unavailableMessage,
}: StrategyVideoSectionProps) {
    const video = approvedHttpsMedia(url);
    const format = video && /\.(mp4|webm)$/i.exec(video.pathname)?.[1].toLowerCase();
    if (!video || !format) return null;

    const captions = approvedHttpsMedia(captionsUrl);
    const track = captions && /\.vtt$/i.test(captions.pathname) ? captions.href : undefined;
    const descriptionId = description ? "strategy-video-description" : undefined;
    const captionId = caption ? "strategy-video-caption" : undefined;
    const describedBy = [descriptionId, captionId].filter(Boolean).join(" ") || undefined;

    return (
        <section aria-labelledby="strategy-video-heading" className="bg-zinc-50 py-10 lg:py-12">
            <div className="mx-auto w-full max-w-[94rem] px-4 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-3xl text-center">
                    {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-700">{eyebrow}</p>}
                    <h2 id="strategy-video-heading" className="mt-3 font-heading text-3xl font-bold leading-[1.12] tracking-tight text-brand-900 sm:text-4xl lg:text-[2.75rem]">{heading}</h2>
                    {description && <p id={descriptionId} className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-zinc-600 md:text-lg">{description}</p>}
                </div>
                <figure className="mx-auto mt-8 max-w-5xl">
                    <video
                        controls
                        playsInline
                        preload="none"
                        poster={approvedHttpsMedia(posterUrl)?.href}
                        crossOrigin={track ? "anonymous" : undefined}
                        aria-label={posterAlt || heading}
                        aria-describedby={describedBy}
                        className="aspect-video w-full rounded-2xl border border-zinc-200 bg-brand-950 shadow-lg"
                    >
                        <source src={video.href} type={`video/${format}`} />
                        {track ? <track kind="captions" src={track} srcLang="en" label="English" default /> : null}
                        {unavailableMessage}
                    </video>
                    {caption && <figcaption id={captionId} className="mx-auto mt-3 max-w-3xl text-center text-sm leading-relaxed text-zinc-500">{caption}</figcaption>}
                </figure>
            </div>
        </section>
    );
}
