# STC Kuwait bilingual local clone

Run `npm install`, then `npm run dev`. Open <http://127.0.0.1:3400/en> or <http://127.0.0.1:3400/ar>.
On Windows, `Start Local Preview.cmd` starts the development preview.

English and Arabic homepages use their captured desktop and mobile layouts. React components implement language switching, navigation menus, search over included pages, the hero carousel, device category tabs and voucher filters. Shared fonts and images are local. Captured copy is a snapshot, not a live availability or pricing service.

`data/routes.json` lists the included routes. Links beyond those routes open the official STC website. Account actions, payments and purchases display a local demonstration message and do not submit data to STC.

Scope excludes individual `/en/news/*`, `/ar/news/*`, `/en/disclosure/*` and `/ar/disclosure/*` detail pages. Newsroom and disclosure listing pages remain in scope. The capture preparation script enforces these exclusions. `node scripts/inventory.mjs` generates `reference/route-inventory.json` with captured, pending and excluded routes; pending routes are not represented as completed clones.

## Validation

`npm test` verifies bilingual route pairing, page sections, local assets and removal of production scripts. `npm run build` creates a production build. Browser comparison and interaction checks are recorded under `reference/` when browser control is available.

## Plan catalogue

Open <http://127.0.0.1:3400/plan-catalogue.html> for the separate searchable English/Arabic source catalogue. CSV, full JSON, and page-level information are downloadable there. This catalogue is a content collection for completing the clone; its coverage does not mean those source pages have all been visually cloned.

`data/catalogue/plans.json` retains the published IDs, prices, validity, benefits, terms, activation information, complete source fields, and page references. `pages.json` retains page-level conditions and product information. `coverage.json` and `report.json` distinguish saved sources, browser captures, public product-data reads, unavailable pages, and pending checks. Device rental is kept separate from the base-plan fee. Source representations and device variants can produce multiple records for one commercial plan; the record count is not a unique-plan count.

The saved data is a snapshot. No purchase, subscription, line reservation, identity verification, or payment is submitted. Browser session credentials are kept inside the source browser and are not included in the catalogue.

Rebuild from saved captures with `npm run catalogue:build`; verify extraction with `npm run catalogue:test`. The HTML card extraction uses `scripts/collect-plan-html.mjs` followed by `scripts/extract-plan-html.py`. Browser capture scripts remain private under `reference/`.

## Structure

- `app/components/Site.js`: shared navigation, homepage sections and interactions.
- `app/local.css`: local interaction and responsive adjustments.
- `data/`: sanitized page content and bilingual navigation.
- `public/`: local styles, fonts and media.
- `reference/`: private source captures and browser probe scripts; excluded from Git.

This clone is for local learning/study purposes. Original design, copy, imagery and fonts belong to STC and their respective owners. Do not redistribute licensed fonts or imagery without the necessary rights.
