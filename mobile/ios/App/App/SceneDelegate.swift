import UIKit
import Capacitor
import WebKit
import WidgetKit
import ActivityKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    // The home-screen widget catches up whenever the app comes to the front (2026-12-06: it could stay on yesterday)
    func sceneDidBecomeActive(_ scene: UIScene) {
        if #available(iOS 14.0, *) { WidgetCenter.shared.reloadAllTimelines() }
        SprintLive.tidy()
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

// Capacitor's own view controller, with one change: a navigation that was merely cancelled is not treated as a failure.
// Capacitor loads its error page ("We couldn't load today's brief", errorPath in capacitor.config.json) for ANY failed
// navigation, and WebKit reports a cancelled one as failed (NSURLErrorCancelled): tapping a tab twice, or leaving a page
// before it finished loading. That showed the error page on the way to Voices (owner, 2026-11-18). Real failures,
// like being offline, still get the error page.
class MainViewController: CAPBridgeViewController {
    private var navigationGuard: NavigationGuard?
    private var themeHandler: ThemeHandler?
    private var sprintHandler: SprintHandler?

    func applyPageBackground(_ color: UIColor) {
        webView?.backgroundColor = color
        webView?.scrollView.backgroundColor = color
        if #available(iOS 15.0, *) { webView?.underPageBackgroundColor = color }
        view.backgroundColor = color
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Between one page and the next, WebKit briefly shows nothing but the web view's own background. That was the
        // splash's near-black (#0c0d15, backgroundColor in capacitor.config.json), so every switch to or from Voices
        // flashed black (owner, 2026-11-18). Use the pages' own background instead, light or dark with the phone
        // (app.css --bg: #faf9fd / #121316). The launch splash is unaffected: it sits on top until the page is up.
        let pageBackground = UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(red: 0x12 / 255.0, green: 0x13 / 255.0, blue: 0x16 / 255.0, alpha: 1)
                : UIColor(red: 0xfa / 255.0, green: 0xf9 / 255.0, blue: 0xfd / 255.0, alpha: 1)
        }
        webView?.backgroundColor = pageBackground
        webView?.scrollView.backgroundColor = pageBackground
        // WebKit paints a new page white until its first frame, whatever the colours above, unless the web view is
        // non-opaque: at night (Midnight theme, phone in light mode) every switch to or from Voices flashed white
        // (owner, 2026-11-30). Non-opaque, the theme colour sent by the page (hbTheme) shows through instead.
        webView?.isOpaque = false
        // From 1.1.5 (5): the page sends its theme's background (capacitor-bridge.js HBStatusBar, message "hbTheme"), so the
        // strips the page doesn't draw (under the tab bar, past the end of a page) match the app's day/night theme instead of
        // the phone's light/dark setting (a white band under Voices; owner, 2026-11-26).
        let theme = ThemeHandler()
        theme.controller = self
        themeHandler = theme
        webView?.configuration.userContentController.add(theme, name: "hbTheme")
        // The 9 AM sprint (timer.js): start / update / end the Live Activity, and hand over its push-to-start token
        let sprint = SprintHandler()
        sprintHandler = sprint
        webView?.configuration.userContentController.addScriptMessageHandler(sprint, contentWorld: .page, name: "hbSprint")
        guard let webView = webView, let capacitorDelegate = webView.navigationDelegate else { return }
        let guardDelegate = NavigationGuard(wrapping: capacitorDelegate)
        navigationGuard = guardDelegate                  // the web view holds its navigation delegate weakly
        webView.navigationDelegate = guardDelegate
    }
}

// The page's theme colours, from capacitor-bridge.js: { top: "#rrggbb", back: "#rrggbb" }. Held weakly both ways.
final class ThemeHandler: NSObject, WKScriptMessageHandler {
    weak var controller: MainViewController?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let back = body["back"] as? String,
              let color = UIColor.capacitor.color(fromHex: back) else { return }
        DispatchQueue.main.async { [weak self] in self?.controller?.applyPageBackground(color) }
    }
}

// Sits between the web view and Capacitor's navigation delegate: drops "cancelled" failures, forwards everything else
// (including all the methods it doesn't implement itself) to Capacitor untouched.
final class NavigationGuard: NSObject, WKNavigationDelegate {
    private weak var inner: WKNavigationDelegate?

    init(wrapping inner: WKNavigationDelegate) {
        self.inner = inner
        super.init()
    }

