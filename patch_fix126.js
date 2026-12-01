// patch_fix126 — the drawer paints the picture at the same screen position as the one behind it,
// and the input / search surfaces pick up the accent instead of plain grey.
const fs = require('fs');
let bad = 0;
const rep = (file, from, to) => {
  let s = fs.readFileSync(file, 'utf8');
  if (!s.includes(from)) { console.log('ANCHOR MISS ' + file + '\n  ' + from.slice(0, 120).replace(/\n/g, '\\n')); bad++; return; }
  s = s.replace(from, to);
  fs.writeFileSync(file, s);
  console.log('ok ' + file);
};
const CONV = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/';
const CORE = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/';

// A) drawer-wall-aligned: same picture, same screen position, so the drawer reads as one wallpaper.
rep(CONV + 'SessionDrawer.kt',
  '    val wallPic = if (io.github.jackwener.dsh.core.data.UiPrefs.bgImage) remember(wallRev) { io.github.jackwener.dsh.core.data.AppBackground.load(wallCtx) } else null',
  '    val wallPic = if (io.github.jackwener.dsh.core.data.UiPrefs.bgImage) remember(wallRev) { io.github.jackwener.dsh.core.data.AppBackground.load(wallCtx) } else null\n' +
  '    // drawer-wall-aligned: draw in screen coordinates, not drawer coordinates, so the crop lines up.\n' +
  '    val wallRoot = androidx.compose.ui.platform.LocalView.current\n' +
  '    var wallOrigin by remember { mutableStateOf(androidx.compose.ui.unit.IntOffset.Zero) }');

rep(CONV + 'SessionDrawer.kt',
  '                if (wallPic != null) Modifier.drawWithCache {\n' +
  '                    val wall = wallPic.asImageBitmap()\n' +
  '                    onDrawBehind {\n' +
  '                        val k = maxOf(size.width / wall.width, size.height / wall.height)\n' +
  '                        val w = (wall.width * k).toInt()\n' +
  '                        val h = (wall.height * k).toInt()\n' +
  '                        drawImage(\n' +
  '                            wall,\n' +
  '                            dstOffset = androidx.compose.ui.unit.IntOffset((size.width - w).toInt() / 2, (size.height - h).toInt() / 2),\n' +
  '                            dstSize = androidx.compose.ui.unit.IntSize(w, h),\n' +
  '                        )\n' +
  '                    }\n' +
  '                } else Modifier,',
  '                if (wallPic != null) Modifier.onGloballyPositioned { p ->\n' +
  '                    val at = p.positionInWindow()\n' +
  '                    val next = androidx.compose.ui.unit.IntOffset(at.x.toInt(), at.y.toInt())\n' +
  '                    if (next != wallOrigin) wallOrigin = next\n' +
  '                }.drawWithCache {\n' +
  '                    val wall = wallPic.asImageBitmap()\n' +
  '                    onDrawBehind {\n' +
  '                        val sw = if (wallRoot.width > 0) wallRoot.width.toFloat() else size.width\n' +
  '                        val sh = if (wallRoot.height > 0) wallRoot.height.toFloat() else size.height\n' +
  '                        val k = maxOf(sw / wall.width, sh / wall.height)\n' +
  '                        val w = (wall.width * k).toInt()\n' +
  '                        val h = (wall.height * k).toInt()\n' +
  '                        drawImage(\n' +
  '                            wall,\n' +
  '                            dstOffset = androidx.compose.ui.unit.IntOffset(((sw - w) / 2f).toInt() - wallOrigin.x, ((sh - h) / 2f).toInt() - wallOrigin.y),\n' +
  '                            dstSize = androidx.compose.ui.unit.IntSize(w, h),\n' +
  '                        )\n' +
  '                    }\n' +
  '                } else Modifier,');

// B) input-ink: the input and search surfaces take a hint of the accent instead of flat grey.
rep(CORE + 'Theme.kt',
  '        labelTertiary = io.github.jackwener.dsh.core.designsystem.CanvasPresets.blend(base.labelTertiary, accentMain, 0.07f),',
  '        labelTertiary = io.github.jackwener.dsh.core.designsystem.CanvasPresets.blend(base.labelTertiary, accentMain, 0.07f),\n' +
  '        // input-ink: the composer and the search fields are tinted by the accent, not plain grey.\n' +
  '        bgModule = io.github.jackwener.dsh.core.designsystem.CanvasPresets.blend(base.bgModule, accentMain, 0.14f),\n' +
  '        inputMajor = io.github.jackwener.dsh.core.designsystem.CanvasPresets.blend(base.inputMajor, accentMain, 0.18f),\n' +
  '        selector = io.github.jackwener.dsh.core.designsystem.CanvasPresets.blend(base.selector, accentMain, 0.12f),');

if (bad) { console.log('FAILED ' + bad); process.exit(1); }
console.log('patch_fix126 done');
