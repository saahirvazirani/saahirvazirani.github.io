# Privacy, Security, and Accessibility Audit

Reviewed December 5, 2026. This is a scoped implementation audit, not legal advice.

## Data flows

- GitHub Pages serves the static site and may receive normal web-server request data.
- The site has no analytics, cookies, forms, advertising, session storage, or
  browser-side RSS requests. Local storage holds only the visitor's explicit
  light/dark theme preference under the key `saahir-theme`.
- Substack RSS is fetched only in the GitHub Actions publishing workflow. The validated
  snapshot is built into static pages, so visitors do not contact Substack merely by
  reading the site.
- External destinations are contacted only when a visitor follows a link. Imported
  Substack articles may include HTTPS images supplied by the feed; loading those images
  can disclose normal request metadata to the image host.

## Applied controls

- Self-hosted Manrope removes the prior need for a third-party font request.
- Bricolage Grotesque is also self-hosted with its Open Font License.
- The optional helper uses local spring motion and a pointer-transparent canvas.
  It sends no pointer or keyboard data, pauses in hidden tabs, and stays still under
  reduced motion. Escape and a persistent send-home control remove it.
- A 44-pixel helper hit target supports mouse/touch dragging and keyboard arrows.
  Only that small target accepts pointer input; the canvas remains transparent to
  page interactions. Notes dismiss automatically and do not overlay the reading column.
- A restrictive Content Security Policy blocks inline scripts, frames, plugins,
  forms, and browser network requests. Images are limited to local files, data URLs,
  and HTTPS sources needed for imported articles.
- Referrers use `strict-origin-when-cross-origin`; new-tab links use
  `noopener noreferrer`; authored and imported publication URLs must use HTTPS.
- RSS XML has a size cap, rejects DTD/entity declarations, and is parsed and sanitized
  with locked dependencies. Scripts, event handlers, forms, unsafe URLs, and arbitrary
  styling are removed.
- Feed failures retain the last validated snapshot. Entries are deduplicated by their
  canonical Substack URL, and excerpt-only updates cannot erase a saved full body.

## Accessibility and interaction

- Content is readable without JavaScript. The interface uses no continuous
  animation; smooth scrolling is disabled when reduced motion is requested.
- Pages provide a skip link, semantic headings, visible keyboard focus, 44-pixel
  navigation and disclosure targets, and independent controls for expanding details
  versus opening publications.
- Mobile navigation uses equal-width columns to prevent crowding at narrow widths and
  high zoom. Reading content remains a single column with a controlled line length.
  The theme control is a native button with an accessible action label.

## Platform limits

GitHub Pages does not expose custom response-header configuration. The CSP and referrer
policy therefore use HTML metadata; response-only controls such as HSTS,
`frame-ancestors`, and `X-Content-Type-Options` cannot be set from this repository.
There is no state-changing application surface, authentication, or visitor input to
protect.
