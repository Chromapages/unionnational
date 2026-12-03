import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MetaPixel } from './MetaPixel';
import { setTrackingChoice } from '@/lib/analytics/privacy';
import type { MetaClientConfig } from '@/lib/analytics/meta-config';
import { CspNonceProvider } from '@/components/security/CspNonceProvider';

const config: MetaClientConfig = { origin: window.location.origin, pixelId: '100000000000001', approvedPageKeys: ['about'] };
const browser = window as Window & { fbq?: { queue: unknown[][] }; _fbq?: unknown };
vi.mock('next/navigation', () => ({ usePathname: () => '/en/about', useSearchParams: () => new URLSearchParams() }));
vi.mock('next/script', () => ({ default: ({ nonce, onLoad }: { nonce?: string; onLoad: () => void }) =>
    <button data-nonce={nonce} onClick={onLoad}>Complete SDK fixture</button> }));
beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/en/about');
    delete browser.fbq;
    delete browser._fbq;
});

describe('Meta optional loader', () => {
    it('loads nothing and queues nothing before explicit opt-in on an approved page', () => {
        render(<MetaPixel config={config} />);
        expect(screen.queryByRole('button', { name: 'Complete SDK fixture' })).toBeNull();
        expect(browser.fbq).toBeUndefined();
        expect(browser._fbq).toBeUndefined();
    });
    it('carries the document nonce and sends only a PageView after configuring the intended Pixel', () => {
        setTrackingChoice(true);
        render(<CspNonceProvider nonce="fixture-nonce"><MetaPixel config={config} /></CspNonceProvider>);
        const script = screen.getByRole('button', { name: 'Complete SDK fixture' });
        expect(script).toHaveAttribute('data-nonce', 'fixture-nonce');
        fireEvent.click(script);
        expect(browser.fbq?.queue).toEqual([['init', config.pixelId], ['track', 'PageView']]);
        act(() => setTrackingChoice(false));
        expect(screen.queryByRole('button', { name: 'Complete SDK fixture' })).toBeNull();
        expect(browser.fbq?.queue).toEqual([]);
    });
    it.each(['/es/team', '/en', '/en/%61bout', '/en/about?utm_source=test', '/en/about#top', '/en/shop/success?receipt=order_fixture'])(
        'suppresses optional scripts on %s even with consent', path => {
            setTrackingChoice(true);
            window.history.replaceState({}, '', path);
            render(<MetaPixel config={config} />);
            expect(screen.queryByRole('button', { name: 'Complete SDK fixture' })).toBeNull();
            expect(browser.fbq).toBeUndefined();
        },
    );
    it('does not load an approved pathname on an unapproved origin', () => {
        setTrackingChoice(true);
        render(<MetaPixel config={{ ...config, origin: 'https://other.example.test' }} />);
        expect(screen.queryByRole('button', { name: 'Complete SDK fixture' })).toBeNull();
        expect(browser.fbq).toBeUndefined();
    });
});
