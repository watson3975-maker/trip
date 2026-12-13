import WidgetKit
import SwiftUI

// The trip app writes a small summary here each time it opens (see CapacitorView.swift, "widget").
private let appGroup = "group.com.contracapital.eoytrip"

struct Move: Decodable {
    let until: Double
    let at: Double
    let kind: String?
    let title: String?
    let sub: String?
}

struct Stay: Decodable {
    let from: Double
    let place: String?
    let nights: Int?
}

struct TripData: Decodable {
    let made: Double?
    let start: String?
    let end: String?
    let trip: String?
    let next: [Move]?
    let stays: [Stay]?
}

private func loadTrip() -> TripData? {
    guard let raw = UserDefaults(suiteName: appGroup)?.data(forKey: "widget") else { return nil }
    return try? JSONDecoder().decode(TripData.self, from: raw)
}

private func moment(_ ms: Double) -> Date { Date(timeIntervalSince1970: ms / 1000) }

struct TripEntry: TimelineEntry {
    let date: Date
    let data: TripData?

    /// the next flight or train that hasn't left more than half an hour ago
    var move: Move? { data?.next?.first { moment($0.until) > date } }
    var laterMoves: [Move] { Array((data?.next ?? []).filter { moment($0.until) > date }.dropFirst().prefix(2)) }
    /// where you sleep tonight
    var stay: Stay? { data?.stays?.last { moment($0.from) <= date } ?? data?.stays?.first }

    var dayLine: String {
        guard let s = data?.start, let e = data?.end, let start = day(s), let end = day(e) else { return data?.trip ?? "World Tour" }
        let cal = Calendar.current
        let today = cal.startOfDay(for: date)
        let total = (cal.dateComponents([.day], from: start, to: end).day ?? 0) + 1
        let n = (cal.dateComponents([.day], from: start, to: today).day ?? 0) + 1
        if n < 1 {
            let left = 1 - n
            return left == 1 ? "Trip starts tomorrow" : "Trip starts in \(left) days"
        }
        if n > total { return "Welcome home" }
        return "Day \(n) of \(total)"
    }

    private func day(_ iso: String) -> Date? {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        return f.date(from: iso)
    }
}

struct TripProvider: TimelineProvider {
    func placeholder(in context: Context) -> TripEntry { TripEntry(date: Date(), data: nil) }

    func getSnapshot(in context: Context, completion: @escaping (TripEntry) -> Void) {
        completion(TripEntry(date: Date(), data: loadTrip()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TripEntry>) -> Void) {
        let data = loadTrip()
        let now = Date()
        // a new entry whenever the next move changes or you reach the next stay, so the widget moves on by itself
        var dates: Set<Date> = [now]
        for m in data?.next ?? [] where moment(m.until) > now { dates.insert(moment(m.until)) }
        for s in data?.stays ?? [] where moment(s.from) > now { dates.insert(moment(s.from)) }
        if let midnight = Calendar.current.nextDate(after: now, matching: DateComponents(hour: 0, minute: 1), matchingPolicy: .nextTime) {
            dates.insert(midnight)
        }
        let sorted = Array(dates.sorted().prefix(16))
        let entries = sorted.map { TripEntry(date: $0, data: data) }
        // ask again after three hours; the app also refreshes the widget each time it opens
        completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(3 * 3600))))
    }
}

private let evergreen = Color(red: 0.0235, green: 0.0902, blue: 0.0588)
private let lime = Color(red: 0.78, green: 0.95, blue: 0.52)

private func icon(_ kind: String?) -> String {
    switch kind {
    case "flight": return "airplane"
    case "train": return "tram.fill"
    case "car": return "car.fill"
    default: return "arrow.right.circle.fill"
    }
}

