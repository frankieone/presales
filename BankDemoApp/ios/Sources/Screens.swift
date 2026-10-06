import SwiftUI

private let skin = Skin.current

struct OnboardingView: View {
    @StateObject private var model = Onboarding()
    @State private var showSettings = false

    var body: some View {
        NavigationStack(path: $model.path) {
            WelcomeView(showSettings: $showSettings)
                .navigationDestination(for: Step.self) { step in
                    switch step {
                    case .details: DetailsView()
                    case .consent: ConsentView()
                    case .verifyIntro: VerifyIntroView()
                    case .chooseDocument: ChooseDocumentView()
                    case .processing: ProcessingView()
                    case .result: ResultView()
                    case .account: AccountHomeView()
                    }
                }
        }
        .environmentObject(model)
        .fullScreenCover(item: $model.verifyURL) { url in
            NavigationStack {
                VerifyWebView(url: url) { model.verificationFinished() }
                    .ignoresSafeArea(edges: .bottom)
                    .navigationTitle("Confirm your identity")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Cancel") { model.verifyURL = nil }
                        }
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Done") { model.verificationFinished() }
                        }
                    }
            }
        }
        .sheet(isPresented: $showSettings) { SettingsView() }
    }
}

extension URL: @retroactive Identifiable {
    public var id: String { absoluteString }
}

// MARK: Welcome

struct WelcomeView: View {
    @EnvironmentObject private var model: Onboarding
    @Binding var showSettings: Bool

    var body: some View {
        ZStack {
            LinearGradient(colors: [skin.primary, skin.primary.opacity(0.85)], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    BankLogo(size: 48)
                    Text(skin.bankName).font(.title2.bold()).foregroundStyle(.white)
                    Spacer()
                    Button { showSettings = true } label: {
                        Image(systemName: "gearshape").foregroundStyle(.white.opacity(0.6))
                    }
                }
                Spacer()
                Text("Open a \(skin.productName) in minutes")
                    .font(.largeTitle.bold()).foregroundStyle(.white)
                Text(skin.tagline).font(.title3).foregroundStyle(.white.opacity(0.85))
                Spacer()
                Button("Open an account") { model.path.append(.details) }
                    .buttonStyle(InvertedButtonStyle())
                Button("I already bank with \(skin.bankName)") {}
                    .font(.subheadline).foregroundStyle(.white.opacity(0.8))
                    .frame(maxWidth: .infinity)
            }
            .padding(24)
        }
    }
}

struct InvertedButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .foregroundStyle(skin.primary)
            .background(.white.opacity(configuration.isPressed ? 0.85 : 1), in: RoundedRectangle(cornerRadius: 14))
    }
}

// MARK: Details

struct DetailsView: View {
    @EnvironmentObject private var model: Onboarding
    @State private var dob = Calendar.current.date(byAdding: .year, value: -30, to: .now) ?? .now

    private let states = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"]
    private let streetTypes = ["Street", "Road", "Avenue", "Drive", "Place", "Court", "Lane", "Parade", "Crescent", "Way"]

    private var complete: Bool {
        let a = model.applicant
        return !a.givenName.isEmpty && !a.familyName.isEmpty && !a.streetNumber.isEmpty
            && !a.streetName.isEmpty && !a.locality.isEmpty && a.postalCode.count == 4
    }

