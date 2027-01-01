import UIKit

struct Chip { let file: String, h: CGFloat, label: String, name: String, dark: Bool }
struct ChannelRow { let chips: [Chip], who: [String] }

/// بيانات الإشعار. اللي ما يوصلنا ما ينرسم، وما نخمّن
struct CardInfo {
  var teams: [(name: String, logo: String)] = []
  var title = "", body = ""
  // التذكير
  var start: Date?, time = "", per = "", angle: CGFloat = 0, rows: [ChannelRow] = [], note = ""
  // الهدف
  var score: [Int]?, side = 0, minute = "", scorer = "", kind = "", half = ""

  init() {}
  init(_ d: [String: Any], title: String, body: String) {
    self.title = title; self.body = body
    let two = ["h", "a"].compactMap { k -> (String, String)? in
      guard let x = d[k] as? [Any], let n = x.first as? String else { return nil }
      return (n, x.count > 1 ? x[1] as? String ?? "" : "")
    }
    guard two.count == 2 else { return }
    if let s = d["s"] as? [Any], s.count == 2, let i = (d["i"] as? NSNumber)?.intValue, (0...2).contains(i) {
      score = s.map { ($0 as? NSNumber)?.intValue ?? 0 }; side = i
      minute = d["min"] as? String ?? ""; scorer = d["p"] as? String ?? ""
      kind = ["o": "هدف عكسي", "p": "ركلة جزاء"][d["g"] as? String ?? ""] ?? ""
      if i == 2 { half = d["g"] as? String ?? "" }  // h1 نهاية الشوط الأول، h2 بداية الثاني
    } else if let t = (d["t"] as? NSNumber)?.doubleValue {
      start = Date(timeIntervalSince1970: t / 1000)
      time = d["hm"] as? String ?? ""; per = d["per"] as? String ?? ""; note = d["no"] as? String ?? ""
      angle = CGFloat((d["ang"] as? NSNumber)?.doubleValue ?? 0)
      rows = (d["rows"] as? [[String: Any]] ?? []).map { r in
        ChannelRow(chips: (r["c"] as? [[String: Any]] ?? []).map {
          Chip(file: $0["f"] as? String ?? "", h: CGFloat(($0["h"] as? NSNumber)?.doubleValue ?? 16), label: $0["l"] as? String ?? "", name: $0["n"] as? String ?? "", dark: $0["d"] != nil)
        }, who: r["w"] as? [String] ?? [])
      }
    } else { return }
    teams = two.map { (name: $0.0, logo: $0.1) }
  }

  /// الملفات اللي ممكن ما تكون محفوظة على الجهاز
  var files: [String] { teams.map(\.logo).filter { !$0.isEmpty } + rows.flatMap { $0.chips.map(\.file) }.filter { !$0.isEmpty } }
  static let rowH: CGFloat = 31, gap: CGFloat = 7
  static func lines(_ r: ChannelRow) -> Int { r.who.isEmpty ? 1 : max(r.chips.count, r.who.count) }
  /// ارتفاع الصورة وعرضها 360
  var height: CGFloat {
    if teams.isEmpty { return 96 }
    if score != nil { return scorer.isEmpty && kind.isEmpty ? 258 : 250 + (scorer.isEmpty ? 0 : 19) + (scorer.isEmpty || kind.isEmpty ? 0 : 6) + (kind.isEmpty ? 0 : 15) + 18 }
    let n = rows.reduce(0) { $0 + CardInfo.lines($1) }
    if n > 0 { return 261 + CGFloat(n) * CardInfo.rowH + CGFloat(n - 1) * CardInfo.gap + 14 }
    return note.isEmpty ? 258 : 295
  }
  func left(_ now: Date) -> String {
    guard let start else { return "" }
    let s = start.timeIntervalSince(now), m = Int(ceil(s / 60))
    if s <= -60 { return "بدأت المباراة" }
    if m <= 0 { return "تبدأ الآن" }
    if m == 60 { return "باقي ساعة" }
    if m > 60 { return "باقي \(m / 60) س \(m % 60) د" }
    return "باقي " + (m == 1 ? "دقيقة" : m == 2 ? "دقيقتين" : m <= 10 ? "\(m) دقائق" : "\(m) دقيقة")
  }
}

