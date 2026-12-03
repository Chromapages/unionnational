"use client";

import { useEffect, useState } from "react";
import type React from "react";
import { Button } from "@/components/ui/Button";

interface MobileCarouselPaginationProps {
    carouselId: string;
    slideLabels: string[];
}

export const MobileCarouselPagination = ({
    carouselId,
    slideLabels,
}: MobileCarouselPaginationProps): React.JSX.Element => {
    const [activeIndex, setActiveIndex] = useState(0);

    useEffect(() => {
        const carousel = document.getElementById(carouselId);
        if (!carousel) return;
        const cards = [...carousel.querySelectorAll<HTMLElement>("[data-carousel-item]")];

        const updateActiveIndex = () => {
            if (!cards.length) return;
            const carouselLeft = carousel.getBoundingClientRect().left;
            const closestIndex = cards.reduce((closest, card, index) => (
                Math.abs(card.getBoundingClientRect().left - carouselLeft) < Math.abs(cards[closest].getBoundingClientRect().left - carouselLeft)
                    ? index
                    : closest
            ), 0);
            setActiveIndex(closestIndex);
        };

        updateActiveIndex();
        carousel.addEventListener("scroll", updateActiveIndex, { passive: true });
        return () => carousel.removeEventListener("scroll", updateActiveIndex);
    }, [carouselId]);

    const selectCard = (index: number) => {
        const carousel = document.getElementById(carouselId);
        const card = carousel?.querySelectorAll<HTMLElement>("[data-carousel-item]")[index];
        if (carousel && card) {
            carousel.scrollBy({ left: card.getBoundingClientRect().left - carousel.getBoundingClientRect().left });
        }
    };

    return (
        <div className="flex justify-center">
            {slideLabels.map((label, index) => (
                <Button
                    key={label}
                    variant={null}
                    size="icon"
                    onClick={() => selectCard(index)}
                    aria-label={label}
                    aria-controls={carouselId}
                    aria-current={activeIndex === index ? "page" : undefined}
                    className="rounded-full focus-visible:outline-offset-[-3px] focus-visible:outline-[#806325]"
                >
                    <span
                        className={`h-2 rounded-full border border-[#806325] ${activeIndex === index ? "w-5 bg-[#806325]" : "w-2 bg-transparent"}`}
                        aria-hidden="true"
                    />
                </Button>
            ))}
        </div>
    );
};
