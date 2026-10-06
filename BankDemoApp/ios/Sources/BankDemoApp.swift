import SwiftUI

@main
struct BankDemoApp: App {
    var body: some Scene {
        WindowGroup {
            OnboardingView()
                .tint(Skin.current.primary)
                // The skin defines one light palette; don't let dark mode put white text on it.
                .preferredColorScheme(.light)
        }
    }
}

enum Step: Hashable {
    case details, consent, verifyIntro, chooseDocument, processing, result, account
}

@MainActor
final class Onboarding: ObservableObject {
    @Published var path: [Step] = []
    @Published var applicant = Applicant()
    @Published var entityId: String?
    @Published var verifyURL: URL?
    @Published var result: VerificationResult?
    @Published var error: String?
    @Published var busy = false

    func submitDetails() async {
        busy = true; error = nil
        defer { busy = false }
        do {
            entityId = try await DemoAPI.createApplicant(applicant)
            path.append(.verifyIntro)
        } catch { self.error = error.localizedDescription }
    }

    func startVerification() async {
        guard let entityId else { return }
        busy = true; error = nil
        defer { busy = false }
        do { verifyURL = try await DemoAPI.verifyLink(entityId: entityId) }
        catch { self.error = error.localizedDescription }
    }

    // No document → Daon shows its own document picker.
    func startEmbedded(document: String? = nil, country: String? = nil) {
        guard let entityId else { return }
        error = nil
        verifyURL = DemoAPI.embedURL(entityId: entityId, document: document, country: country)
        if verifyURL == nil { error = "Check the server URL in settings." }
    }

    func verificationFinished() {
        verifyURL = nil
        path.append(.processing)
    }

    // The workflow runs a few seconds after capture finishes; poll briefly, then move on
    // with a simulated approval so a live demo never stalls here.
    func waitForResult() async {
        if let entityId {
            for _ in 0..<3 {
                if let r = try? await DemoAPI.result(entityId: entityId), r.done {
                    result = r
                    path.append(.result)
                    return
                }
                try? await Task.sleep(nanoseconds: 1_000_000_000)
            }
        }
        result = .simulatedApproval
        path.append(.result)
    }

    func restart() {
        path = []; applicant = Applicant(); entityId = nil; verifyURL = nil; result = nil; error = nil
    }
}
