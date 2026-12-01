// patch_fix144 — inline code carries the accent ink on the page itself: no chip, no panel.
// (patch 143 put the dark chip back; the user wants only the tinted glyphs.)
const fs = require('fs');
const CONTENT = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Content.kt';
const TRANSPARENT = 'androidx.compose.ui.graphics.Color.Transparent';
const INLINE_LINE = '            text = body, code = code, inlineCode = body.copy(fontFamily = FontFamily.Monospace, fontSize = body.fontSize * 0.875f, color = c.business),';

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

// 1) inline code: no background at all (a fenced block keeps its own panel).
step('inline chip off', edit(CONTENT, s => s.includes('inlineCodeBackground = ' + TRANSPARENT), s => {
  const re = /inlineCodeBackground = [^,)]+/;
  if (!re.test(s)) return null;
  return s.replace(re, 'inlineCodeBackground = ' + TRANSPARENT);
}));

// 2) inline code glyphs take the accent colour; the line is rebuilt whole so a
//    partially matched body.copy(...) can never be spliced into broken code.
step('inline glyphs accent', edit(CONTENT,
  s => { const l = s.split('\n').find(x => x.includes('inlineCode = body.copy(')) || ''; return l.includes('color = c.business') && !l.includes('FontWeight(500'); },
  s => {
    const lines = s.split('\n');
    const i = lines.findIndex(x => x.includes('text = body, code = code, inlineCode = body.copy('));
    if (i < 0) return null;
    lines[i] = INLINE_LINE;
    return lines.join('\n');
  }));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
