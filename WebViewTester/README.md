# WebView Tester

A tiny iOS app that opens a FrankieOne hosted onboarding URL inside a `WKWebView`,
the way a native banking app (for example a Backbase app) would host it.
It answers one question: does hosted capture, including Daon document and selfie
capture, work inside an app WebView on a real iPhone?

The URL is pasted at runtime, so the app holds no API keys.

## What it sets up

- `NSCameraUsageDescription` and `NSMicrophoneUsageDescription`
- `allowsInlineMediaPlayback` so the camera preview stays inline
- Grants `getUserMedia` camera requests from the page (`requestMediaCapturePermissionFor`)
- Keeps popups and `target=_blank` links inside the WebView
- Forwards the page's `console.log/warn/error` and JS errors to an on-screen log (Copy button)
- `isInspectable` so Safari's Web Inspector can attach (Develop menu → your iPhone)

## Build and run on an iPhone

1. Install Xcode from the App Store, open it once, and let it install components.
2. `brew install xcodegen`, then in this folder: `xcodegen generate`
3. Open `WebViewTester.xcodeproj`, select the WebViewTester target → Signing & Capabilities →
   tick "Automatically manage signing" and pick your Apple ID team (a free account works).
4. On the iPhone: Settings → Privacy & Security → Developer Mode → on (restart when asked).
5. Plug the iPhone in, pick it as the run destination, press Run.
6. First launch: Settings → General → VPN & Device Management → trust your developer certificate.
7. Generate a hosted URL, AirDrop or paste it to the phone, tap Paste → Open in WebView.

## What to record

- Did the flow load, and did the camera permission prompt appear?
- Did the document capture and selfie/liveness steps complete?
- Did the flow reach its completion screen, and did the entity get a result in the portal?
- Anything in the log marked `error`, `pageerror` or `Load failed`.
