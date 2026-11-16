import Capacitor
import WebKit

/// Await the platform cookie stores around session rotation. No values go to JS.
@objc(SessionCookieBridge)
final class SessionCookieBridge: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SessionCookieBridge"
    let jsName = "NativeSessionCookies"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "persist", returnType: CAPPluginReturnPromise)
    ]

    private func isSessionCookie(_ cookie: HTTPCookie) -> Bool {
        cookie.name == "club_refresh" && cookie.isHTTPOnly &&
            (cookie.expiresDate.map { $0 > Date() } ?? false)
    }

    @objc func restore(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            WKWebsiteDataStore.default().httpCookieStore.getAllCookies { cookies in
                cookies.filter(self.isSessionCookie).forEach { HTTPCookieStorage.shared.setCookie($0) }
                call.resolve()
            }
        }
    }

    @objc func persist(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let cookies = (HTTPCookieStorage.shared.cookies ?? []).filter(self.isSessionCookie)
            guard !cookies.isEmpty else {
                call.reject("Le cookie de session natif persistant est absent.")
                return
            }
            let completed = DispatchGroup()
            for cookie in cookies {
                completed.enter()
                WKWebsiteDataStore.default().httpCookieStore.setCookie(cookie) { completed.leave() }
            }
            completed.notify(queue: .main) { call.resolve() }
        }
    }
}

final class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(SessionCookieBridge())
    }
}
