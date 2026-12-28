import ExpoModulesCore
import LinkPresentation
import UIKit

/// مشاركة جدول اليوم لو كان أكثر من صورة: كل الصور تنرسل مرة وحدة، و X توصله الصور ومعها كلام جاهز.
/// الصورة الوحدة تنرسل من match-share، وهذا الملف منفصل عشان ما يلمسها.
public final class DayShareModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DayShare")

    AsyncFunction("share") { (urls: [URL], text: String, title: String, promise: Promise) in
      guard !urls.isEmpty, let top = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_NO_SCREEN", "No view controller to present from")
        return
      }
      let items = urls.indices.map { DayItem(urls: urls, index: $0, text: text, title: title) }
      let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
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

private final class DayItem: NSObject, UIActivityItemSource {
  private let urls: [URL]
  private let index: Int
  private let text: String
  private let title: String

  init(urls: [URL], index: Int, text: String, title: String) {
    self.urls = urls
    self.index = index
    self.text = text
    self.title = title
  }

  func activityViewControllerPlaceholderItem(_ controller: UIActivityViewController) -> Any { urls[index] }

  func activityViewController(_ controller: UIActivityViewController, itemForActivityType type: UIActivity.ActivityType?) -> Any? {
    let id = type?.rawValue.lowercased() ?? ""
    guard id.contains("twitter") || id.contains("tweetie") else { return urls[index] }
    // X: أول عنصر يحمل كل الصور (حده 4) والكلام، والباقي فاضي عشان ما تتكرر
    guard index == 0 else { return nil }
    let images = urls.prefix(4).compactMap { NSItemProvider(contentsOf: $0) }
    guard !images.isEmpty else { return urls[index] }
    let item = NSExtensionItem()
    item.attachments = images + [NSItemProvider(object: text as NSString)]
    item.attributedContentText = NSAttributedString(string: text)
    return item
  }

  func activityViewControllerLinkMetadata(_ controller: UIActivityViewController) -> LPLinkMetadata? {
    let meta = LPLinkMetadata()
    meta.title = title
    meta.imageProvider = NSItemProvider(contentsOf: urls[index])
    meta.iconProvider = NSItemProvider(contentsOf: urls[index])
    return meta
  }
}
