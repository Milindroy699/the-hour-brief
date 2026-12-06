// Home-screen widget (2026-12-03): today's date and the lead story of AI, Business and Markets, from /widget.json
// (written on every deploy by tools/seo/build.mjs). Tapping a story opens it in the app; the rest opens today.
import WidgetKit
import SwiftUI

private let site = "https://the-hour-brief.vercel.app"

struct Story: Codable, Hashable { let id: String; let lane: String; let title: String }
struct Feed: Codable { let date: String; let items: [Story] }

struct BriefEntry: TimelineEntry {
    let date: Date
    let feed: Feed?
}

struct Provider: TimelineProvider {
    private let cacheKey = "hb.widget.feed"
    private var cached: Feed? {
        guard let d = UserDefaults.standard.data(forKey: cacheKey) else { return nil }
        return try? JSONDecoder().decode(Feed.self, from: d)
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
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Asia/Kolkata")!
        let now = Date()
        let f = DateFormatter(); f.calendar = cal; f.timeZone = cal.timeZone; f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
        let today = f.string(from: now)
        var seven = cal.date(bySettingHour: 7, minute: 10, second: 0, of: now)!
        if (feed?.date ?? "") != today && now >= seven { return now.addingTimeInterval(15 * 60) }
        if seven <= now { seven = cal.date(byAdding: .day, value: 1, to: seven)! }
        return min(seven, now.addingTimeInterval(2 * 3600))
    }

    func placeholder(in context: Context) -> BriefEntry { BriefEntry(date: Date(), feed: Provider.sample) }

    func getSnapshot(in context: Context, completion: @escaping (BriefEntry) -> Void) {
        completion(BriefEntry(date: Date(), feed: cached ?? Provider.sample))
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
            completion(Timeline(entries: [BriefEntry(date: Date(), feed: feed)], policy: .after(Provider.nextCheck(feed: feed))))
        }.resume()
    }
}

// follows the phone's light/dark setting: night sky in dark mode, warm paper by day
struct Palette {
    let dark: Bool
    var violet: Color { dark ? Color(red: 0.62, green: 0.53, blue: 0.88) : Color(red: 0.36, green: 0.24, blue: 0.59) }
    var ink: Color { dark ? Color(red: 0.95, green: 0.94, blue: 0.98) : Color(red: 0.12, green: 0.11, blue: 0.18) }
    var name: Color { dark ? .white : Color(red: 0.09, green: 0.10, blue: 0.11) }
    var chip: Color { dark ? Color(red: 0.16, green: 0.13, blue: 0.33) : Color(red: 0.91, green: 0.88, blue: 0.98) }
    var sky: LinearGradient {
        dark ? LinearGradient(colors: [Color(red: 0.10, green: 0.086, blue: 0.22), Color(red: 0.059, green: 0.055, blue: 0.133)], startPoint: .top, endPoint: .bottom)
             : LinearGradient(colors: [Color(red: 0.98, green: 0.97, blue: 0.95), Color(red: 0.95, green: 0.93, blue: 0.98)], startPoint: .top, endPoint: .bottom)
    }
}

struct BriefView: View {
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var scheme
    let entry: BriefEntry
    private var pal: Palette { Palette(dark: scheme == .dark) }

    private var stories: [Story] {
        var seen = Set<String>(), out = [Story]()
        for s in entry.feed?.items ?? [] where !seen.contains(s.lane) { seen.insert(s.lane); out.append(s) }
        return Array(out.prefix(family == .systemSmall ? 1 : 3))
    }
    private var dateText: String {
        guard let d = entry.feed?.date, !d.isEmpty else { return "" }
        let p = DateFormatter(); p.dateFormat = "yyyy-MM-dd"; p.locale = Locale(identifier: "en_US_POSIX")
        guard let day = p.date(from: d) else { return d }
        let f = DateFormatter(); f.dateFormat = family == .systemSmall ? "d MMM" : "EEE d MMM"; f.locale = Locale(identifier: "en_GB")
        return f.string(from: day)
    }
    private func link(_ s: Story) -> URL {
        URL(string: "\(site)/archive/\(entry.feed?.date ?? "").html?src=widget#\(s.id)")!
    }

    var body: some View {
        VStack(alignment: .leading, spacing: family == .systemLarge ? 14 : 8) {
            HStack(spacing: 6) {
                Text("⏳").font(.system(size: 13))
                Text("The Hour Brief").font(.system(size: 14, weight: .bold, design: .serif)).foregroundColor(pal.name).lineLimit(1)
                Spacer(minLength: 4)
                Text(dateText).font(.system(size: 11, weight: .medium)).foregroundColor(pal.violet).lineLimit(1)
            }
            if stories.isEmpty {
                Spacer()
                Text("Today's brief is on its way").font(.system(size: 13, design: .serif)).foregroundColor(pal.ink)
                Spacer()
            } else {
                ForEach(stories, id: \.self) { s in
                    Link(destination: link(s)) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(s.lane.uppercased()).font(.system(size: 9, weight: .bold)).kerning(0.8).foregroundColor(pal.violet)
                            Text(s.title).font(.system(size: family == .systemSmall ? 14 : 13, design: .serif)).foregroundColor(pal.ink)
                                .lineLimit(family == .systemSmall ? 5 : (family == .systemLarge ? 4 : 2))
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    if family != .systemSmall { Spacer(minLength: 0) }
                }
                if family != .systemSmall {
                    Link(destination: URL(string: site + "/?src=widget#quiz")!) {
                        Text("🧠  Today's quiz · 5 questions, 1 minute  →")
                            .font(.system(size: 11, weight: .semibold)).foregroundColor(pal.ink).lineLimit(1)
                            .padding(.horizontal, 10).padding(.vertical, 5)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(RoundedRectangle(cornerRadius: 10).fill(pal.chip))
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetURL(URL(string: site + "/?src=widget"))
        .modifier(SkyBackground(sky: pal.sky))
    }
}

struct SkyBackground: ViewModifier {
    let sky: LinearGradient
    func body(content: Content) -> some View {
        if #available(iOS 17.0, *) {
            content.containerBackground(for: .widget) { sky }
        } else {
            content.padding(14).background(sky)
        }
    }
}

@main
struct HourWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HourBriefToday", provider: Provider()) { entry in BriefView(entry: entry) }
            .configurationDisplayName("Today's brief")
            .description("The lead story in AI, business and markets, fresh every morning.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}
