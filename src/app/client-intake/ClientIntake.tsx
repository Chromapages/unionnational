'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { LockKeyhole } from 'lucide-react';
import { Cases } from './Cases';
import { AssignedAccess } from './AssignedAccess';
import { SelfService } from './SelfService';
import { control, panel, portalRequest, post, primary, secondary } from './client';

type SessionView = 'loading' | 'email' | 'email-code' | 'link-sent' | 'link-confirm' | 'enroll' | 'authenticator' | 'cases' | 'self-service' | 'assigned';

export function ClientIntake({
    available, selfServiceTaxYear = null, assignedPasskeys = false,
}: { available: boolean; selfServiceTaxYear?: number | null; assignedPasskeys?: boolean }) {
    const [view, setView] = useState<SessionView>(available ? 'loading' : 'email');
    const [email, setEmail] = useState('');
    const [assignedSignIn, setAssignedSignIn] = useState(false);
    const [linkHash, setLinkHash] = useState<string | null>(null);
    const [setup, setSetup] = useState<{ secret: string; factorId: string } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!available) return;
        const controller = new AbortController();
        const link = selfServiceTaxYear === null ? null : new URLSearchParams(window.location.hash.slice(1)).get('intake-token');
        portalRequest<{ aal: 'aal1' | 'aal2' | null; factor: boolean; selfService?: boolean }>('session', { signal: controller.signal }).then((session) => {
            if (controller.signal.aborted) return;
            if (link !== null) {
                setLinkHash(link);
                setView('link-confirm');
                return;
            }
            if (session.aal && !session.selfService && assignedPasskeys) {
                setView('assigned');
                return;
            }
            setView(session.aal === 'aal2' ? 'cases' : session.aal === 'aal1'
                ? (session.selfService ? 'self-service' : session.factor ? 'authenticator' : 'enroll') : 'email');
        }).catch((err: Error) => {
            if (!controller.signal.aborted) { setError(err.message); setView('email'); }
        });
        return () => controller.abort();
    }, [available, selfServiceTaxYear, assignedPasskeys]);

    const useSignInLink = selfServiceTaxYear !== null && !assignedSignIn;

    async function run(action: () => Promise<void>) {
        if (busy) return;
        setBusy(true);
        setError('');
        try { await action(); }
        catch (err) { setError(err instanceof Error ? err.message : 'The request failed. Try again.'); }
        finally { setBusy(false); }
    }

    function authenticate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void run(async () => {
            if (view === 'email') {
                const address = String(form.get('email')).trim();
                await portalRequest(useSignInLink ? 'auth/send-link' : 'auth/send-code', post({ email: address }));
                setEmail(address);
                setView(useSignInLink ? 'link-sent' : 'email-code');
            } else if (view === 'email-code') {
                const result = await portalRequest<{ factor: string | null }>('auth/verify-code', post({ email, code: form.get('code') }));
                setView(assignedPasskeys ? 'assigned' : result.factor ? 'authenticator' : 'enroll');
            } else if (view === 'authenticator') {
                await portalRequest('auth/verify-factor', post({ code: form.get('code'), ...(setup ? { factorId: setup.factorId } : {}) }));
                setEmail('');
                setSetup(null);
                setView(assignedPasskeys ? 'assigned' : 'cases');
            }
        });
    }

    function clearLink() {
        window.history.replaceState(null, '', window.location.pathname);
        setLinkHash(null);
    }

    function reset(message = '') {
        setEmail('');
        setSetup(null);
        setView('email');
        setError(message);
    }

    return <>
        <header className="border-b border-brand-900 bg-brand-500 text-white">
            <div className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
                <span className="flex items-center gap-2.5 font-heading text-base font-semibold"><LockKeyhole aria-hidden="true" size={18} /> Union National Tax</span>
                {available && (view === 'enroll' || view === 'authenticator' || view === 'cases' || view === 'self-service' || view === 'assigned') &&
                    <button type="button" className="min-h-11 rounded px-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 disabled:opacity-60" disabled={busy} onClick={() => { void run(async () => {
                        try { await portalRequest('auth/sign-out', post()); } finally { reset(); }
                    }); }}>Sign out</button>}
            </div>
        </header>
        <main id="client-intake-content" className="mx-auto min-h-[68vh] max-w-5xl px-5 pb-14 pt-9 sm:px-8 sm:pt-12">
            <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">Client tax intake</h1>
            <p className="mt-2 max-w-[65ch] text-base text-slate-700">Send your contact details and tax documents to your Union National Tax preparer.</p>
            {error && <p role="alert" className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-red-900">{error}</p>}
            {!available ? <section className={panel + ' mt-7 max-w-md'}>
                <h2 className="font-heading text-xl font-semibold">Client intake is unavailable</h2>
                <p className="mt-2 text-slate-700">Call our office for instructions. Do not send tax documents by email.</p>
            </section> : view === 'loading' ? <p role="status" className="mt-7 text-slate-700">Checking your session…</p> : view === 'cases' ?
                <Cases onExpired={() => reset('Your session expired. Sign in again to continue.')} /> :
                view === 'assigned' ? <AssignedAccess useAuthenticator={() => setView('authenticator')}
                    onExpired={() => reset('Your session expired. Sign in again to continue.')} /> :
                view === 'self-service' && selfServiceTaxYear !== null ?
                    <SelfService taxYear={selfServiceTaxYear} onExpired={() => reset('Your session expired. Sign in again to continue.')} /> :
                <section className={panel + ' mt-7 max-w-lg'} aria-labelledby="portal-sign-in">
                    <h2 id="portal-sign-in" className="font-heading text-xl font-semibold" tabIndex={-1} ref={(node) => { if (node && view !== 'email') node.focus(); }}>
                        {view === 'email' ? (useSignInLink ? 'Sign in to client intake' : 'Sign in with your invitation email')
                            : view === 'email-code' || view === 'link-sent' ? 'Check your email'
                            : view === 'link-confirm' ? 'Confirm sign-in'
                            : view === 'enroll' ? 'Set up an authenticator' : 'Verify your authenticator'}
                    </h2>
                    {view === 'link-sent' ? <>
                        <p className="mt-2 break-words text-slate-700">If a link was sent to <strong>{email}</strong>, open it in this browser within 10 minutes.</p>
                        <button type="button" className={secondary + ' mt-5'} onClick={() => reset()}>Change email or resend</button>
                    </> : view === 'link-confirm' ? <>
                        <p className="mt-2 text-slate-700">Continue to verify this sign-in link. If you didn’t request it, use a new link instead.</p>
                        <div className="mt-5 flex flex-wrap gap-3">
                            <button type="button" className={primary} disabled={busy} onClick={() => { void run(async () => {
                                await portalRequest('auth/verify-link', post({ tokenHash: linkHash }));
                                clearLink();
                                setView('self-service');
                            }); }}>{busy ? 'Verifying…' : 'Continue sign-in'}</button>
                            <button type="button" className={secondary} disabled={busy} onClick={() => { clearLink(); reset(); }}>Request a new link</button>
                        </div>
                    </> : view === 'enroll' ? <>
                        <p className="mt-2 text-slate-700">Confirm your identity with an authenticator app each time you sign in. You only need to set it up once.</p>
                        <button type="button" className={primary + ' mt-5'} disabled={busy} onClick={() => { void run(async () => {
                            const data = await portalRequest<{ secret: string; factorId: string }>('auth/enroll', post());
                            setSetup(data); setView('authenticator');
                        }); }}>{busy ? 'Preparing setup…' : 'Get setup key'}</button>
                    </> : <form key={view} onSubmit={authenticate} className="mt-3 space-y-4">
                        {view === 'email' ? <>
                            <p className="text-slate-700">{useSignInLink ? 'Enter your email address to request a one-time sign-in link.' : 'Use the email address the office has on file for you. We’ll send a one-time code if the address is on the invitation list.'}</p>
                            <label className="block space-y-1.5"><span className="font-medium">Email address</span><input className={control} name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={email} /></label>
                        </> : <>
                            {view === 'email-code' ? <p className="break-words text-slate-700">Enter the code sent to <strong>{email}</strong>, if your address is on the invitation list.</p> : setup ? <div className="space-y-2 text-slate-700">
                                <p>Add an account to your authenticator app using this setup key and select time-based codes. Then enter the six-digit code the app displays.</p>
                                <p className="break-all rounded-md bg-brand-50 px-3 py-2 font-medium tracking-wide">{setup.secret}</p>
                                <p>Keep the setup key private. Don’t email or share it.</p>
                            </div> : <p className="text-slate-700">Enter the current six-digit code from your authenticator app.</p>}
                            <label className="block space-y-1.5"><span className="font-medium">{view === 'email-code' ? 'Email code' : 'Authenticator code'}</span>
                                <input className={control} name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required /></label>
                        </>}
                        <div className="flex flex-wrap gap-3">
                            <button className={primary} disabled={busy}>{busy ? 'Please wait…' : view === 'email' ? (useSignInLink ? 'Email me a sign-in link' : 'Send sign-in code') : 'Verify code'}</button>
                            {view === 'email-code' && <button type="button" className={secondary} disabled={busy} onClick={() => { setError(''); setView('email'); }}>Change email or resend</button>}
                        </div>
                        {view === 'email' && selfServiceTaxYear !== null && <button type="button" className={secondary} disabled={busy}
                            onClick={() => { setError(''); setAssignedSignIn(!assignedSignIn); }}>
                            {useSignInLink ? 'Use invitation email instead' : 'Use a sign-in link instead'}
                        </button>}
                    </form>}
                </section>}
        </main>
        <footer className="border-t border-slate-200 bg-white">
            <div className="mx-auto max-w-5xl px-5 py-5 text-sm text-slate-700 sm:px-8">Need help signing in? Call <a className="font-semibold text-brand-800 underline underline-offset-4" href="tel:+13854255410">(385) 425-5410</a>.</div>
        </footer>
    </>;
}
