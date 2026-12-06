import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ClientIntake } from './ClientIntake';
import { AssignedAccess } from './AssignedAccess';
import { SelfService } from './SelfService';

const webauthn = vi.hoisted(() => ({
    startRegistration: vi.fn(),
    startAuthentication: vi.fn(),
}));
vi.mock('@simplewebauthn/browser', () => webauthn);

const locked = {
    eligible: true, purpose: 'invited', legacyAllowed: false, legacyDisabled: false,
    revoked: false, canApprove: false, approved: false, pendingRequestId: null as string | null,
    canUseAuthenticator: false, freshAuthenticator: false, isApprover: false,
    unlocked: false, fresh: false, credentialCount: 0, verifiedCount: 0, unverifiedKeyId: null as string | null,
};
const registration = { id: 'registered-key', response: { attestationObject: 'fixture' } };
const assertion = { id: 'registered-key', response: { signature: 'fixture' } };
const registerOptions = { challenge: 'register-fixture' };
const authenticateOptions = { challenge: 'authenticate-fixture' };
const fetchMock = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>();
const useAuthenticator = vi.fn();
const onExpired = vi.fn();
const ok = () => Response.json({ ok: true });
const denied = (status: number) => Response.json({ error: 'Fixture request denied.' }, { status });
const button = (name: string) => screen.findByRole('button', { name });
const click = async (name: string) => userEvent.click(await button(name));
const body = (path: string) => fetchMock.mock.calls.filter(([url]) => url.endsWith('/' + path))
    .map(([, init]) => JSON.parse(String(init?.body ?? '{}')));

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('PublicKeyCredential', class {});
    webauthn.startRegistration.mockResolvedValue(registration);
    webauthn.startAuthentication.mockResolvedValue(assertion);
});

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('keeps an invited intake locked until approved setup is followed by a verified assertion', async () => {
    let status = locked;
    fetchMock.mockImplementation(async (path, init) => {
        if (path.endsWith('/session')) return Response.json({ aal: 'aal1', factor: false });
        if (path.endsWith('/assigned/status')) return Response.json(status);
        if (path.endsWith('/assigned/request')) {
            status = { ...status, pendingRequestId: 'setup-reference' };
            return ok();
        }
        if (path.endsWith('/assigned/options')) {
            const { keyId } = JSON.parse(String(init?.body));
            return keyId ? Response.json({ kind: 'authenticate', options: authenticateOptions })
                : Response.json({ kind: 'register', options: registerOptions });
        }
        if (path.endsWith('/assigned/verify')) {
            if (JSON.parse(String(init?.body)).response.signature) {
                status = { ...status, unlocked: true, fresh: true, credentialCount: 1, verifiedCount: 1 };
            }
            return ok();
        }
        if (path.endsWith('/assigned/cutover')) {
            status = { ...status, legacyDisabled: true };
            return ok();
        }
        return Response.json({ cases: [] });
    });
    render(<ClientIntake available assignedPasskeys />);
    await click('Request passkey setup');
    expect(await screen.findByText('setup-reference')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'View assigned intakes' })).not.toBeInTheDocument();
    expect(body('assigned/request')).toEqual([{ kind: 'setup' }]);
    status = { ...status, pendingRequestId: null, approved: true };
    await click('Check approval');
    await click('Set up passkey');
    expect(await button('View assigned intakes')).toBeEnabled();
    expect(body('assigned/verify')).toEqual([registration, assertion]);
    expect(webauthn.startRegistration).toHaveBeenCalledWith({ optionsJSON: registerOptions });
    expect(webauthn.startAuthentication).toHaveBeenCalledWith({ optionsJSON: authenticateOptions });
    await click('Switch to passkeys');
    expect(await screen.findByText(/The authenticator app no longer unlocks it/)).toBeVisible();
    await click('View assigned intakes');
    expect(await screen.findByRole('heading', { name: 'Available intakes' })).toBeVisible();
    await click('Sign-in settings');
    expect(await button('Verify passkey')).toBeEnabled();
});

it('requires two verified staff keys before switching and sends recovery to the approval queue', async () => {
    let status = { ...locked, purpose: 'staff', unlocked: true, fresh: true, credentialCount: 1, verifiedCount: 1 };
    fetchMock.mockImplementation(async (path, init) => {
        if (path.endsWith('/assigned/status')) return Response.json(status);
        if (path.endsWith('/assigned/options')) {
            return JSON.parse(String(init?.body)).spare ? Response.json({ kind: 'register', options: registerOptions })
                : Response.json({ kind: 'authenticate', options: authenticateOptions });
        }
        if (path.endsWith('/assigned/verify')) {
            if (JSON.parse(String(init?.body)).response.signature) {
                status = { ...status, verifiedCount: 2, unverifiedKeyId: null };
                return ok();
            }
            status = { ...status, credentialCount: 2, unverifiedKeyId: registration.id };
        }
        if (path.endsWith('/assigned/request')) status = { ...status, pendingRequestId: 'reset-reference' };
        return ok();
    });
    webauthn.startAuthentication.mockRejectedValueOnce(new DOMException('User cancelled', 'NotAllowedError'));
    render(<AssignedAccess useAuthenticator={useAuthenticator} onExpired={onExpired} />);
    expect(await button('Add a spare passkey')).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Switch to passkeys' })).not.toBeInTheDocument();
    await click('Add a spare passkey');
    expect(await screen.findByRole('alert')).toHaveTextContent('didn’t finish');
    expect(screen.queryByRole('button', { name: 'Switch to passkeys' })).not.toBeInTheDocument();
    cleanup();
    render(<AssignedAccess useAuthenticator={useAuthenticator} onExpired={onExpired} />);
    await click('Verify spare passkey');
    expect(await button('Switch to passkeys')).toBeEnabled();
    expect(body('assigned/options').at(-1)).toEqual({ spare: false, keyId: registration.id });
    await click('Request lost-passkey recovery');
    expect(await screen.findByText('reset-reference')).toBeVisible();
    expect(body('assigned/request')).toEqual([{ kind: 'recovery' }]);
});

