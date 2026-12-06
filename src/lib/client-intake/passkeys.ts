import 'server-only';

import {
    generateAuthenticationOptions, generateRegistrationOptions,
    verifyAuthenticationResponse, verifyRegistrationResponse,
    type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import type { PortalSession } from './auth';
import { intakeRpc, portalStorageError } from './rpc';

export type PasskeyConfig = { origin: URL; supabaseUrl: string; serviceKey: string };
export type StoredPasskey = { id: string; publicKey: string; counter: number };
type State = {
    credential: StoredPasskey | null;
    challenge: string | null;
    unlocked: boolean;
};

export async function passkeyOptions(origin: URL, userId: string, keyIds: string[], enroll: boolean) {
    const rpID = origin.hostname;
    const known = keyIds.map(id => ({ id }));
    if (!enroll) return { kind: 'authenticate' as const, options: await generateAuthenticationOptions({
        rpID, userVerification: 'required', allowCredentials: known,
    }) };
    return { kind: 'register' as const, options: await generateRegistrationOptions({
        rpID, rpName: 'Union National Tax',
        userID: new TextEncoder().encode(userId), userName: 'UNT client intake',
        attestationType: 'none', excludeCredentials: known,
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
    }) };
}

export async function verifyPasskey(origin: URL, challenge: string, input: unknown, credential: StoredPasskey | null) {
    if (!input || typeof input !== 'object') return null;
    const expected = { expectedChallenge: challenge, expectedOrigin: origin.origin, expectedRPID: origin.hostname, requireUserVerification: true };
    try {
        if (credential) {
            const verification = await verifyAuthenticationResponse({
                ...expected, response: input as AuthenticationResponseJSON,
                credential: { ...credential, publicKey: new Uint8Array(Buffer.from(credential.publicKey, 'base64url')) },
            });
            return verification.verified
                ? { id: credential.id, publicKey: '', counter: verification.authenticationInfo.newCounter }
                : null;
        }
        const verification = await verifyRegistrationResponse({ ...expected, response: input as RegistrationResponseJSON });
        if (!verification.verified) return null;
        const registered = verification.registrationInfo.credential;
        return { id: registered.id, publicKey: Buffer.from(registered.publicKey).toString('base64url'), counter: registered.counter };
    } catch {
        return null;
    }
}

export function portalPasskeys(config: PasskeyConfig, session: PortalSession) {
    const rpc = intakeRpc(config);
    const scope = { p_user_id: session.userId, p_session_id: session.sessionId, p_origin: config.origin.origin };
    const state = () => rpc<State>('passkey_state', scope);

    return {
        state,
        async options() {
            const { credential } = await state();
            const data = await passkeyOptions(config.origin, session.userId, credential ? [credential.id] : [], !credential);
            if (!await rpc<boolean>('passkey_begin', { ...scope, p_challenge: data.options.challenge })) throw portalStorageError();
            return data;
        },
        async verify(input: unknown) {
            const { credential, challenge } = await state();
            if (!challenge) return false;
            const receipt = await verifyPasskey(config.origin, challenge, input, credential);
            if (!receipt) return false;
            return rpc<boolean>('passkey_finish', {
                ...scope, p_challenge: challenge, p_credential_id: receipt.id, p_public_key: receipt.publicKey,
                p_expected_counter: String(credential?.counter ?? 0), p_counter: String(receipt.counter),
            });
        },
    };
}
