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

## Approved pilot implementation

The user approved using the Web App's existing verification and approvals. The active Android routes for RC, Challan, PDI and Form Status now use a dedicated Android WebView activity with the already authenticated web application embedded. Native dashboard, other management modules and original login remain. There are no backend modifications, API credentials in the APK, new OTP implementations, database migrations, or live test writes. The Android activity uses the web app's own session/CSRF protection, stock selection, forms, approval, photos, status and PDFs. Legacy create/detail source remains in Git, but active route registrations point to the shared workspace.

The embedded web account may require sign-in using its existing verification flow. This is separate from the original Android account. Sign out of the web account independently, or Android logout clears the embedded browser session locally. Opening a module loads a fresh snapshot from the web app. A refresh button and a safe foreground refresh are provided; unsaved drafts are not silently refreshed. A separate web browser will show changes after its own refresh. No arbitrary network destinations are permitted in the embedded workspace. PDF and Excel exports use Android's explicit Save As picker; camera or existing photo selection is supported.

Validation: source/fixture tests cover authenticated module selection, origin guard, hidden stock management navigation, draft safety, legacy route aliases, permissions/static security settings, and the verified shared stock/challan response contract. Run GitHub Actions to compile and produce a test APK. Before releasing, test on a real Android device with an authorized Web App account: login/session expiry, available chassis, pending/approval/RC linking, PDI checklist and photos, cross-platform reload, returned edit, PDF and Excel exports. Staging/synthetic data should be used for writes; do not send live test OTPs or create real stock/customer records. The integration has not been verified by live device submissions.
