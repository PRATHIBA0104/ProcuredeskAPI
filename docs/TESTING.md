# Testing

## What was run, and where

| Check | Result | Run by / where |
|---|---|---|
| Backend integration tests: auth (13), vendors (33), contracts (39) against real MongoDB 7.0 | All passed | Developer's machine (`npm test`) |
| Backend integration tests: dashboard (5) against real MongoDB | All passed | Developer's machine (`npm test`) |
| Backend database-free tests (validation, auth failures, route order, upload rules, contract date logic, dashboard numbers): 122 | All passed | Development sandbox (`npm run test:unit`) |
| Frontend `next build`, ESLint, TypeScript | Clean | Development sandbox |
| Browser tests of every screen (Playwright, 15 for sign-in/profile/shell + 43 for dashboard, vendors, contracts, documents, roles) | 58 of 58 passed | Development sandbox, against a **mock API** that copies the real response shapes |
| `npm run seed` | Ran successfully | Developer's machine |

Note: the development sandbox has no MongoDB, so database-backed tests and the seed script were run by the developer on a real MongoDB 7.0. The browser tests ran against a stand-in API, so the manual checklist below is the final proof that the real frontend and real backend agree.

## Release 2 (negotiation, procurement, spend, savings, reports, notifications, team)

| Check | Result | Where |
|---|---|---|
| Whole backend suite (312 tests: the original ones plus new tests for users, negotiations, notifications, procurement, analytics and the pure calculation modules) | 307 passed, 5 failed | Development sandbox on FerretDB 1.24 (a MongoDB-compatible server) |
| `next build`, ESLint, `tsc --noEmit` | Clean | Development sandbox |
| Browser run of the new screens against the **real backend** (negotiation flow, procurement flow through to a received purchase order, spend, savings ideas, CSV download, notifications, team, viewer restrictions, no horizontal scroll at phone width, no console errors) | 33 of 34 passed on the first run; the one failure was a real layout bug on the dashboard at phone width, fixed and re-checked | Development sandbox |

The 5 failures are old vendor/contract tests (case-insensitive sort, a `$lookup`/aggregation count, a partial unique index, and one document-delete test) that rely on MongoDB features FerretDB does not have. They passed on the developer's MongoDB 7.0 before this release. **Please run `npm test` on your own MongoDB to confirm the full suite is green**: that has not been done for release 2. In the browser run, two small sandbox shims stood in for missing FerretDB features (collation and `$ifNull`); they live outside the project.

## Database-free unit tests (122)

* HTTP basics, security headers, 404, malformed JSON.
* Vendor validation, including "no defaults in PATCH schemas".
* Contract date logic: effective status, notice deadline, annual value derivation, status filters, transitions.
* Route order: a viewer gets 403 before validation; upload type checks (PDF/DOC/DOCX by real file content).
* Dashboard numbers: in force vs draft/terminated/expired, 90-day expiry, notice alerts, spend by category, cap of 8 renewals, floating-point sums, activity shows only safe fields.

## Integration tests (need MongoDB)

Tenant isolation (read, edit, deactivate, list, search, create with a foreign id), RBAC per role, validation errors, duplicate names/numbers, deactivate guard, contract lifecycle, document upload/download/delete including wrong types and oversize, and the dashboard (empty organization, real numbers, isolation, viewer access).

## Manual acceptance checklist (about 10 minutes, with `npm run seed` data)

1. Sign in as `admin@demo.procuredesk.in`. Dashboard shows 6 active vendors, 6 contracts in force, 3 contracts expiring, a renewals table with amber/red notice deadlines.
2. Vendors: search `sales`; filter category *Software*; sort; open *Salesforce*; see two contracts.
3. Try **Deactivate** on *Salesforce*: refused with a message. Deactivate *Infosys Consulting* (no contracts): works; **Reactivate** it.
4. Add a vendor with a bad website: field error. Add with a name that already exists: "already exists".
5. Add a contract with end date before start: field error. Create a valid draft; **Activate**; upload a PDF; download it; remove it; **Terminate**; confirm **Edit** disappears.
6. Contracts list: filter *Expiring in 90 days*; search by a vendor name.
7. Sign out; sign in as `viewer@demo.procuredesk.in`: no Add/Edit/Deactivate/Upload buttons; open `/vendors/new`: told the role is read-only.
8. Register a second organization; confirm it sees none of the first organization's data.
9. Narrow the window to a phone width: menu opens as a drawer, tables scroll inside their card.

## Manual checklist for release 2 (with `npm run seed` data)

