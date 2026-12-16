# Shared workspace integration — read-only preparation (not active)

The approved Android UI/APK remains unchanged. This draft contains only a fixture-tested adapter for the verified web response contract; it is not a working sync build.

## Backend inspection

The two Hostinger apps are separate Laravel projects. Inspected current source without editing files, querying production customer records, modifying databases, issuing OTPs or deleting anything.

- Web origin: https://app.makroomotors.com
- Web route `GET /api/workspace` returns authenticated user, permissions, records, available stock, and catalog. The server scopes records to the account (admin sees all, entry users see their own).
- The web stock list is filtered server-side by unset `delivery_challan_id`; approving a challan consumes stock within a database transaction. RC linkage requires an approved Delivery Challan with matching chassis and owner mobile. PDI requires a real stock chassis.
- Web writes: `POST /api/forms`, `PUT /api/forms/{id}` (returned records only), along with existing OTP and approval endpoints. Submissions require a server-verified, expiring draft bound to the account, kind, recipient roles and mobile numbers; never skip this verification or send a fabricated verification flag.
- Android's legacy API uses a distinct form layout and legacy account/OTP flow. User ID alone is not proof of an authenticated web account. Simply replacing URLs is incorrect.

The adapter in `src/utils/sharedWorkspace.js` enforces this verified response shape, excludes unapproved challans from RC selection, rejects unavailable chassis, rejects malformed and legacy payloads, and requires an auth-capable transport supplied by the subsequent integration. It does not touch the existing OTP functions or access the real site.

## Next implementation decision

Recommended: use existing Web App account authentication and its current OTP and approval flow for these three Android modules, with one authoritative backend. Maintain original Android OTP implementation and all unrelated modules as backup. Alternatively, retaining the original active native OTP flow requires a securely authenticated server-to-server bridge, account mapping, verification evidence bound to a draft with expiry and replay prevention, and staging integration tests. Never trust a client-supplied user ID or verified flag.

Verify two-way creation, status refresh, full field/photos roundtrip, stock races, returned edits, approved challan link, permissions, session expiry, and approved PDF on staging with synthetic records. Do not deploy or merge while those tests are pending. Do not delete or migrate existing records.
