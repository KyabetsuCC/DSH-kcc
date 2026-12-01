// patch_fix144 — inline code: the accent ink alone, with no chip or panel behind it.
// (patch 143 restored the dark chip; the user wants the tinted glyphs only, on the page.)
const fs = require('fs');
const CONTENT = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Content.kt';
const TRANSPARENT = 'androidx.compose.ui.graphics.Color.Transparent';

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

// 1) inline code carries no background at all.
step('inline chip off', edit(CONTENT, s => s.includes('inlineCodeBackground = ' + TRANSPARENT), s => {
  const re = /inlineCodeBackground = [^,)]+/;
  if (!re.test(s)) return null;
  return s.replace(re, 'inlineCodeBackground = ' + TRANSPARENT);
}));

// 2) inline code glyphs take the accent colour (theme colour), whatever the body ink is.
step('inline glyphs accent', edit(CONTENT, s => /inlineCode = body\.copy\([^)]*color = c\.business/.test(s), s => {
  const re = /inlineCode = body\.copy\(([^)]*)\)/;
  const m = s.match(re);
  if (!m) return null;
  const args = m[1].replace(/,\s*color = [^,)]+/, '');
  return s.replace(re, 'inlineCode = body.copy(' + args + ', color = c.business)');
}));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
