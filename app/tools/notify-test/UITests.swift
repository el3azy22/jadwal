import XCTest

final class UITests: XCTestCase {
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func run(_ id: String) {
    let app = XCUIApplication(), sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    app.launchEnvironment["CASE"] = id; app.launch()
    let ok = sb.alerts.buttons.element(boundBy: 1)
    if ok.waitForExistence(timeout: 15) { ok.tap() }
    XCUIDevice.shared.press(.home)
    let b = sb.descendants(matching: .any)["NotificationShortLookView"].firstMatch, seen = b.waitForExistence(timeout: 90)
    shot("\(id)-small")
    guard seen else { print(sb.debugDescription.components(separatedBy: "\n").filter { $0.contains("Notif") || $0.contains("Alert") }.prefix(30).map { "SEEN " + $0 }.joined(separator: "\n")); return XCTFail("no banner") }
    b.press(forDuration: 1.6); sleep(4); shot("\(id)-big")
    // بدون الزر ما في مشاركة
    XCTAssertTrue(sb.buttons["شارك المباراة"].exists || sb.staticTexts["شارك المباراة"].exists)
    sb.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.97)).tap(); sleep(1); XCUIDevice.shared.press(.home)
  }
  func testReminder() { run("two") }
  func testGoal() { run("goal") }
}
