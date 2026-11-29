import { describe, expect, it, vi } from 'vitest';
import { getContentSecurityPolicy } from './content-security-policy';

describe('request nonce policy', () => {
    it('requires the nonce for consumer production scripts and styles', () => {
        const policy = getContentSecurityPolicy('synthetic-nonce', false, false);
        const script = policy.split('; ').find((directive) => directive.startsWith('script-src'))!;
        const style = policy.split('; ').find((directive) => directive.startsWith('style-src '))!;
        expect(script).toContain("'nonce-synthetic-nonce'");
        expect(script).not.toMatch(/unsafe-inline|unsafe-eval/);
        expect(style).toContain("'nonce-synthetic-nonce'");
        expect(style).not.toContain('unsafe-inline');
        expect(policy).toContain("object-src 'none'");
        expect(policy).toContain('https://link.agent-crm.com');
    });
    it('isolates Studio and development exceptions', () => {
        expect(getContentSecurityPolicy('synthetic-nonce', false, true)).toContain('unsafe-eval');
        expect(getContentSecurityPolicy(undefined, true, false)).toContain("'unsafe-inline' 'unsafe-eval' https://*.sanity.io");
    });
    it.each([false, true])('permits version metadata only in Studio connect-src (development=%s)', (development) => {
        const studio = getContentSecurityPolicy(undefined, true, development).split('; ');
        const publicPolicy = getContentSecurityPolicy('synthetic-nonce', false, development).split('; ');
        const connect = studio.find((directive) => directive.startsWith('connect-src '))!;
        const hasMetadataHost = (directive: string) => directive.split(' ').some((source) =>
            /^https:\/\/(?:\*\.)?sanity-cdn\.com(?:[/:]|$)/.test(source),
        );
        expect(connect.split(' ')).toContain('https://sanity-cdn.com/v1/modules/');
        expect(studio.filter(hasMetadataHost)).toEqual([connect]);
        expect(publicPolicy.some(hasMetadataHost)).toBe(false);
    });
    it('permits Stripe form targets only when payment is enabled, without removing booking', () => {
        try {
            vi.stubEnv('SHOP_PAYMENTS_ENABLED', undefined);
            expect(getContentSecurityPolicy()).toContain("form-action 'self' https://link.agent-crm.com;");
            vi.stubEnv('SHOP_PAYMENTS_ENABLED', 'true');
            expect(getContentSecurityPolicy()).toContain("form-action 'self' https://link.agent-crm.com https://checkout.stripe.com;");
        } finally {
            vi.unstubAllEnvs();
        }
    });
});
