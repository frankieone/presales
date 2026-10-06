import Foundation

// Talks to BankDemoApp/server on the Mac. The app never holds FrankieOne credentials.
struct Applicant: Encodable {
    var givenName = ""
    var middleName = ""
    var familyName = ""
    var dateOfBirth = ""          // YYYY-MM-DD
    var mobile = ""
    var email = ""
    var unitNumber = ""
    var streetNumber = ""
    var streetName = ""
    var streetType = "Street"
    var locality = ""
    var subdivision = "NSW"
    var postalCode = ""

    // Presenter shortcut so demos don't start with a minute of typing.
    static let demo = Applicant(
        givenName: "Sarah", middleName: "Jane", familyName: "Mitchell",
        dateOfBirth: "1988-04-12",
        mobile: "+61412345678", email: "sarah.mitchell@example.com",
        unitNumber: "", streetNumber: "42", streetName: "Harbour", streetType: "Street",
        locality: "Sydney", subdivision: "NSW", postalCode: "2000")
}

struct VerificationResult: Decodable {
    struct Name: Decodable { var displayName: String? }
    struct Factor: Decodable, Hashable { var description: String?; var value: String?; var score: Double? }
    struct Issue: Decodable, Hashable { var category: String?; var issue: String?; var severity: String? }

    var done: Bool
    var name: Name?
    var workflow: String?
    var status: String?
    var riskLevel: String?
    var riskScore: Double?
    var stepsPassed: [String]?
    var stepsFailed: [String]?
    var issues: [Issue]?
    var factors: [Factor]?
    var simulated: Bool?

    // Demo fallback when no real result arrives in time: the customer screens carry on,
    // and Behind the scenes stays empty rather than showing invented FrankieOne values.
    static let simulatedApproval = VerificationResult(
        done: true, name: nil, workflow: nil, status: nil, riskLevel: nil, riskScore: nil,
        stepsPassed: [], stepsFailed: [], issues: [], factors: [], simulated: true)

    var approved: Bool {
        simulated == true || ["PASS", "CLEAR", "PASS_MANUAL"].contains((status ?? "").uppercased()) || idvClear
    }

    // UAT's Daon sandbox swaps in canned document data, so KYC usually fails there.
    // For the demo, treat "every IDV check came back CLEAR" as approved; the
    // Behind the scenes sheet still shows the real workflow outcome.
    // OCR Comparison is skipped: the sandbox's canned OCR data never matches the applicant.
    var idvClear: Bool {
        let idv = (factors ?? []).filter {
            let d = $0.description ?? ""
            return d.hasPrefix("IDV") && !d.contains("OCR Comparison")
        }
        return !idv.isEmpty && idv.allSatisfy { ($0.value ?? "").uppercased() == "CLEAR" }
    }
}

enum DemoAPIError: LocalizedError {
    case server(String)
    var errorDescription: String? {
        if case .server(let message) = self { return message }
        return nil
    }
}

struct DemoAPI {
    static var baseURL: String {
        UserDefaults.standard.string(forKey: "serverURL") ?? Skin.current.serverURL
    }

    // "hosted" (default): FrankieOne hosted link in the WebView — proven end to end.
    // "embedded": embedded OneSDK page served from the Mac. On V2 UAT its IDV processing
    // call currently returns 404 ("Failed initiating IDV processing"), so it's opt-in.
    // "bankPicker": the bank's own document screen, then the embedded split flow with
    // `documents` set, against a camera-only bypass OCR process definition (Westpac pattern).
    static var captureMode: String {
        UserDefaults.standard.string(forKey: "captureMode") ?? "hosted"
    }

    // The embedded page is served over HTTPS on the next port up (camera needs a secure context).
    static func embedURL(entityId: String, document: String?, country: String?) -> URL? {
        guard var c = URLComponents(string: baseURL) else { return nil }
        c.scheme = "https"
        c.port = (c.port ?? 4580) + 1
        c.path = "/embed"
        var items: [URLQueryItem] = [.init(name: "entity", value: entityId)]
        if let document { items.append(.init(name: "doc", value: document)) }
        if let country { items.append(.init(name: "country", value: country)) }
        c.queryItems = items
        return c.url
    }

    static var serverHost: String? { URLComponents(string: baseURL)?.host }

    static func health() async throws -> String {
        let json: [String: AnyDecodable] = try await request("GET", "/api/health")
        return "account \(json["account"]?.text ?? "?"), flow \(json["flow"]?.text ?? "?")"
    }

    static func createApplicant(_ applicant: Applicant) async throws -> String {
        let json: [String: AnyDecodable] = try await request("POST", "/api/applicants", body: applicant)
        guard let id = json["entityId"]?.text else { throw DemoAPIError.server("No entity ID returned") }
        return id
    }

    static func verifyLink(entityId: String) async throws -> URL {
        let json: [String: AnyDecodable] = try await request("POST", "/api/applicants/\(entityId)/verify-link")
        guard let text = json["url"]?.text, let url = URL(string: text) else {
            throw DemoAPIError.server("No verification link returned")
        }
        return url
    }

    static func result(entityId: String) async throws -> VerificationResult {
        try await request("GET", "/api/applicants/\(entityId)/result")
    }

    private static func request<T: Decodable>(_ method: String, _ path: String,
                                              body: (some Encodable)? = Optional<Applicant>.none) async throws -> T {
        guard let url = URL(string: baseURL + path) else { throw DemoAPIError.server("Bad server URL: \(baseURL)") }
        var req = URLRequest(url: url, timeoutInterval: 20)
        req.httpMethod = method
        if let body {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONEncoder().encode(body)
        }
        let (data, response) = try await URLSession.shared.data(for: req)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            let message = (try? JSONDecoder().decode([String: AnyDecodable].self, from: data))?["error"]?.text
            throw DemoAPIError.server("Server returned \(status): \(message ?? "unknown error")")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }
}

// Just enough to read loose JSON fields.
struct AnyDecodable: Decodable {
    let text: String?
    init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if let s = try? c.decode(String.self) { text = s }
        else if let b = try? c.decode(Bool.self) { text = String(b) }
        else if let d = try? c.decode(Double.self) { text = String(d) }
        else { text = nil }
    }
}
