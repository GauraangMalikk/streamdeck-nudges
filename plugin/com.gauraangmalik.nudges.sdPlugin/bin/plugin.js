'use strict';
/**
 * Nudges: a Stream Deck plugin (SDK 2, the Node 20 that comes with Stream Deck, no dependencies).
 * Part of streamdeck-nudges (MIT license).
 *
 * One key that replaces Next Track. It shows the cover of the song playing in Music; when a reminder is due it shows a
 * small face instead (nudges.js). Tap: next song. Double tap: seen. Hold: add the song to your library.
 * Settings: ~/Library/Application Support/Nudges/config.json. Log: ~/Library/Logs/Nudges/plugin.log.
 */

const net = require('node:net');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ACTION = 'com.gauraangmalik.nudges.key';
const DIR = process.env.NUDGES_DIR || path.join(os.homedir(), 'Library', 'Application Support', 'Nudges');
const LOG = process.env.NUDGES_LOG || path.join(os.homedir(), 'Library', 'Logs', 'Nudges', 'plugin.log');
const CLOCK = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// ---------------------------------------------------------------- logging --

function log(...parts) {
  const line = `${new Date().toISOString()} ${parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ')}\n`;
  try {
    fs.mkdirSync(path.dirname(LOG), { recursive: true });
    try { if (fs.statSync(LOG).size > 512 * 1024) fs.truncateSync(LOG, 0); } catch { /* no log yet */ }
    fs.appendFileSync(LOG, line);
  } catch { /* logging must never break the plugin */ }
}

// --------------------------------------------------------------- settings --

let config = {}, configSeen = '';
function settings() {
  try {
    const t = fs.readFileSync(path.join(DIR, 'config.json'), 'utf8');
    if (t !== configSeen) { config = JSON.parse(t) || {}; configSeen = t; }
  } catch (e) { if (e.code !== 'ENOENT' && configSeen !== 'bad') { log('config.json not read:', e.message); configSeen = 'bad'; } }
  return config;
}

// --------------------------------------------------------------- commands --

function run(cmd, args = [], { input = '', timeoutMs = 20000, binary = false } = {}) {
  return new Promise((resolve, reject) => {
    let child;
    try { child = spawn(cmd, args, { env: { ...process.env, PATH: `${process.env.PATH || ''}:/usr/bin:/bin:/usr/sbin:/sbin` } }); } catch (e) { reject(e); return; }
    let out = '', err = '';
    const chunks = [];
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (d) => { if (binary) chunks.push(d); else out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve(binary ? Buffer.concat(chunks) : out.trim());
      else reject(new Error(`${path.basename(cmd)} failed (${signal || code}): ${(err || out).trim()}`));
    });
    child.stdin.on('error', () => { /* it may exit before reading */ });
    child.stdin.end(input);
  });
}

// ------------------------------------------------- minimal WebSocket client --
// Stream Deck talks to plugins over a local WebSocket. Node 20 has no built-in client, so this implements the small part
// of RFC 6455 needed here: handshake, masked client frames, text, fragments, ping/pong, close.

