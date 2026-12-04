import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CookieConsentBanner } from './CookieConsentBanner';
import { MetaConsentControls } from './MetaConsentControls';
import { getTrackingChoice, setTrackingChoice } from '@/lib/analytics/privacy';
import { getMetaConsentStatus, META_CONSENT_KEY, setMetaConsent } from '@/lib/analytics/meta-consent';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

const meta = vi.hoisted(() => ({ configured: true, loaded: null as string | null, isolate: vi.fn() }));
vi.mock('@/components/seo/MetaReviewedBoundary', () => ({ useMetaConfig: () => meta.configured ? {} : null }));
vi.mock('@/components/seo/MetaPixel', () => ({ getMetaLoadedPath: () => meta.loaded, isolateMetaDocument: meta.isolate }));
vi.mock('@/components/contact/ContactDraftNavigation', () => ({ useContactDraftNavigation: () => null }));

function banner(locale: 'en' | 'es' = 'en') {
    return <NextIntlClientProvider locale={locale} messages={locale === 'es' ? es : en}>
        <CookieConsentBanner />
    </NextIntlClientProvider>;
}

function preferences() {
    return <NextIntlClientProvider locale="en" messages={en}><MetaConsentControls /></NextIntlClientProvider>;
}

beforeEach(() => {
    meta.configured = true;
    meta.loaded = null;
    meta.isolate.mockClear();
    localStorage.clear();
    sessionStorage.clear();
    // Clear document-level pause state before returning to fresh readable storage.
    setMetaConsent(true);
    setTrackingChoice(false);
    localStorage.clear();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Meta default-on notice', () => {
    it.each([false, true])('discloses the Meta default despite legacy optional-tool choice %s', (legacy) => {
        setTrackingChoice(legacy);
        render(banner());
        expect(screen.getByRole('region', { name: en.CookieConsent.title })).toBeInTheDocument();
        expect(screen.getByText(/Meta advertising measurement is on by default/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: en.CookieConsent.footerPreferences })).toHaveAttribute('href', '#site-footer');
        expect(getMetaConsentStatus()).toBe('default');
        expect(getTrackingChoice()).toBe(legacy);
    });

    it('opts Meta out before publishing Essential Only to the other tools', () => {
        setTrackingChoice(true);
        render(banner());
        const observed: string[] = [];
        const observe = () => { observed.push(getMetaConsentStatus()); };
        window.addEventListener('unt-tracking-choice', observe);
        try {
            fireEvent.click(screen.getByRole('button', { name: en.CookieConsent.essentialOnly }));
        } finally {
            window.removeEventListener('unt-tracking-choice', observe);
        }
        expect(observed).toEqual(['denied']);
        expect(getMetaConsentStatus()).toBe('denied');
        expect(getTrackingChoice()).toBe(false);
        expect(screen.queryByRole('region', { name: en.CookieConsent.title })).not.toBeInTheDocument();
    });

    it('explicitly enables both Meta and other optional tools through the labeled combined action', () => {
        setMetaConsent(false);
        meta.loaded = '/en/about';
        render(banner());
        expect(getMetaConsentStatus()).toBe('denied');
        fireEvent.click(screen.getByRole('button', { name: en.CookieConsent.allowMetaAndTools }));
        expect(getMetaConsentStatus()).toBe('granted');
        expect(getTrackingChoice()).toBe(true);
        expect(meta.isolate).toHaveBeenCalledWith(window.location.href);
        expect(screen.queryByRole('region', { name: en.CookieConsent.title })).not.toBeInTheDocument();
    });

    it('does not reload an already active default when explicitly allowing it', () => {
        meta.loaded = '/en/about';
        render(banner());
        fireEvent.click(screen.getByRole('button', { name: en.CookieConsent.allowMetaAndTools }));
        expect(getMetaConsentStatus()).toBe('granted');
        expect(getTrackingChoice()).toBe(true);
        expect(meta.isolate).not.toHaveBeenCalled();
    });

    it.each([false, true])('leaves Meta untouched when config is absent and optional choice is %s', (allowed) => {
        meta.configured = false;
        render(banner());
        expect(screen.queryByText(/Meta advertising measurement is on by default/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: allowed ? en.CookieConsent.acceptAll : en.CookieConsent.essentialOnly }));
        expect(getTrackingChoice()).toBe(allowed);
        expect(localStorage.getItem(META_CONSENT_KEY)).toBeNull();
        expect(getMetaConsentStatus()).toBe('default');
        expect(meta.isolate).not.toHaveBeenCalled();
    });

    it.each([false, true])('keeps an actionable error and the legacy choice on failed Meta save %s', (allowed) => {
        setTrackingChoice(!allowed);
        meta.loaded = '/en/about';
        render(banner());
        const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage blocked'); });
        const name = allowed ? en.CookieConsent.allowMetaAndTools : en.CookieConsent.essentialOnly;
        fireEvent.click(screen.getByRole('button', { name }));
        expect(screen.getByRole('alert')).toHaveTextContent(en.MetaConsent.unavailable);
        expect(screen.getByRole('button', { name })).toBeEnabled();
        expect(getMetaConsentStatus()).toBe('unavailable');
        expect(getTrackingChoice()).toBe(!allowed);
        expect(meta.isolate).not.toHaveBeenCalled();

        write.mockRestore();
        fireEvent.click(screen.getByRole('button', { name }));
        expect(getMetaConsentStatus()).toBe(allowed ? 'granted' : 'denied');
        expect(getTrackingChoice()).toBe(allowed);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.queryByRole('region', { name: en.CookieConsent.title })).not.toBeInTheDocument();
    });

    it('updates the legacy-choice disclosure when Meta preferences change elsewhere', () => {
        setTrackingChoice(false);
        render(banner());
        expect(screen.getByRole('region', { name: en.CookieConsent.title })).toBeInTheDocument();
        act(() => { setMetaConsent(false); });
        expect(screen.queryByRole('region', { name: en.CookieConsent.title })).not.toBeInTheDocument();
    });

    it('does not treat server fallback as a fresh default', () => {
        expect(renderToString(banner())).toBe('');
        expect(renderToString(preferences())).not.toContain(en.MetaConsent.defaultEnabled);
    });

    it('provides the default disclosure and combined choice in Spanish', () => {
        setTrackingChoice(false);
        render(banner('es'));
        expect(screen.getByText(/La medición publicitaria de Meta está activada de forma predeterminada/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: es.CookieConsent.allowMetaAndTools }));
        expect(getMetaConsentStatus()).toBe('granted');
        expect(getTrackingChoice()).toBe(true);
    });
});

describe('Meta preferences status', () => {
    it('shows default measurement as enabled without presenting it as affirmative consent', () => {
        render(preferences());
        expect(screen.getByRole('status')).toHaveTextContent(en.MetaConsent.defaultEnabled);
        expect(screen.getByText(/Saved opt-outs remain until you re-enable Meta/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: en.MetaConsent.deny }));
        expect(screen.getByRole('status')).toHaveTextContent(en.MetaConsent.disabled);
    });

    it('retains a retryable error when Meta preferences cannot be saved', () => {
        render(preferences());
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage blocked'); });
        fireEvent.click(screen.getByRole('button', { name: en.MetaConsent.deny }));
        expect(screen.getByRole('alert')).toHaveTextContent(en.MetaConsent.unavailable);
        expect(screen.getByRole('button', { name: en.MetaConsent.deny })).toBeEnabled();
    });
});
