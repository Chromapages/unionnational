import "server-only";

type MetaPageKey = "about" | "team";
export type MetaClientConfig = {
    pixelId: string;
    origin: string;
    approvedPageKeys: MetaPageKey[];
};

export function getMetaClientConfig(env: Record<string, string | undefined> = process.env): MetaClientConfig | null {
    if (env.META_TRACKING_ENABLED !== "true" || env.META_PRIVACY_APPROVED !== "true" ||
        env.META_PROVIDER_SETTINGS_CONFIRMED !== "true") return null;

    const pixelId = env.META_PIXEL_ID;
    const origin = env.META_APPROVED_ORIGIN;
    const approvedPageKeys = env.META_APPROVED_PAGE_KEYS?.split(",").map(key => key.trim());
    if (!pixelId || /\D/.test(pixelId) || !origin || !approvedPageKeys?.every(key => key === "about" || key === "team")) return null;

    try {
        const url = new URL(origin);
        const loopbackFixture = (env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
            url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
        if (origin !== url.origin || (url.protocol !== "https:" && !loopbackFixture)) return null;
    } catch {
        return null;
    }

    return { pixelId, origin, approvedPageKeys };
}
