// patch_fix124 — drawer shows the wallpaper (never the chat behind it), permission chip fully
// transparent, the four fixed canvases removed, picture/file chips follow the bubble tint and
// the Markdown table takes the accent colour.
const fs = require('fs');
let bad = 0;
const rep = (file, from, to) => {
  let s = fs.readFileSync(file, 'utf8');
  if (!s.includes(from)) { console.log('ANCHOR MISS ' + file + '\n  ' + from.slice(0, 90).replace(/\n/g, '\\n')); bad++; return; }
  s = s.replace(from, to);
  fs.writeFileSync(file, s);
  console.log('ok ' + file);
};

const CONV = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/';
const CORE = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/';
const SET = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/';

// A) drawer-wall
rep(CONV + 'SessionDrawer.kt',
  'import androidx.compose.foundation.background\n',
  'import androidx.compose.foundation.background\nimport androidx.compose.ui.draw.drawWithCache\nimport androidx.compose.ui.graphics.asImageBitmap\n');

rep(CONV + 'SessionDrawer.kt',
  '    Column(Modifier.fillMaxHeight().background(c.sidebar).statusBarsPadding().navigationBarsPadding().padding(horizontal = 12.dp, vertical = 6.dp)) {',
  '    // drawer-wall: the drawer carries its own copy of the picture, so the chat behind it never\n' +
  '    // shows through - the picture does. Without a picture it stays a plain solid panel.\n' +
  '    val wallCtx = androidx.compose.ui.platform.LocalContext.current\n' +
  '    val wallRev = io.github.jackwener.dsh.core.data.AppBackground.rev\n' +
  '    val wallPic = if (io.github.jackwener.dsh.core.data.UiPrefs.bgImage) remember(wallRev) { io.github.jackwener.dsh.core.data.AppBackground.load(wallCtx) } else null\n' +
  '    Column(\n' +
  '        Modifier.fillMaxHeight()\n' +
  '            .then(\n' +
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
  '                } else Modifier,\n' +
  '            )\n' +
  '            .background(if (wallPic != null) c.sidebar.copy(alpha = 0.45f) else c.sidebar)\n' +
  '            .statusBarsPadding().navigationBarsPadding().padding(horizontal = 12.dp, vertical = 6.dp),\n' +
  '    ) {');

// B) canvas presets removed
rep(SET + 'SettingsScreen.kt',
  '        // canvas: four surfaces for the mode on screen; switch 深浅 to set the other four.\n' +
  '        Text(stringResource(R.string.canvas_title), style = DshType.s14m, color = c.labelPrimary)\n' +
  '        Spacer(Modifier.height(8.dp))\n' +
  '        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {\n' +
  '            io.github.jackwener.dsh.core.designsystem.CanvasPresets.of(c.isDark).forEachIndexed { i, cv ->\n' +
  '                val picked = canvas == i\n' +
  '                Box(\n' +
  '                    Modifier.size(46.dp, 34.dp).clip(Radius.sm).background(cv.base)\n' +
  '                        .then(if (picked) Modifier.border(2.dp, c.business, Radius.sm) else Modifier.border(0.5.dp, c.borderL2, Radius.sm))\n' +
  '                        .clickable { onCanvas(i) },\n' +
  '                )\n' +
  '            }\n' +
  '        }\n',
  '        // canvas: the four fixed surfaces are gone; the custom canvas below is the only control.\n');

// C) permission chip fully transparent
rep(CONV + 'Composer.kt',
  'background = if (full) c.warnTertiary.copy(alpha = 0.55f) else Color.Transparent) // chip-glass:',
  'background = Color.Transparent) // chip-glass:');

// D) picture / file chips follow the bubble tint
rep(CONV + 'Stream.kt',
  '                if (u.images > 0) {\n' +
  '                    var viewer by remember(u.seq) { mutableStateOf(false) }\n' +
  '                    Tag(\n' +
  '                        stringResource(R.string.images_n, u.images),\n' +
  '                        modifier = Modifier.clickable(enabled = u.imageIds.isNotEmpty()) { viewer = true }.border(0.5.dp, bubbleEdge, CircleShape),\n' +
  '                    )\n' +
  '                    if (viewer) ImageViewer(u.imageIds) { viewer = false }\n' +
  '                }\n' +
  '                if (u.files > 0) Tag(stringResource(R.string.files_n, u.files), modifier = Modifier.border(0.5.dp, bubbleEdge, CircleShape))',
  '                if (u.images > 0) {\n' +
  '                    var viewer by remember(u.seq) { mutableStateOf(false) }\n' +
  '                    // bubble-look: the picture chip wears the bubble tint, not the neutral chip.\n' +
  '                    Text(\n' +
  '                        stringResource(R.string.images_n, u.images),\n' +
  '                        Modifier.clip(CircleShape).background(bubbleBg).border(0.5.dp, bubbleEdge, CircleShape)\n' +
  '                            .clickable(enabled = u.imageIds.isNotEmpty()) { viewer = true }\n' +
  '                            .padding(horizontal = 7.dp, vertical = 1.dp),\n' +
  '                        style = DshType.xxxs11m.copy(lineHeight = DshType.xxs12.lineHeight), color = c.labelSecondary, maxLines = 1,\n' +
  '                    )\n' +
  '                    if (viewer) ImageViewer(u.imageIds) { viewer = false }\n' +
  '                }\n' +
  '                if (u.files > 0) Text(\n' +
  '                    stringResource(R.string.files_n, u.files),\n' +
  '                    Modifier.clip(CircleShape).background(bubbleBg).border(0.5.dp, bubbleEdge, CircleShape).padding(horizontal = 7.dp, vertical = 1.dp),\n' +
  '                    style = DshType.xxxs11m.copy(lineHeight = DshType.xxs12.lineHeight), color = c.labelSecondary, maxLines = 1,\n' +
  '                )');

// E) table-ink
rep(CORE + 'Content.kt',
  '            table = body.copy(fontSize = 13.sp, lineHeight = 22.sp),',
  '            table = body.copy(fontSize = 13.sp, lineHeight = 22.sp, color = c.business), // table-ink:');

if (bad) { console.log('FAILED ' + bad + ' anchor(s)'); process.exit(1); }
console.log('patch_fix124 done');
