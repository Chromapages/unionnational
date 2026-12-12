# Utah service areas

[Specification and eight work items](https://github.com/Chromapages/unionnational/issues/65)

## Private review

Use the UNT public project and dataset configuration. From an isolated checkout in PowerShell, start a loopback-only preview.

```powershell
$env:UNT_AREA_PREVIEW = '1'
npm.cmd run dev:webpack -- --hostname 127.0.0.1 --port 3165
```

- [Salt Lake County](http://127.0.0.1:3165/en/tax-services-salt-lake-county)
- [Spanish layout sample](http://127.0.0.1:3165/es/servicios-de-impuestos-salt-lake-county)
- [English directory](http://127.0.0.1:3165/en/areas-we-serve)
- [Spanish directory](http://127.0.0.1:3165/es/areas-de-servicio)

The local examples in `src/data/areaDrafts.ts` are unapproved. The extra Spanish county sample is for layout review only. Neither Spanish county is in the launch list. With a server-side Sanity token configured, valid CMS drafts take precedence over samples for the same area and language. Keep the development server private. Reload to see changes if live updates are unavailable. Stop the preview and remove the session flag before reviewing normal published behavior.

## Editorial workflow

1. In Sanity, open Areas We Serve. Create one document per language. Use the same stable key across translations and a different localized URL segment for each. Use nearby area keys, never private links.
2. Review the exact wording with Jason. Confirm the services, local guidance, official resources, single Orem office, booking offer and translation. Confirm that the nearby links make sense for that wave. Approval is an editor's attestation, not identity verification. Record it only after Jason approves the version. An edit invalidates the approval.
3. Start with Salt Lake County. Then review Utah and Davis counties, the two English city waves, three Spanish cities, Highland and Alpine together, then Provo. Hold any page lacking useful original content.
4. Require Eric's separate release authorization. Do not use a production publish to test the workflow. Verify the signed Sanity webhook covers serviceArea publish, change and withdrawal. Without an event, cached pages and the sitemap may lag.

## Each release

- [ ] Confirm the exact documents, approvals, source checks and preview URLs for this wave.
- [ ] Check both languages at phone and desktop sizes, zoom, contrast, keyboard and focus, reduced motion and tap targets. Watch a new visitor explain the offer and locate the next step.
- [ ] Complete the booking journey with success and failure states in a safe test environment. Never submit a live inquiry as a check.
- [ ] Check published and missing translations, direct URLs, unique metadata, Orem business details, directory, nearby links, footer and sitemap. Check existing site routes too.
- [ ] After authorization and release, verify the live links and prepare the list for Jason. Submit the sitemap only with permission and confirmed access.
- [ ] If a page fails, withdraw that document, verify the old route is unavailable, confirm link and sitemap removal, and check neighboring pages.

## Reporting and map decision

The pilot is unpublished, so there is no performance baseline for these URLs. The current account could not access the domain or HTTPS URL property in Search Console. Use unknown for missing measurements.

Compare the first 28 complete days after release with the next 28. Use the same date boundaries and one row per page and language. Keep only aggregate counts from authorized reports.

| URL | Language | Period | Search impressions | Search clicks | Consented booking starts | Verified bookings |
| --- | --- | --- | --- | --- | --- | --- |
| /en/tax-services-salt-lake-county | en | Pending | Unknown | Unknown | Unknown | Unknown |

A booking link click alone cannot confirm a start or a completed booking. Leave attribution unknown where existing reports cannot establish it. Do not add tracking. During pilot review, ask where an appointment would take place and which communities are served. Keep the text directory unless users confuse service areas with office locations. If that happens, review a lightweight map with one Orem pin and an equivalent text list before adding any provider.
