# Database design (MongoDB)

Every business document carries `organizationId`; every query filters on it. That is the tenancy boundary.

| Collection | Fields | Indexes |
|---|---|---|
| `organizations` | `name`, `poSeq` (counter for purchase order numbers), timestamps | |
| `users` | `organizationId`, `name`, `email` (lower-cased), `passwordHash` (never selected by default), `role` (admin/manager/analyst/viewer), `isActive`, `lastLoginAt` | `email` unique; `organizationId` |
| `vendors` | `organizationId`, `name`, `nameKey` (lower-cased copy, hidden from API), `category`, `status` (active/inactive/prospect), `website`, `contacts[]` (name, email, phone, role, isPrimary; max 10), `notes`, `createdBy`, `deactivatedAt` | unique `(organizationId, nameKey)`; `(organizationId, status, category)` |
| `contracts` | `organizationId`, `vendorId`, `title`, `contractNumber`, `status` (draft/active/terminated/expired), `startDate`, `endDate`, `renewalDate`, `noticePeriodDays`, `autoRenew`, `totalValue`, `annualValue`, `annualValueDerived`, `currency` (INR), `pricingModel`, `paymentTerms`, `notes`, `documents[]` (originalName, storedName, mimeType, size, uploadedBy, uploadedAt), `terminatedAt`, `createdBy` | `(organizationId, vendorId, status)`; `(organizationId, endDate)`; **partial unique** `(organizationId, contractNumber)` where `contractNumber` is a string |
| `negotiations` | `organizationId`, `vendorId`, `contractId`, `title`, `status` (draft/in_progress/agreed/approved/rejected/cancelled), `baselineValue`, `targetValue`, `benchmarkValue`, `finalValue`, `offers[]` (party us/vendor, amount, note, createdByName), `decision` (outcome, by, at, note), `notes` | `(organizationId, status, createdAt desc)`; `(organizationId, vendorId)` |
| `procurementrequests` | `organizationId`, `title`, `description`, `category`, `estimatedCost`, `neededBy`, `status` (draft/submitted/approved/rejected/ordered/closed/cancelled), `quotes[]` (vendorId, amount, deliveryDays, validUntil, notes), `selectedQuoteId`, `decision`, `requestedBy` | `(organizationId, status, createdAt desc)` |
| `purchaseorders` | `organizationId`, `poNumber` (PO-0001..., per organization), `requestId`, `vendorId`, `title`, `amount`, `status` (ordered/received), `orderedAt`, `receivedAt`, `invoiceNumber`, `invoiceAmount` | unique `(organizationId, poNumber)`; unique `(organizationId, requestId)` (one order per request) |
| `notifications` | `organizationId`, `type`, `severity`, `title`, `message`, `link`, `dedupeKey`, `readBy[]` (user ids) | unique `(organizationId, dedupeKey)`; `(organizationId, createdAt desc)` |
| `activitylogs` | `organizationId`, `userId`, `userName`, `action`, `entityType`, `entityId`, `summary`, `createdAt` | `(organizationId, createdAt desc)` |

Design decisions

* **Computed, not stored:** `expiring`, and "expired by date", are derived from `endDate` on every read so they can never go stale. Only decisions (draft, active, terminated) are stored.
* **Notice deadline** = `endDate - noticePeriodDays`, computed on read.
* **Annual value** is derived from total value and term unless the user types one (`annualValueDerived` tracks which).
* **Vendors are deactivated, never deleted**, so contract history keeps its reference.
* **Why a partial index** for `contractNumber`: a sparse compound index would still index contracts with no number as `null` and reject the second one. A partial index only covers real numbers.
* `storedName` of a document (its location on disk) is never exposed through the API.

Relationships: organization 1-n users, vendors, contracts, activity; vendor 1-n contracts; contract 1-n documents (embedded).

Release 2 decisions

* **Savings are computed, not stored.** Potential = current - target; proposed = current - (agreed value, or the lowest vendor offer); realised = the same but only after a manager approves.
* **One purchase-order counter per organization** (`poSeq`, incremented atomically), so numbers never repeat or collide.
* **Notifications are per organization, read state per user** (`readBy`), and a `dedupeKey` stops the same alert being created twice.
* Quotes and offers are embedded arrays: they never exist without their parent and are always read with it.

## Website content (CMS) collections

`sitepages` (one document per page key, `data` holds the fields), `services`, `posts`, `jobs`, `applications` (resume bytes stored in the document, not returned by default), `clients`, `testimonials`, `faqs`, `enquiries`, `media` (picture bytes). None has an `organizationId`: the public website is one site. Pictures and resumes live in MongoDB because Render's disk is wiped on every deploy.
