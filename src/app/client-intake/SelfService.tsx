'use client';

import { useState } from 'react';
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import { panel, PortalError, portalRequest, post, primary } from './client';

type PasskeyOptions =
    | { kind: 'register'; options: PublicKeyCredentialCreationOptionsJSON }
    | { kind: 'authenticate'; options: PublicKeyCredentialRequestOptionsJSON };

export function SelfService({ taxYear, onExpired }: { taxYear: number; onExpired: () => void }) {
    const [caseId, setCaseId] = useState<string | null>(null);
    const [unlocked, setUnlocked] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function act() {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            if (!caseId) {
                const draft = await portalRequest<{ caseId: string }>('cases/start', post());
                setCaseId(draft.caseId);
                try {
                    await portalRequest(`cases/${draft.caseId}`);
                    setUnlocked(true);
                } catch (err) {
                    if (!(err instanceof PortalError) || err.status !== 403) throw err;
                }
                return;
            }
            if (!window.PublicKeyCredential) {
                setError('This browser doesn’t support passkeys. Try a current browser or call our office.');
                return;
            }
            let data = await portalRequest<PasskeyOptions>('passkey/options', post());
            const { startRegistration, startAuthentication } = await import('@simplewebauthn/browser');
            if (data.kind === 'register') {
                await portalRequest('passkey/verify', post(await startRegistration({ optionsJSON: data.options })));
                data = await portalRequest<PasskeyOptions>('passkey/options', post());
            }
            if (data.kind !== 'authenticate') throw new Error('Passkey registration is unavailable.');
            const credential = await startAuthentication({ optionsJSON: data.options });
            await portalRequest('passkey/verify', post(credential));
            await portalRequest(`cases/${caseId}`);
            setUnlocked(true);
        } catch (err) {
            if (err instanceof PortalError && err.status === 401) onExpired();
            else setError(err instanceof PortalError ? err.message : 'Passkey setup or verification didn’t finish. Try again or call our office.');
        } finally {
            setBusy(false);
        }
    }

    return <section className={panel + ' mt-7 max-w-lg'} aria-labelledby="self-service-heading">
        <h2 id="self-service-heading" className="font-heading text-xl font-semibold">
            {!caseId ? `Tax year ${taxYear}` : unlocked ? 'Your private draft is ready' : 'Protect your intake with a passkey'}
        </h2>
        <p className="mt-2 text-slate-700">
            {!caseId ? 'Start or resume a private draft. You won’t be asked for tax details yet.'
                : unlocked ? 'Your draft is saved to your account. The rest of online intake is not available yet.'
                : 'Use Face ID, Touch ID, or your device PIN to unlock your intake. You don’t need an authenticator app.'}
        </p>
        {error && <p role="alert" className="mt-3 text-red-900">{error}</p>}
        {!unlocked && <button type="button" disabled={busy} onClick={() => { void act(); }} className={primary + ' mt-5'}>
            {busy ? 'Please wait…' : caseId ? 'Continue with passkey' : 'Start or resume intake'}
        </button>}
    </section>;
}
