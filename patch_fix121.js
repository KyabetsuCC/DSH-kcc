const fs = require('fs');
let problems = 0;
function done(f, state) { console.log(state.padEnd(8) + ' ' + f); }
function need(src, s, what) { if (!src.includes(s)) { console.log('ANCHOR0 ' + what); return false; } return true; }
function edit(f, marker, fn) {
  let s;
  try { s = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('MISSING  ' + f); problems++; return; }
  if (s.includes(marker)) { done(f, 'SKIP'); return; }
  const out = fn(s);
  if (out === null || out === s) { problems++; return; }
  fs.writeFileSync(f, out);
  done(f, 'OK');
}
const B = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/';

// 1. code blocks keep their dark panel, but the glyphs take the accent colour.
edit(B + 'Content.kt', '// code-ink:', (s) => {
  const a = '    val code = DshType.mono12.copy(fontSize = 11.sp, lineHeight = 19.sp, color = c.labelPrimary)';
  if (!need(s, a, 'code style')) return null;
  return s.replace(a, '    // code-ink: the panel under a fenced block stays dark; the glyphs follow the accent.\n' +
    '    val code = DshType.mono12.copy(fontSize = 11.sp, lineHeight = 19.sp, color = c.business)');
});

// 2. a curve for the tint: near solid at 0, almost clear past the middle.
edit(B + 'Theme.kt', '// see-through:', (s) => {
  const a = '    val page = (1f - pageAlpha.coerceIn(0f, 1f))\n' +
    '    val card = (page + 0.10f).coerceAtMost(1f)\n' +
    '    val glass = (page + 0.18f).coerceAtMost(1f)';
  if (!need(s, a, 'tint block')) return null;
  const b = '    // see-through: the slider is the picture, so the tint follows a curve — nearly solid at 0,\n' +
    '    // almost clear past the middle — and every surface only steps a little above the page.\n' +
    '    val o = pageAlpha.coerceIn(0f, 1f)\n' +
    '    val page = ((1f - o) * (1f - o) * 0.90f)\n' +
    '    val card = (page + 0.06f).coerceAtMost(1f)\n' +
    '    val glass = (page + 0.13f).coerceAtMost(1f)';
  let out = s.replace(a, b);
  const sb = '            sidebar = c.sidebar.copy(alpha = (page + 0.10f).coerceAtMost(1f)),\n' +
    '            sidebarActive = c.sidebarActive.copy(alpha = (page + 0.22f).coerceAtMost(1f)),';
  if (!need(out, sb, 'drawer block')) return null;
  out = out.replace(sb, '            sidebar = c.sidebar.copy(alpha = (page + 0.05f).coerceAtMost(1f)),\n' +
    '            sidebarActive = c.sidebarActive.copy(alpha = (page + 0.16f).coerceAtMost(1f)),');
  return out;
});

if (problems) { console.log('patch_fix121: ' + problems + ' problem(s)'); process.exit(1); }
console.log('patch_fix121: done');