/// الشعارات: محفوظة داخل الإضافة (tools/notify_crests.py)، والفرق اليديدة تنزل من الموقع
enum Crests {
  static let base = "https://el3azy.com/jadwal/c/"
  private static var mem: [String: UIImage] = [:]
  static func image(_ f: String) -> UIImage? {
    guard !f.isEmpty, !f.contains("/") else { return nil }
    if let i = mem[f] { return i }
    let n = (f as NSString).deletingPathExtension
    let u = Bundle.main.url(forResource: n, withExtension: "png") ?? Bundle.main.url(forResource: n, withExtension: "webp", subdirectory: "crests")
    let i = u.flatMap { UIImage(contentsOfFile: $0.path) }
    if let i { mem[f] = i }
    return i
  }
  static func load(_ files: [String], done: @escaping () -> Void) {
    for f in Set(files) where image(f) == nil && !f.contains("/") {
      guard let e = f.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed), let u = URL(string: base + e) else { continue }
      URLSession.shared.dataTask(with: URLRequest(url: u, cachePolicy: .returnCacheDataElseLoad, timeoutInterval: 8)) { d, _, _ in
        guard let d, let i = UIImage(data: d) else { return }
        DispatchQueue.main.async { mem[f] = i; done() }
      }.resume()
    }
  }
}

/// ترسم على عرض 360 وتكبر على قد الجهاز. نفس أرقام التصميم المعتمد
final class CardView: UIView {
  var info = CardInfo() { didSet { setNeedsDisplay() } }
  var now: () -> Date = { Date() }

  static let ground = UIColor(hex: 0x10465F), ice = UIColor(hex: 0xCDEBF7), red = UIColor(hex: 0xE0402C)
  private enum F: String { case semi = "Alexandria_600SemiBold", bold = "Alexandria_700Bold", num = "PlayfairDisplay_600SemiBold" }
  private static var fonts: [F: UIFontDescriptor] = [:]

  override init(frame: CGRect) {
    super.init(frame: frame)
    backgroundColor = Self.ground; contentMode = .redraw; isOpaque = true
  }
  required init?(coder: NSCoder) { fatalError() }

  private static func font(_ f: F, _ s: CGFloat) -> UIFont {
    if fonts[f] == nil, let u = Bundle.main.url(forResource: f.rawValue, withExtension: "ttf"),
       let d = (CTFontManagerCreateFontDescriptorsFromURL(u as CFURL) as? [CTFontDescriptor])?.first {
      // أرقام بنفس الارتفاع (lnum)
      fonts[f] = (d as UIFontDescriptor).addingAttributes(f == .num ? [.featureSettings: [[UIFontDescriptor.FeatureKey(rawValue: kCTFontOpenTypeFeatureTag as String): "lnum", UIFontDescriptor.FeatureKey(rawValue: kCTFontOpenTypeFeatureValue as String): 1]]] : [:])
    }
    guard let d = fonts[f] else { return .systemFont(ofSize: s, weight: f == .bold ? .bold : .semibold) }
    return UIFont(descriptor: d, size: s)
  }

  /// سطر واحد دائماً: يصغر الخط لين يدخل في max. x وسط الكلام، أو طرفه اليمين مع right
  @discardableResult
  private func text(_ t: String, _ f: F, _ size: CGFloat, x: CGFloat, y: CGFloat, lh: CGFloat, c: UIColor = .white, max: CGFloat = 340, min: CGFloat = 8, ltr: Bool = false, right: Bool = false) -> CGFloat {
    let p = NSMutableParagraphStyle(); p.baseWritingDirection = ltr ? .leftToRight : .rightToLeft; p.alignment = .left; p.lineBreakMode = .byClipping
    var s = size, a = NSAttributedString(), w: CGFloat = 0
    while true {
      a = NSAttributedString(string: t, attributes: [.font: Self.font(f, s), .foregroundColor: c, .paragraphStyle: p]); w = ceil(a.size().width)
      if w <= max || s <= min { break }
      s -= 0.25
    }
    let h = Self.font(f, s).lineHeight
    a.draw(with: CGRect(x: right ? x - w : x - w / 2, y: y + (lh - h) / 2, width: w + 1, height: h + 4), options: .usesLineFragmentOrigin, context: nil)
    return w
  }
  private func pill(_ t: String, _ s: CGFloat, y: CGFloat, h: CGFloat, pad: CGFloat, ltr: Bool = false) {
    let w = ceil((t as NSString).size(withAttributes: [.font: Self.font(.bold, s)]).width) + pad * 2
    Self.red.setFill(); UIBezierPath(roundedRect: CGRect(x: 180 - w / 2, y: y, width: w, height: h), cornerRadius: h / 2).fill()
    text(t, .bold, s, x: 180, y: y, lh: h, ltr: ltr)
  }
  private func put(_ i: UIImage, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> CGRect {
    let k = Swift.min(w / i.size.width, h / i.size.height), s = CGSize(width: i.size.width * k, height: i.size.height * k)
    return CGRect(x: x - s.width / 2, y: y - s.height / 2, width: s.width, height: s.height)
  }

  override func draw(_ rect: CGRect) {
    guard let g = UIGraphicsGetCurrentContext(), bounds.width > 0 else { return }
    g.interpolationQuality = .high
    g.scaleBy(x: bounds.width / 360, y: bounds.width / 360)
    let H = info.height
    Self.ground.setFill(); g.fill(CGRect(x: 0, y: 0, width: 360, height: Swift.max(H, 400)))
    guard info.teams.count == 2 else {
      text(info.title, .bold, 15, x: 180, y: 20, lh: 26); text(info.body.components(separatedBy: "\n").first ?? "", .semi, 13.5, x: 180, y: 48, lh: 24, c: Self.ice); return
    }
    Bundle.main.url(forResource: "watch", withExtension: "jpg").flatMap { UIImage(contentsOfFile: $0.path) }?.draw(in: CGRect(x: 0, y: 0, width: 360, height: 256))
    if info.start != nil {
      g.saveGState(); g.translateBy(x: 180, y: 142); g.rotate(by: info.angle * .pi / 180)
      UIColor(hex: 0xFF4A30).setFill(); UIBezierPath(roundedRect: CGRect(x: -3, y: -107, width: 6, height: 20), cornerRadius: 1.5).fill(); g.restoreGState()
    }
    let clear = Self.ground.withAlphaComponent(0).cgColor
    if let r = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [clear, Self.ground.cgColor] as CFArray, locations: [0, 1]) {
      g.drawLinearGradient(r, start: CGPoint(x: 0, y: 212), end: CGPoint(x: 0, y: 256), options: .drawsAfterEndLocation)
    }
    for i in 0...1 { crest(g, info.teams[i], x: i == 0 ? 237 : 123) }
    if let s = info.score { goal(s) } else { reminder() }
  }

