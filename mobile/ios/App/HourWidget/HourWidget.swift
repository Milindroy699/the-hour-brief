// Home-screen widget v2 (2026-12-12, matching Android's HourWidget.java v2): one featured story over its own picture (AI in
// the morning, Business at midday, Markets after the close), the brand's night-violet cover, section-coloured chips, and
// Listen / Quiz in one tap. Three sizes: small (the story), medium (story + bar), large (story, the other two lanes, bar).
// Stories come from /widget.json (written on every deploy by tools/seo/build.mjs); pictures from the day's story art on R2
// (social/art/<date>/<lane>-1.jpg, made by story-art.yml). Android also shows the reader's streak; on iPhone that needs an
// App Group shared with the app, which this build doesn't have yet, so the bar offers today's quiz instead.
import WidgetKit
import SwiftUI
import UIKit
import ActivityKit

private let site = "https://the-hour-brief.vercel.app"
private let art = "https://pub-1dafea4a948540db8413a044895e083c.r2.dev/social/art/"
private let lanes = ["ai", "biz", "mkt"]

struct Story: Codable, Hashable { let id: String; let lane: String; let title: String }
struct Feed: Codable { let date: String; let items: [Story] }

struct BriefEntry: TimelineEntry {
    let date: Date
    let feed: Feed?
    let pics: [String: Data]
}

private var ist: Calendar {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = TimeZone(identifier: "Asia/Kolkata")!
    return c
}
private func istDay(_ d: Date) -> String {
    let f = DateFormatter(); f.calendar = ist; f.timeZone = ist.timeZone; f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
    return f.string(from: d)
}

struct Provider: TimelineProvider {
    private let cacheKey = "hb.widget.feed"
    private let picsKey = "hb.widget.pics2"
    private var cached: Feed? {
        guard let d = UserDefaults.standard.data(forKey: cacheKey) else { return nil }
        return try? JSONDecoder().decode(Feed.self, from: d)
    }
    private var cachedPics: (String, [String: Data]) {
        guard let o = UserDefaults.standard.dictionary(forKey: picsKey), let day = o["date"] as? String, let p = o["pics"] as? [String: Data] else { return ("", [:]) }
        return (day, p)
    }
    static let sample = Feed(date: "", items: [
        Story(id: "ai-1", lane: "AI & Tech", title: "The day's biggest AI story, in one line"),
        Story(id: "biz-1", lane: "Business", title: "What moved in business in India and worldwide"),
        Story(id: "mkt-1", lane: "Markets", title: "How Sensex and Nifty closed, and why"),
    ])

    // When to look again (owner, 2026-12-06: the widget still showed yesterday the next day). Today's edition already
    // here: just after 7:10 IST tomorrow, or in 2 hours, whichever comes first. Still yesterday's after 7:10: in 15
    // minutes. iOS may stretch these, but asking for the morning slot by name is what gets the new edition promptly.
    static func nextCheck(feed: Feed?) -> Date {
        let cal = ist, now = Date()
        var seven = cal.date(bySettingHour: 7, minute: 10, second: 0, of: now)!
        if (feed?.date ?? "") != istDay(now) && now >= seven { return now.addingTimeInterval(15 * 60) }
        if seven <= now { seven = cal.date(byAdding: .day, value: 1, to: seven)! }
        return min(seven, now.addingTimeInterval(2 * 3600))
    }

    func placeholder(in context: Context) -> BriefEntry { BriefEntry(date: Date(), feed: Provider.sample, pics: [:]) }

