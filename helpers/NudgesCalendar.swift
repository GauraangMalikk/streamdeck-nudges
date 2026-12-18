// Nudges Calendar: reads the next two days of timed events from Apple Calendar (every account in the Calendar app) and
// writes only their start and end times as JSON to the file given as the first argument, then quits. Part of
// streamdeck-nudges (MIT license). Titles, places, notes and people are never read out. It is an app of its own, so
// macOS asks for, and remembers, calendar access in its name. Used for "Call soon" (callSoon in config.json).
import EventKit
import Foundation

let out = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "/dev/stdout"
let store = EKEventStore()

func finish(_ obj: [String: Any]) -> Never {
  if let d = try? JSONSerialization.data(withJSONObject: obj) {
    if out == "/dev/stdout" { FileHandle.standardOutput.write(d) }
    else if (try? d.write(to: URL(fileURLWithPath: out + ".tmp"))) != nil { _ = try? FileManager.default.removeItem(atPath: out); try? FileManager.default.moveItem(atPath: out + ".tmp", toPath: out) }
  }
  exit(0)
}

func fetch() -> Never {
  let now = Date()
  let pred = store.predicateForEvents(withStart: now.addingTimeInterval(-3600), end: now.addingTimeInterval(48 * 3600), calendars: nil)
  var list: [[String: Any]] = []
  for e in store.events(matching: pred) {
    if e.isAllDay || e.status == .canceled { continue }
    if let me = e.attendees?.first(where: { $0.isCurrentUser }), me.participantStatus == .declined { continue }
    list.append(["start": e.startDate.timeIntervalSince1970, "end": e.endDate.timeIntervalSince1970])
  }
  finish(["ok": true, "at": now.timeIntervalSince1970, "events": list])
}

let handler: (Bool, Error?) -> Void = { granted, error in
  if granted { fetch() }
  finish(["ok": false, "error": "no calendar access" + (error.map { ": \($0.localizedDescription)" } ?? "")])
}
if #available(macOS 14.0, *) { store.requestFullAccessToEvents(completion: handler) } else { store.requestAccess(to: .event, completion: handler) }
DispatchQueue.main.asyncAfter(deadline: .now() + 120) { finish(["ok": false, "error": "calendar access not answered"]) } // the prompt, first run only
RunLoop.main.run()