  private func crest(_ g: CGContext, _ t: (name: String, logo: String), x: CGFloat) {
    if let i = Crests.image(t.logo) {
      let r = put(i, x, 82, 48, 52), w = i.withTintColor(.white, renderingMode: .alwaysOriginal)
      g.saveGState(); g.setShadow(offset: CGSize(width: 0, height: 2), blur: 5, color: UIColor.black.withAlphaComponent(0.45).cgColor); w.draw(in: r); g.restoreGState()
      for a in stride(from: 0.0, to: 2 * Double.pi, by: .pi / 4) { w.draw(in: r.offsetBy(dx: cos(a), dy: sin(a))) }
      i.draw(in: r)
    } else {
      UIColor.white.withAlphaComponent(0.18).setFill(); UIBezierPath(ovalIn: CGRect(x: x - 24, y: 58, width: 48, height: 48)).fill()
      let n = t.name.hasPrefix("ال") ? String(t.name.dropFirst(2)) : t.name
      text(String(n.prefix(1)), .bold, 22, x: x, y: 58, lh: 48)
    }
    text(t.name, .bold, 13.5, x: x, y: 113, lh: 20, max: 108)
  }

  private func goal(_ s: [Int]) {
    for i in 0...1 { text(String(s[i]), .num, 46, x: i == 0 ? 237 : 123, y: 144, lh: 50, c: UIColor.white.withAlphaComponent(i == info.side || info.side == 2 ? 1 : 0.55), ltr: true) }
    if !info.half.isEmpty {
      text(info.half == "h1" ? "الشوط الأول" : "الشوط الثاني", .semi, 12, x: 180, y: 146, lh: 15, c: Self.ice, max: 72)
      pill(info.half == "h1" ? "انتهى" : "بدأ", 13.5, y: 164, h: 24, pad: 12)
    } else if !info.minute.isEmpty {
      text("الدقيقة", .semi, 12, x: 180, y: 146, lh: 15, c: Self.ice)
      pill(info.minute, 16, y: 164, h: 24, pad: 12, ltr: true)
    }
    // الاسم تحت الفريق اللي انحسب له الهدف
    let f = Self.font(.bold, 14.5), w = Swift.min(160, ceil((info.scorer as NSString).size(withAttributes: [.font: f]).width))
    let off = Swift.min(Swift.max(57, w / 2 + 4), 168 - w / 2), x = info.side == 0 ? 180 + off : 180 - off
    var y: CGFloat = 250
    if !info.scorer.isEmpty { text(info.scorer, .bold, 14.5, x: x, y: y, lh: 19, max: 160); y += 25 }
    if !info.kind.isEmpty { text(info.kind, .semi, 12.5, x: x, y: y, lh: 15, c: UIColor.white.withAlphaComponent(0.85)) }
  }

