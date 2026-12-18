// Label: writes words on a reminder picture (the Walk's temperature and sunset). Part of streamdeck-nudges (MIT license).
// usage: label '{"png":"<base64 144 x 144>","text":"21° · sun 8:41","color":"#ffd451"}' > out.png
import AppKit
guard CommandLine.arguments.count == 2,
      let o = try? JSONSerialization.jsonObject(with: Data(CommandLine.arguments[1].utf8)) as? [String: Any] else { exit(1) }
let side = 144, S = CGFloat(side)
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: side, pixelsHigh: side, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
let g = NSGraphicsContext(bitmapImageRep: rep)!
NSGraphicsContext.current = g
g.imageInterpolation = .high
func rgb(_ v: Int) -> NSColor { NSColor(srgbRed: CGFloat(v >> 16) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1) }
if let b = o["png"] as? String, let d = Data(base64Encoded: b), let i = NSImage(data: d) { i.draw(in: NSRect(x: 0, y: 0, width: S, height: S)) }
let s = (o["text"] as? String ?? "") as NSString, hex = Int((o["color"] as? String ?? "#ffffff").dropFirst(), radix: 16) ?? 0xffffff
var f = NSFont(name: "Arial-BoldMT", size: 23) ?? NSFont.boldSystemFont(ofSize: 23) // bold Arial 23, baseline 13 from the bottom, shrunk to fit
let full = s.size(withAttributes: [.font: f]).width
if full > 126 { f = NSFont(name: f.fontName, size: 23 * 126 / full) ?? f }
let a: [NSAttributedString.Key: Any] = [.font: f, .foregroundColor: rgb(hex)]
s.draw(at: NSPoint(x: 72 - s.size(withAttributes: a).width / 2, y: 13 + f.descender), withAttributes: a)
FileHandle.standardOutput.write(rep.representation(using: .png, properties: [:])!)
