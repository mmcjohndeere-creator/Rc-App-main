# Web-only Android redesign (draft)

Backup of the prior tested APK source: backup/before-web-only-redesign-2026-12-16 at 3c51789a38917be5efe8871224776c682afa5af1. Original production/main branch and previous test build are preserved.

Scope: RC Delivery, Delivery Challan, PDI Inspection, their detail and list screens, Dashboard and Android navigation. Stock Management is no longer offered in Dashboard or registered in the Android navigator (20 routes removed); the stock source and backend data are retained for recovery. Payment Management, Old Tractor Management, account/authentication, website and hosting are unmodified.

- RC: remove agriculture certificate, customer affidavit, payment status and non-issued reason inputs; remove duplicate customer photo. Keep delivered-customer link, entry/date/tractor/finance, RC and plate issued yes/no with date, PVC/photo fields, responsible person and original consent/OTP workflow.
- Delivery Challan: remove old separate tractor name, tyre/FIP/battery make, payment/exchange/additional sections. Retain matching delivery/registered customer/branch/tractor/finance/driver/trolley/implement/accessory data. The existing branch customer-handover decision is retained specifically because legacy verification depends on it.
- PDI: remove duplicate legacy yes/no inspections, unrelated dealer and customer fields, battery make/date, starter/FIP/alternator serials, old hypothecation and duplicate customer photo. Keep web checklist, tyre/battery serials, 11 inspection photos, findings/corrective action, delivery mode/person/contact and existing signatures/OTP. Customer Delivery uses the explicitly entered customer mobile for the existing OTP input; Branch Delivery retains an explicit customer OTP contact where required.
- Dashboard and requested screens: modern green/neutral theme, grouped navigation, clearer headings and selectors.

Hidden legacy fields are deliberately omitted from create/edit payloads instead of fabricating paid/approved/pass values. No backend contract changes or live data writes were made. Existing backend may require obsolete fields or use different keys; verify with an authorized staging API before deploying or submitting real records. Staff and stock chassis catalogs are not confirmed; existing approved-challan and manual scanner/model fields retained. Existing send/verify OTP function bodies are unchanged. Source-level and pure-logic tests supplement the APK build; actual device, data persistence and PDF verification remain required.

Do not merge or deploy without user approval after staging testing.
