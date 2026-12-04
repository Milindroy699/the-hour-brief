// Notification Service Extension (2026-12-04): shows the story picture in iPhone pushes (Android already does) and
// reports each push it receives, so growth.html can show "received" between "accepted by Apple" and "opened".
// The picture's address comes from Firebase (fcm_options.image), which api/_push.js sets with mutable-content.
import UserNotifications

class NotificationService: UNNotificationServiceExtension {
    private var handler: ((UNNotificationContent) -> Void)?
    private var content: UNMutableNotificationContent?

    override func didReceive(_ request: UNNotificationRequest, withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void) {
        handler = contentHandler
        content = request.content.mutableCopy() as? UNMutableNotificationContent
        report()
        guard let content = content,
              let opts = request.content.userInfo["fcm_options"] as? [String: Any],
              let s = opts["image"] as? String, let url = URL(string: s) else {
            contentHandler(request.content)
            return
        }
        URLSession.shared.downloadTask(with: url) { tmp, _, _ in
            if let tmp = tmp {
                let file = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent(UUID().uuidString + ".jpg")
                try? FileManager.default.moveItem(at: tmp, to: file)
                if let a = try? UNNotificationAttachment(identifier: "picture", url: file, options: nil) { content.attachments = [a] }
            }
            contentHandler(content)
        }.resume()
    }

    // counted per day as recv_ios (api/track.js); best effort, never holds the notification up
    private func report() {
        var req = URLRequest(url: URL(string: "https://the-hour-brief.vercel.app/api/track")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = #"{"event":"push_recv","platform":"ios"}"#.data(using: .utf8)
        req.timeoutInterval = 5
        URLSession.shared.dataTask(with: req).resume()
    }

    override func serviceExtensionTimeWillExpire() {
        if let h = handler, let c = content { h(c) }
    }
}
