// @vitest-environment node
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { isoCBOR } from '@simplewebauthn/server/helpers';
import { afterEach, expect, it, vi } from 'vitest';
import { portalPasskeys } from './passkeys';

const origin = new URL('https://intake.example.test');
const session = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
    aal: 'aal1', factor: null, selfService: true, factorCreatedAt: null, factorVerifiedAt: null, authenticatedAt: 1_900_000_000,
} as const;
const config = { origin, supabaseUrl: 'https://store.example.test', serviceKey: 'fixture' };
const sha256 = (value: Buffer | string) => createHash('sha256').update(value).digest();
const rpHash = sha256(origin.hostname);

afterEach(() => vi.unstubAllGlobals());

it('binds generated options to the portal and switches from enrollment to the saved credential', async () => {
    let credential: { id: string; publicKey: string; counter: number } | null = null;
    const begin = vi.fn().mockReturnValue(true);
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        if (url.endsWith('passkey_state')) return Response.json({ credential, challenge: null, unlocked: false });
        return Response.json(begin(JSON.parse(String(init?.body))));
    });
    const passkeys = portalPasskeys(config, session);
    const registration = await passkeys.options();
    expect(registration).toMatchObject({
        kind: 'register',
        options: { rp: { id: origin.hostname }, authenticatorSelection: { userVerification: 'required' } },
    });
    expect(begin).toHaveBeenLastCalledWith({
        p_user_id: session.userId, p_session_id: session.sessionId, p_origin: origin.origin,
        p_challenge: registration.options.challenge,
    });
    credential = { id: Buffer.from('saved-key').toString('base64url'), publicKey: 'unused-public-key', counter: 0 };
    const authentication = await passkeys.options();
    expect(authentication).toMatchObject({ kind: 'authenticate', options: {
        rpId: origin.hostname, userVerification: 'required', allowCredentials: [{ id: credential.id }],
    } });
    expect(authentication.options.challenge).not.toBe(registration.options.challenge);
    expect(await passkeys.verify({ id: credential.id })).toBe(false);
    begin.mockReturnValueOnce(false);
    await expect(passkeys.options()).rejects.toThrow('Tax portal storage unavailable.');
});

function credentialKeyPair() {
    const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const jwk = pair.publicKey.export({ format: 'jwk' });
    const publicKey = Buffer.from(isoCBOR.encode(new Map<number, number | Uint8Array>([
        [1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x!, 'base64url')], [-3, Buffer.from(jwk.y!, 'base64url')],
    ])));
    return { privateKey: pair.privateKey, publicKey };
}

it('verifies a real signed passkey assertion and rejects wrong origin, challenge, or missing device verification', async () => {
    const { privateKey, publicKey } = credentialKeyPair();
    const id = Buffer.from('synthetic credential').toString('base64url');
    const challenge = Buffer.alloc(32, 2).toString('base64url');
    const state = { credential: { id, publicKey: publicKey.toString('base64url'), counter: 0 }, challenge, unlocked: false };
    const writes = vi.fn();
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        if (url.endsWith('passkey_state')) return Response.json(state);
        writes(JSON.parse(String(init?.body)));
        return Response.json(true);
    });
    const passkeys = portalPasskeys(config, session);

    function assertion(assertionOrigin = origin.origin, assertionChallenge = challenge, flags = 0x05) {
        const clientData = Buffer.from(JSON.stringify({
            type: 'webauthn.get', challenge: assertionChallenge, origin: assertionOrigin, crossOrigin: false,
        }));
        const authenticatorData = Buffer.concat([rpHash, Buffer.from([flags, 0, 0, 0, 1])]);
        return {
            id, rawId: id, type: 'public-key', clientExtensionResults: {},
            response: {
                clientDataJSON: clientData.toString('base64url'),
                authenticatorData: authenticatorData.toString('base64url'),
                signature: sign('sha256', Buffer.concat([authenticatorData, sha256(clientData)]), privateKey).toString('base64url'),
            },
        };
    }

    await expect(passkeys.verify(assertion('https://other.example.test'))).resolves.toBe(false);
    await expect(passkeys.verify(assertion(origin.origin, 'wrong-challenge'))).resolves.toBe(false);
    await expect(passkeys.verify(assertion(origin.origin, challenge, 0x01))).resolves.toBe(false);
    expect(writes).not.toHaveBeenCalled();
    await expect(passkeys.verify(assertion())).resolves.toBe(true);
    expect(writes).toHaveBeenCalledExactlyOnceWith({
        p_user_id: session.userId, p_session_id: session.sessionId, p_origin: origin.origin,
        p_challenge: challenge, p_credential_id: id, p_public_key: '', p_expected_counter: '0', p_counter: '1',
    });
});

it('enrolls a credential with device verification and forwards only its public key', async () => {
    const { publicKey } = credentialKeyPair();
    const credential = Buffer.from('synthetic credential');
    const id = credential.toString('base64url');
    const challenge = Buffer.alloc(32, 3).toString('base64url');
    const writes = vi.fn();
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        if (url.endsWith('passkey_state')) return Response.json({ credential: null, challenge, unlocked: false });
        writes(JSON.parse(String(init?.body)));
        return Response.json(true);
    });
    const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge, origin: origin.origin })).toString('base64url');
    const metadata = Buffer.alloc(22);
    metadata.writeUInt16BE(credential.length, 20);
    const authData = Buffer.concat([
        rpHash, Buffer.from([0x45]), metadata.subarray(0, 4), metadata.subarray(4),
        credential, publicKey,
    ]);
    const attestationObject = Buffer.from(isoCBOR.encode(new Map<string, string | Uint8Array | Map<string, never>>([
        ['fmt', 'none'], ['authData', authData], ['attStmt', new Map<string, never>()],
    ]))).toString('base64url');
    await expect(portalPasskeys(config, session).verify({
        id, rawId: id, type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON, attestationObject },
    })).resolves.toBe(true);
    expect(writes).toHaveBeenCalledExactlyOnceWith({
        p_user_id: session.userId, p_session_id: session.sessionId, p_origin: origin.origin,
        p_challenge: challenge, p_credential_id: id, p_public_key: publicKey.toString('base64url'),
        p_expected_counter: '0', p_counter: '0',
    });
});
