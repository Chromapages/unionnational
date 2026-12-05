import type { Metadata } from 'next';
import { inter, outfit } from '@/lib/fonts';
import '@/styles/globals.css';

export const metadata: Metadata = {
    title: 'Client Tax Intake | Union National Tax',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
};
export const dynamic = 'force-dynamic';

export default function ClientIntakeLayout({ children }: { children: React.ReactNode }) {
    return <html lang="en"><body className={`${inter.variable} ${outfit.variable} bg-slate-50 font-sans text-brand-900`}>
        <a href="#client-intake-content" className="sr-only focus:not-sr-only focus:block focus:p-3">Skip to client intake</a>
        {children}
    </body></html>;
}
