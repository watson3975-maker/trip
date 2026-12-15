import SwiftUI
import UIKit
import WebKit
import Capacitor
import UserNotifications
import WidgetKit
import AVFoundation

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        TripBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Opening the app: a plain dusk-blue cover stays on screen, over the web view, until the page has drawn its own
/// first frame in the same colour (the page then posts "launch"), so nothing flashes between the launch screen and
/// the page's plane opening. If the page never says so (no internet on a first launch), the cover goes after 4 seconds.
class TripBridgeViewController: CAPBridgeViewController {
    private var cover: UIView?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        let content = webView?.configuration.userContentController
        content?.add(LaunchMessages(owner: self), name: "launch")
        content?.add(TripMessages(owner: self), name: "remind")
        content?.add(TripMessages(owner: self), name: "widget")
        // flight alerts (2.19): the page turns pushes on or off and gets this phone's push token back
        content?.add(TripMessages(owner: self), name: "push")
        Push.shared.owner = self
        // tells the page this build may open the camera (Info.plist has NSCameraUsageDescription); builds before Dec 13 crash on it
        content?.add(TripMessages(owner: self), name: "camera")
        // phrases (Dec 15): the page asks the phone to read a phrase out loud, even with the phone on silent
        content?.add(TripMessages(owner: self), name: "say")
        Speaker.shared.owner = self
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
        // a plain dusk-blue cover (no logo), the same colour as the launch screen and the page's first frame
        let picture = UIView()
        picture.backgroundColor = UIColor(red: 0.0510, green: 0.1020, blue: 0.1686, alpha: 1)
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
        // the page underneath shows the same colour, so a very short fade is enough to hide the seam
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

/// The page sends three kinds of message: "remind" (the list of reminders to set on this phone),
/// "widget" (a short summary for the home screen and lock screen widget) and "push" (flight alerts on or off).
private class TripMessages: NSObject, WKScriptMessageHandler {
    weak var owner: TripBridgeViewController?
    init(owner: TripBridgeViewController) { self.owner = owner }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.name {
        case "remind":
            guard let body = message.body as? [String: Any] else { return }
            Reminders.shared.apply(body) { [weak self] state in self?.owner?.reportReminders(state) }
        case "say":
            guard let body = message.body as? [String: Any] else { return }
            Speaker.shared.handle(body)
        case "push":
            guard let body = message.body as? [String: Any] else { return }
            Push.shared.apply(on: (body["on"] as? Bool) == true)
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

    // show a reminder or a flight alert even while the app is open (a flight alert also updates the banner on Today)
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        if let trip = notification.request.content.userInfo["trip"] as? [String: Any] { Push.shared.arrived(trip) }
        completionHandler([.banner, .sound, .list])
    }

    // a tap on a flight alert opens that flight's ticket; a tap on a reminder just opens the app
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        if let trip = response.notification.request.content.userInfo["trip"] as? [String: Any] { Push.shared.open(trip) }
        completionHandler()
    }
}

/// Flight alerts (2.19): pushes from the trip's server (the flight-alerts function) when a gate, terminal or time
/// changes, a flight is cancelled, boarding is near, or it is time to leave. The page asks for them with the "push"
/// message; the push token goes back to the page, which registers it with the server together with the flights to
/// watch. A tap on an alert hands {no, date} to the page, which opens that flight's ticket.
final class Push {
    static let shared = Push()
    weak var owner: TripBridgeViewController?
    private var pendingOpen: [String: Any]?

