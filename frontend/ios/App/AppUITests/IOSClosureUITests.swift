import XCTest
import UIKit

/// Real WebView flows; credentials/control token are injected into a private xctestrun.
/// No authentication bypass, session injection or remote API is used.
final class IOSClosureUITests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "be.bbmf.club")
    private enum QAError: Error { case missingConfiguration, controlUnavailable }

    override func record(_ issue: XCTIssue) {
        if app.state == .runningForeground { proof("failure-\(name)") }
        super.record(issue)
    }

    override func setUpWithError() throws {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
        try network("online")
    }

    override func tearDownWithError() throws {
        try network("online")
        app.terminate()
        XCUIDevice.shared.orientation = .portrait
    }

    private func network(_ mode: String) throws {
        guard let token = ProcessInfo.processInfo.environment["IOS_QA_CONTROL_TOKEN"], !token.isEmpty else {
            XCTFail("Private XCTest control configuration missing")
            throw QAError.missingConfiguration
        }
        var request = URLRequest(url: URL(string: "https://127.0.0.1:9443/__iosqa/network")!)
        request.httpMethod = "POST"
        request.timeoutInterval = 8
        request.setValue(token, forHTTPHeaderField: "X-IOS-QA-Token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["mode": mode])
        let completed = DispatchSemaphore(value: 0)
        var status = 0
        URLSession.shared.dataTask(with: request) { _, response, _ in
            status = (response as? HTTPURLResponse)?.statusCode ?? 0
            completed.signal()
        }.resume()
        guard completed.wait(timeout: .now() + 12) == .success, status == 200 else {
            XCTFail("Local TLS XCTest control unavailable (HTTP \(status))")
            throw QAError.controlUnavailable
        }
    }

    private func text(_ value: String) -> XCUIElement {
        app.staticTexts.matching(NSPredicate(format: "label CONTAINS[cd] %@", value)).firstMatch
    }

    private func wait(_ condition: @escaping () -> Bool, timeout: TimeInterval = 30, message: String) {
        let expectation = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in condition() }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: timeout), .completed, message)
    }

    private func proof(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func open(_ name: String) {
        let menu = app.buttons["Menu"]
        if menu.exists { menu.tap() }
        let link = app.links[name].firstMatch
        XCTAssertTrue(link.waitForExistence(timeout: 15), "Missing navigation: \(name)")
        link.tap()
    }

    private func freshLoginPage() {
        app.terminate()
        app.launch()
        wait({ self.app.buttons["Se connecter"].exists || self.app.buttons["Menu"].exists }, timeout: 180,
             message: "App did not reach login or dashboard")
        if app.buttons["Menu"].exists {
            app.buttons["Menu"].tap()
            let logout = app.buttons["Déconnexion"]
            if !logout.waitForExistence(timeout: 5), app.buttons["Menu"].exists {
                app.buttons["Menu"].tap()
            }
            XCTAssertTrue(logout.waitForExistence(timeout: 10), "Logout navigation did not open")
            logout.tap()
        }
        XCTAssertTrue(app.buttons["Se connecter"].waitForExistence(timeout: 20))
    }

    private func fill(_ username: String) throws {
        let password = try XCTUnwrap(ProcessInfo.processInfo.environment["IOS_QA_PASSWORD"])
        XCTAssertFalse(password.isEmpty)
        let field = app.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 15))
        field.tap()
        field.typeText(username)
        let secure = app.secureTextFields.firstMatch
        secure.tap()
        secure.typeText(password)
    }

    private func dashboard(_ username: String) {
        XCTAssertTrue(text(username).waitForExistence(timeout: 30), "Authenticated account not shown")
        XCTAssertTrue(text("Rôle attribué").exists)
    }

    private func login(_ username: String) throws {
        freshLoginPage()
        try fill(username)
        app.buttons["Se connecter"].tap()
        dashboard(username)
    }

    private func role(_ username: String, player: Bool) throws {
        try login(username)
        proof("\(username)-dashboard")
        app.buttons["Menu"].tap()
        XCTAssertFalse(app.links["Administration"].exists)
        XCTAssertEqual(app.links["Joueurs"].exists, !player)
        proof("\(username)-navigation-permissions")
        app.links["Matchs"].tap()
        XCTAssertTrue(text("Gestion des Matchs").waitForExistence(timeout: 20))
        XCTAssertEqual(app.buttons["Nouveau Match"].exists, !player)
        proof("\(username)-matches-permissions")
        open("Mon profil")
        XCTAssertTrue(app.textFields.firstMatch.waitForExistence(timeout: 20))
        open("Vie du club")
        XCTAssertTrue(app.buttons["Informations du club"].waitForExistence(timeout: 20))
        app.buttons["Informations du club"].tap()
        proof("\(username)-club-information")
    }

    func testCoachRole() throws { try role("ioscoach", player: false) }
    func testStaffRole() throws { try role("iosstaff", player: false) }
    func testCoachPlayerRole() throws { try role("ioshybrid", player: false) }
    func testPlayerRole() throws { try role("iosplayer", player: true) }

    func testOfflineLoginRetainsInputAndRecovers() throws {
        freshLoginPage()
        try fill("iosplayer")
        try network("offline")
        app.buttons["Se connecter"].tap()
        XCTAssertTrue(text("Impossible de contacter le serveur").waitForExistence(timeout: 20))
        XCTAssertEqual(app.textFields.firstMatch.value as? String, "iosplayer")
        XCTAssertTrue(app.buttons["Se connecter"].isEnabled)
        proof("offline-login-retryable")
        try network("online")
        app.buttons["Se connecter"].tap()
        dashboard("iosplayer")
        proof("offline-login-recovered")
    }

    func testStalledLoginStopsAfterTimeout() throws {
        freshLoginPage()
        try fill("iosplayer")
        try network("stalled")
        app.buttons["Se connecter"].tap()
        XCTAssertTrue(text("Le serveur ne répond pas").waitForExistence(timeout: 20))
        XCTAssertTrue(app.buttons["Se connecter"].isEnabled)
        XCTAssertEqual(app.textFields.firstMatch.value as? String, "iosplayer")
        proof("stalled-login-bounded")
        try network("online")
        app.buttons["Se connecter"].tap()
        dashboard("iosplayer")
    }

    func testOfflineLogoutStaysLoggedOutAcrossRelaunch() throws {
        try login("iosplayer")
        try network("offline")
        app.buttons["Menu"].tap()
        app.buttons["Déconnexion"].tap()
        XCTAssertTrue(app.buttons["Se connecter"].waitForExistence(timeout: 20))
        app.terminate()
        app.launch()
        XCTAssertTrue(app.buttons["Se connecter"].waitForExistence(timeout: 40))
        XCTAssertFalse(text("Rôle attribué").exists)
        proof("offline-logout-relaunch")
        try network("online")
        app.terminate()
        app.launch()
        XCTAssertTrue(app.buttons["Se connecter"].waitForExistence(timeout: 40))
        XCTAssertFalse(text("Rôle attribué").exists)
        try fill("iosplayer")
        app.buttons["Se connecter"].tap()
        dashboard("iosplayer")
    }

    func testSessionSurvivesForcedRelaunch() throws {
        try login("ioscoach")
        app.terminate()
        app.launch()
        dashboard("ioscoach")
        proof("native-session-restored")
    }

    func testOfflineProfileSaveRetainsInputAndRecovers() throws {
        try login("iosstaff")
        open("Mon profil")
        let field = app.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 20))
        field.tap()
        field.typeText(" QA")
        let entered = field.value as? String
        let done = app.toolbars.buttons["Done"].firstMatch
        XCTAssertTrue(done.waitForExistence(timeout: 5), "Keyboard dismissal control missing")
        done.tap()
        wait({ !self.app.keyboards.firstMatch.exists }, message: "Keyboard did not dismiss")
        try network("offline")
        let save = app.buttons["Enregistrer ma fiche"]
        for _ in 0..<5 {
            if save.isHittable && save.frame.maxY <= app.frame.maxY - 30 { break }
            app.webViews.firstMatch.swipeUp()
        }
        XCTAssertTrue(save.isHittable)
        save.tap()
        XCTAssertTrue(text("La fiche n’a pu être enregistrée").exists ||
                      text("La fiche n’a pas pu être enregistrée").waitForExistence(timeout: 20))
        XCTAssertEqual(field.value as? String, entered)
        XCTAssertTrue(save.isEnabled)
        proof("offline-profile-input-retained")
        try network("online")
        save.tap()
        XCTAssertTrue(text("Votre fiche a été enregistrée").waitForExistence(timeout: 20))
        proof("offline-profile-recovered")
    }

    func testProfileKeyboardRotationAndSafeAreas() throws {
        try login("iosstaff")
        open("Mon profil")
        let field = app.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 20))
        field.tap()
        field.typeText(" QA")
        let entered = field.value as? String
        wait({ self.app.keyboards.firstMatch.exists }, message: "Software keyboard not visible")
        XCTAssertTrue(field.isHittable)
        XCTAssertGreaterThanOrEqual(app.staticTexts["BMF Bruxelles"].firstMatch.frame.minY, app.frame.minY + 40)
        proof("profile-portrait-keyboard")
        for orientation in [UIDeviceOrientation.landscapeLeft, .landscapeRight] {
            XCUIDevice.shared.orientation = orientation
            wait({ self.app.frame.width > self.app.frame.height }, message: "Rotation did not reach landscape")
            wait({ field.isHittable && self.app.keyboards.firstMatch.exists &&
                field.frame.maxY <= self.app.keyboards.firstMatch.frame.minY + 2 },
                timeout: 10, message: "Focused field did not settle above the keyboard after rotation")
            XCTAssertEqual(field.value as? String, entered)
            XCTAssertTrue(field.isHittable)
            XCTAssertGreaterThanOrEqual(field.frame.minX, app.frame.minX + 40)
            XCTAssertLessThanOrEqual(field.frame.maxX, app.frame.maxX - 40)
            if app.keyboards.firstMatch.exists {
                XCTAssertLessThanOrEqual(field.frame.maxY, app.keyboards.firstMatch.frame.minY + 2)
            }
            proof("profile-landscape-\(orientation.rawValue)-keyboard")
        }
        XCUIDevice.shared.orientation = .portrait
        XCTAssertEqual(field.value as? String, entered)
        proof("profile-return-portrait")
        app.toolbars.buttons["Done"].firstMatch.tap()
        wait({ !self.app.keyboards.firstMatch.exists }, message: "Keyboard did not dismiss")
        let footer = text("Espace du club")
        for _ in 0..<8 {
            if footer.isHittable && footer.frame.maxY <= app.frame.maxY - 20 { break }
            app.webViews.firstMatch.swipeUp()
        }
        XCTAssertTrue(footer.isHittable)
        XCTAssertLessThanOrEqual(footer.frame.maxY, app.frame.maxY - 20)
        proof("profile-bottom-safe-area")
    }
}
