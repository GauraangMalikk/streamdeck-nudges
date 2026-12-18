'use strict';
// The reminder rules and the key's gestures, with a fake clock. Run: node --test tests/nudges.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const N = require(path.join(__dirname, '..', 'plugin', 'com.gauraangmalik.nudges.sdPlugin', 'bin', 'nudges.js'));

const at = (hhmm) => N.minutes(hhmm);
const byName = (m) => Object.fromEntries([...m].map(([t, n]) => [n, t]).reverse()); // first time of each

test('times: "23:30" is late evening, "01:00" is the same night', () => {
  assert.equal(at('23:30'), 1410);
  assert.equal(at('01:00'), 1500);
  assert.equal(at('8:05'), 485);
  assert.equal(at('25:00'), null);
  assert.equal(at(''), null);
});

test('a day that starts at 08:00: meals by the clock, the walk before sunset, one reminder per half hour', () => {
  const p = N.plan(480, 15, 1020);
  const first = byName(p);
  assert.ok(first.Breakfast >= 510 && first.Breakfast <= 690, 'breakfast in the morning');
  assert.ok(first.Lunch >= 720 && first.Lunch <= 960, 'lunch from noon');
  assert.equal(first.Dinner, 1170);
  assert.equal(first.Walk, 900, 'the warmest hour, 15:00');
  assert.ok(first.Walk <= 1020 - 30, 'before sunset');
  for (const t of p.keys()) assert.equal(t % 30, 0);
  assert.ok(Math.max(...p.keys()) <= 1380);
});

test('a late start (16:00) gets no breakfast or lunch, and dinner after it', () => {
  const first = byName(N.plan(960, 14, 1020));
  assert.equal(first.Breakfast, undefined);
  assert.equal(first.Lunch, undefined);
  assert.ok(first.Dinner >= 990);
});

test('no location: the walk at 14:00, before 18:00', () => {
  assert.equal(byName(N.plan(480, null, null)).Walk, 840);
});

test('bedtime counts back from "sleep", and nothing else is planned after it begins', () => {
  const night = N.bedtime(at('23:00'));
  assert.deepEqual([...night], [[1290, 'Finish'], [1320, 'Relax'], [1350, 'Ready'], [1370, 'Screens'], [1380, 'Sleep']]);
  const list = N.events(480, 15, 1739, 1020, { night });
  const day = list.filter((e) => !['Finish', 'Relax', 'Ready', 'Screens', 'Sleep'].includes(e.name));
  assert.ok(Math.max(...day.map((e) => e.t)) <= 1260);
});

test('reminders you turn off never come', () => {
  const list = N.events(480, 15, 1739, 1020, { off: new Set(['Text', 'Stand', 'Sleep']) });
  assert.ok(!list.some((e) => ['Text', 'Stand', 'Sleep'].includes(e.name)));
  assert.ok(list.some((e) => e.name === 'Water'));
});

test('the pile: newest first, a later meal replaces an earlier one, seen ones leave', () => {
  const begin = Date.UTC(2026, 5, 10, 5, 0);
  const today = { begin, events: [{ name: 'Water', t: 540 }, { name: 'Breakfast', t: 570 }, { name: 'Lunch', t: 750 }, { name: 'Stand', t: 780 }] };
  const now = begin + (800 - 300) * 60000;
  let list = N.pile(now, { done: {} }, today);
  assert.deepEqual(list.map((i) => i.name), ['Stand', 'Lunch', 'Water']);
  list = N.pile(now, { done: { Stand: now } }, today);
  assert.deepEqual(list.map((i) => i.name), ['Lunch', 'Water']);
});

test('picking: a call first, a rest after one is seen, no Stand right after a long break, bedtime oldest first', () => {
  const begin = Date.UTC(2026, 5, 10, 5, 0), m = (t) => begin + (t - 300) * 60000, night = N.bedtime(1410);
  const today = { begin };
  const list = [{ name: 'Stand', order: m(780) }, { name: 'Water', order: m(540) }];
  assert.equal(N.pick([...list, { name: 'Call', order: m(700) }], m(800), { done: {} }, today, {}, night).name, 'Call');
  assert.equal(N.pick(list, m(800), { done: { Eyes: m(790) } }, today, {}, night), null, 'resting for 20 minutes');
  assert.equal(N.pick(list, m(800), { done: {} }, today, { backAt: m(790) }, night).name, 'Water');
  const late = [{ name: 'Relax', order: m(1350) }, { name: 'Finish', order: m(1320) }, { name: 'Water', order: m(1140) }];
  assert.equal(N.pick(late, m(1360), { done: {} }, today, {}, night).name, 'Finish');
});

test('call soon: 10 minutes before a timed event, gone 5 minutes after it began; all-day events never', () => {
  const begin = Date.UTC(2026, 5, 10, 5, 0), m = (t) => begin + (t - 300) * 60000, today = { begin };
  const meeting = { start: m(840), end: m(870) };
  assert.deepEqual(N.calls(m(825), today, [meeting]), []);
  assert.deepEqual(N.calls(m(832), today, [meeting]), [{ name: 'Call', t: 830, until: m(845) }]);
  assert.deepEqual(N.calls(m(846), today, [meeting]), []);
  assert.deepEqual(N.calls(m(832), today, [{ start: m(840), end: m(840) + 24 * 3600000 }]), []);
});