struct TripWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: TripEntry

    var body: some View {
        content.modifier(TripBackground(family: family))
    }

    @ViewBuilder var content: some View {
        switch family {
        case .accessoryInline: inline
        case .accessoryRectangular: rectangular
        case .systemMedium: medium
        default: small
        }
    }

    @ViewBuilder var inline: some View {
        if let m = entry.move {
            Label {
                Text((m.title ?? "Next") + " ") + Text(moment(m.at), style: .relative)
            } icon: {
                Image(systemName: icon(m.kind))
            }
        } else if let s = entry.stay {
            Text("\(s.place ?? "Trip"), \(entry.dayLine)")
        } else {
            Text(entry.dayLine)
        }
    }

    @ViewBuilder var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            if let m = entry.move {
                Label(m.title ?? "Next", systemImage: icon(m.kind)).font(.headline).lineLimit(1)
                (Text("in ") + Text(moment(m.at), style: .relative)).font(.body).lineLimit(1)
                Text(m.sub ?? "").font(.caption).lineLimit(1).foregroundStyle(.secondary)
            } else {
                Text(entry.dayLine).font(.headline)
                Text(entry.stay?.place ?? "Open the trip app once").font(.body).lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    var small: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(entry.dayLine.uppercased()).font(.caption2.weight(.bold)).foregroundColor(lime)
            Spacer(minLength: 0)
            nextBlock(big: true)
        }
        .foregroundColor(.white)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    var medium: some View {
        HStack(alignment: .top, spacing: 14) {
            small
            VStack(alignment: .leading, spacing: 8) {
                if let s = entry.stay {
                    VStack(alignment: .leading, spacing: 1) {
                        Text("TONIGHT").font(.caption2.weight(.bold)).foregroundColor(.white.opacity(0.55))
                        Text(s.place ?? "").font(.subheadline.weight(.semibold)).lineLimit(1)
                    }
                }
                ForEach(Array(entry.laterMoves.enumerated()), id: \.offset) { _, m in
                    VStack(alignment: .leading, spacing: 1) {
                        Label(m.title ?? "", systemImage: icon(m.kind)).font(.caption.weight(.semibold)).lineLimit(1)
                        Text(m.sub ?? "").font(.caption2).foregroundColor(.white.opacity(0.6)).lineLimit(1)
                    }
                }
                Spacer(minLength: 0)
            }
            .foregroundColor(.white)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }

    @ViewBuilder func nextBlock(big: Bool) -> some View {
        if let m = entry.move {
            Image(systemName: icon(m.kind)).font(.title3).foregroundColor(lime)
            Text(m.title ?? "Next").font(.headline).lineLimit(2).minimumScaleFactor(0.8)
            (Text("in ") + Text(moment(m.at), style: .relative)).font(.subheadline.weight(.semibold)).foregroundColor(lime).lineLimit(1)
            Text(m.sub ?? "").font(.caption2).foregroundColor(.white.opacity(0.65)).lineLimit(1)
        } else if let s = entry.stay {
            Image(systemName: "bed.double.fill").font(.title3).foregroundColor(lime)
            Text(s.place ?? "").font(.title3.weight(.bold)).lineLimit(2).minimumScaleFactor(0.7)
            Text("Nothing to catch soon").font(.caption2).foregroundColor(.white.opacity(0.65))
        } else {
            Text("Open the trip app once to fill this in.").font(.footnote)
        }
    }
}

/// iOS 17 wants the background set this way; iOS 16 takes a plain background
struct TripBackground: ViewModifier {
    let family: WidgetFamily
    private var home: Bool { family == .systemSmall || family == .systemMedium }

    @ViewBuilder func body(content: Content) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            if home {
                content.containerBackground(for: .widget) { evergreen }
            } else {
                content.containerBackground(for: .widget) { Color.clear }
            }
        } else {
            if home {
                content.padding().background(evergreen)
            } else {
                content
            }
        }
    }
}

struct TripWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "TripWidget", provider: TripProvider()) { entry in
            TripWidgetView(entry: entry)
        }
        .configurationDisplayName("World Tour")
        .description("Your next flight or train, and where you sleep tonight.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct TripWidgetBundle: WidgetBundle {
    var body: some Widget {
        TripWidget()
    }
}
