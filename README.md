<p align="center"><img src="docs/cover.png" alt="Nudges: your Next Track key shows the song, until it's time for water" width="100%"></p>

<p align="center">
  <a href="https://github.com/GauraangMalikk/streamdeck-nudges/actions/workflows/test.yml"><img src="https://github.com/GauraangMalikk/streamdeck-nudges/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <img src="https://img.shields.io/badge/macOS-14%2B-black" alt="macOS 14 or later">
  <img src="https://img.shields.io/badge/Stream%20Deck-6.6%2B-black" alt="Stream Deck 6.6 or later">
  <img src="https://img.shields.io/badge/license-MIT-black" alt="MIT license">
</p>

**Gentle reminders on the one key you press all day: Next Track.** The key shows the cover of the song playing in Apple Music. When it's time for water, a walk or bed, a small face takes the song's place. The key still skips songs, so a reminder never gets in your way.

| On the key | What it does |
|---|---|
| **Tap** | Next song. If a reminder is showing, it stays. |
| **Double tap** | Seen. The reminder goes away, and the key rests for 20 minutes. |
| **Hold** | Adds the playing song to your library (a check mark when it's done). |

It works on any Stream Deck with keys, and on the keys of a Stream Deck+.

<p align="center"><img src="docs/reminders.png" alt="The 18 reminders: Breakfast, Water, Stretch, Lunch, Look far, Walk, Snack, Breathe, Daylight, Dinner, Text someone, Stand up, Call soon, Wrap up, Relax, Brush, Screens off, Sleep" width="760"></p>

## What it costs your Mac

Measured on a MacBook Pro (Apple silicon) running macOS 27. Memory is the number Activity Monitor shows, read with `footprint`.

| Part | On disk | Memory | CPU |
|---|---|---|---|
| The plugin (Stream Deck runs it with its own Node.js) | 2.3 MB, of which 1.9 MB are the pictures | 17 to 19 MB | about 0 % (0.03 s of CPU a minute) |
| Song Cover helper (waits for Music to say the song changed) | 128 KB | 28 MB | about 0 % (3 s in 16 hours) |
| Label helper (writes the temperature on the Walk picture) | 92 KB | runs for a moment, a few times a day | |
| Nudges Calendar (only with **Call soon** on) | 72 KB | runs for about a second every 5 minutes | |

<sub>Song Cover was measured on the private version it was cleaned up from, which also saved the cover for another key.</sub>

- **Network:** two things, both optional.
  - With a location set, the Walk's warmest hour and sunset come from [Open-Meteo](https://open-meteo.com/). Only the location is sent, rounded to about 1 km. No account or key is needed.
  - Music has no picture for some songs streamed from Apple Music. For those, the song's title and artist are looked up in Apple's public iTunes catalogue. To turn that off, set `"coverLookup": false`.
- **Building:** the installer builds three small helpers on your Mac, so you need Apple's Command Line Tools. They take about 2 GB, and you may already have them. To install them: `xcode-select --install`.
- **Files:** your settings and what you've seen today live in `~/Library/Application Support/Nudges` (a few KB). The log is in `~/Library/Logs/Nudges` and never grows past 512 KB.

## Install

```bash
git clone https://github.com/GauraangMalikk/streamdeck-nudges.git
cd streamdeck-nudges
./install.sh
```

In Stream Deck, find **Nudges** in the actions list and drag **Next Track + Nudges** onto a key. To update, run `git pull`, then `./install.sh` again. Your settings are kept.

The first time, macOS asks for a permission or two:

| macOS asks for | Why |
|---|---|
| **Automation → Music** (for Stream Deck) | To skip the song, read its cover and save it to your library |
| **Calendars** (for Nudges Calendar, only with **Call soon** on) | To know when your next call starts. Only start and end times are read: never titles, places, notes or people. |

## When each one comes

A day runs from 05:00 to 05:00 and starts when you first use your Mac (a key or the mouse). At most one reminder is planned per half hour.

| Reminder | When |
|---|---|
| Breakfast | 30 minutes after your day starts, if that's by 11:00 |
| Lunch | From 12:00, if your day starts by 15:00 |
| Snack | About 3 hours after lunch, 15:30 to 17:30 |
| Dinner | 19:30, or soon after a day that starts late |
| Water | Every two hours, 9:00 to 19:00 |
| Stand up | Every hour at half past, 9:30 until bedtime |
| Stretch | Every two hours from 8:00, until you've seen it once |
| Look far | 2½ and 6½ hours after your day starts |
| Walk | The warmest hour of the day, at least 30 minutes before sunset. Without a location: 14:00. With one, the key shows the temperature and sunset. |
| Daylight | An hour after a morning start. On a late day, before sunset. |
| Breathe | Mid-afternoon |
| Text someone | In the evening |
| Call soon | 10 minutes before a timed event in your calendar, until 5 minutes after it starts (turn it on with `"callSoon": true`) |
| Wrap up, Relax, Brush, Screens off, Sleep | 90, 60, 30 and 10 minutes before your bedtime, then at it |

How they show:

- **One at a time, the newest.** Nothing ticks itself off. A reminder stays until you double-tap it, or until 05:00 (Call soon leaves once the call has started).
- **A later meal replaces an earlier one.** If you missed breakfast, lunch takes its place.
- **Water, Stand up, Look far and Call soon come back** after you've seen them. The rest come once a day.
- **From bedtime on, only the bedtime steps show,** oldest first.
- **After 45 minutes away from your Mac,** Stand up waits half an hour.
- **A face that waits gets more insistent** after 5, 10 and 15 minutes:

<p align="center"><img src="docs/stages.png" alt="The Water face, from happy to cross, then Done" width="560"></p>

- **A different look each day,** so the same picture doesn't fade into the background. Snow on a winter walk, and a hat on December 24 and 25:

<p align="center"><img src="docs/looks.png" alt="Five looks of the Walk face, including snow and a holiday hat" width="560"></p>

## Settings

Edit `~/Library/Application Support/Nudges/config.json`. Changes apply on their own, with no restart: most within a second, `callSoon` within 5 minutes. Only `coverLookup` waits until Stream Deck starts again.

```json
{
  "dayStart": "auto",
  "sleep": "23:30",
  "off": [],
  "location": { "latitude": null, "longitude": null },
  "units": "celsius",
  "callSoon": false,
  "coverLookup": true
}
```

| Setting | What it does |
|---|---|
| `dayStart` | `"auto"` starts the day when you first use your Mac after 05:00. Or a fixed time, like `"07:30"`. |
| `sleep` | Your bedtime. The five bedtime steps are counted back from it. |
| `off` | Reminders you don't want, by the words on the key: for example `["Snack", "Text someone"]`. |
| `location` | For the Walk's warmest hour and sunset, like `{ "latitude": 51.5, "longitude": -0.1 }` for London. Two decimals are plenty. |
| `units` | `"celsius"` or `"fahrenheit"`. |
| `callSoon` | `true` shows Call soon 10 minutes before each timed calendar event. All-day events and ones you declined are skipped. |
| `coverLookup` | `false` never looks a missing cover up online. |

## How it works

```mermaid
flowchart LR
  SD[Stream Deck] <-->|WebSocket| P[plugin.js]
  P --> N[nudges.js<br/>the rules, the key's gestures]
  SC[Song Cover helper] -->|cover of the song playing| P
  M[Apple Music] -.->|song changed| SC
  P -->|next track, save song| M
  P -->|idle time, once a minute| I[ioreg]
  P -.->|with a location| OM[Open-Meteo]
  P -.->|with Call soon| C[Nudges Calendar] --> EK[Apple Calendar]
  P --> L[Label helper]
```

- `plugin/…/bin/nudges.js` holds every rule above, and the tap, double tap and hold. It has no Stream Deck or Mac code, so the tests can run it with a fake clock.
- `plugin/…/bin/plugin.js` talks to Stream Deck with its own small WebSocket client: no npm packages.
- `helpers/SongCover.swift` waits for Music's own "song changed" message rather than asking every few seconds, and never opens Music.
- When your day started and whether you were away come from macOS's idle time (`ioreg`, once a minute). No keys or apps are recorded.
- `tools/faces/` draws the pictures pixel by pixel on a canvas. Run `tools/faces/build.sh` after changing them.

## Limits

- Apple Music only. Spotify and other players aren't supported.
- The times are fixed rules, not learned from you. Use `off`, `sleep` and `dayStart` to fit them to your day.
- `"dayStart": "auto"` needs Stream Deck running. If it starts later than you do, the day starts when it does.
- One Mac: what you've seen isn't shared between Macs.

## Remove

```bash
./uninstall.sh
```

This keeps your settings. `./uninstall.sh --all` removes them too.

## Develop

```bash
./tests/run.sh
```

This builds the three helpers into a temporary folder, writes a label on a picture, and runs the rules and the key's gestures with a fake clock (17 tests). It never touches Music, your calendar or Stream Deck. GitHub Actions runs it on every push.

## More from my desk

- [mac-music-and-sound](https://github.com/GauraangMalikk/mac-music-and-sound): your AirPlay speaker and your Mac, playing as one
- [streamdeck-mac-brightness](https://github.com/GauraangMalikk/streamdeck-mac-brightness): your MacBook’s real backlight on a Stream Deck+ knob, down to off
- [streamdeck-window-dials](https://github.com/GauraangMalikk/streamdeck-window-dials): Stream Deck+ knobs for windows, tabs and apps
- [thrustmaster-app-shifter](https://github.com/GauraangMalikk/thrustmaster-app-shifter): each gear of a Thrustmaster shifter opens an app
- [Capture120](https://github.com/GauraangMalikk/Capture120): play your console on your Mac: sharper, smoother, low lag

## License

MIT. Weather data by [Open-Meteo](https://open-meteo.com/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
