# English and Spanish Apply links

Source review against `cb742c5`. The application link is [Apply now / Solicitar ahora](https://unionnationaltaxsolution.com/application-page). Both languages use this same address without query strings, fragments or a referring page.

| Surface in both languages | Previous destination | Private change |
| --- | --- | --- |
| Header, phone shortcut and navigation drawer | Request a call and Contact use `/contact` | Unchanged. No generic Apply entry in the navigation list. |
| Construction, tax resolution and real estate campaign hero and mobile bar | Generic `/apply`, including localized URLs, or an explicit Apply label without a usable destination | Fixed application link. Other configured links retain their destinations. |
| Same campaigns, no configured action | Mobile Get Started and final strategy call button used missing `/apply` | Fixed application link and matching label. The default hero booking anchor `#cta` is unchanged. |
| Restaurant campaign hero, final and mobile bar | `/{locale}/industries/restaurants#consultation-form` | Unchanged even when the CMS specifies a generic application. |
| Construction and restaurant applications and booking | `/{locale}/{construction or restaurants}/{apply or booking}` | Unchanged. |
| Partner cards on desktop | Apply Now shared the card's `/vsl/construction` or `/vsl/restaurants` link | Separate application link. The title and body retain program navigation. |
| Partner cards on mobile | See if you qualify opens the corresponding program page | Unchanged. |
| Legacy VSLResults component | See More Success Stories used missing `/apply` | Fixed application link and matching label. No current caller found. |

The partner section also had no current page caller in the reviewed source. This inventory describes source behavior, not a count of live buttons.

## Before release

Confirm the destination visually and check whether the external form supports Spanish. Capture phone and desktop screenshots for each language. Check keyboard focus, tap targets, wrapping, contrast, motion preferences and slow loading. Observe a visitor finding the correct application. Confirm that specialty forms, consultation and booking still open as expected. No submissions are authorized. Automated fixtures are included but have not run. Revert the Apply patch independently if routing fails.