    var body: some View {
        Form {
            Section("About you") {
                TextField("First name", text: $model.applicant.givenName).textContentType(.givenName)
                TextField("Middle name (optional)", text: $model.applicant.middleName)
                TextField("Last name", text: $model.applicant.familyName).textContentType(.familyName)
                DatePicker("Date of birth", selection: $dob, in: ...Date.now, displayedComponents: .date)
            }
            Section("Contact") {
                TextField("Mobile", text: $model.applicant.mobile)
                    .keyboardType(.phonePad).textContentType(.telephoneNumber)
                TextField("Email", text: $model.applicant.email)
                    .keyboardType(.emailAddress).textContentType(.emailAddress)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
            }
            Section("Residential address") {
                HStack {
                    TextField("Unit", text: $model.applicant.unitNumber).frame(width: 60)
                    TextField("Street no.", text: $model.applicant.streetNumber).keyboardType(.numbersAndPunctuation)
                }
                TextField("Street name", text: $model.applicant.streetName)
                Picker("Street type", selection: $model.applicant.streetType) {
                    ForEach(streetTypes, id: \.self) { Text($0) }
                }
                TextField("Suburb", text: $model.applicant.locality)
                Picker("State", selection: $model.applicant.subdivision) {
                    ForEach(states, id: \.self) { Text($0) }
                }
                TextField("Postcode", text: $model.applicant.postalCode).keyboardType(.numberPad)
            }
            Section {
                Button("Continue") {
                    model.applicant.dateOfBirth = dob.formatted(.iso8601.year().month().day())
                    if model.applicant.mobile.hasPrefix("04") {
                        model.applicant.mobile = "+61" + model.applicant.mobile.dropFirst()
                    }
                    model.path.append(.consent)
                }
                .buttonStyle(PrimaryButtonStyle(enabled: complete))
                .disabled(!complete)
                .listRowInsets(EdgeInsets())
                .listRowBackground(Color.clear)
            }
        }
        .navigationTitle("Your details")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button("Autofill") {
                    model.applicant = .demo
                    if let date = try? Date(Applicant.demo.dateOfBirth + "T12:00:00Z", strategy: .iso8601) { dob = date }
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(skin.background)
    }
}

// MARK: Consent
// Demo wording only, not legal advice. The applicant is created in FrankieOne
// only after they agree, so no checks run on someone who hasn't consented.

struct ConsentView: View {
    @EnvironmentObject private var model: Onboarding
    @State private var identity = false
    @State private var biometrics = false
    @State private var showPolicy = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("Before we verify you").font(.largeTitle.bold())
                Text("To open your account, the law requires us to confirm who you are. Here's what we'll do and what we need your agreement for.")
                    .foregroundStyle(.secondary)

                ConsentCard(
                    symbol: "checkmark.shield",
                    title: "Checking your identity",
                    detail: "We'll check the details you gave us against government records (including the Document Verification Service), credit reporting bodies and other trusted sources. Credit reporting bodies won't record this as a credit enquiry.",
                    agreed: $identity)

                ConsentCard(
                    symbol: "faceid",
                    title: "Your photo ID and selfie",
                    detail: "We'll collect images of your ID and a short selfie, and compare your face with the photo on your ID to confirm it's you and that you're present. This is sensitive information; we use it only to verify your identity and keep it securely.",
                    agreed: $biometrics)

                Button("Read our Privacy Policy") { showPolicy = true }
                    .font(.subheadline)

                if let error = model.error { Text(error).font(.footnote).foregroundStyle(.red) }

                Button {
                    Task { await model.submitDetails() }
                } label: {
                    if model.busy { ProgressView().tint(.white) } else { Text("I agree, continue") }
                }
                .buttonStyle(PrimaryButtonStyle(enabled: identity && biometrics))
                .disabled(!(identity && biometrics) || model.busy)

                Text("You can withdraw consent at any time, but we won't be able to open your account online without it.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .padding(24)
        }
        .background(skin.background)
        .navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $showPolicy) {
            NavigationStack {
                ScrollView {
                    Text("This is a demo app. In a live app, \(skin.bankName)'s Privacy Policy would explain how personal and sensitive information is collected, used, disclosed and stored, how automated decisions are made, and how to access or correct your information.")
                        .padding(24)
                }
                .navigationTitle("Privacy Policy")
                .navigationBarTitleDisplayMode(.inline)
            }
            .presentationDetents([.medium])
        }
    }
}

