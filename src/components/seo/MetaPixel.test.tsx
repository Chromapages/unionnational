import { StrictMode, useEffect, useInsertionEffect } from 'react';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MetaPixel } from './MetaPixel';
import { setTrackingChoice } from '@/lib/analytics/privacy';
import { META_CONSENT_KEY, setMetaConsent } from '@/lib/analytics/meta-consent';
import type { MetaClientConfig } from '@/lib/analytics/meta-config';
import { CspNonceProvider } from '@/components/security/CspNonceProvider';

const A = '/en/about';
const B = '/en/fractional-cfo';
const config: MetaClientConfig = { origin: window.location.origin, pixelId: '100000000000001', approvedPageKeys: [A, B], campaigns: [], referrerOrigins: [] };
type Pixel = ((...args: unknown[]) => void) & { queue: unknown[][]; callMethod?: (...args: unknown[]) => void };
const browser = window as Window & { fbq?: Pixel; _fbq?: Pixel };
const fixture = vi.hoisted(() => ({ path: '', ready: undefined as (() => void) | undefined }));
vi.mock('next/navigation', () => ({ usePathname: () => fixture.path, useSearchParams: () => new URLSearchParams() }));
vi.mock('next/script', () => ({ default: function Script({ nonce, onReady }: { nonce?: string; onReady: () => void }) {
    useEffect(() => { fixture.ready = onReady; }, [onReady]);
    return <span data-testid="sdk-fixture" data-nonce={nonce} />;
} }));

function PixelFixture({ config }: { config: MetaClientConfig }) {
    return <MetaPixel config={config} reviewedPath={fixture.path} />;
}

function location(pathname: string, suffix = '') {
    fixture.path = pathname;
    window.history.replaceState({}, '', pathname + suffix);
}

const commands: unknown[][] = [];
function completeSdk() {
    const pixel = browser.fbq!;
    pixel.callMethod = (...args) => { commands.push([window.location.pathname, ...args]); };
    for (const args of pixel.queue.splice(0)) pixel.callMethod(...args);
    act(() => fixture.ready?.());
}

function views() {
    return commands.filter(([, command]) => command === 'track');
}

const bootstrap = [['set', 'autoConfig', false, config.pixelId], ['init', config.pixelId]];
const view = (pathname: string) => [pathname, 'track', 'PageView'];

beforeEach(() => {
    // Each case stands in for a new document; retire the previous SDK subscription first.
    act(() => { setMetaConsent(false); });
    setMetaConsent(true);
    localStorage.clear();
    sessionStorage.clear();
    location(A);
    commands.length = 0;
    fixture.ready = undefined;
    delete browser.fbq;
    delete browser._fbq;
});

