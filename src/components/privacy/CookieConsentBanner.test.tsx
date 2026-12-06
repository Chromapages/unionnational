import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CookieConsentBanner } from './CookieConsentBanner';
import { MetaConsentControls } from './MetaConsentControls';
import { getTrackingChoice, setTrackingChoice } from '@/lib/analytics/privacy';
import { getMetaConsentStatus, META_CONSENT_KEY, setMetaConsent } from '@/lib/analytics/meta-consent';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

const meta = vi.hoisted(() => ({ configured: true }));
vi.mock('@/components/seo/MetaReviewedBoundary', () => ({ useMetaConfig: () => meta.configured ? {} : null }));
vi.mock('@/components/seo/MetaPixel', () => ({ getMetaLoadedPath: () => null, isolateMetaDocument: vi.fn() }));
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
    localStorage.clear();
    sessionStorage.clear();
    // Clear document-level pause state before returning to fresh readable storage.
    setMetaConsent(true);
    setTrackingChoice(false);
    localStorage.clear();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('optional tools notice', () => {
    it.each([false, true])('does not prompt for default-on Meta after optional-tool choice %s', (legacy) => {
        setTrackingChoice(legacy);
        render(banner());
        expect(screen.queryByRole('region', { name: en.CookieConsent.title })).not.toBeInTheDocument();
        expect(getMetaConsentStatus()).toBe('default');
        expect(getTrackingChoice()).toBe(legacy);
    });

    it('opts Meta out before publishing Essential Only to the other tools', () => {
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

    it.each(['default', 'denied'] as const)('leaves %s Meta alone when enabling optional tools', (prior) => {
        if (prior === 'denied') setMetaConsent(false);
        const record = localStorage.getItem(META_CONSENT_KEY);
        render(banner());
        expect(screen.queryByText(/Meta advertising measurement/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: en.CookieConsent.acceptAll }));
        expect(getMetaConsentStatus()).toBe(prior);
        expect(localStorage.getItem(META_CONSENT_KEY)).toBe(record);
        expect(getTrackingChoice()).toBe(true);
        expect(screen.queryByRole('region', { name: en.CookieConsent.title })).not.toBeInTheDocument();
    });

    it.each([false, true])('leaves Meta untouched when config is absent and optional choice is %s', (allowed) => {
        meta.configured = false;
        render(banner());
        expect(screen.queryByText(/Meta advertising measurement is on by default/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: allowed ? en.CookieConsent.acceptAll : en.CookieConsent.essentialOnly }));
        expect(getTrackingChoice()).toBe(allowed);
        expect(localStorage.getItem(META_CONSENT_KEY)).toBeNull();
        expect(getMetaConsentStatus()).toBe('default');
    });

    it('keeps an actionable error when the Meta opt-out cannot be saved', () => {
        render(banner());
        const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage blocked'); });
        const name = en.CookieConsent.essentialOnly;
        fireEvent.click(screen.getByRole('button', { name }));
        expect(screen.getByRole('alert')).toHaveTextContent(en.MetaConsent.unavailable);
        expect(screen.getByRole('button', { name })).toBeEnabled();
        expect(getMetaConsentStatus()).toBe('unavailable');
        expect(getTrackingChoice()).toBeNull();

        write.mockRestore();
        fireEvent.click(screen.getByRole('button', { name }));
        expect(getMetaConsentStatus()).toBe('denied');
        expect(getTrackingChoice()).toBe(false);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.queryByRole('region', { name: en.CookieConsent.title })).not.toBeInTheDocument();
    });

    it('does not treat server fallback as a fresh default', () => {
        expect(renderToString(banner())).toBe('');
        expect(renderToString(preferences())).not.toContain(en.MetaConsent.defaultEnabled);
    });

    it('offers optional tools in Spanish without asking to enable Meta', () => {
        render(banner('es'));
        expect(screen.queryByText(/La medición publicitaria de Meta/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: es.CookieConsent.acceptAll }));
        expect(getMetaConsentStatus()).toBe('default');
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
