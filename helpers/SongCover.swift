// Song Cover: the cover of the song playing in Apple Music, for the Next Track key. Part of streamdeck-nudges (MIT license).
// Waits for Music's own "song changed" message (no polling), reads the cover from Music on this Mac and prints one line
// per change:  {"cover":"<base64 JPEG, 144 x 144>"}  or  {"cover":null}  when nothing plays or there is no cover.
// Music has no picture for some songs streamed from Apple Music. Then the song's title and artist are looked up in Apple's
// public catalogue (itunes.apple.com, no account, nothing else sent); --no-lookup turns that off.
// --find "title" "artist" "album" seconds: look one song up, print what was found, quit.
// Never opens Music by itself. Quits when the plugin closes its input.
import AppKit

setvbuf(stdout, nil, _IOLBF, 0)
let lookup = !CommandLine.arguments.contains("--no-lookup")
var last = ""
func say(_ cover: String?) {
  let line = cover.map { "{\"cover\":\"\($0)\"}" } ?? "{\"cover\":null}"
  if line != last { print(line); last = line }
}
func musicIsOpen() -> Bool { !NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.Music").isEmpty }

let script = NSAppleScript(source: """
tell application id "com.apple.Music"
  if player state is not playing then return "not playing"
  if (count of artworks of current track) is 0 then return "no cover"
  return raw data of artwork 1 of current track
end tell
""")!

func picture(_ data: Data) -> String? {
  guard let source = NSBitmapImageRep(data: data), source.pixelsWide > 0, source.pixelsHigh > 0,
        let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 144, pixelsHigh: 144, bitsPerSample: 8, samplesPerPixel: 4,
                                   hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0),
        let g = NSGraphicsContext(bitmapImageRep: rep) else { return nil }
  NSGraphicsContext.current = g
  g.imageInterpolation = .high
  NSColor.black.setFill(); NSRect(x: 0, y: 0, width: 144, height: 144).fill()
  let w = CGFloat(source.pixelsWide), h = CGFloat(source.pixelsHigh), k = 144 / min(w, h) // fill the key, centred
  source.draw(in: NSRect(x: (144 - w * k) / 2, y: (144 - h * k) / 2, width: w * k, height: h * k), from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: false, hints: nil)
  // small Next Track sign, top right, on a soft shadow so it reads on any cover
  NSGradient(colors: [NSColor.black.withAlphaComponent(0.62), NSColor.black.withAlphaComponent(0)])!
    .draw(fromCenter: NSPoint(x: 124, y: 124), radius: 4, toCenter: NSPoint(x: 124, y: 124), radius: 40, options: [])
  NSColor.white.withAlphaComponent(0.95).setFill()
  let p = NSBezierPath(); p.move(to: NSPoint(x: 112, y: 116)); p.line(to: NSPoint(x: 112, y: 132)); p.line(to: NSPoint(x: 125, y: 124)); p.close(); p.fill()
  NSBezierPath(roundedRect: NSRect(x: 127, y: 116, width: 4, height: 16), xRadius: 1.5, yRadius: 1.5).fill()
  NSGraphicsContext.current = nil
  return rep.representation(using: .jpeg, properties: [.compressionFactor: 0.88])?.base64EncodedString()
}

func show(_ data: Data) -> Bool {
  guard let cover = picture(data) else { return false }
  say(cover); return true
}

