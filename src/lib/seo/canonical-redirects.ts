import type { NextConfig } from "next";

export const getCanonicalRedirects: NonNullable<NextConfig["redirects"]> = async () => {
  // Next matches `has.value` as a regex, after lowercasing only the direct host.
  const wwwHost = 'www\\.unionnationaltax\\.com';
  const forwardedWwwHost = wwwHost.replace(/[a-z]/g, letter => `[${letter}${letter.toUpperCase()}]`);
  return [
    ...[
      { type: 'host' as const, value: wwwHost },
      // Match only the first host in the forwarded list.
      {
        type: 'header' as const,
        key: 'x-forwarded-host',
        value: `[ \\t]*${forwardedWwwHost}(?::443)?[ \\t]*(?:,.*)?`,
      },
    ].flatMap(condition => [
      // An empty :path* drops the slash from Next's Location header.
      { source: '/', has: [condition], destination: 'https://unionnationaltax.com/', statusCode: 301 },
      { source: '/:path*', has: [condition], destination: 'https://unionnationaltax.com/:path*', statusCode: 301 },
    ]),
    {
      source: '/services/back-taxes-irs-tax-resolution',
      destination: '/back-taxes-irs-tax-resolution',
      permanent: true,
    },
    {
      source: '/en/services/back-taxes-irs-tax-resolution',
      destination: '/en/back-taxes-irs-tax-resolution',
      permanent: true,
    },
    {
      source: '/es/services/back-taxes-irs-tax-resolution',
      destination: '/es/back-taxes-irs-tax-resolution',
      permanent: true,
    },
    {
      source: '/construction',
      destination: '/industries/construction',
      permanent: true,
    },
    {
      source: '/restaurants',
      destination: '/industries/restaurants',
      permanent: true,
    },
    {
      source: '/services/tax-filing-and-preparation-services',
      destination: '/tax-preparation-and-filing',
      permanent: true,
    },
    // Locale-aware redirects
    {
      source: '/en/construction',
      destination: '/en/industries/construction',
      permanent: true,
    },
    {
      source: '/es/construction',
      destination: '/es/industries/construction',
      permanent: true,
    },
    {
      source: '/en/restaurants',
      destination: '/en/industries/restaurants',
      permanent: true,
    },
    {
      source: '/es/restaurants',
      destination: '/es/industries/restaurants',
      permanent: true,
    },
    {
      source: '/en/services/tax-filing-and-preparation-services',
      destination: '/en/tax-preparation-and-filing',
      permanent: true,
    },
    {
      source: '/es/services/tax-filing-and-preparation-services',
      destination: '/es/tax-preparation-and-filing',
      permanent: true,
    },
  ];
};