struct ConsentCard: View {
    let symbol: String, title: String, detail: String
    @Binding var agreed: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 12) {
                Image(systemName: symbol).font(.title2).foregroundStyle(skin.accent)
                Text(title).font(.headline)
            }
            Text(detail).font(.subheadline).foregroundStyle(.secondary)
            Toggle("I agree", isOn: $agreed).font(.subheadline.weight(.semibold))
        }
        .padding(16)
        .background(.white, in: RoundedRectangle(cornerRadius: 14))
    }
}

// MARK: Verify intro

struct VerifyIntroView: View {
    @EnvironmentObject private var model: Onboarding

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            Text("Let's confirm it's you").font(.largeTitle.bold())
            Text("This takes about a minute. You'll need your driver licence or passport.")
                .foregroundStyle(.secondary)
            VStack(alignment: .leading, spacing: 18) {
                IntroRow(symbol: "person.text.rectangle", title: "Photograph your ID",
                         detail: "Front and back of your licence, or your passport photo page.")
                IntroRow(symbol: "faceid", title: "Take a quick selfie",
                         detail: "We check it's really you and that you're here right now.")
                IntroRow(symbol: "lock.shield", title: "Kept secure",
                         detail: "Your images are used only to verify your identity.")
            }
            Spacer()
            if let error = model.error { Text(error).font(.footnote).foregroundStyle(.red) }
            Button {
                switch DemoAPI.captureMode {
                case "bankPicker": model.path.append(.chooseDocument)
                case "embedded": model.startEmbedded()
                default: Task { await model.startVerification() }
                }
            } label: {
                if model.busy { ProgressView().tint(.white) } else { Text("Start") }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(model.busy)
        }
        .padding(24)
        .background(skin.background)
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct IntroRow: View {
    let symbol: String, title: String, detail: String
    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            Image(systemName: symbol).font(.title2).foregroundStyle(skin.accent).frame(width: 34)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.headline)
                Text(detail).font(.subheadline).foregroundStyle(.secondary)
            }
        }
    }
}

// MARK: Choose document
// The bank's own version of Daon's "Choose your document" screen. The choice is
// passed to the embedded OneSDK OCR component as `documents: [{ type, countries }]`.

struct ChooseDocumentView: View {
    @EnvironmentObject private var model: Onboarding
    @State private var country = "AUS"
    @State private var document = "DRIVERS_LICENCE"

    private let countries: [(code: String, name: String)] = [
        ("AUS", "Australia"), ("NZL", "New Zealand"), ("GBR", "United Kingdom"),
        ("IND", "India"), ("CHN", "China"), ("PHL", "Philippines"), ("USA", "United States")]

    var body: some View {
        VStack(alignment: .leading, spacing: 22) {
            Text("Which ID will you use?").font(.largeTitle.bold())
            VStack(alignment: .leading, spacing: 8) {
                Text("Issuing country").font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
                Picker("Issuing country", selection: $country) {
                    ForEach(countries, id: \.code) { Text($0.name).tag($0.code) }
                }
                .pickerStyle(.menu)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 8).padding(.vertical, 6)
                .background(.white, in: RoundedRectangle(cornerRadius: 12))
            }
            DocumentOption(symbol: "car.fill", title: "Driver licence",
                           detail: "Photo of the front and back", selected: document == "DRIVERS_LICENCE") {
                document = "DRIVERS_LICENCE"
            }
            DocumentOption(symbol: "book.closed.fill", title: "Passport",
                           detail: "Photo of the page with your picture", selected: document == "PASSPORT") {
                document = "PASSPORT"
            }
            Spacer()
            if let error = model.error { Text(error).font(.footnote).foregroundStyle(.red) }
            Button("Continue") { model.startEmbedded(document: document, country: country) }
                .buttonStyle(PrimaryButtonStyle())
        }
        .padding(24)
        .background(skin.background)
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct DocumentOption: View {
    let symbol: String, title: String, detail: String
    let selected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                Image(systemName: symbol).font(.title2).foregroundStyle(skin.accent).frame(width: 36)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.headline).foregroundStyle(.primary)
                    Text(detail).font(.subheadline).foregroundStyle(.secondary)
                }
                Spacer()
                Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                    .font(.title2).foregroundStyle(selected ? skin.primary : .secondary)
            }
            .padding(16)
            .background(.white, in: RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(selected ? skin.primary : .clear, lineWidth: 2))
        }
        .buttonStyle(.plain)
    }
}

