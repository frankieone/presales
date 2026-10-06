import SwiftUI

// Paste a FrankieOne hosted URL, open it in a WKWebView, and watch the log.
// The URL is pasted at runtime so no API keys ever live in the app.
struct ContentView: View {
    @State private var urlText = ""
    @State private var activeURL: URL?
    @StateObject private var log = EventLog()

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                TextField("Paste hosted URL", text: $urlText)
                    .textFieldStyle(.roundedBorder)
                    .autocorrectionDisabled()
                    .textInputAutocapitalization(.never)
                    .keyboardType(.URL)
                HStack {
                    Button("Paste") {
                        urlText = UIPasteboard.general.string ?? ""
                    }
                    .buttonStyle(.bordered)
                    Button("Open in WebView") {
                        log.clear()
                        activeURL = URL(string: urlText.trimmingCharacters(in: .whitespacesAndNewlines))
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(URL(string: urlText) == nil)
                }
                LogView(log: log)
            }
            .padding()
            .navigationTitle("WebView Tester")
            .fullScreenCover(item: $activeURL) { url in
                NavigationStack {
                    HostedWebView(url: url, log: log)
                        .ignoresSafeArea(edges: .bottom)
                        .toolbar {
                            ToolbarItem(placement: .cancellationAction) {
                                Button("Close") { activeURL = nil }
                            }
                        }
                        .navigationBarTitleDisplayMode(.inline)
                }
            }
        }
    }
}

extension URL: @retroactive Identifiable {
    public var id: String { absoluteString }
}

struct LogView: View {
    @ObservedObject var log: EventLog

    var body: some View {
        VStack(alignment: .leading) {
            HStack {
                Text("Log").font(.headline)
                Spacer()
                Button("Copy") {
                    UIPasteboard.general.string = log.entries.joined(separator: "\n")
                }
            }
            ScrollView {
                Text(log.entries.joined(separator: "\n"))
                    .font(.system(.caption2, design: .monospaced))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .textSelection(.enabled)
            }
            .background(Color(.secondarySystemBackground))
        }
    }
}
