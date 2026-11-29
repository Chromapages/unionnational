// Querying with "sanityFetch" will keep content automatically updated
// Before using it, import and render "<SanityLive />" in your layout, see
// https://github.com/sanity-io/next-sanity#live-content-api for more information.
import { defineLive } from "next-sanity/live";
import { client } from './client'
import type { SanityLocale } from "./client";

const { sanityFetch: rawSanityFetch, SanityLive } = defineLive({
  client,
  serverToken: false,
  browserToken: false,
});

// Safe wrapper: Sanity is billing-blocked (HTTP 402). Catch errors so
// pages can render with fallback content instead of blocking the build.
export async function sanityFetch(args: Parameters<typeof rawSanityFetch>[0]) {
  try {
    return await rawSanityFetch(args);
  } catch {
    return { data: null };
  }
}

export { SanityLive };

export function sanityFetchWithLocale(query: string, locale: SanityLocale, params: Record<string, unknown> = {}) {
  return sanityFetch({
    query,
    params: {
      ...params,
      locale,
    },
  });
}
