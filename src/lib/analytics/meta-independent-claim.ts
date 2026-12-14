import { subscribeMetaConsent } from "./meta-consent";
import { META_ATTEMPT_HEADER, META_PATH_HEADER } from "./meta-lead-grant";

const checks = [250, 750, 1750, 3750, 7750];

// Each check is a read-and-consume attempt. Only an explicit "pending" permits
// another check. A dropped reply might already have consumed the authorization.
export function beginIndependentClaim(
    path: string,
    grants: Record<string, string>,
    eligible: () => boolean,
    dispatch: (permission: { eventId?: string; pixelId?: string }) => void,
) {
    try {
        if (!eligible()) return;
        const attempt = crypto.randomUUID();
        const start = Date.now();
        const controller = new AbortController();
        let timer: number;
        let index = 0;
        const current = () => !controller.signal.aborted && Date.now() - start < 11_000 && eligible();
        const revoke = () => { if (!current()) stop(); };
        const unsubscribe = subscribeMetaConsent(revoke);
        const deadline = window.setTimeout(stop, 11_000);
        window.addEventListener("pagehide", stop, { once: true });
        window.addEventListener("popstate", stop);

        function stop() {
            if (controller.signal.aborted) return;
            controller.abort();
            window.clearTimeout(timer);
            window.clearTimeout(deadline);
            unsubscribe();
            window.removeEventListener("pagehide", stop);
            window.removeEventListener("popstate", stop);
        }

        async function check() {
            try {
                if (!current()) return stop();
                const response = await fetch("/api/analytics/meta/lead/claim", {
                    method: "POST", mode: "same-origin", redirect: "error", cache: "no-store",
                    headers: { "Content-Type": "application/json", ...grants },
                    body: JSON.stringify({ attempt, path }),
                    signal: controller.signal,
                });
                if (!current() || response.redirected) return stop();
                if (response.status === 202 && ++index < checks.length) {
                    timer = window.setTimeout(check, Math.max(0, start + checks[index] - Date.now()));
                    return;
                }
                if (response.status === 200) {
                    const permission = await response.json();
                    if (current() && permission && Object.keys(permission).length === 1 &&
                        (typeof permission.eventId === "string" || typeof permission.pixelId === "string")) {
                        dispatch(permission);
                    }
                }
            } catch { /* Never retry an ambiguous outcome or affect delivery. */ }
            stop();
        }

        timer = window.setTimeout(check, checks[0]);
        return {
            headers: { [META_ATTEMPT_HEADER]: attempt, [META_PATH_HEADER]: path },
            observeStatus(status: number) {
                // Local validation, rate-limit and conflict responses are terminal.
                // A downstream outage, however, does not invalidate first acceptance.
                if (status >= 400 && status < 500) stop();
            },
        };
    } catch { /* Measurement is optional even when browser APIs are unavailable. */ }
}
