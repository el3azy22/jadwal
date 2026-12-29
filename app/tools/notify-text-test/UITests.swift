import XCTest

final class UITests: XCTestCase {
  let sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  func shot(_ n: String) {
    let i = XCUIScreen.main.screenshot().image.cgImage!, c = UIImage(cgImage: i.cropping(to: CGRect(x: 0, y: 0, width: i.width, height: i.height / 6))!)
    let z = CGSize(width: 800, height: 800 * c.size.height / c.size.width), f = UIGraphicsImageRendererFormat(); f.scale = 1
    let b = UIGraphicsImageRenderer(size: z, format: f).image { _ in c.draw(in: CGRect(origin: .zero, size: z)) }.jpegData(compressionQuality: 0.85)!.base64EncodedString()
    var k = b.startIndex
    while k < b.endIndex { let e = b.index(k, offsetBy: 3000, limitedBy: b.endIndex) ?? b.endIndex; print("\nIMG \(n) \(b[k..<e])"); k = e }
  }
  func testTexts() {
    let b = sb.descendants(matching: .any).matching(identifier: "NotificationShortLookView").firstMatch
    var seen = 0
    for (k, id) in "abcdefghijkl".map(String.init).enumerated() {
      let app = XCUIApplication(); app.launchEnvironment["CASE"] = id; app.launch()
      if k == 0 { for l in ["Allow", "السماح", "سماح"] where sb.buttons[l].waitForExistence(timeout: 6) { sb.buttons[l].tap(); break } }
      XCUIDevice.shared.press(.home)
      if b.waitForExistence(timeout: 30) { usleep(900_000); shot(id); print("\nSEEN \(id) \(b.label)"); seen += 1; _ = b.waitForNonExistence(timeout: 12) }
      else { print("\nSEEN \(id) none") }
    }
    XCTAssertGreaterThan(seen, 9)
  }
}
