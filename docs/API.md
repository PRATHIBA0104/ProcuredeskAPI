# API reference

Base URL `http://localhost:5000/api/v1`. JSON in, JSON out. Protected routes need `Authorization: Bearer <token>`.
Success bodies contain `"success": true`. Errors are `{ "success": false, "message": "...", "errors": [{ "field", "message" }] }` (`errors` only for validation failures).

Status codes: 400 validation, 401 not signed in / bad token, 403 role not allowed, 404 not found (also for another organization's record), 409 conflict (duplicate or rule violation), 429 rate limit, 500 server fault.

Roles: **admin**, **manager**, **analyst**, **viewer**. "Write" = admin, manager, analyst. "Manage" = admin, manager.

## Auth

| Method | Path | Access | Body / notes |
|---|---|---|---|
| POST | `/auth/register` | public | `organizationName, name, email, password` -> 201 `{ token, user, organization }`. Creates the organization and its admin. |
| POST | `/auth/login` | public | `email, password` -> `{ token, user, organization }` |
| GET | `/auth/me` | any | `{ user, organization }` |
| PATCH | `/auth/me` | any | `{ name }` |
| POST | `/auth/change-password` | any | `{ currentPassword, newPassword }` |

## Vendors

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/vendors` | any | Query: `page, limit (<=100), search, category, status, sort` (`name, -name, createdAt, -createdAt, category, status`). Returns `{ data, pagination }`; each vendor has `activeContracts` and `activeAnnualValue`. |
| POST | `/vendors` | write | `name` required; `category, status (active|prospect), website, contacts[<=10], notes`. 409 if the name exists in your organization. |
| GET | `/vendors/:id` | any | `{ vendor, contracts[] }` |
| PATCH | `/vendors/:id` | write | Any of the create fields. |
| POST | `/vendors/:id/deactivate` | manage | 409 while the vendor has contracts in force. |
| POST | `/vendors/:id/activate` | manage | Only for inactive vendors. |

## Contracts

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/contracts` | any | Query: `page, limit, search (title, number, vendor name), status (draft|active|expiring|expired|terminated), vendorId, pricingModel, endingWithin (days), sort`. Each item has computed `effectiveStatus, daysToExpiry, noticeDeadline, daysToNoticeDeadline, nextRenewalDate`. |
| POST | `/contracts` | write | `vendorId, title, startDate, endDate, totalValue` required; optional `contractNumber, status (draft|active), renewalDate, noticePeriodDays, autoRenew, annualValue, pricingModel, paymentTerms, notes`. |
| GET | `/contracts/:id` | any | Contract with `vendor` and `documents[]`. |
| PATCH | `/contracts/:id` | write | Same fields except `vendorId` and `status`. 409 when terminated. |
| POST | `/contracts/:id/status` | manage | `{ status: "active" | "terminated" }`. Allowed: draft -> active, draft/active -> terminated. |
| POST | `/contracts/:id/documents` | write | `multipart/form-data`, field `file` (PDF, DOC, DOCX, 10 MB, max 20 per contract). |
| GET | `/contracts/:id/documents/:docId` | any | Downloads the file (attachment). |
| DELETE | `/contracts/:id/documents/:docId` | manage | |

Rules: end date after start date; renewal date within the term; contract number unique per organization; no contracts for inactive vendors.
`active` filter = in force (includes `expiring`); `expiring` = in force and ending within 90 days.

## Dashboard

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/dashboard/summary` | any | `kpis { activeVendors, totalVendors, activeContracts, expiringContracts, annualCommitment, noticeAlerts }`, `statusCounts`, `spendByCategory[]`, `upcomingRenewals[]` (next 8, soonest first), `recentActivity[]` (last 8). Scoped to the caller's organization. |

## Team (admin only)

| Method | Path | Notes |
|---|---|---|
| GET | `/users` | `{ users[] }` of your organization |
| POST | `/users` | `name, email, role, password` -> 201. 409 if the email exists |
| PATCH | `/users/:id` | `name, role, isActive`. You cannot change your own role or deactivate yourself (400) |
| POST | `/users/:id/reset-password` | `{ newPassword }` set by the admin |

## Negotiations

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/negotiations` | any | Query `page, limit, status, search`. Items carry `vendor`, `offerCount`, `savings` |
| POST | `/negotiations` | write | `vendorId, title` required; `contractId, baselineValue, targetValue, benchmarkValue, notes`. Baseline defaults to the contract's annual value |
| GET / PATCH | `/negotiations/:id` | any / write | Detail includes `offers[]`, `savings { potential, proposed, realised, percent }` |
| POST | `/negotiations/:id/offers` | write | `{ party: "us"|"vendor", amount, note? }`. Only while in progress |
| POST | `/negotiations/:id/status` | write (approve/reject: manage) | `{ status, finalValue?, note? }`. draft -> in_progress -> agreed (needs `finalValue`) -> approved / rejected; rejected can reopen |

## Procurement

| Method | Path | Access | Notes |
|---|---|---|---|
| GET / POST | `/procurement` | any / write | Create: `title, estimatedCost` required; `category, description, neededBy` |
| GET / PATCH | `/procurement/:id` | any / write | Detail has `quotes[]`, `comparison` (ranked rows with lowest / fastest / within-budget) and `purchaseOrder`. Edit only while draft or rejected |
| POST | `/procurement/:id/quotes` | write | `vendorId, amount, deliveryDays?, validUntil?, notes?`. One quote per vendor |
| DELETE | `/procurement/:id/quotes/:quoteId` | write | |
| POST | `/procurement/:id/status` | write (approve/reject: manage) | `{ status, note? }`. Submitting needs at least one quote |
| POST | `/procurement/:id/select-quote` | write | `{ quoteId }`, once approved |
| POST | `/procurement/:id/order` | write | Creates the purchase order (needs a chosen quote) |
| GET | `/procurement/orders` | any | Purchase orders, paged |
| POST | `/procurement/orders/:id/receive` | write | `{ invoiceNumber?, invoiceAmount? }` closes the request |

## Analytics

| Method | Path | Notes |
|---|---|---|
| GET | `/analytics/spend?year=` | `months[12], totals, previousYear, comparison, byVendor, byContract, byCategory` |
| GET | `/analytics/optimization` | `opportunities[], estimatedSaving, comparison[], savings, realisedItems[], assumptions` |
| GET | `/analytics/reports/:type?format=json|csv&year=` | type is `vendors, contracts, renewals, negotiations, spend, savings`. CSV is a download |

## Notifications

| Method | Path | Notes |
|---|---|---|
| GET | `/notifications` | `{ items[], unreadCount }`. Contract alerts are refreshed first (at most every 5 minutes) |
| GET | `/notifications/unread-count` | |
| POST | `/notifications/read-all`, `/notifications/:id/read` | Marks read for the caller only |

The dashboard summary also returns `savings { potential, proposed, realised }` and `negotiationsInProgress { count, awaitingApproval, items[] }`.

## Health

`GET /health` -> `{ success: true, status: "ok" }`

## Website content (CMS) — `/api/v1/cms`

Site content is global (one public website), not per organization.

**Public (no sign-in)**
* `GET /cms/public/pages/:key` where key is `home`, `about`, `contact`, `footer`, `privacy` or `terms`. Saved content is merged over built-in starter wording.
* `GET /cms/public/{services,posts,clients,testimonials,faqs,jobs}` — published items only, paginated `{ data, pagination }`. Posts appear only when `publishedAt` is not in the future; jobs disappear after `closingDate`.
* `GET /cms/public/{services,posts}/:slug`, `GET /cms/public/jobs/:id`
* `POST /cms/public/enquiries` — contact form. `POST /cms/public/jobs/:id/apply` — multipart, optional `file` (PDF/DOC/DOCX, 5 MB) and/or `resumeLink`. Both have a stricter rate limit (10 per 15 minutes), a hidden `website` honeypot field, and the same person cannot apply to the same job twice (409).
* `GET /cms/public/media/:id` — an uploaded picture.

**Admin (sign in + admin/manager role + email listed in `SITE_EDITOR_EMAILS`)**
* `GET /cms/admin/overview`, `POST /cms/admin/starter`
* `GET|PUT /cms/admin/pages/:key`
* `GET|POST /cms/admin/:collection`, `GET|PATCH|DELETE /cms/admin/:collection/:id` for `services, posts, jobs, clients, testimonials, faqs`
* `GET /cms/admin/enquiries`, `PATCH|DELETE /cms/admin/enquiries/:id`
* `GET /cms/admin/applications`, `PATCH|DELETE /cms/admin/applications/:id`, `GET /cms/admin/applications/:id/resume`
* `GET|POST /cms/admin/media` (field `file`, PNG/JPEG/GIF/WebP up to 2 MB, checked by content), `DELETE /cms/admin/media/:id`

Auth responses include `canEditSite`. Links must be http(s) or an uploaded-picture path; `javascript:` and `data:` links are rejected. Text is stored as plain text and shown as text, never as HTML.

## Analytics, feedback and monitoring (also under `/api/v1/cms`)

**Public**
* `POST /cms/public/track` — `{ type: pageview|signup|enquiry|application, visitorId, path, referrer?, utmSource? }`. Answers 204. Bots and uptime monitors are ignored. Stores a random visitor id, the page path and the source only: no IP address, no user agent.
* `POST /cms/public/feedback` — `{ rating 1-5, comment?, email?, page? }` (same honeypot and rate limit as the other forms).
* `POST /cms/public/client-errors` — `{ message, path? }`, a browser error report (20 per 15 minutes per address).
* `GET /health` (always 200 while the server runs) and `GET /health/ready` (503 when the database is unreachable): for uptime monitors.

**Admin (site editors only)**
* `GET /cms/admin/analytics?days=30` — totals, day-by-day table, top pages, sources, visit-to-sign-up conversion, recent errors and server status. New organizations, enquiries and applications are counted from the real records.
* `GET /cms/admin/feedback`, `PATCH|DELETE /cms/admin/feedback/:id`.

Server errors (HTTP 500) are saved automatically with the route and message only (no stack, no request body). Events are deleted after 400 days and error logs after 30 days.
