import XCTest

/// اللافتة تطلع والشاشة الرئيسية مفتوحة، ونضغط عليها مطوّل. لو طافت نجربها من مركز الإشعارات
final class UITests: XCTestCase {
  let sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  var share: XCUIElement { sb.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'شارك المباراة'")).firstMatch }
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func at(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate { sb.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
  func dump() { print(sb.debugDescription.components(separatedBy: "\n").filter { ($0.contains("label:") || $0.contains("identifier:")) && !$0.contains("scroll bar") }.prefix(80).map { "SEEN " + $0.trimmingCharacters(in: .whitespaces) }.joined(separator: "\n")) }

  func run(_ id: String) {
    let app = XCUIApplication()
    app.launchEnvironment["CASE"] = id; app.launch()
    let ok = sb.buttons["Allow"]
    if ok.waitForExistence(timeout: id == "goal" ? 20 : 3) { ok.tap() }
    XCUIDevice.shared.press(.home)
    let b = sb.descendants(matching: .any).matching(identifier: "NotificationShortLookView").firstMatch
    if b.waitForExistence(timeout: 40) {
      shot("\(id)-1banner"); b.press(forDuration: 1.5); sleep(2); shot("\(id)-2press")
      _ = share.waitForExistence(timeout: 12); shot("\(id)-3big")
    }
    if !share.exists {
      dump(); XCUIDevice.shared.press(.home); sleep(1)
      at(0.2, 0.001).press(forDuration: 0.1, thenDragTo: at(0.2, 0.95)); sleep(3)
      if b.exists { b.press(forDuration: 3); sleep(3); shot("\(id)-4center") }
      if !share.exists, b.exists { b.swipeLeft(velocity: .slow); sleep(2); shot("\(id)-5swipe"); dump() }
    }
    XCTAssertTrue(share.exists)
    XCUIDevice.shared.press(.home); sleep(1); XCUIDevice.shared.press(.home)
  }
  func testGoal() { run("goal") }
  func testReminder() { run("two") }
  func testHalf() { run("h1") }
  func testSecond() { run("h2") }
}
