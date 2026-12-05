"use client";

import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/Dialog";

interface FooterDisclaimerModalProps {
    label: string;
    closeLabel: string;
    content: string;
}

export function FooterDisclaimerModal({ label, closeLabel, content }: FooterDisclaimerModalProps) {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button unstyled className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-zinc-200 underline decoration-gold-500 underline-offset-4 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500">
                    {label}
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Button>
            </DialogTrigger>
            <DialogContent
                overlayClassName="bg-black/70"
                className="mt-auto max-w-xl border-white/10 bg-brand-900 shadow-2xl sm:mt-0 sm:p-8"
            >
                <div className="flex items-start justify-between gap-4">
                    <DialogTitle className="font-heading text-2xl font-bold text-white">{label}</DialogTitle>
                    <DialogClose asChild>
                        <Button unstyled
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-zinc-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500"
                            aria-label={closeLabel}
                        >
                            <X className="h-5 w-5" aria-hidden="true" />
                        </Button>
                    </DialogClose>
                </div>
                <DialogDescription className="mt-5 break-words text-[0.9375rem] leading-7 text-zinc-200">{content}</DialogDescription>
            </DialogContent>
        </Dialog>
    );
}