// MARK: Processing

struct ProcessingView: View {
    @EnvironmentObject private var model: Onboarding

    var body: some View {
        VStack(spacing: 20) {
            Spacer()
            ProgressView().controlSize(.large).tint(skin.primary)
            Text("Checking your details").font(.title2.bold())
            Text("This usually takes a few seconds.").foregroundStyle(.secondary)
            if let error = model.error {
                Text(error).font(.footnote).foregroundStyle(.red).multilineTextAlignment(.center)
            }
            Spacer()
        }
        .padding(24)
        .frame(maxWidth: .infinity)
        .background(skin.background)
        .navigationBarBackButtonHidden()
        .task { await model.waitForResult() }
    }
}

// MARK: Result

struct ResultView: View {
    @EnvironmentObject private var model: Onboarding
    @State private var showDetail = false

    var body: some View {
        let r = model.result
        let approved = r?.approved ?? false
        VStack(spacing: 20) {
            Spacer()
            Image(systemName: approved ? "checkmark.circle.fill" : "clock.badge.checkmark")
                .font(.system(size: 72))
                .foregroundStyle(approved ? skin.accent : skin.primary)
            Text(approved ? "Welcome to \(skin.bankName)" : "Thanks, we're on it")
                .font(.largeTitle.bold()).multilineTextAlignment(.center)
            Text(approved
                 ? "Your \(skin.productName) is open and ready to use."
                 : "We need a little more time to confirm a few details. We'll let you know within one business day.")
                .multilineTextAlignment(.center).foregroundStyle(.secondary)
            if approved {
                VStack(spacing: 6) {
                    Text("BSB 633-000").font(.headline.monospaced())
                    Text("Account 1234 5678").font(.headline.monospaced())
                }
                .padding().frame(maxWidth: .infinity)
                .background(.white, in: RoundedRectangle(cornerRadius: 14))
            }
            Spacer()
            Button("Behind the scenes") { showDetail = true }
                .font(.footnote).foregroundStyle(.secondary)
            if approved {
                Button("Go to my account") { model.path.append(.account) }.buttonStyle(PrimaryButtonStyle())
            } else {
                Button("Done") { model.restart() }.buttonStyle(PrimaryButtonStyle())
            }
        }
        .padding(24)
        .background(skin.background)
        .navigationBarBackButtonHidden()
        .sheet(isPresented: $showDetail) { ResultDetailView(result: r, entityId: model.entityId) }
    }
}

// MARK: Account home
// A light, static "you're in" screen to end the demo on.

struct AccountHomeView: View {
    @EnvironmentObject private var model: Onboarding

    private var firstName: String {
        model.applicant.givenName.isEmpty ? "there" : model.applicant.givenName
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    BankLogo(size: 36)
                    Text(skin.bankName).font(.headline).foregroundStyle(skin.primary)
                    Spacer()
                    Image(systemName: "bell").foregroundStyle(.secondary)
                }

                VStack(alignment: .leading, spacing: 6) {
                    Text("Hi \(firstName) 👋").font(.largeTitle.bold())
                    Text("Great, you can now access your account.").foregroundStyle(.secondary)
                }

                VStack(alignment: .leading, spacing: 14) {
                    Text(skin.productName).font(.headline).foregroundStyle(.white.opacity(0.9))
                    Text("$0.00").font(.system(size: 38, weight: .bold)).foregroundStyle(.white)
                    Text("Available balance").font(.footnote).foregroundStyle(.white.opacity(0.8))
                    HStack {
                        Text("BSB 633-000").font(.subheadline.monospaced())
                        Spacer()
                        Text("Acc 1234 5678").font(.subheadline.monospaced())
                    }
                    .foregroundStyle(.white.opacity(0.9))
                }
                .padding(20)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(LinearGradient(colors: [skin.primary, skin.accent], startPoint: .topLeading, endPoint: .bottomTrailing),
                            in: RoundedRectangle(cornerRadius: 20))

