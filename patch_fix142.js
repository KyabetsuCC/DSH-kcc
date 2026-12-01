// patch_fix142 — trim the session-mode subtitle and keep menu subtitles on one line.
const fs = require('fs');
const ZH = 'app/src/main/res/values/strings.xml';
const EN = 'app/src/main/res/values-en/strings.xml';
const PRIM = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Primitives.kt';

function edit(file, already, fn) {
  let s;
  try { s = fs.readFileSync(file, 'utf8'); } catch (e) { return 'MISSING ' + file; }
  if (already(s)) return 'SKIP ' + file;
  const out = fn(s);
  if (out == null) return 'ANCHOR0 ' + file;
  fs.writeFileSync(file, out);
  return 'OK ' + file;
}
const problems = [];
function step(name, res) {
  if (res.startsWith('ANCHOR0') || res.startsWith('MISSING')) problems.push(res);
  console.log((res.startsWith('OK') || res.startsWith('SKIP') ? res.padEnd(8) : res + '  ') + ' ' + name);
}

step('zh mode subtitle', edit(ZH, s => s.includes('mode_locked">本对话已固定'), s => {
  const a = '<string name="mode_locked">对话开始后模式不能更改。要换模式，请新建对话。</string>';
  if (!s.includes(a)) return null;
  return s.replace(a, '<string name="mode_locked">本对话已固定，换模式请新建对话</string>');
}));

step('en mode subtitle', edit(EN, s => s.includes('mode_locked">Fixed for this conversation'), s => {
  const a = '<string name="mode_locked">The mode cannot change after the conversation has started. Start a new conversation to use another mode.</string>';
  if (!s.includes(a)) return null;
  return s.replace(a, '<string name="mode_locked">Fixed for this conversation.</string>');
}));

step('one-line subtitle', edit(PRIM, s => s.includes('// menu-sub:'), s => {
  const a = '            if (description != null) Text(description, style = DshType.xxs12, color = c.labelCaption, maxLines = 2)\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '            // menu-sub: one line, like the settings rows, so long hints cannot grow the menu.\n' +
    '            if (description != null) Text(description, style = DshType.xxs12, color = c.labelCaption, maxLines = 1, overflow = TextOverflow.Ellipsis)\n');
}));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
