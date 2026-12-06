'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { CaseSummary, PortalCase } from '@/lib/client-intake/store';
import { documentCategories, filingStatuses, maxDocuments, maxDocumentSize } from '@/lib/client-intake/limits';
import { control, panel, PortalError, portalRequest, post, primary, secondary } from './client';

const fields = [
    ['fullName', 'Full name', 'text', 'name', 120], ['email', 'Contact email', 'email', 'email', 254],
    ['phone', 'Phone number', 'tel', 'tel', 40], ['street', 'Mailing address', 'text', 'street-address', 160],
    ['city', 'City', 'text', 'address-level2', 100], ['region', 'State or province', 'text', 'address-level1', 80],
    ['postalCode', 'ZIP or postal code', 'text', 'postal-code', 24],
] as const;

export function Cases({ onExpired }: { onExpired: () => void }) {
    const [cases, setCases] = useState<CaseSummary[] | null>(null);
    const [intake, setIntake] = useState<PortalCase | null>(null);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [loadIndex, setLoadIndex] = useState(0);
    const heading = useRef<HTMLHeadingElement>(null);
    const expiry = useRef(onExpired);
    useEffect(() => { expiry.current = onExpired; }, [onExpired]);

    const fail = useCallback((err: unknown) => {
        if (err instanceof PortalError && err.status === 401) expiry.current();
        else setError(err instanceof Error ? err.message : 'The request failed. Try again.');
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        portalRequest<{ cases: CaseSummary[] }>('cases', { signal: controller.signal })
            .then((result) => setCases(result.cases))
            .catch((err) => { if (!controller.signal.aborted) fail(err); });
        return () => controller.abort();
    }, [fail, loadIndex]);

    useEffect(() => { if (intake?.id) heading.current?.focus(); }, [intake?.id]);

    async function run(action: () => Promise<void>) {
        if (busy) return;
        setBusy(true);
        setNotice('');
        setError('');
        try { await action(); } catch (err) { fail(err); }
        finally { setBusy(false); }
    }
    async function load(caseId: string) {
        const result = await portalRequest<{ intake: PortalCase }>('cases/' + caseId);
        setIntake(result.intake);
        setCases((current) => current?.map((item) => item.id === caseId ? { ...item, status: result.intake.status } : item) ?? null);
    }

    const path = intake ? 'cases/' + intake.id : '';
    const editable = intake?.role === 'client' && intake.status === 'draft' && !intake.selfService;

    function save(event: FormEvent<HTMLFormElement>) {
        if (!intake) return;
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        const final = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'final';
        void run(async () => {
            await portalRequest(path + (final ? '/submit' : '/details'), post(values));
            await load(intake.id);
            setNotice(final ? 'Intake submitted. Your preparer can now review it.' : 'Contact and filing details saved.');
        });
    }

    function upload(event: FormEvent<HTMLFormElement>) {
        if (!intake) return;
        event.preventDefault();
        const form = event.currentTarget;
        const values = new FormData(form);
        const file = (form.elements.namedItem('file') as HTMLInputElement).files?.[0];
        if (!(file instanceof File) || file.size === 0 || file.size > maxDocumentSize) {
            setError('Choose a non-empty file no larger than 5 MB.');
            return;
        }
        void run(async () => {
            await portalRequest(path + '/documents', {
                method: 'POST', body: file, headers: { 'Content-Type': 'application/octet-stream',
                    'X-Filename': encodeURIComponent(file.name), 'X-Document-Category': String(values.get('category')) },
            });
            await load(intake.id);
            form.reset();
            setNotice('Document uploaded.');
        });
    }

    return <div className="mt-7 space-y-5">
        {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-red-900">{error}</p>}
        <div role="status" className={notice ? 'rounded-md bg-brand-50 px-4 py-3 font-medium' : 'sr-only'}>{notice || (busy ? 'Working…' : '')}</div>
        {!intake ? <section className={panel} aria-labelledby="your-intakes">
            <h2 id="your-intakes" className="font-heading text-xl font-semibold">Available intakes</h2>
            {!cases ? (error ? <button className={secondary + ' mt-3'} onClick={() => { setError(''); setLoadIndex((i) => i + 1); }}>Retry</button> : <p className="mt-2" role="status">Loading intakes…</p>) : cases.length === 0 ?
                <p className="mt-2 text-slate-700">No intake has been assigned to this account. Call our office if you expected an invitation.</p> :
                <ul className="mt-3 divide-y divide-slate-200">{cases.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 break-words"><strong>{item.clientName ? `${item.clientName} · ` : ''}Tax year {item.taxYear}</strong><p className="text-sm text-slate-700">{item.status === 'submitted' ? 'Submitted' : 'Draft'} · {item.role === 'preparer' ? 'Assigned to review' : 'Your intake'}</p></div>
                    <button className={secondary} type="button" disabled={busy} onClick={() => { void run(() => load(item.id)); }} aria-label={`Open ${item.taxYear} intake${item.clientName ? ` for ${item.clientName}` : ''}`}>Open intake</button>
                </li>)}</ul>}
        </section> : <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 ref={heading} tabIndex={-1} className="font-heading text-2xl font-semibold">Tax year {intake.taxYear}</h2><p className="text-sm text-slate-700">{intake.status === 'submitted' ? 'Submitted' : 'Draft'}{intake.role === 'preparer' ? ' · Preparer review' : ''}</p></div>
                <button type="button" disabled={busy} className={secondary} onClick={() => { setIntake(null); setNotice(''); setError(''); }}>All intakes</button>
            </div>
            <section className={panel} aria-labelledby="details-heading">
                <h3 id="details-heading" className="font-heading text-xl font-semibold">Contact and filing details</h3>
                {editable ? <form id="intake-details" key={intake.id} className="mt-4" onSubmit={save}>
                    <fieldset disabled={busy}>
                    <p className="mb-4 text-slate-700">All fields except notes are required. Save your progress if you’re still gathering documents.</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {fields.map(([name, label, type, autoComplete, maxLength]) => <label key={name} className="block space-y-1.5"><span className="font-medium">{label}</span>
                            <input className={control} name={name} type={type} autoComplete={autoComplete} maxLength={maxLength} required defaultValue={intake.details?.[name]} /></label>)}
                        <label className="block space-y-1.5"><span className="font-medium">Filing status</span><select className={control} name="filingStatus" required defaultValue={intake.details?.filingStatus ?? ''}>
                            <option value="" disabled>Choose a status</option>{filingStatuses.map((item) => <option key={item}>{item}</option>)}
                        </select></label>
                        <label className="block space-y-1.5 sm:col-span-2"><span className="font-medium">Notes for your preparer (optional)</span><span id="intake-notes-help" className="block text-sm text-slate-700">Do not enter Social Security or bank account numbers here.</span>
                            <textarea className={control} name="notes" rows={3} maxLength={1500} aria-describedby="intake-notes-help" defaultValue={intake.details?.notes} /></label>
                    </div>
                    <button type="submit" className={secondary + ' mt-4'} disabled={busy}>Save details</button>
                    </fieldset>
                </form> : intake.details && <dl className="mt-4 grid gap-3 break-words sm:grid-cols-2">
                    {fields.map(([name, label]) => <div key={name}><dt className="font-medium">{label}</dt><dd className="text-slate-700">{intake.details?.[name]}</dd></div>)}
                    <div><dt className="font-medium">Filing status</dt><dd className="text-slate-700">{intake.details.filingStatus}</dd></div>
                    {intake.details.notes && <div className="sm:col-span-2"><dt className="font-medium">Notes for preparer</dt><dd className="whitespace-pre-wrap text-slate-700">{intake.details.notes}</dd></div>}
                </dl>}
            </section>
            <section className={panel} aria-labelledby="document-heading">
                <h3 id="document-heading" className="font-heading text-xl font-semibold">Tax documents</h3>
                {intake.documents.length > 0 ? <ul className="mt-3 divide-y divide-slate-200">{intake.documents.map((file) => <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1 basis-52 break-words">{file.stored !== false
                        ? <a className="font-medium text-brand-800 underline underline-offset-4" href={`/client-intake/api/${path}/documents/${file.id}`} download>{file.name}</a>
                        : <span className="font-medium">{file.name}</span>}<p className="text-sm text-slate-700">{documentCategories[file.category]} · {Math.ceil(file.size / 1024)} KB</p></div>
                    {editable && <button type="button" className={secondary} disabled={busy} aria-label={'Remove ' + file.name} onClick={() => { void run(async () => {
                        await portalRequest(path + '/documents/' + file.id, { method: 'DELETE' }); await load(intake.id); setNotice('Document removed.');
                    }); }}>Remove</button>}
                </li>)}</ul> : <p className="mt-2 text-slate-700">No documents {editable ? 'uploaded yet' : 'were included'}.</p>}
                {editable && (intake.documents.length >= maxDocuments ? <p className="mt-4">This intake has reached its 12-document limit. Remove a file before adding another.</p> :
                    <form className="mt-4 space-y-4 border-t border-slate-200 pt-4" onSubmit={upload}>
                        <fieldset disabled={busy} className="space-y-4">
                        <p id="intake-file-help" className="text-slate-700">Upload W-2s, 1099s, prior returns, or supporting records. PDF, JPG, or PNG; up to 5 MB each and 12 documents total.</p>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block space-y-1.5"><span className="font-medium">Document type</span><select className={control} name="category" required defaultValue=""><option value="" disabled>Choose a type</option>{Object.entries(documentCategories).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}</select></label>
                            <label className="block space-y-1.5"><span className="font-medium">File</span><input className={control + ' file:mr-2 file:border-0 file:bg-brand-50 file:text-brand-900'} type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" aria-describedby="intake-file-help" required /></label>
                        </div>
                        <button className={secondary} disabled={busy}>Upload document</button>
                        </fieldset>
                    </form>)}
            </section>
            {editable && <section className={panel} aria-labelledby="submit-heading">
                <h3 id="submit-heading" className="font-heading text-xl font-semibold">Submit to your preparer</h3>
                <p className="mb-4 mt-2 text-slate-700">Check your details and documents before submitting. You won’t be able to edit this intake after you submit it.</p>
                <button className={primary} form="intake-details" type="submit" value="final" disabled={busy}>{busy ? 'Please wait…' : 'Submit intake'}</button>
            </section>}
        </>}
    </div>;
}
