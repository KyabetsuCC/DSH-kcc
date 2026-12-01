// patch_fix138 — menus show the wallpaper (not the text behind them), and the context bar follows the accent.
const fs = require('fs');
const PRIM = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Primitives.kt';
const CMP = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Composer.kt';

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

step('imports', edit(PRIM, s => s.includes('menu-wall:'), s => {
  const a = 'import androidx.compose.ui.unit.Dp\n';
  if (!s.includes(a)) return null;
  return s.replace(a,
    '// menu-wall: painting the wallpaper inside a popup needs these.\n' +
    'import androidx.compose.ui.draw.drawWithCache\n' +
    'import androidx.compose.ui.graphics.asImageBitmap\n' +
    'import androidx.compose.ui.layout.onGloballyPositioned\n' +
    'import androidx.compose.ui.layout.positionInWindow\n' +
    'import androidx.compose.ui.platform.LocalContext\n' +
    'import androidx.compose.ui.platform.LocalView\n' +
    'import androidx.compose.ui.unit.IntOffset\n' +
    'import androidx.compose.ui.unit.IntSize\n' + a);
}));

step('menu surface', edit(PRIM, s => s.includes('menuWallpaper()'), s => {
  const a = '    val c = Dsh.colors\n    DropdownMenu(\n        expanded, onDismiss, modifier.widthIn(min = 200.dp).padding(horizontal = 4.dp), offset = offset,\n' +
    '        properties = androidx.compose.ui.window.PopupProperties(focusable = focusable),\n' +
    '        // menu-glass: the same see-through surface as the drawer, so the wallpaper stays visible.\n' +
    '        shape = Radius.lg, containerColor = c.menuFill.copy(alpha = (c.menuFill.alpha + 0.30f).coerceAtMost(0.96f)),\n' +
    '        tonalElevation = 0.dp, shadowElevation = 8.dp,\n' +
    '        border = androidx.compose.foundation.BorderStroke(Hairline, c.borderL2), content = content,\n    )\n';
  if (!s.includes(a)) return null;
  return s.replace(a,
    '    val c = Dsh.colors\n    val wall = menuWallpaper()\n    DropdownMenu(\n' +
    '        expanded, onDismiss, modifier.widthIn(min = 200.dp).padding(horizontal = 4.dp), offset = offset,\n' +
    '        properties = androidx.compose.ui.window.PopupProperties(focusable = focusable),\n' +
    '        shape = Radius.lg, containerColor = Color.Transparent,\n' +
    '        tonalElevation = 0.dp, shadowElevation = 8.dp,\n' +
    '        border = androidx.compose.foundation.BorderStroke(Hairline, c.borderL2),\n' +
    '    ) { Column(wall) { content() } }\n');
}));

step('wallpaper helper', edit(PRIM, s => s.includes('fun menuWallpaper('), s => {
  const a = '/** dsh Menu: R16 surface, 4 dp padding, near-opaque menu fill, hairline stroke. */\n';
  if (!s.includes(a)) return null;
  const helper =
    '/** menu-wall: a popup gets the wallpaper at its own screen position, so no text shows through. */\n' +
    '@Composable\n' +
    'private fun menuWallpaper(): Modifier {\n' +
    '    val c = Dsh.colors\n' +
    '    val ctx = LocalContext.current\n' +
    '    val rev = io.github.jackwener.dsh.core.data.AppBackground.rev\n' +
    '    val pic = if (io.github.jackwener.dsh.core.data.UiPrefs.bgImage) remember(rev) { io.github.jackwener.dsh.core.data.AppBackground.load(ctx) } else null\n' +
    '    var origin by remember { mutableStateOf(IntOffset.Zero) }\n' +
    '    val root = LocalView.current\n' +
    '    val tint = c.menuFill.copy(alpha = if (pic != null) 0.35f else c.menuFill.alpha)\n' +
    '    if (pic == null) return Modifier.background(tint)\n' +
    '    return Modifier\n' +
    '        .onGloballyPositioned { p ->\n' +
    '            val at = p.positionInWindow()\n' +
    '            val loc = IntArray(2)\n' +
    '            root.rootView.getLocationOnScreen(loc)\n' +
    '            val next = IntOffset((at.x + loc[0]).toInt(), (at.y + loc[1]).toInt())\n' +
    '            if (next != origin) origin = next\n' +
    '        }\n' +
    '        .drawWithCache {\n' +
    '            val wall = pic.asImageBitmap()\n' +
    '            onDrawBehind {\n' +
    '                val dm = ctx.resources.displayMetrics\n' +
    '                val sw = dm.widthPixels.toFloat()\n' +
    '                val sh = dm.heightPixels.toFloat()\n' +
    '                val k = maxOf(sw / wall.width, sh / wall.height)\n' +
    '                val w = wall.width * k\n' +
    '                val h = wall.height * k\n' +
    '                drawImage(\n' +
    '                    wall,\n' +
    '                    srcOffset = IntOffset.Zero, srcSize = IntSize(wall.width, wall.height),\n' +
    '                    dstOffset = IntOffset(((sw - w) / 2f).toInt() - origin.x, ((sh - h) / 2f).toInt() - origin.y),\n' +
    '                    dstSize = IntSize(w.toInt(), h.toInt()),\n' +
    '                )\n' +
    '            }\n' +
    '        }\n' +
    '        .background(tint)\n' +
    '}\n\n';
  return s.replace(a, helper + a);
}));

step('context bar ink', edit(CMP, s => s.includes('context-bar-ink'), s => {
  const a = '                    Box(Modifier.fillMaxWidth(frac).height(4.dp).clip(CircleShape).background(c.kindMessages))\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '                    Box(Modifier.fillMaxWidth(frac).height(4.dp).clip(CircleShape).background(c.business)) // context-bar-ink\n');
}));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