    private static func isInterruption(_ error: Error) -> Bool {
        let e = error as NSError
        if e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled { return true }
        if e.domain == "WebKitErrorDomain" && e.code == 102 { return true }    // frame load interrupted
        return false
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if NavigationGuard.isInterruption(error) { return }
        inner?.webView?(webView, didFail: navigation, withError: error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if NavigationGuard.isInterruption(error) { return }
        inner?.webView?(webView, didFailProvisionalNavigation: navigation, withError: error)
    }

    override func responds(to aSelector: Selector!) -> Bool {
        return super.responds(to: aSelector) || (inner?.responds(to: aSelector) ?? false)
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        if let inner = inner, inner.responds(to: aSelector) { return inner }
        return super.forwardingTarget(for: aSelector)
    }
}


// ---- The 9 AM sprint's Live Activity (2026-12-25) ----
// Must match HourWidget.swift's SprintAttributes field for field (ActivityKit matches the type by name; the push that starts
// one from the server names it "SprintAttributes" and sends endEpoch/title and done/total as JSON).
struct SprintAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable { var done: Int; var total: Int }
    var endEpoch: Double
    var title: String
}

enum SprintLive {
    static let tokenKey = "hb.sprint.lat"

    // iOS 17.2+: the token that lets the 09:00 push start the countdown by itself (sent to the server by timer.js)
    static func watchTokens() {
        if #available(iOS 17.2, *) {
            Task {
                for await data in Activity<SprintAttributes>.pushToStartTokenUpdates {
                    let hex = data.map { String(format: "%02x", $0) }.joined()
                    UserDefaults.standard.set(hex, forKey: tokenKey)
                }
            }
        }
    }

    static func start(end: Double, done: Int, total: Int) {
        guard #available(iOS 16.2, *), ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        let endDate = Date(timeIntervalSince1970: end)
        guard endDate > Date() else { return }
        let state = SprintAttributes.ContentState(done: done, total: total)
        // the push may have started this very sprint already: keep that one, just bring it up to date
        if let same = Activity<SprintAttributes>.activities.first(where: { abs($0.attributes.endEpoch - end) < 3 }) {
            Task { await same.update(ActivityContent(state: state, staleDate: endDate)) }
            return
        }
        for a in Activity<SprintAttributes>.activities { Task { await a.end(nil, dismissalPolicy: .immediate) } }
        _ = try? Activity.request(attributes: SprintAttributes(endEpoch: end, title: "The 9 AM sprint"),
                                  content: ActivityContent(state: state, staleDate: endDate), pushType: nil)
    }

    static func update(done: Int, total: Int) {
        guard #available(iOS 16.2, *) else { return }
        for a in Activity<SprintAttributes>.activities {
            let end = Date(timeIntervalSince1970: a.attributes.endEpoch)
            Task { await a.update(ActivityContent(state: .init(done: done, total: total), staleDate: end)) }
        }
    }

    static func end(done: Int?, total: Int) {
        guard #available(iOS 16.2, *) else { return }
        for a in Activity<SprintAttributes>.activities {
            let final = done.map { SprintAttributes.ContentState(done: $0, total: total) } ?? a.content.state
            Task { await a.end(ActivityContent(state: final, staleDate: nil), dismissalPolicy: .after(Date().addingTimeInterval(60))) }
        }
    }

    // A sprint that ran out while the app was closed: clear it off the lock screen when the app comes back
    static func tidy() {
        guard #available(iOS 16.2, *) else { return }
        for a in Activity<SprintAttributes>.activities where Date(timeIntervalSince1970: a.attributes.endEpoch) < Date().addingTimeInterval(-5) {
            Task { await a.end(nil, dismissalPolicy: .immediate) }
        }
    }
}

// Messages from timer.js: { op: "start", end: <ms>, done, total } / "update" / "end" / "token" (replies with the token)
final class SprintHandler: NSObject, WKScriptMessageHandlerWithReply {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard let body = message.body as? [String: Any], let op = body["op"] as? String else { replyHandler(nil, nil); return }
        let done = (body["done"] as? NSNumber)?.intValue ?? 0
        let total = (body["total"] as? NSNumber)?.intValue ?? 3
        DispatchQueue.main.async {
            switch op {
            case "start":
                if let end = (body["end"] as? NSNumber)?.doubleValue, end > 0 { SprintLive.start(end: end / 1000, done: done, total: total) }
                replyHandler(true, nil)
            case "update": SprintLive.update(done: done, total: total); replyHandler(true, nil)
            case "end": SprintLive.end(done: nil, total: total); replyHandler(true, nil)
            case "token": replyHandler(UserDefaults.standard.string(forKey: SprintLive.tokenKey), nil)
            default: replyHandler(nil, nil)
            }
        }
    }
}
