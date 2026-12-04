import { useEffect } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MetaPixel } from '@/components/seo/MetaPixel';
import { MetaTrackingProvider } from '@/components/seo/MetaReviewedBoundary';
import { setMetaConsent } from '@/lib/analytics/meta-consent';
import type { MetaClientConfig } from '@/lib/analytics/meta-config';
import { OptionalTrackingBoundary } from './OptionalTrackingBoundary';
import { navigateWithoutOptionalTools } from '@/lib/analytics/privacy';

const route = vi.hoisted(() => ({ path: '/en/about', query: '' }));
const pendingScripts = vi.hoisted(() => [] as Array<() => void>);
const config: MetaClientConfig = {
    origin: window.location.origin, pixelId: '100000000000001', approvedPageKeys: ['/en/about'], campaigns: [], referrerOrigins: [],
};
vi.mock('next/navigation', () => ({ usePathname: () => route.path, useSearchParams: () => new URLSearchParams(route.query) }));
vi.mock('@/lib/analytics/privacy', async (load) => ({ ...await load<object>(), navigateWithoutOptionalTools: vi.fn() }));
vi.mock('next/script', () => ({ default: function DelayedScript({ onReady }: { onReady?: () => void }) {
    useEffect(() => { if (onReady) pendingScripts.push(onReady); }, [onReady]);
    return null;
} }));
afterEach(() => {
    cleanup();
    pendingScripts.length = 0;
    const browser = window as Window & { fbq?: unknown; _fbq?: unknown };
    delete browser.fbq;
    delete browser._fbq;
});

function trackingPage(children: React.ReactNode) {
    return <MetaTrackingProvider config={config}>
        <OptionalTrackingBoundary><MetaPixel config={config} reviewedPath="/en/about" />{children}</OptionalTrackingBoundary>
    </MetaTrackingProvider>;
}

describe('optional vendor document isolation', () => {
    it.each([true, false])('blocks sensitive children before commit with explicit grant=%s', (grant) => {
        vi.clearAllMocks(); localStorage.clear(); sessionStorage.clear(); route.path = '/en/about'; route.query = '';
        window.history.replaceState({}, '', route.path);
        setMetaConsent(true);
        if (!grant) localStorage.clear();
        const privateRender = vi.fn();
        function PrivatePage() { privateRender(); return <input aria-label="Private fixture" defaultValue="synthetic-private-value" />; }
        const view = render(trackingPage(<p>Approved public page</p>));
        expect(pendingScripts.length).toBeGreaterThan(0);
        expect(screen.getByText('Approved public page')).toBeInTheDocument();
        route.path = '/en/contact';
        window.history.replaceState({}, '', route.path);
        view.rerender(trackingPage(<PrivatePage />));
        expect(privateRender).not.toHaveBeenCalled();
        expect(screen.queryByLabelText('Private fixture')).toBeNull();
        const pixel = (window as Window & { fbq?: { callMethod?: (...args: unknown[]) => void } }).fbq!;
        pixel.callMethod = vi.fn();
        act(() => pendingScripts.forEach((finish) => finish()));
        expect(pixel.callMethod).not.toHaveBeenCalled();
        expect(screen.queryByLabelText('Private fixture')).toBeNull();
        expect(navigateWithoutOptionalTools).toHaveBeenCalledExactlyOnceWith(`${window.location.origin}/en/contact`);
    });
    it('withholds the page immediately on consent revocation after a load has started', () => {
        vi.clearAllMocks(); localStorage.clear(); sessionStorage.clear(); route.path = '/en/about'; route.query = '';
        window.history.replaceState({}, '', route.path);
        setMetaConsent(true);
        render(trackingPage(<p>Page to replace</p>));
        expect(screen.getByText('Page to replace')).toBeInTheDocument();
        act(() => setMetaConsent(false));
        expect(screen.queryByText('Page to replace')).toBeNull();
        expect(screen.getByRole('status')).toHaveTextContent('Loading page');
        expect(navigateWithoutOptionalTools).toHaveBeenCalledExactlyOnceWith(`${config.origin}/en/about`);
    });
    it('does not reload into stale consent when all storage writes and removal fail', () => {
        vi.clearAllMocks(); localStorage.clear(); sessionStorage.clear(); route.path = '/en/about'; route.query = '';
        window.history.replaceState({}, '', route.path);
        setMetaConsent(true);
        const mounted = render(trackingPage(<p>Public page</p>));
        const fail = () => { throw new Error('Storage blocked'); };
        const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail);
        const removals = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(fail);
        try {
            act(() => { expect(setMetaConsent(false)).toBe('unsaved'); });
            expect(screen.getByText('Public page')).toBeInTheDocument();
            expect(navigateWithoutOptionalTools).not.toHaveBeenCalled();
            route.path = '/en/contact';
            window.history.replaceState({}, '', route.path);
            mounted.rerender(trackingPage(<input aria-label="Protected input" />));
            expect(screen.queryByLabelText('Protected input')).toBeNull();
            expect(navigateWithoutOptionalTools).toHaveBeenCalledExactlyOnceWith(`${config.origin}/en/contact`);
        } finally {
            writes.mockRestore();
            removals.mockRestore();
        }
    });
});
