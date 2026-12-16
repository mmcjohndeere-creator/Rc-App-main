# Draft: three Android web-form option updates

Source: read-only inspection of the user's authorized app.makroomotors.com web app. Android changes only; no hosting, web backend, authentication, or OTP endpoint/handler changes. Do not merge before integration testing.

## RC Delivery
Add approved Delivery Challan picker using the app's existing list/detail routes; copy and lock linked customer/tractor identity, add manufacture month, delivery date and responsible-person photo. Existing RC and number plate issuance options, legacy validations and photo/signature/OTP behavior remain. Employee selection supports signed-in employee and Other.

## Delivery Challan
Keep Android's existing screen name (Delivery Challan) and endpoint enum values. Display Customer Delivery and Branch Delivery, registered customer details, entry employee, delivery date, district/PIN/state, driver, registration, vehicle hypothecation (Yes/No plus JKB/JDF/Other), trolley and implements, rotavator models and cultivator confirmation. Retain existing accessory persistence keys and legacy payment/exchange/verification requirements.

## PDI Inspection
Add All Pass (explicit confirmation) and Selection Mode; 25 inspection choices and remarks, engine hours, 11 inspection photo slots, findings and corrective action, and delivery-status-dependent name/mobile inputs. Retain original technical inputs, serials, signatures, and verification behavior.

## Release blockers
Only the Android source and existing endpoint calls were reviewed. The web app was inspected read-only. New payload field names are provisional and must be verified against the Android API for create, update, read and PDF. No actual records were submitted. Shared staff, live chassis inventory and dynamic rotavator catalog endpoints are not verified: signed-in employee/Other, existing manual chassis entry/scanning, and predefined rotavator choices/custom entry are present instead. Legacy required fields were intentionally retained rather than silently removed or synthesized. Approved challan filtering depends on the existing list/detail response status and field names. Device-level QA and APK build are pending. Test both modes, existing OTP workflow, and create/edit/detail persistence with a verified staging API before merging. No live website or hosting changes.
