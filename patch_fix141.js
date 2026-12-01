// patch_fix141 — popups go back to a solid surface, but tinted with a dark shade of the accent.
const fs = require('fs');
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

step('solid accent surface', edit(PRIM, s => s.includes('// accent-menu:'), s => {
  const a = '    val c = Dsh.colors\n    val wall = menuWallpaper()\n    DropdownMenu(\n' +
    '        expanded, onDismiss, modifier.widthIn(min = 200.dp).padding(horizontal = 4.dp), offset = offset,\n' +
    '        properties = androidx.compose.ui.window.PopupProperties(focusable = focusable),\n' +
    '        shape = Radius.lg, containerColor = Color.Transparent,\n' +
    '        tonalElevation = 0.dp, shadowElevation = 8.dp,\n' +
    '        border = androidx.compose.foundation.BorderStroke(Hairline, c.borderL2),\n' +
    '    ) { Column(wall) { content() } }\n';
  if (!s.includes(a)) return null;
  const b = '    val c = Dsh.colors\n' +
    '    // accent-menu: an opaque surface, a dark shade of the accent instead of the old grey.\n' +
    '    DropdownMenu(\n' +
    '        expanded, onDismiss, modifier.widthIn(min = 200.dp).padding(horizontal = 4.dp), offset = offset,\n' +
    '        properties = androidx.compose.ui.window.PopupProperties(focusable = focusable),\n' +
    '        shape = Radius.lg, containerColor = menuSurface(c),\n' +
    '        tonalElevation = 0.dp, shadowElevation = 8.dp,\n' +
    '        border = androidx.compose.foundation.BorderStroke(Hairline, c.borderL2),\n' +
    '    ) { content() }\n';
  return s.replace(a, b);
}));

step('drop the wallpaper helper', edit(PRIM, s => !s.includes('fun menuWallpaper('), s => {
  const start = '/** menu-wall: a popup gets the wallpaper at its own screen position, so no text shows through. */\n';
  const i = s.indexOf(start);
  if (i < 0) return null;
  const endMark = '        .background(tint)\n}\n\n';
  const j = s.indexOf(endMark, i);
  if (j < 0) return null;
  return s.slice(0, i) + s.slice(j + endMark.length);
}));

step('surface helper', edit(PRIM, s => s.includes('fun menuSurface('), s => {
  const a = '/** dsh Menu: R16 surface, 4 dp padding, near-opaque menu fill, hairline stroke. */\n';
  if (!s.includes(a)) return null;
  const helper =
    '/** accent-menu: dark shade of the accent for popups; light mode gets a pale tint. */\n' +
    '@Composable\n' +
    'private fun menuSurface(c: io.github.jackwener.dsh.core.designsystem.DshColors): Color =\n' +
    '    if (c.isDark) CanvasPresets.blend(Color(0xFF0E0E10), c.business, 0.22f)\n' +
    '    else CanvasPresets.blend(Color(0xFFF5F6F8), c.business, 0.08f)\n\n';
  return s.replace(a, helper + a);
}));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