    func apply(on: Bool) {
        if let trip = pendingOpen { open(trip) } // a tap that started the app, now that the page is ready
        guard on else { return }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            DispatchQueue.main.async {
                if granted { UIApplication.shared.registerForRemoteNotifications() } else { self.tellToken(nil, "denied") }
            }
        }
    }

    func gotToken(_ data: Data) { tellToken(data.map { String(format: "%02x", $0) }.joined(), "granted") }
    func failed(_ error: Error) { tellToken(nil, "error") }

    private func tellToken(_ token: String?, _ state: String) {
        let t = token.map { "'\($0)'" } ?? "null"
        run("window.__pushToken && window.__pushToken(\(t), '\(state)')")
    }

    func open(_ trip: [String: Any]) {
        pendingOpen = trip
        guard let js = call("__pushOpen", trip) else { return }
        DispatchQueue.main.async { [weak self] in
            self?.owner?.webView?.evaluateJavaScript(js) { result, _ in
                if (result as? Bool) == true { self?.pendingOpen = nil } // otherwise kept until the page has loaded
            }
        }
    }

    func arrived(_ trip: [String: Any]) { if let js = call("__pushSeen", trip) { run(js) } }

    private func call(_ fn: String, _ trip: [String: Any]) -> String? {
        let plain = ["no", "date", "kind"].reduce(into: [String: String]()) { $0[$1] = trip[$1] as? String }
        guard let data = try? JSONSerialization.data(withJSONObject: plain), let arg = String(data: data, encoding: .utf8) else { return nil }
        return "window.\(fn) ? (window.\(fn)(\(arg)), true) : false"
    }

    private func run(_ js: String) {
        DispatchQueue.main.async { [weak self] in self?.owner?.webView?.evaluateJavaScript(js, completionHandler: nil) }
    }
}

/// Phrases (Dec 15): reads a phrase out loud with the phone's own voices. The sound session is "playback", so it
/// plays even with the silent switch on, at the full media volume; other sound (music, podcasts) only dips while it
/// talks and comes back after. Built-in AI answers never come here: only the page's read-aloud buttons send "say".
final class Speaker: NSObject, AVSpeechSynthesizerDelegate {
    static let shared = Speaker()
    weak var owner: TripBridgeViewController?
    private let synth = AVSpeechSynthesizer()
    private var ids: [ObjectIdentifier: String] = [:]

    override init() {
        super.init()
        synth.delegate = self
    }

    func handle(_ body: [String: Any]) {
        if (body["stop"] as? Bool) == true {
            synth.stopSpeaking(at: .immediate)
            release()
            return
        }
        guard let text = body["text"] as? String, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        let lang = (body["lang"] as? String) ?? "en-US"
        let id = ((body["id"] as? String) ?? "").filter { $0.isNumber }
        let rate = (body["rate"] as? NSNumber)?.floatValue ?? 1
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
        try? session.setActive(true)
        if synth.isSpeaking { synth.stopSpeaking(at: .immediate) }
        let u = AVSpeechUtterance(string: String(text.prefix(1000)))
        u.voice = voice(for: lang)
        u.rate = min(AVSpeechUtteranceMaximumSpeechRate, max(AVSpeechUtteranceMinimumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * rate))
        u.volume = 1
        ids[ObjectIdentifier(u)] = id // set on the main thread, like every other use of ids
        synth.speak(u)
    }

    /// the best voice the phone has for the language: premium, then enhanced, then the standard one
    private func voice(for lang: String) -> AVSpeechSynthesisVoice? {
        let code = lang.replacingOccurrences(of: "_", with: "-")
        let short = String(code.prefix(2)).lowercased()
        let all = AVSpeechSynthesisVoice.speechVoices()
        let exact = all.filter { $0.language.lowercased() == code.lowercased() }
        let pool = exact.isEmpty ? all.filter { $0.language.lowercased().hasPrefix(short) } : exact
        let best = pool.max { $0.quality.rawValue < $1.quality.rawValue }
        return best ?? AVSpeechSynthesisVoice(language: code)
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) { done(utterance) }
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) { done(utterance) }

    private func done(_ u: AVSpeechUtterance) {
        let key = ObjectIdentifier(u)
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            let id = self.ids.removeValue(forKey: key) ?? ""
            if !id.isEmpty { self.owner?.webView?.evaluateJavaScript("window.__sayDone && window.__sayDone(\(id))", completionHandler: nil) }
            // give the music back once nothing else is waiting to be read
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
                guard let self = self, !self.synth.isSpeaking else { return }
                self.release()
            }
        }
    }

    private func release() {
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