    func getSnapshot(in context: Context, completion: @escaping (BriefEntry) -> Void) {
        completion(BriefEntry(date: Date(), feed: cached ?? Provider.sample, pics: cachedPics.1))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<BriefEntry>) -> Void) {
        var req = URLRequest(url: URL(string: site + "/widget.json")!)
        req.cachePolicy = .reloadIgnoringLocalCacheData
        req.timeoutInterval = 10
        URLSession.shared.dataTask(with: req) { data, _, _ in
            var feed = cached
            if let data = data, let f = try? JSONDecoder().decode(Feed.self, from: data), !f.items.isEmpty {
                feed = f
                UserDefaults.standard.set(data, forKey: cacheKey)
            }
            loadPics(for: feed?.date ?? "") { pics in
                // one entry now, and one at each lane change (11:00 Business, 15:30 Markets) before the next check
                let until = Provider.nextCheck(feed: feed), now = Date(), cal = ist
                var dates = [now]
                for (h, m) in [(11, 0), (15, 30)] {
                    if let t = cal.date(bySettingHour: h, minute: m, second: 5, of: now), t > now, t < until { dates.append(t) }
                }
                completion(Timeline(entries: dates.map { BriefEntry(date: $0, feed: feed, pics: pics) }, policy: .after(until)))
            }
        }.resume()
    }

    // The three lanes' lead pictures, fetched once per edition and kept small (widgets have a tight memory limit).
    private func loadPics(for day: String, done: @escaping ([String: Data]) -> Void) {
        let (have, old) = cachedPics
        if day.isEmpty || (have == day && old.count == lanes.count) { done(old); return }
        var got = [String: Data](), left = lanes.count
        let lock = NSLock()
        for lane in lanes {
            var r = URLRequest(url: URL(string: "\(art)\(day)/\(lane)-1.jpg")!)
            r.timeoutInterval = 10
            URLSession.shared.dataTask(with: r) { data, resp, _ in
                var small: Data? = nil
                if let data = data, (resp as? HTTPURLResponse)?.statusCode == 200, let img = UIImage(data: data) { small = shrink(img) }
                lock.lock()
                if let s = small { got[lane] = s }
                left -= 1
                let finished = left == 0
                lock.unlock()
                if finished {
                    let pics = got.isEmpty && have == day ? old : got
                    if !got.isEmpty { UserDefaults.standard.set(["date": day, "pics": got], forKey: picsKey) }
                    done(pics)
                }
            }.resume()
        }
    }
    private func shrink(_ img: UIImage) -> Data? {
        let w: CGFloat = 640, scale = min(1, w / max(img.size.width, 1))
        let size = CGSize(width: img.size.width * scale, height: img.size.height * scale)
        let fmt = UIGraphicsImageRendererFormat(); fmt.scale = 1
        let out = UIGraphicsImageRenderer(size: size, format: fmt).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }
        return out.jpegData(compressionQuality: 0.78)
    }
}

// The night-violet cover, in light and dark mode alike (as on Android)
private enum Ink {
    static let top = Color(red: 0x1E / 255, green: 0x19 / 255, blue: 0x42 / 255)
    static let bottom = Color(red: 0x0C / 255, green: 0x0A / 255, blue: 0x1C / 255)
    static let text = Color(red: 0xF1 / 255, green: 0xEE / 255, blue: 0xFC / 255)
    static let soft = Color(red: 0xDC / 255, green: 0xD2 / 255, blue: 0xFF / 255)
    static let rule = Color(red: 0x2E / 255, green: 0x27 / 255, blue: 0x56 / 255)
    static let violet = Color(red: 0x7C / 255, green: 0x5C / 255, blue: 0xFF / 255)
    static let violetDeep = Color(red: 0x5B / 255, green: 0x3E / 255, blue: 0xE6 / 255)
    static func chip(_ lane: String) -> Color {
        lane == "biz" ? Color(red: 0x12 / 255, green: 0xA3 / 255, blue: 0x8A / 255).opacity(0.85)
            : lane == "mkt" ? Color(red: 0xE0 / 255, green: 0x90 / 255, blue: 0x2A / 255).opacity(0.85)
            : violet.opacity(0.85)
    }
    static var sky: LinearGradient { LinearGradient(colors: [top, bottom], startPoint: .top, endPoint: .bottom) }
}

struct BriefView: View {
    @Environment(\.widgetFamily) var family
    let entry: BriefEntry

    private func laneKey(_ s: Story) -> String { String(s.id.split(separator: "-").first ?? "ai") }
    private var byLane: [String: Story] {
        var m = [String: Story]()
        for s in entry.feed?.items ?? [] where m[laneKey(s)] == nil { m[laneKey(s)] = s }
        return m
    }
    // the featured lane by the clock (IST): AI until 11, Business until 15:30, then Markets (after the close)
    private var lead: String {
        let c = ist.dateComponents([.hour, .minute], from: entry.date)
        let mins = (c.hour ?? 0) * 60 + (c.minute ?? 0)
        let want = mins < 11 * 60 ? "ai" : mins < 15 * 60 + 30 ? "biz" : "mkt"
        return byLane[want] != nil ? want : (lanes.first { byLane[$0] != nil } ?? want)
    }
    private var dateText: String {
        guard let d = entry.feed?.date, !d.isEmpty else { return "" }
        let p = DateFormatter(); p.dateFormat = "yyyy-MM-dd"; p.locale = Locale(identifier: "en_US_POSIX")
        guard let day = p.date(from: d) else { return d }
        let f = DateFormatter(); f.dateFormat = family == .systemSmall ? "d MMM" : "EEE d MMM"; f.locale = Locale(identifier: "en_GB")
        return f.string(from: day)
    }
    private func link(_ s: Story) -> URL { URL(string: "\(site)/archive/\(entry.feed?.date ?? "").html?src=widget#\(s.id)")! }

