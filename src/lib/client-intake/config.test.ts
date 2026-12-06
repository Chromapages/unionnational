import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { portalConfig, portalOrigin, portalPublicLink } from './config';

beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('TAX_PORTAL_ENABLED', 'true');
    vi.stubEnv('TAX_PORTAL_ORIGIN', 'https://portal.example.test');
    vi.stubEnv('TAX_PORTAL_PUBLIC_ORIGIN', 'https://clients.unionnationaltax.com');
    vi.stubEnv('TAX_PORTAL_SUPABASE_URL', 'https://auth.example.test');
    vi.stubEnv('TAX_PORTAL_SUPABASE_PUBLISHABLE_KEY', 'fixture-public-key');
    vi.stubEnv('TAX_PORTAL_SUPABASE_SERVICE_ROLE_KEY', 'fixture-private-key');
    vi.stubEnv('TAX_PORTAL_CLAMD_PORT', '3310');
});
afterEach(() => vi.unstubAllEnvs());

describe('private intake configuration boundary', () => {
    it('requires explicit activation and separate server credentials before exposing the portal', () => {
        expect(portalConfig()).toMatchObject({ supabaseUrl: 'https://auth.example.test', scannerPort: 3310 });
        vi.stubEnv('TAX_PORTAL_ENABLED', 'false');
        expect(portalConfig()).toBeNull();
        vi.stubEnv('TAX_PORTAL_ENABLED', 'true');
        vi.stubEnv('TAX_PORTAL_SUPABASE_SERVICE_ROLE_KEY', 'fixture-public-key');
        expect(portalConfig()).toBeNull();
    });

    it.each([
        'TAX_PORTAL_ORIGIN', 'TAX_PORTAL_SUPABASE_URL', 'TAX_PORTAL_SUPABASE_PUBLISHABLE_KEY',
        'TAX_PORTAL_SUPABASE_SERVICE_ROLE_KEY', 'TAX_PORTAL_CLAMD_PORT',
    ])('fails closed when %s is missing', name => {
        vi.stubEnv(name, undefined);
        expect(portalConfig()).toBeNull();
    });

    it.each(['not-a-url', 'https://portal.example.test/path', 'https://portal.example.test?next=other',
        'https://portal.example.test#fragment', 'https://user@portal.example.test', 'http://127.0.0.1:3000',
    ])('rejects a non-origin or insecure production portal address: %s', value => {
        vi.stubEnv('TAX_PORTAL_ORIGIN', value);
        expect(portalOrigin()).toBeNull();
        expect(portalConfig()).toBeNull();
    });

    it.each(['https://auth.example.test/path', 'http://127.0.0.1:54321', 'http://auth.example.test'])(
        'rejects a non-origin or insecure production backend: %s', value => {
            vi.stubEnv('TAX_PORTAL_SUPABASE_URL', value);
            expect(portalConfig()).toBeNull();
        },
    );

    it.each(['0', '-1', '65536', '3310.5', 'invalid'])('rejects an unusable scanner port: %s', port => {
        vi.stubEnv('TAX_PORTAL_CLAMD_PORT', port);
        expect(portalConfig()).toBeNull();
    });
    it('allows private holding without a scanner port only with a configured filing worker', () => {
        vi.stubEnv('TAX_PORTAL_MAC_QUARANTINE', 'true');
        vi.stubEnv('TAX_PORTAL_CLAMD_PORT', undefined);
        vi.stubEnv('TAX_PORTAL_MAC_ENABLED', 'true');
        vi.stubEnv('TAX_PORTAL_MAC_PURGE_ENABLED', 'false');
        const workerId = '40000000-0000-4000-a000-000000000001';
        vi.stubEnv('TAX_PORTAL_MAC_WORKER_ID', workerId);
        vi.stubEnv('TAX_PORTAL_MAC_TOKEN_SHA256', 'ab'.repeat(32));
        expect(portalConfig()).toBeNull();
        vi.stubEnv('TAX_PORTAL_MAC_PURGE_ENABLED', 'true');
        expect(portalConfig()).toMatchObject({ scannerPort: null, macWorkerId: workerId });
        vi.stubEnv('TAX_PORTAL_MAC_TOKEN_SHA256', 'invalid');
        expect(portalConfig()).toBeNull();
    });

    it('allows loopback development fixtures but never a remote cleartext backend', () => {
        vi.stubEnv('NODE_ENV', 'development');
        vi.stubEnv('TAX_PORTAL_ORIGIN', 'http://localhost:3000');
        vi.stubEnv('TAX_PORTAL_SUPABASE_URL', 'http://127.0.0.1:54321');
        expect(portalConfig()?.origin.origin).toBe('http://localhost:3000');
        vi.stubEnv('TAX_PORTAL_SUPABASE_URL', 'http://auth.example.test');
        expect(portalConfig()).toBeNull();
        vi.stubEnv('TAX_PORTAL_ORIGIN', 'http://portal.example.test');
        expect(portalOrigin()).toBeNull();
    });

    it('publishes only the fixed intake path on an approved HTTPS subdomain', () => {
        expect(portalPublicLink()).toBe('https://clients.unionnationaltax.com/client-intake');
    });

    it.each([undefined, 'https://unionnationaltax.com', 'https://clients.unionnationaltax.com.attacker.test',
        'https://clients.unionnationaltax.com:8443', 'https://clients.unionnationaltax.com/other',
        'http://clients.unionnationaltax.com', 'https://user@clients.unionnationaltax.com',
    ])('does not publish an unapproved portal link: %s', origin => {
        vi.stubEnv('TAX_PORTAL_PUBLIC_ORIGIN', origin);
        expect(portalPublicLink()).toBeNull();
    });
});
