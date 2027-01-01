import UIKit
import UserNotifications
import UserNotificationsUI

/// الصورة الكبيرة للإشعار يوم ينضغط عليه مطوّل. البيانات توصل مع الإشعار نفسه: التذكير من src/reminders.ts والهدف من السيرفر
@objc(NotificationViewController)
final class NotificationViewController: UIViewController, UNNotificationContentExtension {
  private let card = CardView()
  private var timer: Timer?

  override func loadView() { view = card }

  func didReceive(_ notification: UNNotification) {
    let c = notification.request.content, u = c.userInfo
    // على جهاز مب عربي السطرين كلهم في النص والعنوان فاضي (src/notify.ts)
    let two = "\(c.title)\n\(c.body)".components(separatedBy: "\n").filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
    // إشعار Expo من السيرفر يحط البيانات داخل body
    card.info = CardInfo(u["body"] as? [String: Any] ?? u as? [String: Any] ?? [:], title: two.first ?? "", body: two.dropFirst().first ?? "")
    card.isAccessibilityElement = true
    card.accessibilityLabel = two.joined(separator: "\n")
    if #available(iOS 15.0, *) {
      extensionContext?.notificationActions = [UNNotificationAction(identifier: "share", title: "شارك المباراة", options: .foreground, icon: UNNotificationActionIcon(systemImageName: "square.and.arrow.up"))]
    }
    fit()
    Crests.load(card.info.files) { [weak self] in self?.card.setNeedsDisplay() }
    // «باقي» يتغير والصورة مفتوحة
    timer?.invalidate()
    if card.info.start != nil { timer = Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { [weak self] _ in self?.card.setNeedsDisplay() } }
  }
  override func viewDidLayoutSubviews() { super.viewDidLayoutSubviews(); fit() }
  override func viewDidDisappear(_ animated: Bool) { super.viewDidDisappear(animated); timer?.invalidate() }

  private func fit() {
    let w = view.bounds.width
    guard w > 0 else { return }
    let s = CGSize(width: w, height: ceil(card.info.height * w / 360))
    if preferredContentSize != s { preferredContentSize = s }
  }
}
