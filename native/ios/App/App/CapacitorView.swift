import SwiftUI
import UIKit
import WebKit
import Capacitor
import UserNotifications
import WidgetKit
import AVFoundation
import Speech

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        TripBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Opening the app: the launch picture (the icon's plane over its ground, light or dark like the phone) stays on
/// screen, over the web view, until the page has drawn its own copy of the same picture (the page then posts
/// "launch"). Then the page's opening moves that picture, so there is no seam from the icon to the app.
/// If the page never says so (no internet on a first launch), the picture goes after 4 seconds.
class TripBridgeViewController: CAPBridgeViewController {
    private var cover: UIImageView?

    /// the middle colour of the launch picture's ground, for the moment before a picture is there
    static let ground = UIColor { look in
        look.userInterfaceStyle == .dark
            ? UIColor(red: 0.1176, green: 0.1804, blue: 0.2941, alpha: 1)
            : UIColor(red: 0.9843, green: 0.6549, blue: 0.5255, alpha: 1)
    }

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
        // trip guide (Dec 16): the iPhone's own dictation, which knows the trip's place names, instead of the web one
        content?.add(TripMessages(owner: self), name: "dictate")
        Dictation.shared.owner = self
        // trip guide (Dec 16): no bar with up, down and a tick above the keyboard
        webView?.hideFormAccessoryBar()
        // behind the page while it loads: the launch picture's ground
        webView?.backgroundColor = TripBridgeViewController.ground
        webView?.scrollView.backgroundColor = TripBridgeViewController.ground
        // the build number, for the small version label in the top left corner
        let build = (Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "").filter { $0.isNumber || $0 == "." }
        // __launchPicture: this build's launch screen is the plane picture (Dec 26); older builds start from plain dark blue
        content?.addUserScript(WKUserScript(source: "window.__nativeBuild = \"\(build)\"; window.__launchPicture = 1;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        UNUserNotificationCenter.current().delegate = Reminders.shared
    }

    /// tells the page whether notifications are allowed, so Info can say so
    func reportReminders(_ state: String) {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__remindState && window.__remindState('\(state)')", completionHandler: nil)
        }
    }

    override func viewDidLoad() {
        // the same picture as the launch screen, in the same place and size
        let picture = UIImageView(image: UIImage(named: "Splash"))
        picture.contentMode = .scaleAspectFill
        picture.clipsToBounds = true
        picture.backgroundColor = TripBridgeViewController.ground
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
        case "dictate":
            guard let body = message.body as? [String: Any] else { return }
            Dictation.shared.handle(body)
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

    /// stops reading at once, for example when the mic starts
    func quiet() { if synth.isSpeaking { synth.stopSpeaking(at: .immediate) } }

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

extension WKWebView {
    /// Hides the bar with up, down and a tick that iOS puts above the keyboard for web forms (as Capacitor's
    /// keyboard plugin does): the web view's content view gets a subclass whose inputAccessoryView is nil.
    func hideFormAccessoryBar() {
        guard let content = scrollView.subviews.first(where: { String(describing: type(of: $0)).hasPrefix("WKContent") }),
              let base: AnyClass = object_getClass(content) else { return }
        let name = NSStringFromClass(base) + "_TripNoBar"
        var noBar: AnyClass? = NSClassFromString(name)
        if noBar == nil {
            let sel = #selector(getter: UIResponder.inputAccessoryView)
            guard let method = class_getInstanceMethod(UIView.self, sel),
                  let made = objc_allocateClassPair(base, name, 0) else { return }
            let none: @convention(block) (AnyObject) -> AnyObject? = { _ in nil }
            class_addMethod(made, sel, imp_implementationWithBlock(none), method_getTypeEncoding(method))
            objc_registerClassPair(made)
            noBar = made
        }
        if let cls = noBar { object_setClass(content, cls) }
    }
}

/// Trip guide voice typing (Dec 16): the iPhone's own speech recognition (the same engine as keyboard dictation),
/// with the trip's place, hotel and restaurant names as hints, punctuation added, and one smooth session for as
/// long as the mic is on (iOS ends a round after about a minute; the next round starts at once and the words so
/// far are kept). The page sends "dictate" {start, lang, words} / {stop} / {cancel}; words go back through
/// window.__dictate(text, final), and window.__dictateEnd(reason) says it ended ("" or denied, unavailable, error).
final class Dictation: NSObject {
    static let shared = Dictation()
    weak var owner: TripBridgeViewController?
    private let engine = AVAudioEngine()
    private let lock = NSLock()
    private var current: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var recognizer: SFSpeechRecognizer?
    private var words: [String] = []
    private var done = ""   // words from earlier rounds
    private var live = ""   // words of this round so far
    private var on = false  // the mic is on
    private var run = 0     // results from an older round or session are ignored
    private var quickEnds = 0
    private var roundStart = Date()

    /// the request the microphone feeds; read on the audio thread, so behind a lock
    private var request: SFSpeechAudioBufferRecognitionRequest? {
        get { lock.lock(); defer { lock.unlock() }; return current }
        set { lock.lock(); current = newValue; lock.unlock() }
    }

    func handle(_ body: [String: Any]) {
        if (body["cancel"] as? Bool) == true { finish(tellPage: false); return }
        if (body["stop"] as? Bool) == true { stop(); return }
        guard (body["start"] as? Bool) == true else { return }
        let lang = (body["lang"] as? String) ?? "en-AU"
        words = ((body["words"] as? [String]) ?? []).prefix(150).map { String($0.prefix(60)) }
        SFSpeechRecognizer.requestAuthorization { status in
            DispatchQueue.main.async {
                guard status == .authorized else { self.tellEnd("denied"); return }
                AVAudioSession.sharedInstance().requestRecordPermission { ok in
                    DispatchQueue.main.async { ok ? self.begin(lang) : self.tellEnd("denied") }
                }
            }
        }
    }

    private func begin(_ lang: String) {
        finish(tellPage: false)
        Speaker.shared.quiet()
        guard let r = SFSpeechRecognizer(locale: Locale(identifier: lang)) ?? SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
              r.isAvailable else { tellEnd("unavailable"); return }
        recognizer = r
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker, .allowBluetooth])
            try session.setActive(true, options: .notifyOthersOnDeactivation)
        } catch { tellEnd("error"); return }
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else { finish(tellPage: false); tellEnd("error"); return }
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            self?.request?.append(buffer)
        }
        engine.prepare()
        do { try engine.start() } catch { finish(tellPage: false); tellEnd("error"); return }
        done = ""; live = ""; quickEnds = 0; on = true
        round()
    }

    private func round() {
        guard on, let r = recognizer else { return }
        run += 1
        let me = run
        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        req.taskHint = .dictation
        req.contextualStrings = words
        if #available(iOS 16, *) { req.addsPunctuation = true }
        request = req
        roundStart = Date()
        task = r.recognitionTask(with: req) { [weak self] result, error in
            DispatchQueue.main.async {
                guard let self = self, me == self.run else { return }
                if let result = result {
                    self.live = result.bestTranscription.formattedString
                    self.tell(final: false)
                    if result.isFinal { self.roundOver() }
                } else if error != nil {
                    self.roundOver()
                }
            }
        }
    }

    private func roundOver() {
        let t = live.trimmingCharacters(in: .whitespacesAndNewlines)
        if !t.isEmpty { done = done.isEmpty ? t : done + " " + t }
        live = ""
        if on {
            // a round that ends at once again and again (no speech, no network) stops the mic rather than looping
            quickEnds = Date().timeIntervalSince(roundStart) < 1.5 && t.isEmpty ? quickEnds + 1 : 0
            if quickEnds >= 3 { tell(final: true); finish(tellPage: true); return }
            round()
        } else {
            tell(final: true)
            finish(tellPage: true)
        }
    }

    /// the mic button: no more sound goes in; the words already spoken still arrive, then it ends
    private func stop() {
        guard on else { return }
        on = false
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        request?.endAudio()
        let me = run
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
            guard let self = self, me == self.run, self.task != nil else { return }
            let t = self.live.trimmingCharacters(in: .whitespacesAndNewlines)
            if !t.isEmpty { self.done = self.done.isEmpty ? t : self.done + " " + t }
            self.live = ""
            self.tell(final: true)
            self.finish(tellPage: true)
        }
    }

    private func finish(tellPage: Bool) {
        let wasActive = task != nil || engine.isRunning
        on = false
        run += 1
        task?.cancel()
        task = nil
        request?.endAudio()
        request = nil
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        if wasActive { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
        if tellPage { tellEnd("") }
    }

    private func tell(final: Bool) {
        let text = [done, live.trimmingCharacters(in: .whitespacesAndNewlines)].filter { !$0.isEmpty }.joined(separator: " ")
        guard let data = try? JSONSerialization.data(withJSONObject: [text]), let arr = String(data: data, encoding: .utf8) else { return }
        owner?.webView?.evaluateJavaScript("window.__dictate && window.__dictate(\(arr)[0], \(final))", completionHandler: nil)
    }

    private func tellEnd(_ reason: String) {
        let safe = reason.filter { $0.isLetter }
        owner?.webView?.evaluateJavaScript("window.__dictateEnd && window.__dictateEnd('\(safe)')", completionHandler: nil)
    }
}
