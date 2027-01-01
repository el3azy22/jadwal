import ExpoModulesCore
import LinkPresentation
import UIKit

/// مشاركة صورة المباراة. كل التطبيقات توصلها الصورة وحدها مثل قبل، و X توصله الصورة ومعها كلام جاهز.
/// ما نرسل النص عنصراً ثانياً للكل: بعض التطبيقات تختفي من قائمة المشاركة أو تاخذ واحداً منهم وتترك الثاني.
public final class MatchShareModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MatchShare")

    AsyncFunction("share") { (url: URL, text: String, title: String, promise: Promise) in
      guard let top = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_NO_SCREEN", "No view controller to present from")
        return
      }
      let sheet = UIActivityViewController(activityItems: [MatchItem(url: url, text: text, title: title)], applicationActivities: nil)
      sheet.completionWithItemsHandler = { _, _, _, _ in promise.resolve(nil) }
      if let pop = sheet.popoverPresentationController {
        pop.sourceView = top.view
        pop.sourceRect = CGRect(x: top.view.bounds.midX, y: top.view.bounds.maxY, width: 0, height: 0)
      }
      top.present(sheet, animated: true)
    }
    .runOnQueue(.main)

    // كل صور الجدول مع بعض، بدون نص
    AsyncFunction("shareAll") { (urls: [URL], promise: Promise) in
      guard let top = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_NO_SCREEN", "No view controller to present from")
        return
      }
      let sheet = UIActivityViewController(activityItems: urls, applicationActivities: nil)
      sheet.completionWithItemsHandler = { _, _, _, _ in promise.resolve(nil) }
      if let pop = sheet.popoverPresentationController {
        pop.sourceView = top.view
        pop.sourceRect = CGRect(x: top.view.bounds.midX, y: top.view.bounds.maxY, width: 0, height: 0)
      }
      top.present(sheet, animated: true)
    }
    .runOnQueue(.main)
  }
}

private final class MatchItem: NSObject, UIActivityItemSource {
  private let url: URL
  private let text: String
  private let title: String

  init(url: URL, text: String, title: String) {
    self.url = url
    self.text = text
    self.title = title
  }

  func activityViewControllerPlaceholderItem(_ controller: UIActivityViewController) -> Any { url }

  func activityViewController(_ controller: UIActivityViewController, itemForActivityType type: UIActivity.ActivityType?) -> Any? {
    let id = type?.rawValue.lowercased() ?? ""
    guard id.contains("twitter") || id.contains("tweetie"), let image = NSItemProvider(contentsOf: url) else { return url }
    let item = NSExtensionItem()
    item.attachments = [image, NSItemProvider(object: text as NSString)]
    item.attributedContentText = NSAttributedString(string: text)
    return item
  }

  func activityViewControllerLinkMetadata(_ controller: UIActivityViewController) -> LPLinkMetadata? {
    let meta = LPLinkMetadata()
    meta.title = title
    meta.imageProvider = NSItemProvider(contentsOf: url)
    meta.iconProvider = NSItemProvider(contentsOf: url)
    return meta
  }
}
