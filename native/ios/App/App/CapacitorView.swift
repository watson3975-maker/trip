import SwiftUI
import UIKit
import WebKit
import Capacitor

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
        webView?.configuration.userContentController.add(LaunchMessages(owner: self), name: "launch")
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
