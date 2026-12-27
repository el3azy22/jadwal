import ExpoModulesCore
import LinkPresentation
import UIKit

/// مشاركة صورة المباراة. كل التطبيقات توصلها الصورة وحدها مثل قبل، و X توصله الصورة ومعها كلام جاهز.
/// X ياخذ النص إذا وصله عنصراً بروحه (String)، ويتجاهله إذا كان داخل عنصر الصورة. والنص يوصل X وحده:
/// بعض التطبيقات تختفي من قائمة المشاركة أو تاخذ واحداً من الاثنين وتترك الثاني.
public final class MatchShareModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MatchShare")

    AsyncFunction("share") { (url: URL, text: String, title: String, promise: Promise) in
      guard let top = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_NO_SCREEN", "No view controller to present from")
        return
      }
      let sheet = UIActivityViewController(activityItems: [ImageItem(url: url, title: title), PostText(text: text)], applicationActivities: nil)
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

/// معرّف امتداد X يبدأ بمعرّف التطبيق نفسه: com.atebits.Tweetie2
private func isX(_ type: UIActivity.ActivityType?) -> Bool {
  let id = type?.rawValue.lowercased() ?? ""
  return id.contains("tweetie") || id.contains("twitter")
}

private final class ImageItem: NSObject, UIActivityItemSource {
  private let url: URL
  private let title: String

  init(url: URL, title: String) {
    self.url = url
    self.title = title
  }

  func activityViewControllerPlaceholderItem(_ controller: UIActivityViewController) -> Any { url }

  func activityViewController(_ controller: UIActivityViewController, itemForActivityType type: UIActivity.ActivityType?) -> Any? {
    guard isX(type), let image = UIImage(contentsOfFile: url.path) else { return url }
    return image
  }

  func activityViewControllerLinkMetadata(_ controller: UIActivityViewController) -> LPLinkMetadata? {
    let meta = LPLinkMetadata()
    meta.title = title
    meta.imageProvider = NSItemProvider(contentsOf: url)
    meta.iconProvider = NSItemProvider(contentsOf: url)
    return meta
  }
}

private final class PostText: NSObject, UIActivityItemSource {
  private let text: String

  init(text: String) {
    self.text = text
  }

  /// مب String: لو قلنا نص، تختفي التطبيقات الي تقبل الصور بس مثل إنستغرام
  func activityViewControllerPlaceholderItem(_ controller: UIActivityViewController) -> Any { NSObject() }

  func activityViewController(_ controller: UIActivityViewController, itemForActivityType type: UIActivity.ActivityType?) -> Any? {
    isX(type) ? text : nil
  }
}
