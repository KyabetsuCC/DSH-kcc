#!/usr/bin/env node
// 0.3.03: incremental conversation projection + one scan per session for screenshots.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const root = process.argv[2] || '.';
const unzip = f => zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(__dirname, f), 'utf8').trim(), 'base64')).toString();

function edit(rel, marker, fn) {
  const p = path.join(root, rel);
  const src = fs.readFileSync(p, 'utf8');
  if (src.includes(marker)) { console.log('SKIP ' + rel); return; }
  fs.writeFileSync(p, fn(src));
  console.log('OK  ' + rel);
}
function must(src, s, what) { if (!src.includes(s)) throw new Error('ANCHOR ' + what); }

edit('app/src/main/java/io/github/jackwener/dsh/core/session/Projection.kt', 'perf303-incremental-projection', src => {
  const start = '    fun conversation(events: List<LoggedEvent>, running: Boolean): Conversation {';
  const end = '    // ---- trajectory projection (port of dsh ui-trajectory, phone subset) -----------------------';
  must(src, start, 'conversation start');
  must(src, end, 'conversation end');
  const a = src.indexOf(start), b = src.indexOf(end);
  if (b <= a) throw new Error('ANCHOR conversation range');
  return src.slice(0, a) + '    // perf303-incremental-projection: rebuild only from the last changed turn\n' + unzip('perf303_projection.b64') + '\n' + src.slice(b);
});

edit('app/src/main/java/io/github/jackwener/dsh/core/capability/ShotStore.kt', 'perf303-shot-cache', () => unzip('perf303_shot.b64'));
