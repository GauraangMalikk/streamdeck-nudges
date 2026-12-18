'use strict';
// The reminders on the Next Track key. Part of streamdeck-nudges (MIT license).
//
// A day runs from 05:00 to 05:00 and starts when you first use the Mac (or at "dayStart"). Times below are minutes from
// midnight, so 1440 is 00:00 the next night. At most one reminder per half hour: the ones that can't move are placed
// first, and what finds no free half hour is left out (it comes back later anyway).
//   Meals by the clock: no breakfast after 11:00, no lunch after 15:30, a late start gets lunch or dinner first.
//   Walk: at the warmest hour of the afternoon, always before sunset (with a location; else 14:00).
//   Water every two hours, Stand every hour, Stretch until seen once, Eyes after 2.5 and 6.5 hours at the screen,
//   Daylight in the morning (or before sunset on a late day), Breathe in the afternoon, Text someone in the evening.
//   Bedtime: Wrap up, Relax, Brush, Screens off and Sleep, counted back from "sleep".
//   Call soon: 10 minutes before a timed event in your calendar ("callSoon").
// One shows at a time, the newest waiting. A double tap means seen, never done: nothing here ever ticks itself off. After
// one is seen the key rests 20 minutes. From bedtime on, only the bedtime steps show, oldest first.
const path = require('node:path');
const fs = require('node:fs');

const MIN = 60000, DAY = 300, END = 1740, SLOT = 30;
const DOUBLE = 280, HOLD = 650, REST = 20 * MIN, BACK = 30 * MIN, CALL_SOON = 10 * MIN;
const clock = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); // this Mac's time zone
const KIND = { Breakfast: 'Meal', Lunch: 'Meal', Snack: 'Meal', Dinner: 'Meal' }; // a later meal replaces an earlier one
const AGAIN = new Set(['Water', 'Stand', 'Eyes', 'Call']); // due again after being seen; the rest once a day
const NAMES = ['Water', 'Stand', 'Stretch', 'Walk', 'Breakfast', 'Lunch', 'Snack', 'Dinner', 'Eyes', 'Daylight', 'Breathe', 'Text', 'Call', 'Finish', 'Relax', 'Ready', 'Screens', 'Sleep'];
// The words on the key, for "off" in config.json: either these or the names above work, in any case.
const SHOWN = { 'stand up': 'Stand', 'look far': 'Eyes', 'text someone': 'Text', 'call soon': 'Call', 'wrap up': 'Finish', brush: 'Ready', 'screens off': 'Screens' };
const named = (word) => { const w = String(word).trim().toLowerCase(); return SHOWN[w] || NAMES.find((n) => n.toLowerCase() === w) || null; };