                Text("Get started").font(.headline)
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                    QuickAction(symbol: "plus.circle.fill", title: "Add money")
                    QuickAction(symbol: "at.circle.fill", title: "Set up PayID")
                    QuickAction(symbol: "wallet.pass.fill", title: "Add to Wallet")
                    QuickAction(symbol: "creditcard.fill", title: "Order a card")
                }

                Button("Sign out") { model.restart() }
                    .font(.subheadline).foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity)
                    .padding(.top, 8)
            }
            .padding(24)
        }
        .background(skin.background)
        .navigationBarBackButtonHidden()
    }
}

struct QuickAction: View {
    let symbol: String, title: String
    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: symbol).font(.title).foregroundStyle(skin.accent)
            Text(title).font(.subheadline.weight(.medium)).foregroundStyle(skin.primary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 18)
        .background(.white, in: RoundedRectangle(cornerRadius: 14))
    }
}

// Presenter view: what FrankieOne returned to the bank.
struct ResultDetailView: View {
    let result: VerificationResult?
    let entityId: String?

    var body: some View {
        NavigationStack {
            List {
                Section("Decision") {
                    LabeledContent("Workflow outcome", value: result?.status ?? "—")
                    LabeledContent("Risk level", value: result?.riskLevel ?? "—")
                    LabeledContent("Risk score", value: result?.riskScore.map { String(Int($0)) } ?? "—")
                    LabeledContent("Workflow", value: result?.workflow ?? "—")
                }
                Section("Steps") {
                    ForEach(result?.stepsPassed ?? [], id: \.self) { Label($0, systemImage: "checkmark.circle").foregroundStyle(.green) }
                    ForEach(result?.stepsFailed ?? [], id: \.self) { Label($0, systemImage: "xmark.circle").foregroundStyle(.red) }
                }
                if let factors = result?.factors, !factors.isEmpty {
                    Section("Risk factors") {
                        ForEach(factors, id: \.self) { f in
                            LabeledContent(f.description ?? "", value: f.value ?? "")
                        }
                    }
                }
                if let issues = result?.issues, !issues.isEmpty {
                    Section("Issues") {
                        ForEach(issues, id: \.self) { i in
                            LabeledContent(i.category ?? "", value: "\(i.issue ?? "") · \(i.severity ?? "")")
                        }
                    }
                }
                if let entityId {
                    Section("FrankieOne entity") { Text(entityId).font(.caption.monospaced()).textSelection(.enabled) }
                }
            }
            .navigationTitle("Behind the scenes")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}

// MARK: Settings

struct SettingsView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var serverURL = DemoAPI.baseURL
    @State private var status = ""
    @AppStorage("captureMode") private var captureMode = "hosted"

    var body: some View {
        NavigationStack {
            Form {
                Section("Demo server") {
                    TextField("http://<mac-ip>:4580", text: $serverURL)
                        .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    Button("Test connection") {
                        UserDefaults.standard.set(serverURL, forKey: "serverURL")
                        status = "Checking…"
                        Task {
                            do { status = "Connected: " + (try await DemoAPI.health()) }
                            catch { status = error.localizedDescription }
                        }
                    }
                    if !status.isEmpty { Text(status).font(.footnote) }
                }
                Section("Identity capture") {
                    Picker("Mode", selection: $captureMode) {
                        Text("Hosted link").tag("hosted")
                        Text("Embedded (Daon picks the document)").tag("embedded")
                        Text("Embedded (bank picks the document)").tag("bankPicker")
                    }
                    .pickerStyle(.inline)
                    .labelsHidden()
                }
                Section("Skin") {
                    LabeledContent("Bank", value: skin.bankName)
                }
            }
            .navigationTitle("Demo settings")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        UserDefaults.standard.set(serverURL, forKey: "serverURL")
                        dismiss()
                    }
                }
            }
        }
    }
}