  private func reminder() {
    text(info.time, .num, 42, x: 180, y: 136, lh: 44, ltr: true)
    text(info.per, .semi, 13, x: 180, y: 183, lh: 16, c: Self.ice)
    pill(info.left(now()), 12, y: 202, h: 22, pad: 10)
    var y: CGFloat = 261
    let step = CardInfo.rowH + CardInfo.gap
    if info.rows.isEmpty { text(info.note, .semi, 13, x: 180, y: 254, lh: 26, c: Self.ice) }
    for r in info.rows {
      let n = CGFloat(CardInfo.lines(r)), mid = y + (n * step - CardInfo.gap) / 2
      if r.who.isEmpty {
        // قنوات ما نعرف معلقها: جنب بعض في الوسط، أو في عمود القنوات لو فوقها قنوات بمعلقها
        let k = CGFloat(r.chips.count), one = r.chips.count == 1 && info.rows.contains { !$0.who.isEmpty }
        for (i, c) in r.chips.enumerated() { chip(c, x: one ? 201 : 180 + (k * 132 - 8) / 2 - 124 - CGFloat(i) * 132, y: y) }
      } else {
        for (i, c) in r.chips.enumerated() { chip(c, x: 201, y: mid - (CGFloat(r.chips.count) * step - CardInfo.gap) / 2 + CGFloat(i) * step) }
        let x: CGFloat = r.chips.isEmpty ? 250 : 189
        if r.chips.count > 1 { UIColor.white.withAlphaComponent(0.25).setFill(); g(x: 194.5, y: y, w: 1.5, h: n * step - CardInfo.gap) }
        for (i, w) in r.who.enumerated() {
          let top = mid - (CGFloat(r.who.count) * step - CardInfo.gap) / 2 + CGFloat(i) * step
          mic(x: x - 13, y: top + 6.5)
          text(w, .semi, 14, x: x - 25, y: top, lh: CardInfo.rowH, max: x - 25 - 12, right: true)
        }
      }
      y += n * step
    }
  }
  private func g(x: CGFloat, y: CGFloat, w: CGFloat, h: CGFloat) { UIBezierPath(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: w / 2).fill() }

  private func chip(_ c: Chip, x: CGFloat, y: CGFloat) {
    let r = CGRect(x: x, y: y, width: 124, height: CardInfo.rowH), b = UIBezierPath(roundedRect: r.insetBy(dx: 0.5, dy: 0.5), cornerRadius: 7.5)
    (c.dark ? UIColor(hex: 0x0B3A50) : .white).setFill(); b.fill()
    (c.dark ? UIColor.white.withAlphaComponent(0.2) : UIColor(hex: 0xC9D4DA)).setStroke(); b.lineWidth = 1; b.stroke()
    let img = Crests.image(c.file), ink = c.dark ? UIColor.white : UIColor(hex: 0x0B2431)
    // الشعار ما نزل بعد: اسم القناة بدل مربع فاضي
    let label = img == nil ? c.name : c.label, size = img.map { put($0, 0, 0, label.count > 3 ? 40 : 64, c.h).size } ?? .zero, room = 124 - 16 - (img == nil ? 0 : size.width + 6)
    var s: CGFloat = 13, tw: CGFloat = 0
    if !label.isEmpty { while true { tw = ceil((label as NSString).size(withAttributes: [.font: Self.font(.bold, s)]).width); if tw <= room || s <= 7 { break }; s -= 0.25 } }
    let total = size.width + tw + (img != nil && tw > 0 ? 6 : 0)
    var right = r.midX + total / 2
    if let img { img.draw(in: CGRect(x: right - size.width, y: r.midY - size.height / 2, width: size.width, height: size.height)); right -= size.width + 6 }
    if tw > 0 { text(label, .bold, s, x: right, y: y, lh: CardInfo.rowH, c: ink, max: room + 2, right: true) }
  }
  private func mic(x: CGFloat, y: CGFloat) {
    let p = UIBezierPath(roundedRect: CGRect(x: x + 4, y: y + 1, width: 5, height: 9.5), cornerRadius: 2.5)
    p.move(to: CGPoint(x: x + 1.2, y: y + 8)); p.addLine(to: CGPoint(x: x + 1.2, y: y + 8.5))
    p.addArc(withCenter: CGPoint(x: x + 6.5, y: y + 8.5), radius: 5.3, startAngle: .pi, endAngle: 0, clockwise: false)
    p.addLine(to: CGPoint(x: x + 11.8, y: y + 8)); p.move(to: CGPoint(x: x + 6.5, y: y + 14)); p.addLine(to: CGPoint(x: x + 6.5, y: y + 17))
    p.lineWidth = 1.5; UIColor.white.withAlphaComponent(0.75).setStroke(); p.stroke()
  }
}

extension UIColor {
  convenience init(hex: Int) { self.init(red: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: 1) }
}
