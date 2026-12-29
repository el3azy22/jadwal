import UIKit
import UserNotifications

/// يرسل نفس الإشعارات اللي يرسلها التطبيق، ويرسم كل الحالات في صور
@main final class Host: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    window = UIWindow(frame: UIScreen.main.bounds); window?.rootViewController = UIViewController(); window?.makeKeyAndVisible()
    let all = try! JSONSerialization.jsonObject(with: Data(contentsOf: Bundle.main.url(forResource: "cases", withExtension: "json")!)) as! [[String: Any]]
    let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    for x in all {
      var d = x["data"] as! [String: Any]
      if d["t"] != nil { d["t"] = (Date().timeIntervalSince1970 + (x["left"] as? Double ?? 30) * 60 - 5) * 1000 }
      let v = CardView(frame: .zero); v.info = CardInfo(d, title: x["title"] as! String, body: x["body"] as! String)
      v.frame = CGRect(x: 0, y: 0, width: 360, height: v.info.height)
      try? UIGraphicsImageRenderer(bounds: v.bounds).pngData { v.layer.render(in: $0.cgContext) }.write(to: dir.appendingPathComponent("\(x["id"]!).png"))
    }
    let n = UNUserNotificationCenter.current(); n.delegate = self; n.removeAllDeliveredNotifications()
    let pick = ProcessInfo.processInfo.environment["CASE"]
    n.requestAuthorization(options: [.alert, .sound]) { ok, _ in
      if !ok { return self.say("denied") }
      guard let x = all.first(where: { $0["id"] as? String == pick }) else { return }
      var d = x["data"] as! [String: Any]
      if d["t"] != nil { d["t"] = (Date().timeIntervalSince1970 + 1800) * 1000 }
      let c = UNMutableNotificationContent()
      c.title = " "; c.body = "\(x["title"]!)\n\(x["body"]!)" /* مثل src/notify.ts على جهاز إنجليزي */; c.categoryIdentifier = x["cat"] as! String
      c.userInfo = c.categoryIdentifier == "goal" ? ["body": d] : d
      n.add(UNNotificationRequest(identifier: pick!, content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 9, repeats: false)))
    }
    return true
  }
  func say(_ t: String) {
    DispatchQueue.main.async { let l = UILabel(frame: CGRect(x: 40, y: 200, width: 300, height: 40)); l.text = t; l.textColor = .white; self.window?.rootViewController?.view.addSubview(l) }
  }
  func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler f: @escaping (UNNotificationPresentationOptions) -> Void) { f([.list]); say("sent") }
}
