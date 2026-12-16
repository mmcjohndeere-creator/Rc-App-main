# Delivery Challan parity (draft — not ready for production)

Android's current main branch already calls the module **Delivery Challan** in the dashboard, form and form-status list. RC Delivery is a separate RC/number plate handover module and is unaffected by this change.

This draft adds the web Delivery Challan's delivery date, driver fields, registration number, customer/branch district, PIN and state, and trolley/implement (rotavator/cultivator/both) choices to the Android create and view/edit forms. The existing accessories, terms, approval/status, signatures and OTP handling are retained. Customer Delivery and Branch Delivery display labels retain the legacy API values Self Pickup and Branch. Check those business mappings before rollout.

## Release blockers

- The existing Android form APIs use the separate legacy Android backend. The new multipart keys in `src/utils/deliveryChallanParity.js` are proposed contract mappings, not verified server-supported fields. Confirm the get/save/update endpoints preserve and return these keys, and update the backend/PDF if necessary. The web app uses a different interface. Do not release or merge before this is verified in a test environment.
- Confirm exact required/optional fields with the authoritative form schema. The draft validates supplied values and dependent implement fields but allows blanks for compatibility with historical records.
- The web app selects available chassis from stock and auto-fills model, engine and manufacturing date; the Android source inspected uses aggregate model stock APIs and manual chassis/scanner fields. A verified inventory-by-chassis contract is needed for equivalent behavior.
- The web rotavator catalog supports shared additions. The draft supports the known model choices and custom entry but does not persist a shared catalog.
- Confirm server approval/status and PDF output include the added fields. No production test records were submitted, and neither OTP/auth nor live web files were modified.
