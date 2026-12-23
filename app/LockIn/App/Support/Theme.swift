import SwiftUI

enum ThemeID: String, Codable, CaseIterable, Identifiable { case greek, jungle, beach, monoBlack, monoWhite, sunset, cosmic, sakura
  var id: String { rawValue }
}

struct Theme {
  let name: String
  let emoji: String
  let background: Color
  let card: Color
  let text: Color
  let muted: Color
  let accent: Color
  let accent2: Color
  let scheme: ColorScheme
  let titleFont: Font.Design

  var gradient: LinearGradient { LinearGradient(colors: [accent, accent2], startPoint: .topLeading, endPoint: .bottomTrailing) }

  static let all: [ThemeID: Theme] = [
    .greek: Theme(name: "Greek", emoji: "🏛️", background: Color(hex: 0xF4F8FC), card: .white, text: Color(hex: 0x13294B), muted: Color(hex: 0x5B7290),
                  accent: Color(hex: 0x4B9CD3), accent2: Color(hex: 0xC9A227), scheme: .light, titleFont: .serif),
    .jungle: Theme(name: "Jungle", emoji: "🌿", background: Color(hex: 0x0F2417), card: Color(hex: 0x173522), text: Color(hex: 0xEAF7E6), muted: Color(hex: 0x9CC3A0),
                   accent: Color(hex: 0x3DDC84), accent2: Color(hex: 0xF5C542), scheme: .dark, titleFont: .rounded),
    .beach: Theme(name: "Beach", emoji: "🏖️", background: Color(hex: 0xFFF8EC), card: .white, text: Color(hex: 0x0B3C49), muted: Color(hex: 0x6C8A90),
                  accent: Color(hex: 0x14B8C4), accent2: Color(hex: 0xFF8A5B), scheme: .light, titleFont: .rounded),
    .monoBlack: Theme(name: "Mono Black", emoji: "⚫️", background: .black, card: Color(hex: 0x141414), text: .white, muted: Color(hex: 0x8A8A8A),
                      accent: .white, accent2: Color(hex: 0xBDBDBD), scheme: .dark, titleFont: .default),
    .monoWhite: Theme(name: "Mono White", emoji: "⚪️", background: .white, card: Color(hex: 0xF4F4F4), text: .black, muted: Color(hex: 0x6E6E6E),
                      accent: .black, accent2: Color(hex: 0x444444), scheme: .light, titleFont: .default),
    .sunset: Theme(name: "Sunset", emoji: "🌅", background: Color(hex: 0x1E1030), card: Color(hex: 0x2B1844), text: Color(hex: 0xFFEFE6), muted: Color(hex: 0xC5A8C9),
                   accent: Color(hex: 0xFF6B6B), accent2: Color(hex: 0xFFC145), scheme: .dark, titleFont: .rounded),
    .cosmic: Theme(name: "Cosmic", emoji: "🪐", background: Color(hex: 0x070B1F), card: Color(hex: 0x111838), text: Color(hex: 0xE8ECFF), muted: Color(hex: 0x8F9BD1),
                   accent: Color(hex: 0x8B5CF6), accent2: Color(hex: 0x22D3EE), scheme: .dark, titleFont: .monospaced),
    .sakura: Theme(name: "Sakura", emoji: "🌸", background: Color(hex: 0xFFF5F7), card: .white, text: Color(hex: 0x4A2233), muted: Color(hex: 0x9B6F80),
                   accent: Color(hex: 0xF472B6), accent2: Color(hex: 0x86EFAC), scheme: .light, titleFont: .serif),
  ]
}

extension Color {
  init(hex: UInt32) { self.init(red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255) }
}

struct Card<C: View>: View {
  @Environment(AppModel.self) var app
  @ViewBuilder var content: C
  var body: some View {
    VStack(alignment: .leading, spacing: 10) { content }.padding(16).frame(maxWidth: .infinity, alignment: .leading)
      .background(app.theme.card, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
      .shadow(color: .black.opacity(app.theme.scheme == .light ? 0.06 : 0), radius: 10, y: 4)
  }
}

struct BigButton: View {
  @Environment(AppModel.self) var app
  let title: String; var enabled = true; let action: () -> Void
  var body: some View {
    Button(action: action) {
      Text(title).font(.headline).frame(maxWidth: .infinity).padding(.vertical, 18)
        .foregroundStyle(app.theme.scheme == .dark && app.profile.theme == .monoBlack ? .black : .white)
        .background(app.theme.accent.opacity(enabled ? 1 : 0.35), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
    .disabled(!enabled).sensoryFeedback(.impact(weight: .light), trigger: enabled)
  }
}

struct ThemedScreen<C: View>: View {
  @Environment(AppModel.self) var app
  @ViewBuilder var content: C
  var body: some View { ZStack { app.theme.background.ignoresSafeArea(); content }.foregroundStyle(app.theme.text) }
}
