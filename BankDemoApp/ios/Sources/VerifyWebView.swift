import SwiftUI
import WebKit

// Hosts the FrankieOne hosted IDV flow (Daon capture) inside the app, the way a
// Backbase native app would. Calls onFinished when OneSDK shows its result screen.
struct VerifyWebView: UIViewRepresentable {
    let url: URL
    let onFinished: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onFinished: onFinished) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        // OneSDK logs telemetry events to the console; forward the ones that mean "done".
        // Keep this cheap: Daon logs large arrays on every camera frame, and serialising them
        // all (as an earlier version did) used enough memory for iOS to kill the web process.
        // Only strings and OneSDK event names are looked at; nothing is JSON.stringified.
        let bridge = """
        (function() {
          const post = (m) => { try { window.webkit.messageHandlers.onesdk.postMessage(m); } catch (e) {} };
          const eventName = (a) => (a && typeof a === 'object' && !Array.isArray(a))
            ? (a.payload && a.payload.eventName) || a.eventName || a.message || '' : '';
          ['log', 'warn', 'error'].forEach(level => {
            const original = console[level];
            console[level] = function() {
              try {
                for (const a of arguments) {
                  const s = typeof a === 'string' ? a : eventName(a);
                  if (!s) continue;
                  // Done, or processing failed (the app carries on either way) — hand back straight away.
                  if (s === 'FORM:RESULT:LOADED' || /^Failed (initiating|retrieving) IDV/.test(s)) post('result');
                  if (level !== 'log' || /^(IDV:|FORM:|Vendor|Loading|Retrieving|Failed)/.test(s)) {
                    post('log ' + level + ': ' + String(s).slice(0, 200));
                  }
                }
              } catch (e) {}
              original.apply(console, arguments);
            };
          });
          window.addEventListener('error', e => post('log pageerror: ' + e.message + ' @ ' + e.filename + ':' + e.lineno));
        })();
        """
        config.userContentController.addUserScript(
            WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        config.userContentController.add(context.coordinator, name: "onesdk")

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = context.coordinator
        webView.navigationDelegate = context.coordinator
        print("[BankDemo] loading \(url.absoluteString)")
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
        let onFinished: () -> Void
        private var finished = false
        init(onFinished: @escaping () -> Void) { self.onFinished = onFinished }

        // The demo server uses a self-signed certificate; trust it for that host only.
        func webView(_ webView: WKWebView, didReceive challenge: URLAuthenticationChallenge,
                     completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
            if challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
               challenge.protectionSpace.host == DemoAPI.serverHost,
               let trust = challenge.protectionSpace.serverTrust {
                completionHandler(.useCredential, URLCredential(trust: trust))
            } else {
                completionHandler(.performDefaultHandling, nil)
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            print("[BankDemo] loaded \(webView.url?.absoluteString ?? "?")")
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            print("[BankDemo] load failed: \(error.localizedDescription)")
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            print("[BankDemo] load failed: \(error.localizedDescription)")
        }

        // iOS can kill the page under memory pressure; reload so the customer isn't left on a blank screen.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            print("[BankDemo] web content process terminated, reloading")
            webView.reload()
        }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            if let text = message.body as? String, text.hasPrefix("log ") { print("[BankDemo] js \(text.dropFirst(4))") }
            guard message.body as? String == "result", !finished else { return }
            finished = true
            // Let the customer see OneSDK's closing screen for a moment, then hand back to the app.
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self.onFinished() }
        }

        func webView(_ webView: WKWebView,
                     requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                     initiatedByFrame frame: WKFrameInfo,
                     type: WKMediaCaptureType,
                     decisionHandler: @escaping (WKPermissionDecision) -> Void) {
            print("[BankDemo] camera requested by \(origin.host) -> granted")
            decisionHandler(.grant)
        }

        func webView(_ webView: WKWebView,
                     createWebViewWith configuration: WKWebViewConfiguration,
                     for navigationAction: WKNavigationAction,
                     windowFeatures: WKWindowFeatures) -> WKWebView? {
            webView.load(navigationAction.request)
            return nil
        }
    }
}
