"use client";

import { useTranslations } from "next-intl";
import { Gauge, Handshake, Target as TargetIcon } from "lucide-react";
import { getMediaUrl, getVideoEmbedUrl } from "@/lib/security/content-urls";

const icons = {
    precision: TargetIcon,
    partnership: Handshake,
    speed: Gauge,
};

interface ValueItem {
    _key?: string;
    key?: string;
    title: string;
    description: string;
    iconName?: string;
}

interface ValuesBentoProps {
    eyebrow?: string;
    title?: string;
    primaryValue?: {
        badge?: string;
        title?: string;
        description?: string;
        imageUrl?: string;
        videoUrl?: string;
        videoFileUrl?: string;
    };
    values?: ValueItem[];
}

export function ValuesBento({ eyebrow, title, primaryValue, values: sanityValues }: ValuesBentoProps) {
    const t = useTranslations('AboutPage.ValuesBento');
    const nativeVideo = getMediaUrl(primaryValue?.videoFileUrl);
    const embeddedVideo = getVideoEmbedUrl(primaryValue?.videoUrl, true);

    const values = (sanityValues?.length ? sanityValues : [
        {
            key: 'precision',
            title: t('values.precision.title'),
            description: t('values.precision.description'),
            iconName: 'precision',
        },
        {
            key: 'partnership',
            title: t('values.partnership.title'),
            description: t('values.partnership.description'),
            iconName: 'partnership',
        },
        {
            key: 'speed',
            title: t('values.speed.title'),
            description: t('values.speed.description'),
            iconName: 'speed',
        },
    ]).map((v: any, i) => ({
        ...v,
        id: v._key || v.key || `value-${i}`,
        icon: icons[v.iconName as keyof typeof icons] || TargetIcon
    }));

    return (
        <section className="py-24 bg-slate-50">
            <div className="mx-auto max-w-6xl px-6">
                <div className="max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">{eyebrow || t('eyebrow')}</p>
                    <h2 className="mt-4 text-3xl font-bold text-brand-900 font-heading tracking-tighter leading-[1.1]">{title || t('title')}</h2>
                </div>

                <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-4 md:grid-rows-2">
                    {/* Primary Video Card - Solid Dark */}
                    <div className="relative overflow-hidden rounded-xl border border-brand-900 bg-brand-900 text-white md:col-span-2 md:row-span-2 shadow-lg group">
                        <div className="absolute inset-0 bg-brand-900 mix-blend-multiply opacity-90" />

                        {(nativeVideo || embeddedVideo) ? (
                            nativeVideo ? (
                                <video
                                    className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity group-hover:opacity-50 transition-opacity duration-700"
                                    autoPlay
                                    loop
                                    muted
                                    playsInline
                                    src={nativeVideo}
                                    poster={primaryValue?.imageUrl || "https://images.unsplash.com/photo-1489515217757-5fd1be406fef?auto=format&fit=crop&q=80&w=1200"}
                                />
                            ) : (
                                <div className="relative h-full w-full">
                                    <iframe
                                        src={embeddedVideo!}
                                        title={primaryValue?.title || t('integrityTitle')}
                                        referrerPolicy="strict-origin-when-cross-origin"
                                        className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity group-hover:opacity-50 transition-opacity duration-700"
                                        allow="autoplay; fullscreen"
                                    />
                                    {primaryValue?.imageUrl && (
                                        <img
                                            src={primaryValue.imageUrl}
                                            className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity pointer-events-none"
                                            alt=""
                                            aria-hidden="true"
                                        />
                                    )}
                                </div>
                            )
                        ) : (
                            <img
                                src={primaryValue?.imageUrl || "https://images.unsplash.com/photo-1489515217757-5fd1be406fef?auto=format&fit=crop&q=80&w=1200"}
                                className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity group-hover:opacity-50 transition-opacity duration-700"
                                alt=""
                                aria-hidden="true"
                            />
                        )}

                        <div className="relative z-10 flex h-full flex-col justify-end p-8">
                            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-400">
                                {primaryValue?.badge || t('integrityBadge')}
                            </p>
                            <h3 className="mt-3 text-2xl font-bold font-heading">
                                {primaryValue?.title || t('integrityTitle')}
                            </h3>
                            <p className="mt-3 text-sm text-brand-100/80 leading-relaxed max-w-sm">
                                {primaryValue?.description || t('integrityDescription')}
                            </p>
                        </div>
                    </div>

                    {/* Value Cards - Solid White with Sharp Borders */}
                    {values.map((value, index) => (
                        <div
                            key={value.id}
                            className={`rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow duration-300 ${index === 2 ? "md:col-span-2" : ""
                                }`}
                        >
                            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-50 text-brand-900 mb-6">
                                <value.icon className="h-6 w-6" />
                            </div>
                            <h3 className="text-lg font-bold text-brand-900 font-heading">{value.title}</h3>
                            <p className="mt-2 text-sm text-slate-600 leading-relaxed font-sans">{value.description}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
