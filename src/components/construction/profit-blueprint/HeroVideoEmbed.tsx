interface HeroVideoEmbedProps {
    videoSrc: string;
    posterSrc?: string;
}

const FALLBACK_POSTER = "/images/og-construction.png";

export default function HeroVideoEmbed({ videoSrc, posterSrc }: HeroVideoEmbedProps) {
    return (
        <div className="relative w-full">
            <div className="relative w-full overflow-hidden rounded-2xl ring-1 ring-gold-400/30 shadow-2xl shadow-brand-900/60 bg-black" style={{ aspectRatio: "16 / 9" }}>
                <video
                    src={videoSrc}
                    poster={posterSrc || FALLBACK_POSTER}
                    muted
                    autoPlay
                    loop
                    controls
                    playsInline
                    preload="metadata"
                    className="absolute inset-0 w-full h-full object-cover"
                    // Media extensions and tracking scripts can decorate <video> before
                    // React hydrates it. Ignore those external attribute-only mutations.
                    suppressHydrationWarning
                >
                    <img
                        src={posterSrc || FALLBACK_POSTER}
                        alt="Watch Jason explain the blueprint system"
                        className="absolute inset-0 w-full h-full object-cover"
                    />
                </video>
            </div>

        </div>
    );
}
