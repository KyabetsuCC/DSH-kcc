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
const B = 'app/src/main/java/io/github/jackwener/dsh/';
const DS = B + 'core/designsystem/';

// 1. the tint: back off from the near-clear curve, and keep the drawer solid.
edit(DS + 'Theme.kt', '// drawer-solid:', (s) => {
  const a = '    val o = pageAlpha.coerceIn(0f, 1f)\n' +
    '    val page = ((1f - o) * (1f - o) * 0.90f)\n' +
    '    val card = (page + 0.06f).coerceAtMost(1f)\n' +
    '    val glass = (page + 0.13f).coerceAtMost(1f)';
  const b = '    val o = pageAlpha.coerceIn(0f, 1f)\n' +
    '    val page = ((1f - o) * 0.62f)\n' +
    '    val card = (page + 0.10f).coerceAtMost(1f)\n' +
    '    val glass = (page + 0.16f).coerceAtMost(1f)';
  const d = '            sidebar = c.sidebar.copy(alpha = (page + 0.05f).coerceAtMost(1f)),\n' +
    '            sidebarActive = c.sidebarActive.copy(alpha = (page + 0.16f).coerceAtMost(1f)),';
  const e = '            // drawer-solid: pulling the drawer out must hide what is behind it.\n' +
    '            sidebar = c.sidebar.copy(alpha = 0.97f),\n' +
    '            sidebarActive = c.sidebarActive.copy(alpha = 1f),';
  if (!need(s, a, 'curve') || !need(s, d, 'drawer')) return null;
  return s.replace(a, b).replace(d, e);
});

// 2. the custom canvas: the lightness slider has to move something you can see.
edit(DS + 'Color.kt', 'val v = 0.03f', (s) => {
  const a = '            val v = 0.02f + l * 0.16f';
  const b = '            val v = 1f - l * 0.09f';
  const c = '            val v = 0.03f + l * 0.32f';
  const d = '            val v = 1f - l * 0.22f';
  if (!need(s, a, 'dark level') || !need(s, b, 'light level')) return null;
  return s.replace(a, c).replace(b, d);
});

// 3. the permission chip sits on the composer line: let the picture through it.
edit(B + 'feature/conversation/Composer.kt', '// chip-glass:', (s) => {
  const a = 'background = if (full) c.warnTertiary else Color.Transparent)';
  const b = 'background = if (full) c.warnTertiary.copy(alpha = 0.55f) else Color.Transparent) // chip-glass:';
  if (!need(s, a, 'chip bg')) return null;
  return s.replace(a, b);
});

if (problems) { console.log('patch_fix123: ' + problems + ' problem(s)'); process.exit(1); }
console.log('patch_fix123: done');
