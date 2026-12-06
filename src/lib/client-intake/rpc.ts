import 'server-only';

export function portalStorageError() {
    return new Error('Tax portal storage unavailable.');
}

export function intakeRpc(config: { supabaseUrl: string; serviceKey: string }) {
    const endpoint = config.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/rpc/client_intake_';
    const headers = {
        apikey: config.serviceKey,
        Authorization: 'Bearer ' + config.serviceKey,
        'Content-Type': 'application/json',
    };
    return async <T>(operation: string, args: Record<string, string>): Promise<T> => {
        try {
            const response = await fetch(endpoint + operation, {
                method: 'POST', headers, body: JSON.stringify(args), cache: 'no-store', redirect: 'error',
                signal: AbortSignal.timeout(20_000),
            });
            // Access denials are null/false in the RPC contract. HTTP errors are provider failures.
            if (response.ok) return await response.json() as T;
            await response.body?.cancel();
        } catch {
            throw portalStorageError();
        }
        throw portalStorageError();
    };
}
