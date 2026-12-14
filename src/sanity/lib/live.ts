// Querying with "sanityFetch" will keep content automatically updated
// Before using it, import and render "<SanityLive />" in your layout, see
// https://github.com/sanity-io/next-sanity#live-content-api for more information.
import { defineLive } from "next-sanity/live";
import { client } from './client'
import type { SanityLocale } from "./client";

const { sanityFetch: fetchLive, SanityLive } = defineLive({
  client,
  serverToken: false,
  browserToken: false,
});

export { SanityLive };

// next-sanity 13 defaults ungenerated GROQ results to unknown. Retain the
// previous fallback only for those queries, preserving inferred result types.
type LiveResult<Q extends string> = Awaited<ReturnType<typeof fetchLive<Q>>>;
type CompatibleResult<Q extends string> = unknown extends LiveResult<Q>["data"]
  ? Omit<LiveResult<Q>, "data"> & { data: any }
  : LiveResult<Q>;

export const sanityFetch = fetchLive as <const Q extends string>(
  options: Parameters<typeof fetchLive<Q>>[0],
) => Promise<CompatibleResult<Q>>;

export function sanityFetchWithLocale(query: string, locale: SanityLocale, params: Record<string, unknown> = {}) {
  return sanityFetch({
    query,
    params: {
      ...params,
      locale,
    },
  });
}
