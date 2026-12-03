"use client";

import { useCartStore } from "@/store/useCartStore";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingBag } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export function CartIcon() {
    const t = useTranslations("Shop.Cart");
    const pathname = usePathname();
    const totalItems = useCartStore((state) => state.totalItems);
    const toggleCart = useCartStore((state) => state.toggleCart);
    const isVisible = pathname.includes("/shop");

    if (!isVisible) return null;

    return (
        <>
            <AnimatePresence>
                <Button asChild unstyled><motion.button
                    type="button"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={toggleCart}
                    aria-label={t("openCart")}
                    className="fixed bottom-(--shop-cart-offset) left-8 z-[90] flex h-16 w-16 items-center justify-center rounded-full bg-brand-900 text-gold-400 shadow-2xl shadow-brand-900/40 border border-gold-500/20 backdrop-blur-xl group transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-600 focus-visible:ring-offset-2"
                >
                    <ShoppingBag className="w-7 h-7" aria-hidden="true" />
                    
                    {totalItems > 0 && (
                        <Badge asChild key={totalItems} variant="accent" className="absolute -right-1 -top-1 h-6 min-w-6 justify-center border-0 bg-gold-500 px-1.5 py-0 font-black text-brand-950 tabular-nums ring-2 ring-white">
                            <motion.span aria-hidden="true" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                                {totalItems}
                            </motion.span>
                        </Badge>
                    )}
                </motion.button></Button>
            </AnimatePresence>
            <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                {t("itemCount", { count: totalItems })}
            </span>
        </>
    );
}
