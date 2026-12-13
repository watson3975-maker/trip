import SwiftUI
import UIKit
import WebKit
import Capacitor
import UserNotifications
import WidgetKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        TripBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Opening the app: the launch picture stays on screen, over the web view, until the page has drawn its own copy of
/// the same picture (the page then posts "launch"). So the logo never disappears between the launch screen and the page.
/// If the page never says so (no internet on a first launch, an older saved page), the picture goes after 4 seconds.
class TripBridgeViewController: CAPBridgeViewController {
    private var cover: UIImageView?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        let content = webView?.configuration.userContentController
        content?.add(LaunchMessages(owner: self), name: "launch")
        content?.add(TripMessages(owner: self), name: "remind")
        content?.add(TripMessages(owner: self), name: "widget")
        // tells the page this build may open the camera (Info.plist has NSCameraUsageDescription); builds before Dec 13 crash on it
        content?.add(TripMessages(owner: self), name: "camera")
        // the build number, for the small version label in the top left corner
        let build = (Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "").filter { $0.isNumber || $0 == "." }
        content?.addUserScript(WKUserScript(source: "window.__nativeBuild = \"\(build)\";", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        UNUserNotificationCenter.current().delegate = Reminders.shared
    }

    /// tells the page whether notifications are allowed, so Info can say so
    func reportReminders(_ state: String) {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__remindState && window.__remindState('\(state)')", completionHandler: nil)
        }
    }

    override func viewDidLoad() {
        let picture = UIImageView(image: UIImage(named: "Splash"))
        picture.contentMode = .scaleAspectFill
        picture.clipsToBounds = true
        picture.backgroundColor = UIColor(red: 0.0235, green: 0.0902, blue: 0.0588, alpha: 1)
        picture.isUserInteractionEnabled = false
        picture.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(picture)
        NSLayoutConstraint.activate([
            picture.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            picture.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            picture.topAnchor.constraint(equalTo: view.topAnchor),
            picture.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        cover = picture
        super.viewDidLoad()
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [weak self] in self?.dropCover() }
    }

    func dropCover() {
        guard let picture = cover else { return }
        cover = nil
        // the page underneath shows the same picture, so a very short fade is enough to hide the seam
        UIView.animate(withDuration: 0.12, animations: { picture.alpha = 0 }, completion: { _ in picture.removeFromSuperview() })
    }
}

/// Holds the view controller weakly, so the web view's list of message handlers does not keep it alive.
private class LaunchMessages: NSObject, WKScriptMessageHandler {
    weak var owner: TripBridgeViewController?
    init(owner: TripBridgeViewController) { self.owner = owner }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        DispatchQueue.main.async { [weak self] in self?.owner?.dropCover() }
    }
}

/// The page sends two kinds of message: "remind" (the list of reminders to set on this phone) and
/// "widget" (a short summary for the home screen and lock screen widget).
private class TripMessages: NSObject, WKScriptMessageHandler {
    weak var owner: TripBridgeViewController?
    init(owner: TripBridgeViewController) { self.owner = owner }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.name {
        case "remind":
            guard let body = message.body as? [String: Any] else { return }
            Reminders.shared.apply(body) { [weak self] state in self?.owner?.reportReminders(state) }
        case "widget":
            guard JSONSerialization.isValidJSONObject(message.body),
                  let data = try? JSONSerialization.data(withJSONObject: message.body) else { return }
            UserDefaults(suiteName: "group.com.contracapital.eoytrip")?.set(data, forKey: "widget")
            WidgetCenter.shared.reloadAllTimelines()
        default:
            break
        }
    }
}

/// Local reminders only: nothing leaves the phone. Each sync replaces every reminder the app set before.
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Reminders()
    private let prefix = "trip."

    func apply(_ body: [String: Any], report: @escaping (String) -> Void) {
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { pending in
            let ours = pending.map(\.identifier).filter { $0.hasPrefix(self.prefix) }
            center.removePendingNotificationRequests(withIdentifiers: ours)
            guard (body["on"] as? Bool) == true else { return }
            center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
                report(granted ? "granted" : "denied")
                guard granted else { return }
                let items = (body["items"] as? [[String: Any]]) ?? []
                for item in items.prefix(60) {
                    guard let id = item["id"] as? String,
                          let at = (item["at"] as? NSNumber)?.doubleValue else { continue }
                    let wait = at / 1000 - Date().timeIntervalSince1970
                    if wait < 5 { continue }
                    let note = UNMutableNotificationContent()
                    note.title = (item["title"] as? String) ?? "World Tour"
                    note.body = (item["body"] as? String) ?? ""
                    note.sound = .default
                    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)
                    center.add(UNNotificationRequest(identifier: self.prefix + id, content: note, trigger: trigger))
                }
            }
        }
    }

    // show a reminder even while the app is open
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .sound, .list])
    }
}