1. Sign in as `manager@demo.procuredesk.in`. Dashboard shows savings potential, proposed and realised, and two negotiations in progress.
2. Negotiations: open *CRM renewal 2027*, record an offer, see proposed saving change. Open *Slack renewal* (awaiting approval) and **Approve** it as a manager.
3. Sign in as `analyst@`: the Approve button is not offered on an agreed negotiation.
4. Procurement: open *30 developer laptops* (awaiting approval), approve, choose a quote, **Create purchase order**, then **Mark as received** with an invoice number. Check the Purchase orders tab.
5. Spend analysis: the chart, the tables and the note on how spend is measured.
6. Savings ideas: opportunities labelled as estimates; original vs proposed table.
7. Reports: preview each of the six, download a CSV, open it in Excel.
8. Notifications: the bell count, **Mark all as read**.
9. Sign in as `admin@`: Team page. Add a user, change a role, deactivate, set a password. A viewer sees no Team link.

## Website content (CMS)

* `backend/tests/unit/cms-routes-nodb.test.js` (30 tests, database stubbed): public pages and defaults, published-only filtering, 401/403 for people who are not site editors (including an admin whose email is not listed, and a viewer), validation (a `javascript:` link is rejected), enquiry honeypot, application rules (fake PDF, wrong extension, duplicate, closed job), picture upload checks and response headers.
* All unit tests together: 12 suites, 193 tests passing.
* The frontend passes `tsc`, `eslint` and `next build`, and a browser run against a fake API showed the home page headline from CMS, the services page, the Website menu, saving a page, and the add-service form.
* **Not verified:** the new CMS code paths against a real MongoDB (the sandbox could not run one). Run `npm test` in `backend` on your machine, then do the manual check below.

Manual check: set `SITE_EDITOR_EMAILS` to your admin email, sign in, open Website, load starter content, edit the Home headline, add a testimonial, upload a picture, add a job, apply to it from `/careers` in a private window, and confirm the application and resume appear under Website, Applications.

## Analytics, feedback and error reports

`backend/tests/unit/analytics-nodb.test.js` (database stubbed): tracking stores the right source (referrer, utm_source, direct), ignores bots, rejects bad input; feedback validation and honeypot; browser error reports; the admin report and feedback routes refuse non-editors. A browser run against a fake API confirmed that a page view is sent on the public site and not on signed-in screens, the Feedback button posts, a browser error is reported, and the Reports and Feedback screens show their data. Not verified: the report aggregations against a real MongoDB, and Google Analytics itself (it needs your measurement ID and internet access).

## Backup and recovery

`backend/tests/unit/backup.test.js` (5 tests, an in-memory stand-in for MongoDB): the backup writes one file per collection with a manifest, a restore brings back ids, dates and file bytes exactly, it refuses to overwrite existing data without `--replace` and changes nothing, `--replace` overwrites, and a missing or damaged backup is rejected before anything is written. Not verified: running the scripts against a real Atlas database.

## Responsiveness and speed checks

Run against a production build (`npx next build` then `npx next start`) with a headless browser and a mocked API.

**Responsiveness** – 13 public pages and the admin Website screens opened at 375 px (phone), 768 px (tablet) and 1280 px (desktop). Result: no page scrolls sideways at any width. Small tap targets found in the footer links, the home onboarding link and the Website overview "Edit"/"Manage" links were given more padding.

**Speed** – home, services, contact and login pages on an emulated slow-4G phone (150 ms latency, 1.6 Mbit/s, CPU 4x slower). Result: first and largest paint about 0.55 to 0.6 s, layout shift 0, about 10 to 13 requests and about 0.5 MB per page, page load event about 1.2 s.

These numbers come from a local build, not the live Vercel site. For the live site, run Google PageSpeed Insights (pagespeed.web.dev) on https://procuredesk-lyart.vercel.app and keep the report as evidence.

## Full test run on MongoDB Atlas

The whole suite (`npm test` in `backend`) was run against a cloud MongoDB Atlas database, using a separate test database so real data is never touched:

- Result: 25 test files passed, 364 tests passed, 0 failed (about 9.5 minutes, because every test talks to Atlas over the internet).
- How to repeat it: set `TEST_MONGODB_URI` to an Atlas address whose database name contains `test` (for example `.../pdtest`), then run `npm test`. Each Jest worker uses its own copy (`pdtest_w1`, ...). The test database can be deleted in Atlas afterwards.
- The test helper cleans the test database by dropping its collections one by one and rebuilding the indexes, so it also works for an Atlas user that has the `readWrite` role only (no permission to drop a whole database).
- The tests use public DNS servers (as `npm run backup` does) because some networks refuse the SRV lookup that `mongodb+srv://` needs (`querySrv ECONNREFUSED`). Set `BACKUP_DNS=system` to keep the computer's own DNS.
