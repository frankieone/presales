import SwiftUI
import WebKit
import AVFoundation

@MainActor
final class EventLog: ObservableObject {
    @Published private(set) var entries: [String] = []

    func add(_ message: String) {
        let time = Date().formatted(date: .omitted, time: .standard)
        entries.append("\(time)  \(message)")
        print("[WebViewTester] \(message)")
    }

    func clear() { entries.removeAll() }
}

// A WKWebView set up the way a native banking app would host a capture flow:
// inline camera, getUserMedia granted, popups kept in the same view,
// and the page's console and errors forwarded to the log.
struct HostedWebView: UIViewRepresentable {
    let url: URL
    let log: EventLog

    func makeCoordinator() -> Coordinator { Coordinator(log: log) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let bridge = """
        (function() {
          const send = (level, args) => {
            try {
              window.webkit.messageHandlers.log.postMessage(level + ': ' +
                Array.from(args).map(a => {
                  try { return typeof a === 'string' ? a : JSON.stringify(a); } catch (e) { return String(a); }
                }).join(' '));
            } catch (e) {}
          };
          ['log', 'warn', 'error'].forEach(level => {
            const original = console[level];
            console[level] = function() { send(level, arguments); original.apply(console, arguments); };
          });
          window.addEventListener('error', e => send('pageerror', [e.message + ' @ ' + e.filename + ':' + e.lineno]));
          window.addEventListener('unhandledrejection', e => send('rejection', [String(e.reason)]));
        })();
        """
        config.userContentController.addUserScript(
            WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        config.userContentController.add(context.coordinator, name: "log")

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        if #available(iOS 16.4, *) { webView.isInspectable = true }

        log.add("Camera permission (app): \(AVCaptureDevice.authorizationStatus(for: .video).label)")
        log.add("Loading \(url.host ?? url.absoluteString)")
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        let log: EventLog
        init(log: EventLog) { self.log = log }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            let text = "\(message.body)"
            Task { @MainActor in log.add("js \(text.prefix(300))") }
        }

        // The page asked for the camera or microphone. A real app would grant
        // this only for its own capture domains; the tester grants everything.
        func webView(_ webView: WKWebView,
                     requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                     initiatedByFrame frame: WKFrameInfo,
                     type: WKMediaCaptureType,
                     decisionHandler: @escaping (WKPermissionDecision) -> Void) {
            Task { @MainActor in log.add("Media capture requested by \(origin.host) (\(type.label)) -> granted") }
            decisionHandler(.grant)
        }

        // Keep window.open and target=_blank links inside the WebView.
        func webView(_ webView: WKWebView,
                     createWebViewWith configuration: WKWebViewConfiguration,
                     for navigationAction: WKNavigationAction,
                     windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url {
                Task { @MainActor in log.add("Popup -> loading in place: \(url.absoluteString.prefix(120))") }
                webView.load(navigationAction.request)
            }
            return nil
        }

        func webView(_ webView: WKWebView,
                     decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if let url = navigationAction.request.url, navigationAction.targetFrame?.isMainFrame ?? true {
                Task { @MainActor in log.add("Navigate \(url.absoluteString.prefix(120))") }
            }
            decisionHandler(.allow)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            Task { @MainActor in log.add("Loaded \(webView.url?.host ?? "?")") }
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            Task { @MainActor in log.add("Load failed: \(error.localizedDescription)") }
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            Task { @MainActor in log.add("Load failed: \(error.localizedDescription)") }
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            Task { @MainActor in log.add("Web content process terminated") }
        }
    }
}

private extension AVAuthorizationStatus {
    var label: String {
        switch self {
        case .authorized: return "authorized"
        case .denied: return "denied"
        case .restricted: return "restricted"
        case .notDetermined: return "not asked yet"
        @unknown default: return "unknown"
        }
    }
}

private extension WKMediaCaptureType {
    var label: String {
        switch self {
        case .camera: return "camera"
        case .microphone: return "microphone"
        case .cameraAndMicrophone: return "camera + microphone"
        @unknown default: return "unknown"
        }
    }
}
