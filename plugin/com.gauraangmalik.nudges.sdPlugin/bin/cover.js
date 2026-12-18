'use strict';
// Runs bin/song-cover (helpers/SongCover.swift) and passes on the cover of the song playing in Music:
// a data URI, or null when nothing plays. The helper waits for Music's messages, it does not poll.
const path = require('node:path');
const { spawn } = require('node:child_process');

function begin(log, onCover, options = {}) {
  let fails = 0;
  function start() {
    const began = Date.now();
    const p = spawn(options.file || path.join(__dirname, 'song-cover'), options.args || [], { stdio: ['pipe', 'pipe', 'pipe'] });
    let text = '', over = false;
    p.stdin.on('error', () => {});
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      text += d;
      for (let i; (i = text.indexOf('\n')) >= 0;) {
        const line = text.slice(0, i);
        text = text.slice(i + 1);
        try { const { cover } = JSON.parse(line); onCover(cover ? `data:image/jpeg;base64,${cover}` : null); } catch {}
      }
    });
    p.stderr.on('data', (d) => log(String(d).trim().slice(0, 120)));
    const ended = (why) => {
      if (over) return;
      over = true;
      onCover(null);
      fails = Date.now() - began > 600000 ? 1 : fails + 1;
      log(`song cover helper ended (${why})${fails > 5 ? ', not started again' : ''}`);
      if (fails <= 5) setTimeout(start, options.wait || 30000).unref();
    };
    p.on('error', (e) => ended(e.message));
    p.on('exit', (code, signal) => ended(signal || code));
    return p;
  }
  return start();
}
module.exports = { begin };