class WSClient {
  constructor(port, { onOpen, onMessage, onClose }) {
    Object.assign(this, { port, onOpen, onMessage, onClose, buf: Buffer.alloc(0), isOpen: false, fragments: null });
  }
  connect() {
    this.key = crypto.randomBytes(16).toString('base64');
    this.sock = net.connect({ host: '127.0.0.1', port: this.port });
    this.sock.setNoDelay(true);
    this.sock.on('connect', () => this.sock.write(['GET / HTTP/1.1', `Host: 127.0.0.1:${this.port}`, 'Upgrade: websocket', 'Connection: Upgrade',
      `Sec-WebSocket-Key: ${this.key}`, 'Sec-WebSocket-Version: 13', '', ''].join('\r\n')));
    this.sock.on('data', (chunk) => this._onData(chunk));
    this.sock.on('error', (e) => log('socket error:', e.message));
    this.sock.on('close', () => this.onClose());
  }
  sendJSON(obj) { if (this.isOpen) this._send(0x1, Buffer.from(JSON.stringify(obj), 'utf8')); }
  _onData(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    if (!this.isOpen) {
      const end = this.buf.indexOf('\r\n\r\n');
      if (end < 0) return;
      const head = this.buf.subarray(0, end).toString('latin1');
      const expected = crypto.createHash('sha1').update(`${this.key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
      if (!/^HTTP\/1\.1 101/.test(head) || (head.match(/^sec-websocket-accept:\s*(\S+)/im) || [])[1] !== expected) {
        log('handshake failed:', head.split('\r\n')[0]);
        this.sock.destroy();
        return;
      }
      this.buf = this.buf.subarray(end + 4);
      this.isOpen = true;
      this.onOpen();
    }
    for (;;) {
      if (this.buf.length < 2) return;
      const b0 = this.buf[0], b1 = this.buf[1];
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      const masked = (b1 & 0x80) !== 0, maskOff = off;
      if (masked) off += 4;
      if (this.buf.length < off + len) return;
      const payload = Buffer.from(this.buf.subarray(off, off + len));
      if (masked) for (let i = 0; i < len; i++) payload[i] ^= this.buf[maskOff + (i & 3)];
      this.buf = this.buf.subarray(off + len);
      this._onFrame((b0 & 0x80) !== 0, b0 & 0x0f, payload);
    }
  }
  _onFrame(fin, op, payload) {
    if (op === 0x8) { this._send(0x8, payload.subarray(0, 2)); this.sock.end(); return; }
    if (op === 0x9) { this._send(0xa, payload); return; }
    if (op === 0x1 || op === 0x2) { if (fin) this.onMessage(payload.toString('utf8')); else this.fragments = [payload]; return; }
    if (op === 0x0 && this.fragments) {
      this.fragments.push(payload);
      if (fin) { const whole = Buffer.concat(this.fragments); this.fragments = null; this.onMessage(whole.toString('utf8')); }
    }
  }
  _send(op, payload) {
    const len = payload.length;
    let header;
    if (len < 126) { header = Buffer.alloc(2); header[1] = 0x80 | len; }
    else if (len < 65536) { header = Buffer.alloc(4); header[1] = 0x80 | 126; header.writeUInt16BE(len, 2); }
    else { header = Buffer.alloc(10); header[1] = 0x80 | 127; header.writeBigUInt64BE(BigInt(len), 2); }
    header[0] = 0x80 | op;
    const mask = crypto.randomBytes(4), body = Buffer.alloc(len);
    for (let i = 0; i < len; i++) body[i] = payload[i] ^ mask[i & 3];
    this.sock.write(Buffer.concat([header, mask, body]));
  }
}


// ------------------------------------------------------------------ music --

const osa = (script, timeoutMs = 8000) => run('/usr/bin/osascript', ['-e', script], { timeoutMs });
let sd = null;
const send = (msg) => sd && sd.sendJSON(msg);
const NEXT = 'if application "Music" is not running then return "not open"\ntell application "Music"\nif player state is stopped then return "not playing"\nnext track\nend tell\nreturn "ok"';
const ADD = `if application "Music" is not running then return "nothing playing"
tell application "Music"
	if player state is stopped then return "nothing playing"
	set t to current track
	set nm to name of t
	set ar to artist of t
	set lib to library playlist 1
	if (count of (tracks of lib whose name is nm and artist is ar)) > 0 then return "already there"
	duplicate t to source 1
	repeat 20 times
		if (count of (tracks of lib whose name is nm and artist is ar)) > 0 then return "added"
		delay 0.25
	end repeat
	error "not in the library after 5 seconds"
end tell`;
let pending = 0, skipping = false;
async function nextSong(context) {
  pending += 1; // presses while one is on its way are added up
  if (skipping) return;
  skipping = true;
  try {
    while (pending) {
      pending -= 1;
      const how = await osa(NEXT);
      if (how !== 'ok') { pending = 0; log(`next song: Music ${how}`); send({ event: 'showAlert', context }); }
    }
  } catch (e) { pending = 0; log('next song failed:', e.message); send({ event: 'showAlert', context }); }
  finally { skipping = false; }
}
let adding = false;
async function addSong(context) {
  if (adding) return;
  adding = true;
  try {
    const how = await osa(ADD, 15000);
    log(`add song: ${how}`);
    send({ event: how === 'nothing playing' ? 'showAlert' : 'showOk', context });
  } catch (e) { log('add song failed:', e.message); send({ event: 'showAlert', context }); }
  finally { adding = false; }
}

// ------------------------------------------------- your day: first use, breaks --
// How long since the last key press or mouse move (macOS's HIDIdleTime), once a minute. The day starts at the first
// activity after 05:00; coming back after 45 minutes away holds Stand back for half an hour.
const dayFile = path.join(DIR, 'day.json');
let day = (() => { try { return JSON.parse(fs.readFileSync(dayFile, 'utf8')); } catch { return {}; } })(), awaySince = null;
async function idleSeconds() {
  const out = await run('/usr/sbin/ioreg', ['-c', 'IOHIDSystem', '-d', '4', '-r', '-k', 'HIDIdleTime'], { timeoutMs: 5000 });
  const m = /"HIDIdleTime" = (\d+)/.exec(out);
  return m ? Number(m[1]) / 1e9 : null;
}
async function watchDay(onBack) {
  let idle;
  try { idle = await idleSeconds(); } catch { return; }
  if (idle == null) return;
  const now = Date.now(), [date] = CLOCK.format(new Date(now - 300 * 60000)).split(' ');
  if (idle < 90 && day.date !== date) {
    const [h, m] = CLOCK.format(new Date(now - idle * 1000)).split(' ')[1].split(':').map(Number);
    day = { date, start: h * 60 + m + (h < 5 ? 1440 : 0) };
    try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(dayFile, JSON.stringify(day)); } catch { /* next time */ }
    log(`the day started at ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
  if (idle >= 45 * 60) awaySince = awaySince || now - idle * 1000;
  else if (awaySince) { awaySince = null; onBack(now); }
}
const startOf = (date) => (day.date === date ? day.start : null);

// --------------------------------------------------------------- calendar --
// With "callSoon" on: Nudges Calendar.app reads the next two days' timed events (start and end only) every 5 minutes.
const CAL_APP = path.join(__dirname, 'NudgesCalendar.app'), CAL_FILE = path.join(DIR, 'calendar.json');
let events = [], calBusy = false;
async function readCalendar() {
  if (!settings().callSoon || calBusy) { if (!settings().callSoon) events = []; return; }
  calBusy = true;
  try {
    await run('/usr/bin/open', ['-W', '-g', '-j', '-n', CAL_APP, '--args', CAL_FILE], { timeoutMs: 150000 });
    const c = JSON.parse(fs.readFileSync(CAL_FILE, 'utf8'));
    if (c.ok) events = c.events.map((e) => ({ start: e.start * 1000, end: e.end * 1000 }));
    else log('calendar:', c.error);
  } catch (e) { log('calendar not read:', e.message); }
  finally { calBusy = false; }
}

// ------------------------------------------------------------------ parts --

const draw = (o) => run(path.join(__dirname, 'label'), [JSON.stringify(o)], { timeoutMs: 8000, binary: true }).then((png) => `data:image/png;base64,${png.toString('base64')}`);
const nudges = require('./nudges.js').attach({ send, skip: nextSong, add: addSong, calls: () => events, dir: DIR, settings, startOf, draw });

function handle(msg) {
  if (msg.action && msg.action !== ACTION) return;
  const p = msg.payload || {};
  switch (msg.event) {
    case 'willAppear': if (!p.isInMultiAction) nudges.show(msg.context); return;
    case 'willDisappear': nudges.hide(msg.context); return;
    case 'keyDown': if (!p.isInMultiAction) nudges.down(msg.context); else nextSong(msg.context); return;
    case 'keyUp': if (!p.isInMultiAction) nudges.up(msg.context); return;
    case 'systemDidWakeUp': nudges.wake(); readCalendar(); return;
    default:
  }
}

function main() {
  const args = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length - 1; i++) if (argv[i].startsWith('-')) args[argv[i].replace(/^-+/, '')] = argv[++i];
  const port = Number(args.port);
  if (!port || !args.pluginUUID || !args.registerEvent) { log('missing launch arguments: Stream Deck starts this'); process.exit(1); }
  process.on('uncaughtException', (e) => log('uncaught:', e.stack || e.message));
  process.on('unhandledRejection', (e) => log('unhandled:', (e && e.stack) || String(e)));
  log(`starting (node ${process.version})`);
  sd = new WSClient(port, {
    onOpen: () => { sd.sendJSON({ event: args.registerEvent, uuid: args.pluginUUID }); log('registered with Stream Deck'); },
    onMessage: (text) => {
      let msg;
      try { msg = JSON.parse(text); } catch { return; }
      try { handle(msg); } catch (e) { log('handler error:', e.stack || e.message); }
    },
    onClose: () => { log('Stream Deck closed the connection'); process.exit(0); },
  });
  sd.connect();
  require('./cover.js').begin(log, (image) => nudges.cover(image), { args: settings().coverLookup === false ? ['--no-lookup'] : [] });
  watchDay(nudges.back);
  setInterval(() => watchDay(nudges.back), 60000).unref();
  readCalendar();
  setInterval(readCalendar, 5 * 60000).unref();
}

main();