test('looks: a hat at Christmas, snow on a winter walk (the other half of the year in the south)', () => {
  assert.equal(N.look('Water', '2026-12-24'), 'hat');
  assert.equal(N.look('Walk', '2027-01-10'), 'snow');
  assert.notEqual(N.look('Walk', '2027-01-10', true), 'snow');
  assert.equal(N.look('Walk', '2027-07-10', true), 'snow');
  assert.ok('abc'.includes(N.look('Water', '2026-06-10')));
});

test('every reminder has its pictures', () => {
  const faces = require(path.join(__dirname, '..', 'plugin', 'com.gauraangmalik.nudges.sdPlugin', 'bin', 'faces.json'));
  for (const name of N.NAMES) for (const look of ['a', 'b', 'c', 'hat']) for (const s of ['0', '1', '2', '3', 'done']) assert.ok(faces.clips[`${name}|${look}|${s}`], `${name}|${look}|${s}`);
});

// ---- the key, with a fake clock
function rig({ events = [], cover = null } = {}) {
  let clock = Date.UTC(2026, 5, 10, 5, 0) + (600 - 300) * 60000; // 10:00
  const timers = [], sent = [], skipped = [], added = [], state = { done: {}, extra: { day: '', list: [] } };
  const later = (fn, ms) => { const t = { at: clock + ms, fn }; timers.push(t); return t; };
  const clear = (t) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); };
  const begin = Date.UTC(2026, 5, 10, 5, 0);
  const today = { day: '2026-06-10', begin, events, night: N.bedtime(1410), off: new Set(), south: false, temp: null, sun: null };
  const key = N.attach({ send: (m) => sent.push(m), skip: (c) => skipped.push(c), add: (c) => added.push(c), schedule: () => today, state, save: () => {}, now: () => clock, later, clear, manual: true, faces: { frames: ['AAAA'], clips: new Proxy({}, { get: () => [0] }) } });
  const advance = (ms) => { const end = clock + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const t = timers[0]; if (!t || t.at > end) break; timers.shift(); clock = t.at; t.fn(); } clock = end; };
  if (cover) key.cover(cover);
  key.show('k');
  return { key, sent, skipped, added, state, advance, images: () => sent.filter((m) => m.event === 'setImage') };
}

test('key: nothing due, a tap is simply the next song at once', () => {
  const r = rig({ cover: 'data:image/jpeg;base64,COVER' });
  assert.equal(r.images().pop().payload.image, 'data:image/jpeg;base64,COVER');
  r.key.down('k'); r.advance(80); r.key.up('k');
  assert.deepEqual(r.skipped, ['k']);
});

test('key: a reminder is due, one tap skips the song and the reminder stays', () => {
  const r = rig({ events: [{ name: 'Water', t: 570 }] });
  assert.match(r.images().pop().payload.image, /^data:image\/png/);
  r.key.down('k'); r.advance(80); r.key.up('k');
  assert.deepEqual(r.skipped, [], 'waits to see if a second tap comes');
  r.advance(300);
  assert.deepEqual(r.skipped, ['k']);
  assert.equal(r.state.done.Water, undefined);
  assert.equal(r.key.active().name, 'Water');
});

test('key: a double tap means seen, and the key rests', () => {
  const r = rig({ events: [{ name: 'Water', t: 570 }] });
  r.key.down('k'); r.advance(60); r.key.up('k'); r.advance(120); r.key.down('k'); r.advance(60); r.key.up('k');
  assert.ok(r.state.done.Water, 'seen');
  assert.deepEqual(r.skipped, [], 'no song skipped');
  r.advance(5000); r.key.tick(true);
  assert.equal(r.key.active(), null);
});

test('key: a hold saves the song, reminder or not', () => {
  const r = rig({ events: [{ name: 'Water', t: 570 }] });
  r.key.down('k'); r.advance(700); r.key.up('k');
  assert.deepEqual(r.added, ['k']);
  assert.deepEqual(r.skipped, []);
  assert.equal(r.state.done.Water, undefined);
});

test('"off" takes the words on the key or the names, in any case', () => {
  assert.equal(N.named('Look far'), 'Eyes');
  assert.equal(N.named('screens off'), 'Screens');
  assert.equal(N.named('WATER'), 'Water');
  assert.equal(N.named('Brush'), 'Ready');
  assert.equal(N.named('nap'), null);
});

test('the day: a fixed start, bedtime and "off" from the settings; the walk from the forecast', async () => {
  let asked = '';
  const forecast = { hourly: { time: ['2026-06-10T13:00', '2026-06-10T16:00', '2026-06-10T22:00'], temperature_2m: [20, 24.4, 30] }, daily: { sunset: ['2026-06-10T21:05'] } };
  const settings = () => ({ dayStart: '07:30', sleep: '23:00', off: ['Look far', 'stand up'], location: { latitude: 51.5, longitude: -0.1 } });
  const day = N.schedule({ settings, fetchJson: async (url) => { asked = url; return forecast; } });
  const noon = new Date(2026, 5, 10, 12, 0).getTime();
  let today = day(noon);
  await new Promise((r) => setImmediate(r));
  today = day(noon + 60000);
  assert.match(asked, /latitude=51\.50&longitude=-0\.10&/, "only the location, with two decimals");
  assert.equal(today.walk, 16, 'the warmest hour from 10:00 to 17:00');
  assert.equal(today.temp, 24);
  assert.equal(today.sun, 1265);
  assert.equal(Math.min(...today.night.keys()), 1290, 'bedtime from 23:00');
  assert.ok(today.off.has('Eyes') && today.off.has('Stand'));
  assert.ok(today.events.some((e) => e.name === 'Breakfast'), 'the day started at 07:30');
});
