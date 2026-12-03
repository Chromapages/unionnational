import { CartSidebar } from "@/components/shop/CartSidebar";
import { CartIcon } from "@/components/ui/CartIcon";

export default function ShopLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="relative min-h-screen [--shop-cart-offset:max(calc(var(--shop-cart-floor,2rem)+env(safe-area-inset-bottom,0px)),calc(var(--floating-cookie-inset,0px)+.75rem))] has-[#product-sticky-bar]:[--shop-cart-floor:7rem]">
            {children}
            <CartIcon />
            <CartSidebar />
        </div>
    );
}
