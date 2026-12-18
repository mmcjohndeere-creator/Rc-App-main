# Makroo Motors private iOS app
Based on the verified Android employee-login build. The existing web workspace is the source of truth for forms, stock, approval, login and OTP. No server migrations or legacy-panel changes are part of this branch.

## Initial build
GitHub Actions builds an unsigned Release simulator app on macOS. It is not an IPA and cannot be installed on an iPhone. For a local Xcode build, run npm install, generate the icon as in the workflow, then pod install inside ios and open RCApp.xcworkspace. The bundle identifier proposed for private distribution is com.makroomotors.employee; confirm availability when registering it.

## Device distribution (1–10 iPhones)
Register a company-owned Apple Developer Program membership, with an organization account where eligible. No public App Store listing is needed. For Ad Hoc distribution, register authorized iPhone UDIDs under that membership and export a signed IPA using an Apple Distribution certificate and Ad Hoc provisioning profile. Keep signing keys/passwords in restricted CI secrets, never source control. TestFlight is optional for beta testing; each build expires after 90 days. A private Custom App through Apple Business is the long-term alternative for centrally managed distribution.

## Acceptance checklist on an authorized iPhone
- Fresh launch, employee username/mobile/email + existing OTP; incorrect password; separate legacy login; logout and session isolation.
- RC, Delivery Challan, PDI and Stock selection, approvals, two-way sync with the web and profit visibility.
- QR/barcode or printed serial number: capture a photo, run on-device Vision recognition, validate/fill via the original workspace scanner script. Confirm chassis/engine selections never bypass current approved/eligible records.
- Hydraulic-oil and other photo inputs via the iOS WebKit file picker.
- Existing form and approval PDFs via iOS share sheet (Save to Files); approved stock workbook export via allowlisted endpoints.
- Network failure, invalid TLS, unauthorized origin, large/corrupt PDFs, cancelled scanner, permissions denied, lost network and unsaved draft confirmation.
- No real production submissions for testing without an authorized test account and test records.

No signing, App Store submission, Apple account creation or production hosting change is performed by the simulator workflow.
