import XCTest

final class UITests: XCTestCase {
  let sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func run(_ id: String) {
    let app = XCUIApplication()
    app.launchEnvironment["CASE"] = id; app.launch()
    let ok = sb.buttons["Allow"]
    if ok.waitForExistence(timeout: 25) { ok.tap() }
    // التطبيق يكتب «sent» يوم يوصل الإشعار، والجهاز التجريبي بطيء على اللافتة، فنفتحه من مركز الإشعارات
    let sent = app.staticTexts["sent"].waitForExistence(timeout: 60)
    if !sent { shot("\(id)-app") }
    XCUIDevice.shared.press(.home); sleep(2)
    let p = { (y: CGFloat) in self.sb.coordinate(withNormalizedOffset: CGVector(dx: 0.2, dy: y)) }
    p(0.001).press(forDuration: 0.1, thenDragTo: p(0.95)); sleep(4)
    shot("\(id)-small")
    let b = sb.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH 'NotificationShortLook' OR identifier BEGINSWITH 'NotificationCell' OR label CONTAINS 'العين'")).firstMatch
    guard sent, b.waitForExistence(timeout: 30) else { print(sb.debugDescription.components(separatedBy: "\n").filter { $0.contains("Notif") || $0.contains("العين") }.prefix(30).map { "SEEN " + $0 }.joined(separator: "\n")); return XCTFail("no notification, sent: \(sent)") }
    let share = sb.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'شارك المباراة'")).firstMatch
    // أول إشعار في القائمة، بالمكان لأن أسماء العناصر تتغير بين نسخ iOS. ضغطة وحدة: الثانية تفتح خلفيات القفل
    sb.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: 0.778)).press(forDuration: 1.2)
    sleep(2); shot("\(id)-press"); _ = share.waitForExistence(timeout: 15); shot("\(id)-big")
    if !share.exists { print(sb.debugDescription.components(separatedBy: "\n").filter { $0.contains("label:") || $0.contains("identifier:") }.prefix(120).map { "SEEN " + $0.trimmingCharacters(in: .whitespaces) }.joined(separator: "\n")) }
    XCTAssertTrue(share.exists)
    p(0.98).tap(); sleep(2); XCUIDevice.shared.press(.home); sleep(1); XCUIDevice.shared.press(.home)
  }
  func testReminder() { run("two") }
  func testGoal() { run("goal") }
}
