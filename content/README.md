# Personal sections

- `travel.json` contains the 16 countries provided in the travel image, with Antigua and Barbuda excluded. Coordinates identify countries, not cities visited.
- `media.json` contains 46 unique items from the shared Google Doc. The reading log’s two repeated titles appear once. Notes retain uncertain titles, series volumes, and partial reading.
- `media-library.txt` is an editable text copy of the reorganized Google Doc.
- `world-paths.html` contains public-domain Natural Earth 1:110m country boundaries, rounded to one decimal place. Source: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson. Terms: https://www.naturalearthdata.com/about/terms-of-use/.

The Google Doc is the editable source for future content changes. Website updates are applied on request, without an automatic connection to the document.

## Updating the website

Add media items to `media.json` with a unique, stable `id`, `title`, `kind`, `status`, and optional `creator` and `note`. Keep existing IDs so shared item links continue working. The current format filters are Books, Essays & stories, Podcasts & newsletters, and Shows. The current statuses are Reading, Read, Up next, Following, and On my list.

Add travel entries with a unique country code, name, flag, region, longitude, and latitude. Keep the region vocabulary consistent with the region filters in `scripts/personal-sections.mjs`. Country names also remain visible when JavaScript is unavailable.

Run `npm run build` and preview `dist/`. The build injects complete static HTML into the homepage. `personal.js` adds interaction and uses no external requests. `styles.css` holds the styling. Compact mode links use `#travel` and `#media`.

## Integration

The sections are in `index.html`. Their generated markup comes from `scripts/personal-sections.mjs`, called by `scripts/build.mjs`. A separate website can reuse the generated travel and media sections from `dist/index.html`, the personal section styles at the end of `styles.css`, and `personal.js`.
