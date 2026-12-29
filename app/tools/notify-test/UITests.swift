import XCTest

final class UITests: XCTestCase {
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func run(_ id: String) {
    let app = XCUIApplication(), sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    app.launchEnvironment["CASE"] = id; app.launch()
    let ok = sb.alerts.buttons.element(boundBy: 1)
    if ok.waitForExistence(timeout: 6) { ok.tap() }
    XCUIDevice.shared.press(.home)
    let b = sb.otherElements["NotificationShortLookView"].firstMatch
    XCTAssertTrue(b.waitForExistence(timeout: 30)); shot("\(id)-small")
    b.press(forDuration: 1.6); sleep(4); shot("\(id)-big")
    // بدون الزر ما في مشاركة
    XCTAssertTrue(sb.buttons["شارك المباراة"].exists || sb.staticTexts["شارك المباراة"].exists)
    sb.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.97)).tap(); sleep(1); XCUIDevice.shared.press(.home)
  }
  func testReminder() { run("two") }
  func testGoal() { run("goal") }
}
