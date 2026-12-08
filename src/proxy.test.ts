import { describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import proxy, { config } from './proxy';

vi.mock('next-intl/middleware', () => ({ default: () => (request: NextRequest) => NextResponse.rewrite(new URL('/en', request.url), { request: { headers: request.headers } }) }));
describe('nonce forwarding', () => {
    it('keeps analytics outside the public locale layout, including localized aliases', () => {
        const root = proxy(new NextRequest('https://example.test/analytics'));
        expect(root.headers.get('x-middleware-rewrite')).toBeNull();
        const alias = proxy(new NextRequest('https://example.test/es/analytics/preview'));
        expect(alias.headers.get('location')).toBe('https://example.test/analytics/preview');
        expect(alias.headers.get('Cache-Control')).toContain('no-store');
    });
    it('overwrites client nonce headers and forwards matching policies through locale rewriting', () => {
        const request = new NextRequest('https://example.test/en/about', { headers: { 'x-nonce': 'attacker-supplied', 'content-security-policy': "script-src 'unsafe-inline'" } });
        const response = proxy(request);
        const nonce = response.headers.get('x-middleware-request-x-nonce');
        expect(nonce).toBeTruthy();
        expect(nonce).not.toBe('attacker-supplied');
        expect(response.headers.get('Content-Security-Policy')).toContain(`'nonce-${nonce}'`);
        expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(response.headers.get('Content-Security-Policy'));
        const next = proxy(request);
        expect(next.headers.get('x-middleware-request-x-nonce')).not.toBe(nonce);
    });
    it('protects standalone estimator roots without locale redirecting them', () => {
        const response = proxy(new NextRequest('https://example.test/scorp-estimator/results'));
        expect(response.headers.get('x-middleware-rewrite')).toBeNull();
        expect(response.headers.get('Content-Security-Policy')).toContain("'strict-dynamic'");
        expect(response.headers.get('Cache-Control')).toContain('no-store');
    });
    it('keeps the client portal off marketing providers and excludes public site routes on the portal host', () => {
        vi.stubEnv('TAX_PORTAL_ORIGIN', 'https://clients.example.test');
        try {
            const request = (path: string, host = 'clients.example.test') => new NextRequest(`https://${host}${path}`, { headers: { host } });
            const portal = proxy(request('/client-intake'));
            expect(portal.headers.get('x-middleware-rewrite')).toBeNull();
            expect(portal.headers.get('Content-Security-Policy')).toContain("connect-src 'self';");
            expect(portal.headers.get('Content-Security-Policy')).not.toMatch(/sanity|facebook|google-analytics|leadconnector/);
            expect(portal.headers.get('Referrer-Policy')).toBe('no-referrer');
            expect(portal.headers.get('Cache-Control')).toContain('no-store');
            expect(proxy(request('/')).headers.get('Location')).toBe('https://clients.example.test/client-intake');
            expect(proxy(request('/en/contact')).status).toBe(404);
            expect(proxy(request('/api/ghl/intake')).status).toBe(404);
            expect(proxy(request('/api/ghl/intake', 'marketing.example.test')).headers.get('x-middleware-next')).toBe('1');
        } finally { vi.unstubAllEnvs(); }
    });
    it('cleans a Contact document before the SDK without redirecting a router data request', () => {
        for (const [name, value] of Object.entries({
            META_TRACKING_ENABLED: 'true', META_PRIVACY_APPROVED: 'true', META_PROVIDER_SETTINGS_CONFIRMED: 'true',
            META_PIXEL_ID: '1234', META_APPROVED_ORIGIN: 'https://example.test',
            META_APPROVED_PAGE_KEYS: '/en/contact,/es/contact', META_CONTACT_SDK_ENABLED: 'true',
            META_CONTACT_SDK_SIGNING_KEY: 'a'.repeat(64), UPSTASH_REDIS_REST_URL: 'https://redis.example.test',
            UPSTASH_REDIS_REST_TOKEN: 'synthetic',
        })) vi.stubEnv(name, value);
        try {
            const headers = { host: 'example.test', 'sec-fetch-dest': 'document', referer: 'https://another.example.test/fixture' };
            const landing = proxy(new NextRequest('https://internal.test/es/contact?fbclid=fixture', { headers }));
            expect(landing.status).toBe(307);
            expect(landing.headers.get('location')).toBe('https://example.test/es/contact');
            expect(landing.headers.get('referrer-policy')).toBe('no-referrer');
            const document = proxy(new NextRequest('https://internal.test/es/contact', { headers: { host: headers.host } }));
            expect(document.headers.get('location')).toBeNull();
            expect(document.headers.get('referrer-policy')).toBe('same-origin');
            const rsc = proxy(new NextRequest('https://internal.test/es/contact?_rsc=fixture', {
                headers: { ...headers, rsc: '1', 'sec-fetch-dest': 'empty' },
            }));
            expect(rsc.headers.get('location')).toBeNull();
        } finally { vi.unstubAllEnvs(); }
    });
    it('includes dotted CMS document slugs while excluding actual asset families', () => {
        const matcher = new RegExp(`^${config.matcher[0]}$`);
        expect(matcher.test('/en/books/edition-1.0')).toBe(true);
        expect(matcher.test('/es/blog/topic.v2')).toBe(true);
        expect(matcher.test('/images/logo.png')).toBe(false);
        expect(matcher.test('/_next/static/chunk.js')).toBe(false);
        const response = proxy(new NextRequest('https://example.test/en/books/edition-1.0'));
        expect(response.headers.get('Content-Security-Policy')).toContain(`'nonce-${response.headers.get('x-middleware-request-x-nonce')}'`);
    });

    it.each([
        '/manifest.webmanifest', '/manifest.json', '/icon.png', '/apple-touch-icon.png',
        '/icon-192x192.png', '/icon-512x512.png', '/icon-128x256.png',
    ])('excludes the root metadata asset %s from locale rewriting', (path) => {
        const matcher = new RegExp(`^${config.matcher[0]}$`);
        expect(matcher.test(path)).toBe(false);
    });

    it.each([
        '/en/books/edition-1.0', '/es/blog/topic.v2', '/en/blog/manifest.json',
        '/es/books/icon-192x192.png', '/manifest.json.backup', '/manifest.webmanifest-guide',
        '/icon-192x192.png-guide', '/icon-custom.png', '/icon-192.png', '/icons/icon.png',
    ])('retains locale routing for the document path %s', (path) => {
        const matcher = new RegExp(`^${config.matcher[0]}$`);
        expect(matcher.test(path)).toBe(true);
    });
});