// ---- the catalogue, for songs Music has no picture for
struct Song { var title = "", artist = "", album = "", seconds = 0.0; var key: String { "\(title)|\(artist)|\(album)" } }
let about = NSAppleScript(source: """
tell application id "com.apple.Music"
  set s to character id 31
  return (name of current track) & s & (artist of current track) & s & (album of current track) & s & ((round ((duration of current track) * 1000)) as text)
end tell
""")!
var told = Song() // from Music's last message, for when it can't be asked yet
func song() -> Song {
  var error: NSDictionary?
  let p = (about.executeAndReturnError(&error).stringValue ?? "").components(separatedBy: "\u{1F}")
  guard error == nil, p.count == 4, !p[0].isEmpty else { return told }
  return Song(title: p[0], artist: p[1], album: p[2], seconds: (Double(p[3]) ?? 0) / 1000)
}
func plain(_ s: String) -> String { // "Song (feat. X) [Live]" -> "song"
  let cut = s.replacingOccurrences(of: "[(\\[].*?[)\\]]", with: "", options: .regularExpression)
  let t = (cut.trimmingCharacters(in: .whitespaces).isEmpty ? s : cut).folding(options: [.caseInsensitive, .diacriticInsensitive, .widthInsensitive], locale: nil)
  return t.components(separatedBy: CharacterSet.alphanumerics.union(.nonBaseCharacters).inverted).filter { !$0.isEmpty }.joined(separator: " ")
}
// Only a sure match counts: no cover is better than a wrong one.
func score(_ r: [String: Any], _ s: Song) -> Int {
  let title = plain(r["trackName"] as? String ?? ""), artist = plain(r["artistName"] as? String ?? ""), a = plain(s.artist)
  guard title == plain(s.title), !artist.isEmpty, !a.isEmpty, artist.contains(a) || a.contains(artist) else { return 0 }
  var n = 1
  if plain(r["collectionName"] as? String ?? "") == plain(s.album) { n += 4 }
  if s.seconds > 0, let ms = r["trackTimeMillis"] as? Double, abs(ms / 1000 - s.seconds) < 2 { n += 2 }
  return n
}
let web: URLSession = { let c = URLSessionConfiguration.ephemeral; c.timeoutIntervalForRequest = 6; return URLSession(configuration: c) }()
let home = (Locale.current.region?.identifier ?? "US").lowercased()
let stores = [home] + ["us", "in", "ca"].filter { $0 != home }
var found: [String: Data] = [:], order: [String] = []
func look(up s: Song, store i: Int = 0, done: @escaping (Data?) -> Void) { // done on the main queue
  if let d = found[s.key] { return done(d) }
  guard !s.title.isEmpty, !s.artist.isEmpty, i < stores.count else { return done(nil) }
  var u = URLComponents(string: "https://itunes.apple.com/search")!
  u.queryItems = ["term": "\(s.title) \(s.artist)", "media": "music", "entity": "song", "limit": "15", "country": stores[i]].map { URLQueryItem(name: $0, value: $1) }
  u.percentEncodedQuery = u.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
  web.dataTask(with: u.url!) { data, _, _ in
    let json = data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
    let best = (json?["results"] as? [[String: Any]] ?? []).map { ($0, score($0, s)) }.max { $0.1 < $1.1 }
    guard let best, best.1 > 0, let small = best.0["artworkUrl100"] as? String,
          let url = URL(string: small.replacingOccurrences(of: "100x100bb", with: "300x300bb")), url.scheme == "https" else {
      return DispatchQueue.main.async { look(up: s, store: i + 1, done: done) }
    }
    web.dataTask(with: url) { image, answer, _ in
      DispatchQueue.main.async {
        guard let image, (answer as? HTTPURLResponse)?.statusCode == 200 else { return done(nil) }
        found[s.key] = image; order.append(s.key)
        if order.count > 40 { found[order.removeFirst()] = nil }
        done(image)
      }
    }.resume()
  }.resume()
}

var turn = 0
func update(_ attempt: Int = 0) {
  if attempt == 0 { turn += 1 }
  guard musicIsOpen() else { return say(nil) }
  var error: NSDictionary?
  let answer = script.executeAndReturnError(&error)
  if error == nil, answer.stringValue == "not playing" { return say(nil) }
  if error == nil, answer.stringValue == nil, show(answer.data) { return }
  if let error, attempt == 0 { FileHandle.standardError.write(Data("cover: \(error[NSAppleScript.errorNumber] ?? "?")\n".utf8)) }
  // streamed songs get their cover a moment later, or never: then the catalogue has it
  if attempt == 1 && lookup {
    let asked = turn
    look(up: song()) { image in if let image, asked == turn, show(image) { turn += 1 } }
  }
  guard attempt < 4 else { return say(nil) } // no cover anywhere: not the last song's either
  let mine = turn
  DispatchQueue.main.asyncAfter(deadline: .now() + [0.6, 1.2, 2.5, 5][attempt]) { if mine == turn { update(attempt + 1) } }
}

DistributedNotificationCenter.default().addObserver(forName: Notification.Name("com.apple.Music.playerInfo"), object: nil, queue: .main) { n in
  if (n.userInfo?["Player State"] as? String) == "Playing" {
    let t = { (k: String) in n.userInfo?[k] as? String ?? "" }
    told = Song(title: t("Name"), artist: t("Artist"), album: t("Album"), seconds: ((n.userInfo?["Total Time"] as? Double) ?? 0) / 1000)
    turn += 1; let mine = turn; DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { if mine == turn { update() } } }
  else { turn += 1; say(nil) }
}
NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didTerminateApplicationNotification, object: nil, queue: .main) { n in
  if (n.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication)?.bundleIdentifier == "com.apple.Music" { turn += 1; say(nil) }
}
let words = CommandLine.arguments
if let i = words.firstIndex(of: "--find"), words.count > i + 4 {
  look(up: Song(title: words[i + 1], artist: words[i + 2], album: words[i + 3], seconds: Double(words[i + 4]) ?? 0)) { d in print(d.map { "found, \($0.count) bytes" } ?? "not found"); exit(0) }
  RunLoop.main.run()
}
let input = DispatchSource.makeReadSource(fileDescriptor: 0, queue: .main)
input.setEventHandler { if FileHandle.standardInput.availableData.isEmpty { exit(0) } }
input.resume()
update()
RunLoop.main.run()
