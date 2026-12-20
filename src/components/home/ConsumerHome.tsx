import { applicationLabel, applicationUrl } from "@/lib/application-link";
import Image from "next/image";
import {
    ArrowRight,
    ArrowUpRight,
    CalendarDays,
    ChartNoAxesColumnIncreasing,
    Clock3,
    Database,
    FileText,
    Flag,
    Layers3,
    Lightbulb,
    ListChecks,
    Network,
    Percent,
    Target,
    TrendingUp,
    UserRound,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BOOKING_ROUTE } from "@/lib/booking";
import { BookingCtaLink } from "./BookingCtaLink";
import { HomeOutcomeTabs } from "./HomeOutcomeTabs";
import { MobileCarouselPagination } from "./MobileCarouselPagination";
import { HomeHeroVideo } from "./HomeHeroVideo";
import { FinalBookingCTA } from "./FinalBookingCTA";
import { ConstructionBookFeature } from "./ConstructionBookFeature";
import { HomeTaxResolutionSection } from "./HomeTaxResolutionSection";
import { IndustryDiscovery } from "@/components/industries/IndustryDiscovery";
import { ClientLogoStrip, type ClientLogo } from "@/components/contact/ClientLogoStrip";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const reviewIcons = [Network, ChartNoAxesColumnIncreasing, FileText, Target] as const;
const evaluateIcons = [Percent, Layers3, CalendarDays, TrendingUp] as const;
const leaveWithIcons = [Lightbulb, ListChecks, Flag] as const;
const mobileProcessGroups = [
    { key: "cover", icons: [Network, Database, Target] },
    { key: "leaveWith", icons: [Lightbulb, Layers3, Flag] },
] as const;
const sectionHeading = "max-w-[32ch] font-heading text-3xl font-bold leading-[1.12] tracking-[-.025em] text-balance sm:text-4xl lg:text-[2.75rem]";
const sectionLabel = "font-body text-xs font-semibold uppercase leading-[1.4] tracking-[0.12em] md:text-[0.8125rem] lg:text-sm";
const sectionIntroduction = "mt-3 font-body text-base leading-relaxed sm:text-xl";
const googleReviewsHref = "https://www.google.com/maps?place_id=ChIJ2-O-k5KaTYcRGjTyVDLXczw&q=place_id%3AChIJ2-O-k5KaTYcRGjTyVDLXczw";

