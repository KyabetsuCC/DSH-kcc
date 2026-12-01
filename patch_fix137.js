// patch_fix137 — the menus go translucent like the drawer, and the bubble ring follows its hue dial.
const fs = require('fs');
const PRIM = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Primitives.kt';
const SVC = 'app/src/main/java/io/github/jackwener/dsh/service/FloatingBallService.kt';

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
  if (res.startsWith('ANCHOR0')) problems.push(res);
  console.log(res.startsWith('OK') || res.startsWith('SKIP') ? res.padEnd(8) + ' ' + name : res + '  ' + name);
}

step('menu glass', edit(PRIM, s => s.includes('menu-glass'), s => {
  const a = '        shape = Radius.lg, containerColor = if (c.isDark) Color(0xFF303136) else Color(0xFFF8F9FA),\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '        // menu-glass: the same see-through surface as the drawer, so the wallpaper stays visible.\n' +
    '        shape = Radius.lg, containerColor = c.menuFill.copy(alpha = (c.menuFill.alpha + 0.30f).coerceAtMost(0.96f)),\n');
}));

step('ring follows the dial', edit(SVC, s => s.includes('border?.ink = borderInk(null, s)'), s => {
  const a = '        border?.ink = accentInk() // bubble-border:\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '        border?.ink = borderInk(null, s) // bubble-border:\n');
}));

step('capsule stroke refresh', edit(SVC, s => s.includes('(c.background as? GradientDrawable)?.setStroke(dp(1), borderInk(null, s))'), s => {
  const a = '            c.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f * s.bubbleSize / 100f)\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a + '            (c.background as? GradientDrawable)?.setStroke(dp(1), borderInk(null, s)) // bubble-border:\n');
}));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