describe('Meta optional loader', () => {
    it('starts one PageView by default without manufacturing a saved grant', () => {
        render(<PixelFixture config={config} />);
        expect(screen.getByTestId('sdk-fixture')).toBeInTheDocument();
        expect(localStorage.getItem(META_CONSENT_KEY)).toBeNull();
        completeSdk();
        act(() => fixture.ready?.());
        expect(views()).toEqual([view(A)]);
    });
    it('does not override a saved Meta opt-out with a legacy grant', () => {
        setTrackingChoice(true);
        setMetaConsent(false);
        render(<PixelFixture config={config} />);
        expect(screen.queryByTestId('sdk-fixture')).toBeNull();
        expect(browser.fbq).toBeUndefined();
        expect(browser._fbq).toBeUndefined();
    });
    it('queues configuration once before the SDK, then counts ready visits without remount or same-path duplicates', () => {
        setMetaConsent(true);
        const tree = () => <StrictMode><CspNonceProvider nonce="fixture-nonce"><PixelFixture config={config} /></CspNonceProvider></StrictMode>;
        const mounted = render(tree());
        expect(screen.getByTestId('sdk-fixture')).toHaveAttribute('data-nonce', 'fixture-nonce');
        expect(browser.fbq?.queue).toEqual(bootstrap);
        completeSdk();
        expect(commands).toEqual([...bootstrap.map(command => [A, ...command]), view(A)]);
        act(() => fixture.ready?.());
        location(A, '?utm_source=fixture');
        mounted.rerender(tree());
        location(A);
        mounted.rerender(tree());
        location(B);
        mounted.rerender(tree());
        location(A);
        mounted.rerender(tree());
        mounted.unmount();
        render(tree());
        act(() => fixture.ready?.());
        expect(commands).toEqual([...bootstrap.map(command => [A, ...command]), view(A), view(B), view(A)]);
    });

    it('counts a route whose real URL is updated during commit, after the new pathname renders', () => {
        function CommitUrl({ path }: { path: string }) {
            useInsertionEffect(() => { window.history.replaceState({}, '', path); }, [path]);
            return null;
        }
        setMetaConsent(true);
        const mounted = render(<><CommitUrl path={A} /><PixelFixture config={config} /></>);
        completeSdk();
        fixture.path = B;
        mounted.rerender(<><CommitUrl path={B} /><PixelFixture config={config} /></>);
        expect(views()).toEqual([view(A), view(B)]);
    });

    it.each([true, false])('dispatches only the current route when readiness arrives on B: %s', readyOnB => {
        setMetaConsent(true);
        const mounted = render(<PixelFixture config={config} />);
        location(B);
        mounted.rerender(<PixelFixture config={config} />);
        expect(browser.fbq?.queue).toEqual(bootstrap);
        if (readyOnB) completeSdk();
        location(A);
        mounted.rerender(<PixelFixture config={config} />);
        if (!readyOnB) completeSdk();
        expect(views()).toEqual(readyOnB ? [view(B), view(A)] : [view(A)]);
    });

    it('drops the pending view if the URL changes before the new route commits', () => {
        setMetaConsent(true);
        const mounted = render(<PixelFixture config={config} />);
        window.history.replaceState({}, '', B);
        completeSdk();
        expect(views()).toEqual([]);
        location(B);
        mounted.rerender(<PixelFixture config={config} />);
        expect(views()).toEqual([view(B)]);
    });

    it.each(['withdrawal', 'expiry', 'excluded path', 'hash'])('does not replay a pending view after %s', reason => {
        setMetaConsent(true);
        const mounted = render(<PixelFixture config={config} />);
        if (reason === 'withdrawal') act(() => setMetaConsent(false));
        if (reason === 'expiry') {
            localStorage.setItem(META_CONSENT_KEY, JSON.stringify({ version: 1, purpose: 'meta_advertising', allowed: true, grantedAt: Date.now() - 1000, expiresAt: Date.now() - 1 }));
        }
        if (reason === 'excluded path') {
            location('/en/contact');
            mounted.rerender(<PixelFixture config={config} />);
        }
        if (reason === 'hash') window.history.replaceState({}, '', `${A}#top`);
        completeSdk();
        expect(views()).toEqual([]);
        if (reason === 'withdrawal') expect(commands).toEqual([[A, 'consent', 'revoke']]);
    });

    it('does not queue views when the SDK is blocked or provides no dispatch method', () => {
        setMetaConsent(true);
        const mounted = render(<PixelFixture config={config} />);
        act(() => fixture.ready?.());
        location(B);
        mounted.rerender(<PixelFixture config={config} />);
        expect(browser.fbq?.queue).toEqual(bootstrap);
    });

    it.each(['/en', '/en/%61bout', '/en/about?utm_source=test', '/en/about#top', '/en/shop/success?receipt=order_fixture'])(
        'suppresses optional scripts on %s even with consent', path => {
            setMetaConsent(true);
            const url = new URL(path, config.origin);
            location(url.pathname, url.search + url.hash);
            render(<PixelFixture config={config} />);
            expect(screen.queryByTestId('sdk-fixture')).toBeNull();
            expect(browser.fbq).toBeUndefined();
        },
    );
    it('does not load an approved pathname on an unapproved origin', () => {
        setMetaConsent(true);
        render(<PixelFixture config={{ ...config, origin: 'https://other.example.test' }} />);
        expect(screen.queryByTestId('sdk-fixture')).toBeNull();
        expect(browser.fbq).toBeUndefined();
    });
});