/** "HH:MM" as minutes in the 05:00-05:00 day, or null. */
function minutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const t = Number(m[1]) * 60 + Number(m[2]);
  return t < DAY ? t + 1440 : t;
}
/** The bedtime steps, counted back from the time you want to sleep. */
function bedtime(sleep = 1410) {
  return new Map([[sleep - 90, 'Finish'], [sleep - 60, 'Relax'], [sleep - 30, 'Ready'], [sleep - 10, 'Screens'], [sleep, 'Sleep']]);
}
/** The warmest hour between 10:00 and 17:00 of `day`, from Open-Meteo's hourly forecast. */
function peak(hourly, day) {
  let best = -Infinity, hour = null;
  hourly.time.forEach((stamp, i) => {
    const t = hourly.temperature_2m[i], at = Number(stamp.slice(11, 13));
    if (at < 10 || at > 17) return; // a walk in the daytime, never at 23:00
    if (stamp.startsWith(`${day}T`) && Number.isFinite(t) && t > best) { best = t; hour = at; }
  });
  return hour;
}
/** Today's reminders by the half hour: Map(minute -> name). start: first use (minutes), walk: warmest hour, sun: sunset (minutes). */
function plan(start, walk, sun, { cap = 1380, off = new Set() } = {}) {
  const taken = new Map();
  const put = (name, from, to = from) => {
    if (off.has(name)) return null;
    for (let t = Math.ceil(from / SLOT) * SLOT; t <= Math.min(to, cap); t += SLOT) if (!taken.has(t)) { taken.set(t, name); return t; }
    return null;
  };
  const near = (name, at, lo, hi) => { // the free half hour nearest to `at`
    if (off.has(name)) return null;
    const all = [];
    for (let t = Math.ceil(lo / SLOT) * SLOT; t <= Math.min(hi, cap); t += SLOT) if (!taken.has(t)) all.push(t);
    all.sort((a, b) => Math.abs(a - at) - Math.abs(b - at) || a - b);
    if (all.length) taken.set(all[0], name);
    return all[0] ?? null;
  };
  const known = Number.isFinite(start), first = known ? start + 30 : null, dusk = Number.isFinite(sun) ? sun : 1080;
  if (!known || start <= 1140) put('Dinner', 1170); else put('Dinner', first, 1290);
  if (known) {
    const breakfast = first <= 660 ? put('Breakfast', first, 690) : null;
    const lunch = first <= 930 ? put('Lunch', breakfast !== null ? Math.min(Math.max(start + 270, 720), 930) : Math.max(first, 720), 960) : null;
    if (lunch !== null) put('Snack', Math.max(lunch + 180, 930), 1050);
  }
  const last = dusk - 30, lo = Math.max(600, known ? start : 0);
  if (lo <= last) near('Walk', Math.max(Math.min((walk ?? 14) * 60, last), lo), lo, last);
  for (let h = 9; h <= 19; h += 2) put('Water', h * 60, h * 60 + 30);
  if (known && start < 720) put('Daylight', start + 60, 720); else put('Daylight', dusk - 90, dusk - 30);
  if (known) for (const k of [150, 390]) put('Eyes', start + k, start + k + 60);
  put('Breathe', 930, 1050);
  put('Text', 1200, 1290);
  for (let h = 8; h <= 20; h += 2) put('Stretch', h * 60);
  for (let h = 9; h <= 22; h++) put('Stand', h * 60 + 30);
  return taken;
}
/** Everything that came up between the day's start and `until`, with the bedtime steps. */
function events(start, walk, until, sun, { night = bedtime(), off = new Set() } = {}) {
  const cap = Math.min(...night.keys()) - 30;
  const list = [...plan(start, walk, sun, { cap, off })].filter(([t]) => t >= start).concat([...night].filter(([, n]) => !off.has(n)));
  return list.map(([t, name]) => ({ name, t })).filter((e) => e.t <= Math.min(until, END - 1)).sort((a, b) => a.t - b.t);
}
/** What is waiting now, newest first. Nothing times out: one leaves when it is seen, or at 05:00. */
function pile(now, state, today) {
  const kinds = new Map();
  for (const e of today.events) kinds.set(KIND[e.name] || (e.name === 'Call' ? `Call${e.t}` : e.name), { name: e.name, when: today.begin + (e.t - DAY) * MIN, ...(e.until ? { until: e.until } : {}) });
  const list = [];
  for (const item of kinds.values()) {
    const done = state.done[item.name] || 0;
    if (done >= (AGAIN.has(item.name) ? item.when : today.begin)) continue;
    if (item.until && now > item.until) continue;
    list.push({ ...item, order: item.when });
  }
  return list.sort((a, b) => b.order - a.order);
}
const restsUntil = (state) => Math.max(0, ...Object.values(state.done)) + REST;
/** The one to show: a call soon always; from bedtime only bedtime steps; no Stand for half an hour after a long break. */
function pick(list, at, state, today, ctx = {}, night = bedtime()) {
  const call = list.find((i) => i.name === 'Call');
  if (call) return call;
  let l = list;
  if (ctx.backAt && at - ctx.backAt < BACK) l = l.filter((i) => i.name !== 'Stand');
  const names = new Set(night.values());
  if (at >= today.begin + (Math.min(...night.keys()) - DAY) * MIN) return l.filter((i) => names.has(i.name)).sort((a, b) => a.order - b.order)[0] || null;
  return at >= restsUntil(state) ? l[0] || null : null;
}
/** "Call soon" 10 minutes before each timed calendar event ({ start, end } in ms) until 5 minutes after it began. */
function calls(at, today, list) {
  const out = [], minute = (ms) => DAY + Math.floor((ms - today.begin) / MIN);
  for (const c of list || []) {
    if (!Number.isFinite(c.start) || (c.end && c.end - c.start >= 20 * 60 * MIN)) continue; // all-day events aren't calls
    if (at >= c.start - CALL_SOON && at <= c.start + 5 * MIN) out.push({ name: 'Call', t: minute(c.start - CALL_SOON), until: c.start + 5 * MIN });
  }
  return out.filter((e) => e.t >= DAY && e.t < END);
}
/** A different look and words each day, so the same picture doesn't fade into the background. A hat on Dec 24-25, snow on a winter walk. */
function look(name, day, south = false) {
  const md = day.slice(5);
  if (md === '12-24' || md === '12-25') return 'hat';
  if (name === 'Walk' && (south ? /^(06|07|08)-/ : /^(12|01|02)-/).test(md)) return 'snow';
  let h = 0;
  for (const ch of day + name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return 'abc'[h % 3];
}

/** Today, kept fresh: the plan, the walk's hour, temperature and sunset (when a location is set). */
function schedule({ settings = () => ({}), startOf = () => null, fetchJson = (url) => fetch(url, { signal: AbortSignal.timeout(9000) }).then((r) => r.json()) } = {}) {
  let day, walk, temp = null, sun = null, retry = 0, busy = false, prev = '', today, where = '';
  return function (now) {
    const s = settings(), loc = s.location || {};
    const [date] = clock.format(new Date(now - DAY * MIN)).split(' '); // the day that began at 05:00
    const [hh, mm] = clock.format(new Date(now)).split(' ')[1].split(':').map(Number);
    const t = hh * 60 + mm + (hh < 5 ? 1440 : 0);
    const here = Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude) ? `${loc.latitude},${loc.longitude},${s.units === 'fahrenheit' ? 'f' : 'c'}` : '';
    if (day !== date || here !== where) { day = date; where = here; walk = null; temp = null; sun = null; retry = 0; }
    if (here && !busy && now >= retry && t < 1440 && (walk === null || hh < walk)) {
      busy = true; retry = now + 15 * MIN;
      // Forecast data by Open-Meteo (https://open-meteo.com/), CC BY 4.0. Only the location is sent, rounded to about 1 km.
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude.toFixed(2)}&longitude=${loc.longitude.toFixed(2)}&hourly=temperature_2m&daily=sunset&forecast_days=1&timezone=auto${s.units === 'fahrenheit' ? '&temperature_unit=fahrenheit' : ''}`;
      fetchJson(url).then((data) => {
        const next = peak(data.hourly, date);
        if (day !== date || next === null) return;
        walk = next; retry = Date.now() + 60 * MIN;
        const i = data.hourly.time.indexOf(`${date}T${String(next).padStart(2, '0')}:00`);
        if (i >= 0 && Number.isFinite(data.hourly.temperature_2m[i])) temp = Math.round(data.hourly.temperature_2m[i]);
        const set = (data.daily?.sunset || []).find((x) => x.startsWith(`${date}T`));
        if (set) sun = Number(set.slice(11, 13)) * 60 + Number(set.slice(14, 16));
      }).catch(() => {}).finally(() => { busy = false; });
    }
    const fixed = minutes(s.dayStart), start = fixed ?? startOf(date);
    const night = bedtime(minutes(s.sleep) ?? 1410), off = new Set((s.off || []).map(named).filter(Boolean));
    const key = [date, t, start, walk, sun, temp, s.sleep, [...off].join()].join('/');
    if (key !== prev) {
      prev = key;
      today = { day: date, begin: now - (now % MIN) - (t - DAY) * MIN, events: events(start ?? Infinity, walk, t, sun, { night, off }), walk, temp, sun, night, off, south: loc.latitude < 0 };
    }
    return today;
  };
}

/**
 * The key. options: send, skip(context) = next song, add(context) = save the song, calls() = calendar events,
 * dir = where the state is kept, settings(), startOf(date), draw(o) = a picture with words, faces (the pictures),
 * and now / later / clear / manual for tests.
 */
function attach(options) {
  const { send, skip = () => {}, add = () => {}, dir } = options;
  const faces = options.faces || require('./faces.json');
  const now = options.now || Date.now, later = options.later || setTimeout, clear = options.clear || clearTimeout;
  const scheduled = options.schedule || schedule(options);
  const calendar = options.calls || (() => []);
  const file = dir && path.join(dir, 'state.json');
  const load = () => { try { const s = JSON.parse(fs.readFileSync(file, 'utf8')); if (s.done) return { done: s.done, extra: s.extra || { day: '', list: [] } }; } catch { /* first day */ } return { done: {}, extra: { day: '', list: [] } }; };
  const save = options.save || ((s) => { if (!file) return; try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${file}.tmp`, JSON.stringify(s), { mode: 0o600 }); fs.renameSync(`${file}.tmp`, file); } catch { /* next time */ } });
  const state = options.state || load();
  const keys = new Map(), ctx = { backAt: null }, written = new Map();
  let active = null, flash = null, scene = '', check = 0, cover = null, covers = 0, today = null, repaint = null;

  function tick(force = false) {
    if (!keys.size) return;
    const at = now();
    if (force || at >= check) {
      check = at + 1000;
      today = scheduled(at);
      if (state.extra.day !== today.day) state.extra = { day: today.day, list: [] };
      let added = false;
      for (const e of today.off.has('Call') ? [] : calls(at, today, calendar())) if (!state.extra.list.some((x) => x.name === e.name && x.t === e.t)) { state.extra.list.push(e); added = true; }
      if (added) save(state);
      const left = pile(at, state, { ...today, events: today.events.concat(state.extra.list).sort((a, b) => a.t - b.t) });
      active = pick(left, at, state, today, ctx, today.night);
    }
    if (flash && at >= flash.end) flash = null;
    const names = new Set(today.night.values());
    const age = active ? (at - Math.max(active.order, names.has(active.name) || active.name === 'Call' ? 0 : restsUntil(state))) / MIN : 0; // minutes on the key
    const stage = age >= 15 ? 3 : age >= 10 ? 2 : age >= 5 ? 1 : 0; // the face gets more insistent
    const clip = flash ? flash.clip : active ? `${active.name}|${look(active.name, today.day, today.south)}|${stage}` : 'next';
    const words = !flash && active?.name === 'Walk' ? (Number.isFinite(today.temp) && Number.isFinite(today.sun) ? `${String(today.temp).replace('-', '−')}° · sun ${Math.floor(today.sun / 60) % 12 || 12}:${String(today.sun % 60).padStart(2, '0')}` : 'Walk') : '';
    const next = clip + (clip === 'next' && cover ? `/${covers}` : '') + (words ? `/${words}` : '');
    if (scene !== next) scene = next;
    let image = null;
    if (clip !== 'next' && faces.clips[clip]) {
      const png = faces.frames[faces.clips[clip][0]], plain = `data:image/png;base64,${png}`;
      if (!words || !options.draw) image = plain;
      else if (written.has(next)) image = written.get(next);
      else {
        if (!written.has(`busy:${next}`)) {
          written.set(`busy:${next}`, true);
          options.draw({ png, text: words, color: '#ffd451' })
            .then((img) => { if (written.size > 40) written.clear(); written.set(next, img); }, () => written.set(next, plain))
            .finally(() => { written.delete(`busy:${next}`); tick(true); });
        }
        return; // the picture with its words comes in a moment
      }
    }
    for (const [context, k] of keys) {
      if (k.last === next) continue;
      send({ event: 'setImage', context, payload: image ? { target: 0, image } : (cover ? { target: 0, image: cover } : { target: 0 }) });
      k.last = next;
    }
  }
  let flashTimer;
  function showFlash(clip, duration) {
    clear(flashTimer); flashTimer = later(() => tick(true), duration);
    flash = { clip, end: now() + duration }; tick(true);
  }
  function seen(item) {
    if (!item) return;
    state.done[item.name] = now();
    save(state);
    tick(true);
    showFlash(`${item.name}|${look(item.name, today?.day || '', today?.south)}|done`, 2350);
  }
  function hold(k, context) { if (!k.down || k.held) return; k.held = true; add(context); }
  function down(context) {
    const k = keys.get(context); if (!k || k.down) return;
    k.second = !!k.tap;
    clear(k.tap); k.tap = null;
    if (!k.second) k.item = active;
    k.down = true; k.held = false; k.at = now();
    k.plain = !k.second && !active && !flash; // nothing waiting: an ordinary Next Track key
    k.hold = later(() => hold(k, context), HOLD);
  }
  function up(context) {
    const k = keys.get(context); if (!k?.down) return;
    clear(k.hold);
    if (now() - k.at >= HOLD) hold(k, context);
    k.down = false;
    if (k.held) return;
    if (k.plain) { skip(context); return; }
    if (k.second) { seen(k.item); return; }
    k.tap = later(() => { // a single tap: the next song, and the reminder stays
      k.tap = null;
      if (now() - k.at > 2000) return;
      skip(context); if (active) showFlash('next', cover ? 2500 : 900); // long enough to see the new song's cover
    }, DOUBLE);
  }
  function hide(context) {
    const k = keys.get(context); if (!k) return;
    clear(k.tap); clear(k.hold); keys.delete(context);
    if (!keys.size && repaint) { clearInterval(repaint); repaint = null; }
  }
  return {
    show(context) { hide(context); keys.set(context, {}); if (!options.manual && !repaint) { repaint = setInterval(tick, 1000); repaint.unref(); } tick(true); },
    hide, down, up, tick,
    cover(image) { if (image === cover) return; cover = image; covers++; tick(true); },
    back(at) { ctx.backAt = at; tick(true); }, // back at the Mac after 45 minutes or more away
    wake() { for (const context of keys.keys()) { const k = keys.get(context); clear(k.tap); clear(k.hold); keys.set(context, {}); } flash = null; tick(true); },
    active: () => active,
  };
}
module.exports = { attach, events, plan, pile, pick, calls, look, schedule, peak, bedtime, minutes, named, NAMES };
