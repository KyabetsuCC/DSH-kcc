// patch_fix143 — the ink rule the user settled on: chips are accent, fenced blocks are white.
const fs = require('fs');
const CONTENT = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Content.kt';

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

step('fenced block white', edit(CONTENT, s => s.includes('// code-white:'), s => {
  const a = '    // code-ink: the panel under a fenced block stays dark; the glyphs follow the accent.\n' +
    '    val code = DshType.mono12.copy(fontSize = 11.sp, lineHeight = 19.sp, color = c.business)\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '    // code-white: a fenced block keeps the dark panel and reads white inside it.\n' +
    '    val code = DshType.mono12.copy(fontSize = 11.sp, lineHeight = 19.sp, color = c.labelPrimary)\n');
}));

step('inline chip back', edit(CONTENT, s => s.includes('// inline-chip:'), s => {
  const a = '        // inline-code-ink: no chip behind inline code; the accent colour carries it instead.\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '        // inline-chip: a dark chip again, with the accent colour on the glyphs.\n');
}));

step('inline chip fill', edit(CONTENT, s => s.includes('inlineCodeBackground = c.codeBlock'), s => {
  const a = 'inlineCodeBackground = androidx.compose.ui.graphics.Color.Transparent';
  if (!s.includes(a)) return null;
  return s.replace(a, 'inlineCodeBackground = c.codeBlock');
}));

step('inline glyphs accent', edit(CONTENT, s => s.includes('// inlineInk:'), s => {
  const a = 'inlineCode = body.copy(fontFamily = FontFamily.Monospace, fontSize = body.fontSize * 0.875f, fontWeight = FontWeight(500)), // inline-code-ink: plain ink.';
  if (!s.includes(a)) return null;
  return s.replace(a, 'inlineCode = body.copy(fontFamily = FontFamily.Monospace, fontSize = body.fontSize * 0.875f, fontWeight = FontWeight(500), color = c.business), // inlineInk: the chip glyphs carry the accent.');
}));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
