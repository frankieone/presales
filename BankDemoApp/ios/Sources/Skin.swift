import SwiftUI

// The bank's look. Skins/Skin.json is the made-up default bank.
// For a prospect, drop Skins/Skin.local.json (and a logo PNG) next to it: it wins,
// and both are gitignored so real-bank branding never reaches the public repo.
struct Skin: Decodable {
    var bankName: String
    var tagline: String
    var primaryHex: String
    var accentHex: String
    var backgroundHex: String
    var logoSymbol: String
    var logoImage: String?
    var productName: String
    var serverURL: String

    var primary: Color { Color(hex: primaryHex) }
    var accent: Color { Color(hex: accentHex) }
    var background: Color { Color(hex: backgroundHex) }

    static let current: Skin = {
        for name in ["Skin.local", "Skin"] {
            if let url = Bundle.main.url(forResource: name, withExtension: "json", subdirectory: "Skins")
                ?? Bundle.main.url(forResource: name, withExtension: "json"),
               let data = try? Data(contentsOf: url),
               let skin = try? JSONDecoder().decode(Skin.self, from: data) {
                return skin
            }
        }
        return Skin(bankName: "Demo Bank", tagline: "", primaryHex: "#0B3D5C", accentHex: "#2BB5A8",
                    backgroundHex: "#F4F7F9", logoSymbol: "building.columns", logoImage: nil,
                    productName: "Everyday Account", serverURL: "http://localhost:4580")
    }()
}

struct BankLogo: View {
    var size: CGFloat = 56
    private let skin = Skin.current

    var body: some View {
        if let file = skin.logoImage,
           let url = Bundle.main.url(forResource: file, withExtension: nil, subdirectory: "Skins")
                ?? Bundle.main.url(forResource: file, withExtension: nil),
           let image = UIImage(contentsOfFile: url.path) {
            Image(uiImage: image).resizable().scaledToFit().frame(height: size)
        } else {
            Image(systemName: skin.logoSymbol)
                .font(.system(size: size * 0.55, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: size, height: size)
                .background(skin.accent, in: RoundedRectangle(cornerRadius: size * 0.28))
        }
    }
}

struct PrimaryButtonStyle: ButtonStyle {
    var enabled = true
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .foregroundStyle(.white)
            .background(Skin.current.primary.opacity(enabled ? (configuration.isPressed ? 0.8 : 1) : 0.4),
                        in: RoundedRectangle(cornerRadius: 14))
    }
}

extension Color {
    init(hex: String) {
        let s = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
        var v: UInt64 = 0
        Scanner(string: s).scanHexInt64(&v)
        self.init(red: Double((v >> 16) & 0xFF) / 255,
                  green: Double((v >> 8) & 0xFF) / 255,
                  blue: Double(v & 0xFF) / 255)
    }
}