    var body: some View {
        let hero = byLane[lead]
        VStack(spacing: 0) {
            heroView(hero)
            if family == .systemLarge {
                ForEach(lanes.filter { $0 != lead && byLane[$0] != nil }.prefix(2), id: \.self) { k in
                    Rectangle().fill(Ink.rule).frame(height: 1)
                    Link(destination: link(byLane[k]!)) { row(byLane[k]!, lane: k) }
                }
            }
            if family != .systemSmall { bar }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .widgetURL(URL(string: hero.map { link($0).absoluteString } ?? site + "/?src=widget"))
        .modifier(SkyBackground())
    }

    @ViewBuilder private func heroView(_ hero: Story?) -> some View {
        let content = ZStack(alignment: .bottomLeading) {
            GeometryReader { g in
                if let d = entry.pics[lead], let img = UIImage(data: d) {
                    Image(uiImage: img).resizable().scaledToFill().frame(width: g.size.width, height: g.size.height).clipped()
                } else {
                    RadialGradient(colors: [Ink.violet.opacity(0.55), Ink.top, Ink.bottom], center: .topTrailing, startRadius: 4, endRadius: max(g.size.width, g.size.height))
                }
            }
            LinearGradient(colors: [Ink.bottom.opacity(0.35), Ink.bottom.opacity(0.97)], startPoint: .top, endPoint: .bottom)
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 5) {
                    Text("⏳").font(.system(size: 12))
                    Text("The Hour Brief").font(.system(size: 13, weight: .bold, design: .serif)).foregroundColor(.white).lineLimit(1)
                    Spacer(minLength: 4)
                    Text(dateText).font(.system(size: 11, weight: .semibold)).foregroundColor(Ink.soft).lineLimit(1)
                }
                Spacer(minLength: 0)
                Text((hero?.lane ?? "Today").uppercased())
                    .font(.system(size: 9, weight: .heavy)).kerning(0.8).foregroundColor(.white)
                    .padding(.horizontal, 7).padding(.vertical, 3)
                    .background(Capsule().fill(Ink.chip(lead)))
                Text(hero?.title ?? "Today's brief lands at 7 AM")
                    .font(.system(size: family == .systemSmall ? 14 : 16, weight: .semibold, design: .serif))
                    .foregroundColor(.white)
                    .lineLimit(family == .systemSmall ? 4 : 3)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(12)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .clipped()
        if let h = hero, family != .systemSmall { Link(destination: link(h)) { content } } else { content }
    }

    private func row(_ s: Story, lane: String) -> some View {
        HStack(alignment: .top, spacing: 8) {
            RoundedRectangle(cornerRadius: 2).fill(Ink.chip(lane)).frame(width: 3)
            VStack(alignment: .leading, spacing: 2) {
                Text(s.lane.uppercased()).font(.system(size: 9, weight: .heavy)).kerning(0.8).foregroundColor(Ink.soft)
                Text(s.title).font(.system(size: 13, design: .serif)).foregroundColor(Ink.text).lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 12).padding(.vertical, 8)
    }

    private var bar: some View {
        HStack(spacing: 8) {
            Link(destination: URL(string: site + "/?quiz=1&src=widget")!) {
                Text("🧠  Today's quiz · 1 min").font(.system(size: 11, weight: .semibold)).foregroundColor(Ink.soft).lineLimit(1)
            }
            Spacer(minLength: 4)
            Link(destination: URL(string: site + "/?audio=1&src=widget")!) {
                Text("▶  Listen").font(.system(size: 12, weight: .bold)).foregroundColor(Ink.text)
                    .padding(.horizontal, 11).padding(.vertical, 6)
                    .background(Capsule().fill(Color.white.opacity(0.10)))
                    .overlay(Capsule().stroke(Ink.soft.opacity(0.35), lineWidth: 1))
            }
            Link(destination: URL(string: site + "/?quiz=1&src=widget")!) {
                Text("Quiz").font(.system(size: 12, weight: .bold)).foregroundColor(.white)
                    .padding(.horizontal, 13).padding(.vertical, 6)
                    .background(Capsule().fill(LinearGradient(colors: [Ink.violet, Ink.violetDeep], startPoint: .leading, endPoint: .trailing)))
            }
        }
        .padding(.horizontal, 12).padding(.vertical, 8)
        .background(Ink.bottom)
    }
}

struct SkyBackground: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 17.0, *) {
            content.containerBackground(for: .widget) { Ink.sky }
        } else {
            content.background(Ink.sky)
        }
    }
}

@main
struct HourWidgets: WidgetBundle {
    var body: some Widget {
        HourWidget()
        if #available(iOS 16.2, *) { SprintActivityWidget() }
    }
}

struct HourWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HourBriefToday", provider: Provider()) { entry in BriefView(entry: entry) }
            .configurationDisplayName("Today's brief")
            .description("Today's lead story with its picture, plus Listen and the daily quiz.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .contentMarginsDisabledIfAvailable()
    }
}

