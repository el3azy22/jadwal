import XCTest

final class UITests: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: "ae.el3azy.jadwal")
  var bad = 0
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func has(_ t: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", t)).firstMatch }
  var sheet: XCUIElement { app.staticTexts["القنوات والمعلقون"].firstMatch }
  func check(_ n: String, _ pic: Bool = false) {
    let ok = sheet.waitForExistence(timeout: 5); sleep(1)
    print("TAP \(ok && sheet.isHittable ? "OPEN" : "NOTHING") \(n)")
    if pic || !ok { shot(n) }
    if !ok { bad += 1; return }
    let x = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'إغلاق'")).allElementsBoundByIndex.last!
    x.tap(); _ = sheet.waitForNonExistence(timeout: 5)
  }
  func dump() { print(app.debugDescription.components(separatedBy: "\n").filter { $0.contains("label:") }.prefix(90).map { "SEEN " + $0.trimmingCharacters(in: .whitespaces) }.joined(separator: "\n")) }

  func testTaps() throws {
    app.launch()
    let skip = has("تخطي")
    if skip.waitForExistence(timeout: 90) { skip.tap() }
    let ready = has("آخر تحديث").waitForExistence(timeout: 60); sleep(3); shot("home")
    if !ready { dump() }
    XCTAssertTrue(ready)
    let hub = has("تفاصيل المباراة المختارة"); if hub.exists { hub.tap(); check("watch") }
    let strip = has("تفاصيل المباراة:"); if strip.exists { strip.tap(); check("strip") }
    let rows = try JSONSerialization.jsonObject(with: Data(contentsOf: Bundle(for: UITests.self).url(forResource: "rows", withExtension: "json")!)) as! [[String]]
    let h = app.frame.height; var seen = Set<String>()
    for r in rows {
      let q = app.buttons.matching(NSPredicate(format: "label CONTAINS %@ AND label CONTAINS %@ AND NOT label BEGINSWITH 'تفاصيل'", r[1], r[2]))
      let e = q.firstMatch
      for _ in 0..<14 where !(e.exists && e.frame.minY > 130 && e.frame.maxY < h - 100) {
        let up = !e.exists || e.frame.maxY >= h - 100
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.04, dy: up ? 0.7 : 0.4)).press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.04, dy: up ? 0.45 : 0.65)), withVelocity: .slow, thenHoldForDuration: 0.3)
      }
      guard e.exists else { print("TAP MISSING \(r)"); bad += 1; dump(); continue }
      let first = seen.insert(r[0]).inserted
      for (n, x, y) in [("middle", 0.5, 0.3), ("right", 0.82, 0.25), ("left", 0.2, 0.45), ("channels", 0.5, 0.88)] where first || n == "middle" {
        e.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)).tap()
        check("\(r[0]) \(r[1]) \(n)", first && n == "middle")
      }
    }
    XCTAssertEqual(bad, 0)
  }
}
