import { X, Linkedin, Mail } from "lucide-react";
import { urlFor } from "@/sanity/lib/image";
import { useTranslations } from "next-intl";

import { type TeamMember } from "@/types/sanity";
import { memberCredentials } from "./TeamMemberCard";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/Dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/Tooltip";

interface TeamMemberModalProps {
    officeEmail: string;
    member: TeamMember | null;
    isOpen: boolean;
    onClose: () => void;
}

export function TeamMemberModal({ officeEmail, member, isOpen, onClose }: TeamMemberModalProps) {
    const t = useTranslations("TeamPage");
    if (!member) return null;
    const credentials = memberCredentials(member);
    const role = member.role && !/^trusted expert$/i.test(member.role.trim()) ? member.role.trim() : "";
    const bio = member.description || member.bioShort;

    return (
        <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
            <DialogContent
                aria-describedby={undefined}
                layerClassName="z-[9999] sm:p-6"
                overlayClassName="bg-brand-900/60 backdrop-blur-sm"
                className="flex max-h-[90dvh] max-w-2xl flex-col overflow-hidden rounded-3xl border-0 p-0 shadow-2xl motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 duration-200"
            >
                <DialogClose asChild>
                    <Button unstyled
                        aria-label={t("profileClose")}
                        className="absolute top-4 right-4 z-10 flex min-h-11 min-w-11 items-center justify-center p-2 bg-white/50 hover:bg-white rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-700"
                    >
                        <X className="w-5 h-5 text-brand-900" aria-hidden="true" />
                    </Button>
                </DialogClose>

                <div className="flex-1 overflow-y-auto">
                    <div className="flex flex-col md:flex-row">
                        {/* Image Side */}
                        <div className="w-full md:w-5/12 aspect-[4/5] md:aspect-auto relative bg-brand-50">
                            {member.image ? (
                                <img
                                    src={urlFor(member.image).width(600).url()}
                                    alt={member.name}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-brand-100 text-brand-300">
                                    <span className="text-4xl font-bold">{member.name.charAt(0)}</span>
                                </div>
                            )}
                        </div>

                        {/* Content Side */}
                        <div className="w-full md:w-7/12 p-8 md:p-10 bg-white">
                            <div className="mb-6">
                                <DialogTitle asChild><h3 className="text-3xl font-bold text-brand-900 font-heading mb-1">{member.name.trim()}</h3></DialogTitle>
                                {role && <div className="text-slate-700 font-medium font-sans mb-1">{role}</div>}
                                {credentials.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{credentials.map(tag => <span key={tag} className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-900">{tag}</span>)}</div>}
                            </div>

                            {bio && <div className="prose prose-sm prose-slate mb-8 font-sans leading-relaxed text-slate-700"><p>{bio}</p></div>}

                            <div className="flex items-center gap-4 mt-auto pt-6 border-t border-slate-100">
                                {member.linkedinUrl && <Tooltip>
                                    <TooltipTrigger asChild>
                                        <a
                                            href={member.linkedinUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-900 transition-all hover:bg-brand-900 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-700"
                                            aria-label={t("profileLinkedIn")}
                                        >
                                            <Linkedin className="size-4" aria-hidden="true" />
                                        </a>
                                    </TooltipTrigger>
                                    <TooltipContent className="z-[10000]">{t("profileLinkedIn")}</TooltipContent>
                                </Tooltip>}
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <a
                                            href={`mailto:${officeEmail}?subject=${encodeURIComponent(`Inquiry for ${member.name}`)}`}
                                            className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-900 transition-all hover:bg-brand-900 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-700"
                                            aria-label={t("profileContact")}
                                        >
                                            <Mail className="size-4" aria-hidden="true" />
                                        </a>
                                    </TooltipTrigger>
                                    <TooltipContent className="z-[10000]">{t("profileContact")}</TooltipContent>
                                </Tooltip>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