extension WidgetConfiguration {
    func contentMarginsDisabledIfAvailable() -> some WidgetConfiguration {
        if #available(iOSApplicationExtension 17.0, *) { return self.contentMarginsDisabled() }
        return self
    }
}


// ---- The 9 AM sprint's Live Activity (owner, 2026-12-25: "do a 5 min countdown timer at 9 am", on both platforms) ----
// The five minutes counting down on the lock screen and in the Dynamic Island. Started by the app when a sprint begins
// (timer.js → hbSprint → SprintLive in SceneDelegate.swift), or by the 09:00 push itself (push-to-start, api/_push.js
// sendSprint). SprintAttributes must match the app's copy in SceneDelegate.swift field for field.
struct SprintAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable { var done: Int; var total: Int }
    var endEpoch: Double
    var title: String
}

@available(iOS 16.2, *)
struct SprintActivityWidget: Widget {
    private static let gold = Color(red: 0xF2 / 255, green: 0xC9 / 255, blue: 0x4C / 255)
    private static func end(_ a: SprintAttributes) -> Date { Date(timeIntervalSince1970: a.endEpoch) }
    private static func link(_ a: SprintAttributes) -> URL {
        URL(string: "\(site)/?timer=1&end=\(Int(a.endEpoch * 1000))&src=live-activity")!
    }
    private static func clock(_ a: SprintAttributes, _ size: CGFloat) -> some View {
        Text(timerInterval: Date()...max(Date(), end(a)), countsDown: true)
            .font(.system(size: size, weight: .bold, design: .rounded))
            .monospacedDigit()
            .foregroundColor(.white)
    }
    private static func steps(_ s: SprintAttributes.ContentState) -> some View {
        HStack(spacing: 6) {
            ForEach(0..<max(1, s.total), id: \.self) { i in
                Capsule().fill(i < s.done ? gold : Color.white.opacity(0.22)).frame(width: 22, height: 6)
            }
        }
    }

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: SprintAttributes.self) { ctx in
            HStack(alignment: .center, spacing: 14) {
                ZStack {
                    Circle().stroke(Color.white.opacity(0.16), lineWidth: 6)
                    Circle().trim(from: 0, to: 0.75).stroke(SprintActivityWidget.gold, style: StrokeStyle(lineWidth: 6, lineCap: .round)).rotationEffect(.degrees(-90))
                    Image(systemName: "timer").font(.system(size: 20, weight: .semibold)).foregroundColor(SprintActivityWidget.gold)
                }
                .frame(width: 50, height: 50)
                VStack(alignment: .leading, spacing: 4) {
                    Text(ctx.isStale ? "TIME\u{2019}S UP" : "THE 5-MINUTE SPRINT").font(.system(size: 11, weight: .bold)).tracking(1.4).foregroundColor(SprintActivityWidget.gold)
                    Text("Brief · Quiz · The Hour Word").font(.system(size: 14, weight: .semibold)).foregroundColor(Ink.text).lineLimit(1)
                    SprintActivityWidget.steps(ctx.state)
                }
                Spacer(minLength: 4)
                if ctx.isStale {
                    Text("Open").font(.system(size: 15, weight: .bold)).foregroundColor(Ink.soft)
                } else {
                    SprintActivityWidget.clock(ctx.attributes, 34).frame(maxWidth: 96, alignment: .trailing).multilineTextAlignment(.trailing)
                }
            }
            .padding(16)
            .activityBackgroundTint(Ink.top)
            .activitySystemActionForegroundColor(.white)
            .widgetURL(SprintActivityWidget.link(ctx.attributes))
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label("Sprint", systemImage: "timer").font(.system(size: 14, weight: .semibold)).foregroundColor(SprintActivityWidget.gold)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    SprintActivityWidget.clock(ctx.attributes, 26).frame(maxWidth: 90, alignment: .trailing).multilineTextAlignment(.trailing)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        Text("Brief · Quiz · The Hour Word").font(.system(size: 13, weight: .medium)).foregroundColor(Ink.soft)
                        Spacer()
                        SprintActivityWidget.steps(ctx.state)
                    }
                }
            } compactLeading: {
                Image(systemName: "timer").foregroundColor(SprintActivityWidget.gold)
            } compactTrailing: {
                SprintActivityWidget.clock(ctx.attributes, 14).frame(maxWidth: 44).multilineTextAlignment(.trailing)
            } minimal: {
                Image(systemName: "timer").foregroundColor(SprintActivityWidget.gold)
            }
            .widgetURL(SprintActivityWidget.link(ctx.attributes))
            .keylineTint(SprintActivityWidget.gold)
        }
    }
}
