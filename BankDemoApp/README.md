# Bank Demo App

A native iPhone banking app for demos: welcome → sign-up form → "confirm it's you" →
FrankieOne hosted IDV (Daon capture) inside a WebView → result screen, with a hidden
"Behind the scenes" sheet showing the FrankieOne workflow outcome and risk factors.

It shows the pattern a Backbase-style native app would use: the app captures applicant
details, the bank's backend creates the FrankieOne entity, and identity capture runs in a
WebView with no vendor SDK in the app.

## Run it

1. Start the backend on the Mac (credentials come from `~/.config/frankieone/uat-accounts.env`):
   ```bash
   node server/server.mjs
   ```
   It prints the URL the iPhone should use, e.g. `http://192.168.0.162:4580`.
   Options: `DEMO_ACCOUNT=sales-demo-v2`, `FLOW=idv`, `PORT=4580`.
2. iPhone and Mac on the same Wi-Fi. In the app, tap the gear on the welcome screen,
   paste the server URL, and tap **Test connection**.
3. Build and install (needs Xcode + XcodeGen):
   ```bash
   cd ios && xcodegen generate
   xcodebuild -project BankDemo.xcodeproj -scheme BankDemo -destination 'id=<device-udid>' \
     -derivedDataPath build -allowProvisioningUpdates build
   xcrun devicectl device install app --device <device-udid> build/Build/Products/Debug-iphoneos/BankDemo.app
   ```

## Re-skin for a prospect

`ios/Skins/Skin.json` is the made-up default bank. For a prospect, create
`ios/Skins/Skin.local.json` with the same fields (name, colours, product name, optional
`logoImage` file in the same folder), then rebuild. `Skin.local.json` and logo images are
gitignored: this repo is public, so real-bank branding stays on your Mac.

## What looks like the bank, and what doesn't

- Native screens: fully skinned.
- FrankieOne hosted screens (welcome/consent/result inside the WebView): FrankieOne styling
  unless the flow's branding is configured through the CSM.
- Daon capture screens: Daon's theme. Colours, fonts, icons and instruction images can be set
  through support, not self-serve.

## Known UAT behaviour

- The Daon sandbox returns canned OCR data (name "Diane Passall", DOB 1990-01-01), so
  the KYC step usually fails NOT_FOUND and the app shows the "we're on it" screen.
  IDV factors (document, face match, OCR, liveness) still come back CLEAR.
