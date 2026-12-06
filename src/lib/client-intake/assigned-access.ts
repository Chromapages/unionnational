import 'server-only';

import type { PortalSession } from './auth';
import { passkeyOptions, verifyPasskey, type PasskeyConfig, type StoredPasskey } from './passkeys';
import { intakeRpc } from './rpc';

type Policy = { approverId: string; totpCutoff: number };
type State = {
    purpose: 'staff' | 'invited' | null;
    legacyDisabled: boolean;
    revoked: boolean;
    challenge: string | null;
    enrollment: boolean | null;
    unlocked: boolean;
    fresh: boolean;
    approved: boolean;
    pendingRequestId: string | null;
    credentials: (StoredPasskey & { verified: boolean })[];
};

export async function assignedAccess(config: PasskeyConfig, session: PortalSession, policy: Policy) {
    const rpc = intakeRpc(config);
    const scope = {
        p_user_id: session.userId, p_session_id: session.sessionId, p_origin: config.origin.origin,
        p_approver: policy.approverId, p_authenticated_at: String(session.authenticatedAt),
    };
    const state = await rpc<State>('assigned_state', scope);
    const canUseAuthenticator = !state.revoked && !state.legacyDisabled && session.factorCreatedAt !== null &&
        Date.parse(session.factorCreatedAt) < policy.totpCutoff;
    const legacyAllowed = canUseAuthenticator && session.aal === 'aal2';
    const factorAge = Date.now() - (session.factorVerifiedAt ?? 0) * 1000;
    const trustedTotp = legacyAllowed && factorAge >= 0 && factorAge < 5 * 60_000;
    const canApprove = session.userId === policy.approverId && !state.revoked && (state.fresh || trustedTotp);
    return {
        state,
        canRead: !state.revoked && (state.unlocked || legacyAllowed),
        status: {
            eligible: !!state.purpose, purpose: state.purpose, legacyAllowed, canApprove, canUseAuthenticator,
            freshAuthenticator: trustedTotp,
            isApprover: session.userId === policy.approverId,
            legacyDisabled: state.legacyDisabled, revoked: state.revoked, approved: state.approved,
            pendingRequestId: state.pendingRequestId, unlocked: state.unlocked && !state.revoked,
            fresh: state.fresh, credentialCount: state.credentials.length,
            verifiedCount: state.credentials.filter(key => key.verified).length,
            unverifiedKeyId: state.credentials.find(key => !key.verified)?.id ?? null,
        },
        request: (kind: 'setup' | 'recovery') => rpc<boolean>('access_request', {
            ...scope, p_kind: kind, p_existing_factor: String(trustedTotp),
        }),
        queue: () => rpc<{ id: string; kind: 'setup' | 'recovery'; email: string }[]>('access_queue', {
            p_origin: scope.p_origin, p_include_email: 'true',
        }),
        approve: (id: string, method: string) => rpc<boolean>('access_approve', {
            p_request_id: id, p_approver: policy.approverId, p_origin: scope.p_origin, p_identity_check: method,
        }),
        async options(addSpare: boolean, requestedKey?: string) {
            const enroll = addSpare || state.credentials.length === 0;
            if (state.revoked || !state.purpose || (enroll &&
                !(state.credentials.length === 0 ? state.approved : state.fresh && state.credentials.length === 1))) return null;
            const keyIds = state.credentials.map(key => key.id);
            if (requestedKey && !keyIds.includes(requestedKey)) return null;
            const data = await passkeyOptions(config.origin, session.userId, requestedKey && !enroll ? [requestedKey] : keyIds, enroll);
            return await rpc<boolean>('assigned_begin', { ...scope, p_enrollment: String(enroll), p_challenge: data.options.challenge })
                ? data : null;
        },
        async verify(input: unknown) {
            if (state.revoked || !state.challenge || state.enrollment === null || !input || typeof input !== 'object' || !('id' in input)) return false;
            const key = state.credentials.find(credential => credential.id === input.id);
            if (!state.enrollment && !key) return false;
            const receipt = await verifyPasskey(config.origin, state.challenge, input, state.enrollment ? null : key!);
            if (!receipt) return false;
            return rpc<boolean>('assigned_finish', {
                ...scope, p_challenge: state.challenge, p_key_id: receipt.id, p_public_key: receipt.publicKey,
                p_current_counter: String(key?.counter ?? 0), p_new_counter: String(receipt.counter),
            });
        },
        cutover: () => rpc<boolean>('passkey_cutover', scope),
    };
}
