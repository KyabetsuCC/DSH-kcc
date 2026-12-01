// patch_fix140 — the popup crops the wallpaper to its own rectangle, so nothing can show through.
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

step('crop the wallpaper', edit(PRIM, s => s.includes('// menu-crop:'), s => {
  const from = '        .drawWithCache {\n            val wall = pic.asImageBitmap()\n';
  const to = '        }.background(tint)\n}\n\n/** dsh Menu';
  const i = s.indexOf(from);
  const j = s.indexOf(to);
  if (i < 0 || j < 0 || j < i) return null;
  const body =
    '        // menu-crop: draw the slice of the wallpaper this popup sits on, never the page behind it.\n' +
    '        .drawWithCache {\n' +
    '            val wall = pic.asImageBitmap()\n' +
    '            val dm = ctx.resources.displayMetrics\n' +
    '            val sw = dm.widthPixels.toFloat()\n' +
    '            val sh = dm.heightPixels.toFloat()\n' +
    '            val k = maxOf(sw / wall.width, sh / wall.height)\n' +
    '            val left = (sw - wall.width * k) / 2f\n' +
    '            val top = (sh - wall.height * k) / 2f\n' +
    '            val sx = ((origin.x - left) / k).coerceIn(0f, maxOf(0f, wall.width - 1f))\n' +
    '            val sy = ((origin.y - top) / k).coerceIn(0f, maxOf(0f, wall.height - 1f))\n' +
    '            val cw = (size.width / k).coerceIn(1f, maxOf(1f, wall.width - sx))\n' +
    '            val ch = (size.height / k).coerceIn(1f, maxOf(1f, wall.height - sy))\n' +
    '            val dim = io.github.jackwener.dsh.core.data.UiPrefs.bgDim / 100f\n' +
    '            val shade = if (c.isDark) Color.Black.copy(alpha = dim) else Color.White.copy(alpha = dim)\n' +
    '            onDrawBehind {\n' +
    '                drawImage(\n' +
    '                    wall,\n' +
    '                    srcOffset = IntOffset(sx.toInt(), sy.toInt()),\n' +
    '                    srcSize = IntSize(cw.toInt(), ch.toInt()),\n' +
    '                    dstOffset = IntOffset.Zero,\n' +
    '                    dstSize = IntSize(size.width.toInt(), size.height.toInt()),\n' +
    '                )\n' +
    '                drawRect(shade)\n' +
    '            }\n' +
    '        }\n' +
    '        .background(tint)\n}\n\n/** dsh Menu';
  return s.slice(0, i) + body + s.slice(j + to.length);
}));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