export async function ConsumerHome({ heroVideoSrc, heroVideoPoster, clientLogos = [] }: { heroVideoSrc?: string; heroVideoPoster?: string; clientLogos?: ClientLogo[] }): Promise<React.JSX.Element> {
    const locale = await getLocale();
    const homepageContainer = "mx-auto w-full max-w-[94rem] px-4 sm:px-6 lg:px-8";
    const t = await getTranslations("ConsumerHome");
    const cta = await getTranslations("HomePage.CTASection");
    const bookingFacts = [
        { icon: Clock3, label: t("process.booking.duration") },
        { icon: FileText, label: t("process.booking.preparation") },
        { icon: UserRound, label: t("process.booking.expert") },
    ];

    return (
        <>
            <section aria-labelledby="hero-heading" className="relative isolate overflow-hidden bg-brand-950 text-white">
                <Image src="/images/resources-hero-desk.webp" alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[65%_center]" />
                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-950 via-brand-900/95 to-brand-950/60" aria-hidden="true" />
                <div className={`${homepageContainer} flex flex-wrap items-center gap-8 py-10 lg:gap-12 lg:py-12`}>
                    <div className="min-w-0 max-w-[45rem] flex-[1_1_24rem]">
                        <p className="font-heading text-xs font-bold uppercase tracking-[0.18em] text-gold-300">{t("hero.eyebrow")}</p>
                        <h1 id="hero-heading" className="mt-5 max-w-[16ch] font-heading text-[clamp(2.25rem,4vw,3.75rem)] font-bold leading-[1.08] tracking-[-.04em] text-balance">
                            {t("hero.titleLead")} <span className="text-gold-300">{t("hero.titleAccent")}</span>
                        </h1>
                        <p className="mt-5 max-w-[52ch] font-body text-lg leading-relaxed text-slate-100 sm:text-xl">{t("hero.subtitle")}</p>
                        <div className="mt-8 w-full max-w-[19rem] sm:w-[18rem]">
                            <Button asChild variant="accent" className="min-h-14 w-full rounded-full px-6 text-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                                <a href={applicationUrl(locale)} referrerPolicy="no-referrer">
                                    {applicationLabel(locale)} <ArrowUpRight aria-hidden="true" className="size-5" />
                                </a>
                            </Button>
                        </div>
                        <p className="mt-5 font-body text-sm text-slate-200">{t("hero.microproof")}</p>
                    </div>
                    {heroVideoSrc ? (
                        <div className="min-w-0 flex-[1.35_1_29rem]" data-hero-video>
                            <HomeHeroVideo src={heroVideoSrc} poster={heroVideoPoster} />
                        </div>
                    ) : null}
                </div>
            </section>

            <ClientLogoStrip logos={clientLogos} />

            <section
                id="how-it-works"
                aria-labelledby="process-heading"
                className="scroll-mt-24 bg-[#fffefd] py-7 text-[#10151e] md:py-8 lg:py-12"
            >
                <div className={`${homepageContainer} max-md:px-5`}>
                    <div className="max-md:px-4 md:text-center">
                        <p className={`${sectionLabel} text-[#806325] max-md:text-center`}>{t("process.eyebrow")}</p>
                        <h2 id="process-heading" className={`${sectionHeading} mx-auto mt-4 text-[#082421] max-md:leading-[1.02] max-md:font-extrabold`}>
                            <span className="md:hidden">{t("process.mobile.title")}</span>
                            <span className="hidden md:inline">{t("process.title")}</span>
                        </h2>
                        <p className="mt-2.5 font-body text-base leading-snug md:hidden">{t("process.mobile.subtitle")}</p>
                        <p className="mx-auto mt-2.5 hidden max-w-[65ch] font-body text-base leading-relaxed text-[#29414f] md:block lg:hidden">{t("process.tabletIntro")}</p>
                        <p className={`${sectionIntroduction} mx-auto hidden max-w-[70ch] text-[#29414f] lg:block`}>{t("process.subtitle")}</p>
                    </div>
                    <ul className="mx-1 mt-4 space-y-1.5 rounded-xl border border-[#c9ac62] bg-[#fdfbf7] px-4 py-2.5 font-body text-base leading-snug md:hidden">
                        {bookingFacts.map(({ icon: Icon, label }) => (
                            <li key={label} className="flex items-center gap-3">
                                <Icon className="size-5 shrink-0 text-[#806325]" strokeWidth={1.7} aria-hidden="true" />
                                <span>{label}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="mx-1 mt-5 md:hidden">
                        <div
                            id="strategy-brief-cards"
                            role="region"
                            aria-label={t("process.eyebrow")}
                            tabIndex={0}
                            className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain rounded-xl no-scrollbar motion-safe:scroll-smooth focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#806325]"
                        >
                            {mobileProcessGroups.map(({ key, icons }) => (
                                <Card key={key} data-carousel-item className="min-w-0 shrink-0 basis-[calc(100%-1.75rem)] snap-start border-[#c9ac62] bg-[#fdfbf7] p-3.5">
                                    <h3 className={`${sectionLabel} text-[#806325]`}>{t(`process.mobile.${key}.label`)}</h3>
                                    <ul className="mt-2.5 space-y-2 font-body text-base leading-snug">
                                        {icons.map((Icon, index) => (
                                            <li key={index} className="flex items-start gap-3">
                                                <Icon className="mt-0.5 size-5 shrink-0 text-[#806325]" strokeWidth={1.7} aria-hidden="true" />
                                                <span>{t(`process.mobile.${key}.${index + 1}`)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </Card>
                            ))}
                        </div>
                        <MobileCarouselPagination
                            carouselId="strategy-brief-cards"
                            slideLabels={mobileProcessGroups.map(({ key }) => t(`process.mobile.${key}.label`))}
                        />
                    </div>

                    <ol className="hidden list-none md:mt-6 md:grid md:gap-4 lg:mt-10 lg:grid-cols-3 lg:gap-x-12 lg:gap-y-5 xl:gap-x-16">
                        {([
                            { key: "review", icons: reviewIcons },
                            { key: "evaluate", icons: evaluateIcons },
                            { key: "leaveWith", icons: leaveWithIcons },
                        ] as const).map(({ key, icons }, stageIndex) => (
                            <li key={key} className="relative min-w-0 border-t border-[#e7d5ad] pt-4 md:max-lg:grid md:max-lg:grid-cols-[auto_minmax(0,1fr)] md:max-lg:items-baseline md:max-lg:gap-x-3 lg:row-span-3 lg:grid lg:grid-rows-subgrid lg:border-t-0 lg:pt-0 xl:pr-6 xl:pl-9 xl:first:pl-6">
                                <div className="flex items-center gap-5">
                                    <span className="font-heading text-base font-semibold leading-none text-[#8b6b2d] lg:text-[2.5rem] xl:text-[3.5rem]" aria-hidden="true">0{stageIndex + 1}</span>
                                    <span className="hidden h-px flex-1 bg-[#d7b772] lg:block" aria-hidden="true" />
                                </div>
                                <div>
                                    <h3 className={`${sectionLabel} text-[#806325] md:max-lg:font-heading md:max-lg:text-xl md:max-lg:font-semibold md:max-lg:normal-case md:max-lg:tracking-normal md:max-lg:text-[#082421] xl:text-base xl:tracking-[0.16em]`}>{t(`process.${key}.label`)}</h3>
                                    <p className="mt-2 hidden max-w-[35ch] font-body text-lg leading-[1.5] text-[#29414f] lg:block xl:text-xl xl:leading-[1.4]">{t(`process.${key}.description`)}</p>
                                </div>
                                <ul className={`md:max-lg:col-start-2 md:max-lg:mt-2 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-5 md:max-lg:gap-y-2 lg:space-y-3 ${key === "leaveWith" ? "xl:space-y-4" : "xl:space-y-2"}`}>
                                    {icons.map((Icon, index) => (
                                        <li key={index} className={`flex items-start gap-2 lg:items-center lg:gap-4 xl:gap-6 ${key === "leaveWith" ? "lg:min-h-16 xl:min-h-20" : "lg:min-h-12 xl:min-h-16"}`}>
                                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full text-[#8b6b2d] lg:size-12 lg:bg-[#f7f4ed] xl:size-16" aria-hidden="true">
                                                <Icon className="size-4 lg:size-6 xl:size-7" strokeWidth={1.6} />
                                            </span>
                                            {key === "leaveWith" ? (
                                                <div className="min-w-0">
                                                    <p className="font-heading text-base font-semibold leading-[1.3] text-[#071923] md:max-lg:mr-1 md:max-lg:inline lg:text-xl xl:text-[1.375rem]">{t(`process.leaveWith.${index + 1}`)}</p>
                                                    <p className="mt-1 font-body text-base leading-[1.4] text-[#29414f] md:max-lg:inline xl:text-lg">{t(`process.leaveWith.details.${index + 1}`)}</p>
                                                </div>
                                            ) : (
                                                <span className="font-body text-base leading-[1.4] text-[#101b2b] lg:text-xl xl:text-[1.375rem]">{t(`process.${key}.${index + 1}`)}</span>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                                {stageIndex < 2 ? (
                                    <span className="absolute inset-y-3 -right-6 hidden w-px bg-[#e7d5ad] lg:block xl:-right-8" aria-hidden="true">
                                        <span className="absolute top-[48%] left-1/2 flex w-9 -translate-x-1/2 justify-center bg-[#fffefd] py-3 xl:w-12">
                                            <ArrowRight className="size-7 shrink-0 text-[#8b6b2d] xl:size-9" strokeWidth={1.6} />
                                        </span>
                                    </span>
                                ) : null}
                            </li>
                        ))}
                    </ol>

                    <Card className="mt-5 flex flex-wrap items-center gap-3 border-[#d7b772] bg-[#fdfbf7] p-4 max-md:border-[#c9ac62] max-md:p-3 md:max-lg:grid md:max-lg:grid-cols-[minmax(0,1fr)_auto] md:max-lg:gap-x-4 lg:mt-10 lg:gap-6 lg:p-6">
                        <div className="flex min-w-0 flex-[1_1_24rem] items-center gap-4 md:max-lg:col-span-2">
                            <span className="hidden size-14 shrink-0 items-center justify-center rounded-full bg-[#f7f4ed] text-[#8b6b2d] lg:flex xl:size-20" aria-hidden="true"><CalendarDays className="size-7 xl:size-9" strokeWidth={1.6} /></span>
                            <div className="max-md:px-1">
                                <h3 className="font-heading text-xl font-semibold leading-[1.3] text-[#071923] max-md:text-lg max-md:font-bold">
                                    <span className="md:hidden">{t("process.mobile.bookingTitle")}</span>
                                    <span className="hidden md:inline">{t("process.booking.title")}</span>
                                </h3>
                                <p className="mt-1 font-body text-base leading-[1.5] text-[#29414f] max-md:leading-snug">
                                    <span className="md:hidden">{t("process.mobile.bookingSubtitle")}</span>
                                    <span className="hidden md:inline">{t("process.booking.subtitle")}</span>
                                </p>
                            </div>
                        </div>
                        <ul className="hidden flex-wrap items-center gap-x-5 gap-y-2 font-body text-sm leading-[1.4] text-[#29414f] md:flex lg:gap-y-4 lg:border-t lg:border-[#e7d5ad] lg:pt-5 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
                            {bookingFacts.map(({ icon: Icon, label }) => (
                                <li key={label} className="flex items-center gap-2">
                                    <Icon className="size-5 shrink-0 text-[#8b6b2d] lg:size-6 xl:size-7" strokeWidth={1.6} aria-hidden="true" />
                                    <span className="lg:max-w-[15ch]">{label}</span>
                                </li>
                            ))}
                        </ul>
                        <div className="w-full lg:w-[20rem] xl:w-[18.5rem] [&>a]:scroll-mt-[calc(var(--header-height)+0.5rem)] [&>a]:scroll-mb-[calc(var(--floating-cookie-inset,0px)+0.5rem)] [&>a]:text-lg [&>a]:tracking-normal max-md:[&>a]:relative max-md:[&>a]:min-h-12 max-md:[&>a]:grid-cols-1 max-md:[&>a]:bg-gold-500 max-md:[&>a]:px-8 max-md:[&>a]:py-2.5 max-md:[&_a>svg]:absolute max-md:[&_a>svg]:right-3 md:max-lg:[&>a]:min-h-12 md:max-lg:[&>a]:py-2.5 lg:[&>a]:min-h-[4.25rem] md:[&>a]:bg-[linear-gradient(110deg,#f3c550,#edb630)]">
                            <BookingCtaLink
                                href={`${BOOKING_ROUTE}?returnTo=%2F%23how-it-works`}
                                label={t("hero.primaryCta")}
                                mobileLabel={t("process.mobile.bookingCta")}
                                openingLabel={cta("openingSchedulingCalendar")}
                                externalLabel={cta("opensInNewTab")}
                                placement="homepage_strategy_brief"
                                viewTargetId="how-it-works"
                                showCalendarIcon={false}
                            />
                        </div>
                    </Card>
                </div>
            </section>

            <section aria-labelledby="home-health-assessment-heading" className="py-10 lg:py-12">
                    <div className={homepageContainer}>
                        <Card className="flex flex-col gap-6 border-[#d7b772] bg-[#fdfbf7] p-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:p-8">
                            <div className="min-w-0 max-w-[52rem]">
                                <p className={`${sectionLabel} text-[#806325]`}>{t("healthAssessment.eyebrow")}</p>
                                <h2 id="home-health-assessment-heading" className={`${sectionHeading} mt-4 text-[#071923]`}>{t("healthAssessment.heading")}</h2>
                                <p className={`${sectionIntroduction} max-w-[52rem] text-[#29414f]`}>{t("healthAssessment.body")}</p>
                            </div>
                            <Button asChild className="w-full shrink-0 gap-3 rounded-full border-0 bg-brand-800 px-6 py-3 text-base font-semibold shadow-none hover:bg-brand-950 hover:text-white sm:w-auto">
                                <Link href="/health-check">
                                    <span className="min-w-0">{t("healthAssessment.cta")}</span>
                                    <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
                                </Link>
                            </Button>
                        </Card>
                    </div>
            </section>

            <section id="outcomes" aria-labelledby="outcomes-heading" className="bg-[#fffdf9] py-10 lg:py-12">
                <div className={homepageContainer}>
                    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                        <div className="min-w-0 flex-[1_1_32rem]">
                            <p className={`${sectionLabel} text-[#806325]`}>{t("outcomes.eyebrow")}</p>
                            <h2 id="outcomes-heading" className={`${sectionHeading} mt-4 text-[#071923]`}>{t("outcomes.title")}</h2>
                            <p className={`${sectionIntroduction} max-w-[52rem] text-[#596d77]`}>{t("outcomes.subtitle")}</p>
                        </div>
                        <Button asChild variant="link" className="group gap-3 self-start px-0 py-0 font-semibold text-[#071923] no-underline hover:bg-transparent sm:text-base lg:mt-5">
                            <Link href="/services">
                                <span className="border-b-2 border-[#c89d42] pb-1">{t("outcomes.allServices")}</span>
                                <ArrowRight className="size-5 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
                            </Link>
                        </Button>
                    </div>

                    <HomeOutcomeTabs />

                </div>
            </section>

            <IndustryDiscovery />
            <HomeTaxResolutionSection locale={locale} />

            <section id="client-results" aria-labelledby="reviews-heading" data-analytics="testimonials_section_view" className="scroll-mt-24 bg-[#fffefd] py-10 lg:py-12">
                <div className={homepageContainer}>
                    <p className={`${sectionLabel} text-[#806325]`}>{t("reviews.eyebrow")}</p>
                    <h2 id="reviews-heading" className={`${sectionHeading} mt-4 text-[#082421]`}>{t("reviews.title")}</h2>
                    <p className={`${sectionIntroduction} text-[#596d77]`}>{t("reviews.subtitle")}</p>

                    <div role="region" aria-labelledby="reviews-heading" tabIndex={0} className="mt-7 flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-600 md:grid md:snap-none md:overflow-visible md:pb-0 lg:grid-cols-3 lg:gap-6">
                        {([1, 2, 3] as const).map((review) => (
                            <Card asChild key={review} className="m-0 flex min-h-[16rem] min-w-0 basis-[88%] shrink-0 snap-start flex-col border-[#e7e4db] p-6 lg:min-h-[17.5rem] lg:p-8"><figure>
                                <p className={`${sectionLabel} text-[#806325]`}>{t(`reviews.items.${review}.theme`)}</p>
                                <blockquote className="mt-5 font-body text-2xl leading-[1.35] tracking-[-.015em] text-[#082421]">“{t(`reviews.items.${review}.quote`)}”</blockquote>
                                <figcaption className="mt-auto border-t border-[#e7e4db] pt-5">
                                    <p className="font-heading text-lg font-semibold text-[#071923]">{t(`reviews.items.${review}.name`)}</p>
                                    <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-slate-600">
                                        <span>{t("reviews.sourceLabel")}</span>
                                        <a href={googleReviewsHref} target="_blank" rel="noopener noreferrer" data-analytics="testimonial_source_click" data-review-id={review} aria-label={`${t(`reviews.items.${review}.name`)} — ${t("reviews.viewSource")}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-[#082421] underline decoration-gold-600 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-600">
                                            {t("reviews.viewSource")}<ArrowUpRight className="size-4" aria-hidden="true" />
                                        </a>
                                    </div>
                                </figcaption>
                            </figure></Card>
                        ))}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#e7e4db] pt-5">
                        <p className="font-body text-base text-[#596d77]">{t("reviews.storySupport")}</p>
                        <Button asChild variant="link" className="min-h-11 gap-3 whitespace-normal px-0 py-0 text-base font-semibold text-[#082421] decoration-gold-600 hover:bg-transparent">
                            <Link href="/industries#torres-story" data-analytics="testimonials_read_more_click">
                                {t("reviews.storyCta")}<ArrowRight className="size-5 shrink-0" aria-hidden="true" />
                            </Link>
                        </Button>
                    </div>
                </div>
            </section>

            {locale === "en" && <ConstructionBookFeature locale={locale} />}
            <FinalBookingCTA />
        </>
    );
}