it('offers a verified approver the identity-check form and hides the queue when proof expires', async () => {
    let status = { ...locked, purpose: 'staff', isApprover: true, canUseAuthenticator: true };
    let requests = [
        { id: 'setup-reference', kind: 'setup', email: 'invite@example.invalid' },
        { id: 'reset-reference', kind: 'recovery', email: 'staff@example.invalid' },
    ];
    fetchMock.mockImplementation(async (path, init) => {
        if (path.endsWith('/assigned/status')) return Response.json(status);
        if (path.endsWith('/assigned/queue')) return Response.json({ requests });
        if (path.endsWith('/assigned/approve')) {
            requests = requests.filter(item => item.id !== JSON.parse(String(init?.body)).id);
        }
        return ok();
    });
    render(<AssignedAccess useAuthenticator={useAuthenticator} onExpired={onExpired} />);
    await click('Use my existing authenticator');
    expect(useAuthenticator).toHaveBeenCalledOnce();
    expect(screen.queryByRole('heading', { name: 'Passkey requests' })).not.toBeInTheDocument();
    status = { ...status, legacyAllowed: true, freshAuthenticator: true, canApprove: true };
    cleanup();
    render(<AssignedAccess useAuthenticator={useAuthenticator} onExpired={onExpired} />);
    expect(await button('Start passkey setup')).toBeEnabled();
    const reset = within(await screen.findByRole('group', { name: 'Recovery · staff@example.invalid' }));
    expect(reset.getByText('Request reset-reference')).toBeVisible();
    await userEvent.selectOptions(reset.getByLabelText('Identity check'), 'known_number');
    await userEvent.click(reset.getByRole('button', { name: 'Approve recovery' }));
    expect(body('assigned/approve')).toEqual([]);
    await userEvent.click(reset.getByRole('checkbox'));
    await userEvent.click(reset.getByRole('button', { name: 'Approve recovery' }));
    await waitFor(() => expect(body('assigned/approve')).toEqual([{ id: 'reset-reference', method: 'known_number' }]));
    status = { ...status, freshAuthenticator: false, canApprove: false };
    await click('Refresh requests');
    expect(await button('Verify authenticator again')).toBeEnabled();
    expect(screen.queryByRole('heading', { name: 'Passkey requests' })).not.toBeInTheDocument();
});

it('explains initial errors and revocation, and returns an expired session to sign-in', async () => {
    fetchMock.mockResolvedValueOnce(denied(503)).mockResolvedValueOnce(Response.json({ ...locked, revoked: true }));
    render(<AssignedAccess useAuthenticator={useAuthenticator} onExpired={onExpired} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Fixture request denied');
    await click('Check access');
    expect(await screen.findByText(/This session was revoked/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Verify passkey' })).not.toBeInTheDocument();
    cleanup();
    fetchMock.mockResolvedValueOnce(denied(401));
    render(<AssignedAccess useAuthenticator={useAuthenticator} onExpired={onExpired} />);
    await waitFor(() => expect(onExpired).toHaveBeenCalledOnce());
});

it('never sends a challenge request from a browser without passkey support', async () => {
    vi.stubGlobal('PublicKeyCredential', undefined);
    fetchMock.mockResolvedValue(Response.json({ ...locked, credentialCount: 1 }));
    render(<AssignedAccess useAuthenticator={useAuthenticator} onExpired={onExpired} />);
    await click('Verify passkey');
    expect(await screen.findByRole('alert')).toHaveTextContent('browser doesn’t support passkeys');
    expect(body('assigned/options')).toEqual([]);
    expect(screen.queryByRole('button', { name: 'View assigned intakes' })).not.toBeInTheDocument();
});

it('does not show enrollment or case controls to an account with no assignment', async () => {
    fetchMock.mockResolvedValue(Response.json({ ...locked, eligible: false, purpose: null }));
    render(<AssignedAccess useAuthenticator={useAuthenticator} onExpired={onExpired} />);
    expect(await screen.findByText(/No assigned intake/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Request passkey setup' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View assigned intakes' })).not.toBeInTheDocument();
});

it('unlocks a self-service draft only after registration and a separate assertion', async () => {
    let verified = false;
    let enrolled = false;
    fetchMock.mockImplementation(async (path, init) => {
        if (path.endsWith('/cases/start')) return Response.json({ caseId: 'draft' });
        if (path.endsWith('/cases/draft')) return verified ? ok() : denied(403);
        if (path.endsWith('/passkey/options')) return enrolled ? Response.json({ kind: 'authenticate', options: authenticateOptions })
            : Response.json({ kind: 'register', options: registerOptions });
        if (JSON.parse(String(init?.body)).response.signature) verified = true;
        else enrolled = true;
        return ok();
    });
    render(<SelfService taxYear={2026} onExpired={onExpired} />);
    await click('Start or resume intake');
    await click('Continue with passkey');
    expect(await screen.findByRole('heading', { name: 'Your private draft is ready' })).toBeVisible();
    expect(body('passkey/verify')).toEqual([registration, assertion]);
    expect(webauthn.startAuthentication).toHaveBeenCalledOnce();
});
