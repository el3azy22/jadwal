import UIKit
import UserNotifications

/// مؤقت: يجرب طرق كتابة الإشعار الصغير عشان العنوان يكون يمين
@main final class Host: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    window = UIWindow(frame: UIScreen.main.bounds); window?.rootViewController = UIViewController(); window?.makeKeyAndVisible()
    let g = "هدف للعين في الدقيقة \u{200E}43\u{200E}", s = "الشارقة 0 - 2 العين", r = "العين × عجمان بعد 30 دقيقة", t = "تبدأ 7:45 مساءً"
    let all: [String: (String, String, String)] = [
      "a": (g, "", s), "b": ("\u{200F}" + g, "", s), "c": ("\u{2067}" + g + "\u{2069}", "", s), "d": ("\u{202B}" + g + "\u{202C}", "", s),
      "e": ("", "", g + "\n" + s), "f": ("", g, s), "g": (g, s, ""), "h": (g + "\n" + s, "", ""), "i": (" ", "", g + "\n" + s),
      "j": (r, "", t), "k": ("", "", r + "\n" + t), "l": ("", "", g + ": " + s),
    ]
    let n = UNUserNotificationCenter.current(); n.removeAllDeliveredNotifications()
    guard let x = all[ProcessInfo.processInfo.environment["CASE"] ?? ""] else { return true }
    n.requestAuthorization(options: [.alert, .sound]) { _, _ in
      let c = UNMutableNotificationContent(); c.title = x.0; c.subtitle = x.1; c.body = x.2
      n.add(UNNotificationRequest(identifier: UUID().uuidString, content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 8, repeats: false))) { e in if let e { print("ADD", e) } }
    }
    return true
  }
}
