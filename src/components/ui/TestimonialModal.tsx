'use client';

import Image from 'next/image';
import { X, Star, Quote } from 'lucide-react';
import { Button } from "@/components/ui/Button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/Dialog";

interface TestimonialModalProps {
    isOpen: boolean;
    onClose: () => void;
    testimonial: {
        _id: string;
        quote: string;
        clientName: string;
        clientTitle?: string;
        clientCompany?: string;
        rating: number;
        image?: {
            asset?: {
                url: string;
            };
        };
    };
}

export const TestimonialModal = ({ isOpen, onClose, testimonial }: TestimonialModalProps) => {
    return (
        <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
            <DialogContent
                aria-describedby={undefined}
                overlayClassName="bg-black/70"
                className="max-w-2xl border-brand-700/50 bg-brand-800 p-0 shadow-2xl"
            >
                <DialogTitle className="sr-only">{testimonial.clientName}</DialogTitle>
                <DialogClose asChild>
                    <Button unstyled
                        className="group absolute top-4 right-4 z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-brand-700/50 p-2 text-slate-400 transition-colors duration-200 hover:bg-brand-700 hover:text-white focus-visible:outline-2 focus-visible:outline-gold-400 focus-visible:outline-offset-2"
                        aria-label="Close testimonial"
                    >
                        <X className="w-5 h-5 motion-safe:group-hover:rotate-90 motion-safe:transition-transform duration-200" aria-hidden="true" />
                    </Button>
                </DialogClose>

                {/* Modal Content */}
                <div className="p-8 md:p-10">
                    {/* Stars */}
                    <div className="flex gap-1 mb-6" aria-label={`${testimonial.rating ?? 5} out of 5 stars`}>
                        {[...Array(5)].map((_, i) => (
                            <Star
                                key={i}
                                className={`w-5 h-5 ${i < (testimonial.rating ?? 5)
                                        ? 'text-gold-500 fill-gold-500'
                                        : 'text-brand-700'
                                    }`}
                                aria-hidden="true"
                            />
                        ))}
                    </div>

                    {/* Quote */}
                    <blockquote className="text-slate-200 leading-relaxed mb-8 text-lg font-sans relative">
                        <Quote className="absolute -top-6 -left-2 w-10 h-10 text-gold-500/10 rotate-180" aria-hidden="true" />
                        <span className="relative z-10 italic">&ldquo;{testimonial.quote}&rdquo;</span>
                    </blockquote>

                    {/* Author */}
                    <div className="flex items-center gap-4 pt-6 border-t border-brand-700/50">
                        {testimonial.image?.asset?.url ? (
                            <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-brand-600 flex-shrink-0">
                                <Image
                                    src={testimonial.image.asset.url}
                                    alt={testimonial.clientName}
                                    width={56}
                                    height={56}
                                    className="object-cover"
                                />
                            </div>
                        ) : (
                            <div className="w-14 h-14 rounded-full bg-brand-700 flex items-center justify-center text-gold-500 font-bold text-xl border-2 border-brand-600 flex-shrink-0">
                                {testimonial.clientName.charAt(0)}
                            </div>
                        )}
                        <div>
                            <div className="font-bold text-white text-base font-heading tracking-wide">
                                {testimonial.clientName}
                            </div>
                            <div className="text-sm text-brand-300 font-sans">
                                {testimonial.clientTitle}
                                {testimonial.clientTitle && testimonial.clientCompany && ', '}
                                {testimonial.clientCompany}
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};
