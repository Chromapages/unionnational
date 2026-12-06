'use client';

import { useEffect, useEffectEvent, useState, type FormEvent } from 'react';
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import { Cases } from './Cases';
import { control, panel, PortalError, portalRequest, post, primary, secondary } from './client';

type AccessStatus = {
    eligible: boolean; purpose: 'staff' | 'invited' | null; legacyAllowed: boolean;
    legacyDisabled: boolean; revoked: boolean; canApprove: boolean; approved: boolean; pendingRequestId: string | null;
    canUseAuthenticator: boolean; freshAuthenticator: boolean; isApprover: boolean;
    unlocked: boolean; fresh: boolean; credentialCount: number; verifiedCount: number; unverifiedKeyId: string | null;
};
type AccessRequest = { id: string; kind: 'setup' | 'recovery'; email: string };
type Options =
    | { kind: 'register'; options: PublicKeyCredentialCreationOptionsJSON }
    | { kind: 'authenticate'; options: PublicKeyCredentialRequestOptionsJSON };

export function AssignedAccess({ useAuthenticator, onExpired }: {
    useAuthenticator: () => void; onExpired: () => void;
}) {
    const [status, setStatus] = useState<AccessStatus | null>(null);
    const [queue, setQueue] = useState<AccessRequest[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [showCases, setShowCases] = useState(false);

    async function load(signal?: AbortSignal) {
        const access = await portalRequest<AccessStatus>('assigned/status', { signal });
        if (signal?.aborted) return;
        setStatus(access);
        if (access.canApprove) {
            const { requests } = await portalRequest<{ requests: AccessRequest[] }>('assigned/queue', { signal });
            if (!signal?.aborted) setQueue(requests);
        } else {
            setQueue([]);
        }
    }

    const initialLoad = useEffectEvent(async (signal: AbortSignal) => {
        try { await load(signal); }
        catch (err) {
            if (signal.aborted) return;
            if (err instanceof PortalError && err.status === 401) onExpired();
            else setError(err instanceof Error ? err.message : 'Could not load passkey access.');
        }
    });
    useEffect(() => {
        const controller = new AbortController();
        void initialLoad(controller.signal);
        return () => controller.abort();
    }, []);

    async function run(action: () => Promise<unknown>) {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await action();
            await load();
        } catch (err) {
            if (err instanceof PortalError && err.status === 401) onExpired();
            else setError(err instanceof PortalError ? err.message : 'The passkey check didn’t finish. Try again or call our office.');
        } finally {
            setBusy(false);
        }
    }

    async function checkPasskey(spare = false, keyId?: string) {
        if (!window.PublicKeyCredential) throw new PortalError(400, 'This browser doesn’t support passkeys. Try a current browser or contact UNT.');
        let data = await portalRequest<Options>('assigned/options', post({ spare, keyId }));
        const { startRegistration, startAuthentication } = await import('@simplewebauthn/browser');
        if (data.kind === 'register') {
            const registration = await startRegistration({ optionsJSON: data.options });
            await portalRequest('assigned/verify', post(registration));
            data = await portalRequest<Options>('assigned/options', post({ keyId: registration.id }));
        }
        if (data.kind !== 'authenticate') throw new Error('Passkey registration is unavailable.');
        await portalRequest('assigned/verify', post(await startAuthentication({ optionsJSON: data.options })));
    }

    function approve(event: FormEvent<HTMLFormElement>, id: string) {
        event.preventDefault();
        const method = new FormData(event.currentTarget).get('method');
        void run(() => portalRequest('assigned/approve', post({ id, method })));
    }

    if (showCases) return <>
        <button type="button" className={secondary + ' mt-6'} onClick={() => setShowCases(false)}>Sign-in settings</button>
        <Cases onExpired={onExpired} />
    </>;

    const canSwitch = status?.fresh && !status.legacyDisabled && status.verifiedCount >= (status.purpose === 'staff' ? 2 : 1);
    return <div className="mt-7 space-y-5">
        <section className={panel + ' max-w-lg'} aria-labelledby="assigned-heading">
            <h2 id="assigned-heading" className="font-heading text-xl font-semibold">Assigned intake sign-in</h2>
            {error && <p role="alert" className="mt-2 text-red-900">{error}</p>}
            {!status ? <button type="button" disabled={busy} className={secondary + ' mt-4'} onClick={() => { void run(async () => {}); }}>Check access</button>
                : status.revoked ? <p className="mt-2 text-slate-700">This session was revoked. Sign out and request a new code.</p>
                : !status.eligible ? <p className="mt-2 text-slate-700">No assigned intake is available for this account.</p>
                : <>
                    <p className="mt-2 text-slate-700">Use a passkey to verify with your device PIN, biometrics, or a compatible security key.</p>
                    {status.pendingRequestId && <div className="mt-3 text-slate-700" role="status">
                        <p>Approval is pending. Keep this page open and give UNT this request reference when they verify you.</p>
                        <p className="break-all text-sm">{status.pendingRequestId}</p>
                    </div>}
                    {status.isApprover && !status.credentialCount && !status.approved && !status.freshAuthenticator &&
                        <p className="mt-3 text-slate-700">Verify your existing authenticator to set up your first passkey.</p>}
                    {status.isApprover && status.credentialCount > 0 &&
                        <p className="mt-3 text-slate-700">Keep a verified spare passkey on a separate device. Until UNT adds a backup approver, no one in the portal can approve a reset for this account.</p>}
                    <div className="mt-4 flex flex-wrap gap-3">
                        {status.credentialCount > 0 || status.approved
                            ? <button type="button" disabled={busy} className={primary} onClick={() => { void run(() => checkPasskey()); }}>
                                {status.credentialCount ? 'Verify passkey' : 'Set up passkey'}
                            </button>
                            : !status.pendingRequestId && (!status.isApprover || status.freshAuthenticator) && <button type="button" disabled={busy} className={primary} onClick={() => {
                                void run(() => portalRequest('assigned/request', post({ kind: 'setup' })));
                            }}>{status.freshAuthenticator ? 'Start passkey setup' : 'Request passkey setup'}</button>}
                        {status.pendingRequestId && <button type="button" disabled={busy} className={secondary} onClick={() => { void run(async () => {}); }}>Check approval</button>}
                        {status.canUseAuthenticator && !status.freshAuthenticator && !status.fresh &&
                            <button type="button" disabled={busy} className={secondary} onClick={useAuthenticator}>
                                {status.legacyAllowed ? 'Verify authenticator again' : 'Use my existing authenticator'}
                            </button>}
                        {status.credentialCount > 0 && !status.pendingRequestId && !status.isApprover &&
                            <button type="button" disabled={busy} className={secondary} onClick={() => {
                                void run(() => portalRequest('assigned/request', post({ kind: 'recovery' })));
                            }}>Request lost-passkey recovery</button>}
                        {status.unverifiedKeyId && status.verifiedCount > 0 &&
                            <button type="button" disabled={busy} className={secondary} onClick={() => {
                                void run(() => checkPasskey(false, status.unverifiedKeyId ?? undefined));
                            }}>Verify spare passkey</button>}
                        {status.fresh && status.credentialCount === 1 &&
                            <button type="button" disabled={busy} className={secondary} onClick={() => { void run(() => checkPasskey(true)); }}>Add a spare passkey</button>}
                        {canSwitch && <button type="button" disabled={busy} className={secondary} onClick={() => {
                            void run(() => portalRequest('assigned/cutover', post()));
                        }}>Switch to passkeys</button>}
                        {(status.unlocked || status.legacyAllowed) && <button type="button" disabled={busy} className={secondary} onClick={() => setShowCases(true)}>View assigned intakes</button>}
                    </div>
                    {status.legacyDisabled && <p className="mt-3 text-sm text-slate-700">This account uses passkeys. The authenticator app no longer unlocks it.</p>}
                </>}
        </section>
        {status?.canApprove && <section className={panel + ' max-w-2xl'} aria-labelledby="approval-heading">
            <h2 id="approval-heading" className="font-heading text-xl font-semibold">Passkey requests</h2>
            <p className="mt-2 text-slate-700">Verify the person independently and match the reference shown on their portal screen. Recovery revokes their old passkeys and assigned portal sessions.</p>
            {queue.length === 0 ? <p className="mt-3 text-slate-700">No pending requests.</p> : <ul className="mt-4 divide-y divide-slate-200">
                {queue.map(item => <li key={item.id} className="py-3">
                    <form onSubmit={event => approve(event, item.id)}>
                        <fieldset disabled={busy} className="space-y-2">
                            <legend className="break-all font-semibold">{item.kind === 'setup' ? 'Setup' : 'Recovery'} · {item.email}</legend>
                            <p className="break-all text-sm text-slate-700">Request {item.id}</p>
                            <label className="block">Identity check
                                <select className={control} name="method" required defaultValue="">
                                    <option value="" disabled>Choose the check you completed</option>
                                    <option value="in_person">Confirmed in person</option>
                                    <option value="known_number">Called a number on file</option>
                                    <option value="staff_records">Verified through approved UNT records</option>
                                </select>
                            </label>
                            <label className="flex min-h-11 items-center gap-2">
                                <input type="checkbox" required /> I matched the reference with the requester.
                            </label>
                            <button type="submit" className={primary}>Approve {item.kind}</button>
                        </fieldset>
                    </form>
                </li>)}
            </ul>}
            <button type="button" disabled={busy} className={secondary + ' mt-4'} onClick={() => { void run(async () => {}); }}>Refresh requests</button>
        </section>}
    </div>;
}
