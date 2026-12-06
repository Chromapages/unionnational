"use client";

import dynamic from 'next/dynamic';
import { useCspNonce } from '@/components/security/CspNonceProvider';

// This navigation-only utility needs no server markup. Dialogs can otherwise
// hide its still-unhydrated style element while the page is already interactive.
const AppProgressBar = dynamic(
    () => import('next-nprogress-bar').then(module => module.AppProgressBar),
    { ssr: false },
);

export function ProgressBar() {
    const nonce = useCspNonce();
    return (
        <AppProgressBar
            nonce={nonce}
            height="3px"
            color="#D4AF37"
            options={{ showSpinner: false }}
            shallowRouting
        />
    );
}
