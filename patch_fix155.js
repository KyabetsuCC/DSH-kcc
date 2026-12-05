// 155 — UI build hook. The engine experiment is off (engine-target.txt=off); this runs after the
// official engine is unpacked and before Gradle, and only carries native UI repairs.
const fs = require('fs');
const { spawnSync } = require('child_process');

function repairStreamSegments() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt';
  if (!fs.existsSync(file)) return console.log('patch_fix155: stream repair skipped (no file)');
  let s = fs.readFileSync(file, 'utf8');
  if (!s.includes('segCache.segs.last() += b')) return console.log('patch_fix155: stream repair already applied');
  const start = s.indexOf('    // process-blocks-incremental: remember(blocks)');
  const end = s.indexOf('\n    Column(verticalArrangement', start);
  if (start < 0 || end < 0) return console.log('patch_fix155: stream repair anchors missing');
  const original = '    val segments = remember(blocks) {\n' +
    '        val out = mutableListOf<List<Block>>()\n' +
    '        var run = mutableListOf<Block>()\n' +
    '        for (b in blocks) {\n' +
    '            if (b is Block.Reasoning || b is Block.Tool) run += b\n' +
    '            else { if (run.isNotEmpty()) { out += run; run = mutableListOf() }; out += listOf(b) }\n' +
    '        }\n' +
    '        if (run.isNotEmpty()) out += run\n' +
    '        out\n' +
    '    }\n';
  s = s.slice(0, start) + original + s.slice(end + 1);
  fs.writeFileSync(file, s);
  console.log('patch_fix155: restored full stream segmentation (live steps update again)');
}
repairStreamSegments();

function repairBallEdge() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/service/FloatingBallService.kt';
  if (!fs.existsSync(file)) return console.log('patch_fix155: ball edge repair skipped (no file)');
  let s = fs.readFileSync(file, 'utf8');
  const marker = '        val margin = 0\n';
  if (s.includes(marker)) return console.log('patch_fix155: ball edge repair already applied');
  const old = '        val margin = (8 * resources.displayMetrics.density).toInt()\n';
  const at = s.indexOf(old);
  if (at < 0) return console.log('patch_fix155: ball edge anchor missing');
  s = s.slice(0, at) + marker + s.slice(at + old.length);
  fs.writeFileSync(file, s);
  console.log('patch_fix155: floating ball now snaps flush to the screen edge');
}
repairBallEdge();

function repairCompactDrawer() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt';
  if (!fs.existsSync(file)) return console.log('patch_fix155: compact drawer repair skipped (no file)');
  let s = fs.readFileSync(file, 'utf8');
  let changed = 0;
  const reps = [
    ['height(if (compact) 34.dp else 56.dp)', 'height(56.dp)'],
    ['padding(bottom = if (compact) 2.dp else 12.dp).fillMaxWidth().height(if (compact) 26.dp else 40.dp)', 'padding(bottom = 12.dp).fillMaxWidth().height(40.dp)'],
    ['heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 26.dp else 40.dp)', 'heightIn(min = 40.dp)'],
    ['vertical = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 4.dp else 7.dp', 'vertical = 7.dp'],
  ];
  for (const [a, b] of reps) {
    if (!s.includes(a)) continue;
    s = s.split(a).join(b);
    changed += 1;
  }
  if (changed === 0) return console.log('patch_fix155: compact drawer repair already applied');
  fs.writeFileSync(file, s);
  console.log('patch_fix155: compact now affects only the Sessions column');
}
repairCompactDrawer();

function repairPetDock() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt';
  if (!fs.existsSync(file)) return console.log('patch_fix155: pet dock repair skipped (no file)');
  let s = fs.readFileSync(file, 'utf8');
  const old = '.filter { it != PetGrip.species && shelf.air[it] > 0f && abs(shelf.vy[it]) < 1f }';
  const fixed = '.filter { it != PetGrip.species && shelf.stack[it] >= 0 && shelf.air[it] > 0f && abs(shelf.vy[it]) < 1f }';
  if (s.includes(fixed)) return console.log('patch_fix155: pet dock repair already applied');
  if (!s.includes(old)) return console.log('patch_fix155: pet dock anchor missing');
  fs.writeFileSync(file, s.replace(old, fixed));
  console.log('patch_fix155: pet lift no longer grows the composer dock');
}
repairPetDock();

function writeTailGifView() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/TailGifView.kt';
  const code = `package io.github.jackwener.dsh.core.designsystem

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.drawable.AnimatedImageDrawable
import android.view.View
import io.github.jackwener.dsh.R

/** Draws the official tail GIF with its white matte keyed out and the empty margin cropped. */
class TailGifView(context: Context) : View(context) {
    private val size = 64
    private val frame = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    private val frameCanvas = Canvas(frame)
    private val pixels = IntArray(size * size)
    private val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
    private val gif = runCatching {
        AnimatedImageDrawable.createFromResourceStream(
            context.resources, null, context.resources.openRawResource(R.raw.thinking_tail), "thinking_tail"
        ) as? AnimatedImageDrawable
    }.getOrNull()

    init { gif?.start() }

    override fun onDraw(canvas: Canvas) {
        val d = gif ?: return
        frame.eraseColor(0)
        // The GIF's tail sits in a wide white field. Zoom 1.5x and crop it to fill the box.
        d.setBounds(-16, -16, size + 16, size + 16)
        d.draw(frameCanvas)
        frame.getPixels(pixels, 0, size, 0, 0, size, size)
        for (i in pixels.indices) {
            val v = pixels[i]
            val r = (v shr 16) and 0xFF
            val g = (v shr 8) and 0xFF
            val b = v and 0xFF
            if (r > 232 && g > 232 && b > 232) pixels[i] = 0
        }
        frame.setPixels(pixels, 0, size, 0, 0, size, size)
        canvas.drawBitmap(frame, null, Rect(0, 0, width, height), paint)
        postInvalidateOnAnimation()
    }

    override fun onDetachedFromWindow() {
        gif?.stop()
        super.onDetachedFromWindow()
    }
}
`;
  fs.writeFileSync(file, code);
  console.log('patch_fix155: transparent tail view written');
}
writeTailGifView();

function addThinkingTail() {
  const D = 'app/src/main/java/io/github/jackwener/dsh';
  const raw = 'app/src/main/res/raw';
  fs.mkdirSync(raw, { recursive: true });
  const gif = raw + '/thinking_tail.gif';
  fs.writeFileSync(gif, Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'));
  const url = 'https://raw.githubusercontent.com/01Virex/dsh-status-rotator/main/assets/references/official-tail.gif';
  const dl = spawnSync('curl', ['-sL', '-f', '--max-time', '90', '-o', gif, url], { encoding: 'utf8' });
  console.log('patch_fix155: thinking-tail gif ' + (dl.status === 0 ? fs.statSync(gif).size + ' bytes' : 'fallback 1x1'));

  const prefFile = D + '/core/data/UiPrefs.kt';
  if (fs.existsSync(prefFile)) {
    let s = fs.readFileSync(prefFile, 'utf8');
    if (!s.includes('var thinkingTail')) {
      const a = '    var immersive by mutableStateOf(false)';
      if (s.includes(a)) s = s.replace(a, '    var immersive by mutableStateOf(false)\n\n    /** Running status uses the official whale-tail clip instead of the vector whale. */\n    var thinkingTail by mutableStateOf(false)');
      fs.writeFileSync(prefFile, s);
    }
  }

  const settings = D + '/feature/settings/SettingsScreen.kt';
  if (fs.existsSync(settings)) {
    let s = fs.readFileSync(settings, 'utf8');
    if (!s.includes('set_thinking_tail')) {
      const a = '        SettingsRow(stringResource(R.string.set_cost_currency),';
      if (s.includes(a)) {
        const block = '        val tailCtx = androidx.compose.ui.platform.LocalContext.current\n' +
          '        var tailOn by androidx.compose.runtime.remember(tailCtx) { androidx.compose.runtime.mutableStateOf(tailCtx.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).getBoolean("thinking_tail", false)) }\n' +
          '        SettingsRow(stringResource(R.string.set_thinking_tail), stringResource(R.string.set_thinking_tail_desc), divider = true) {\n' +
          '            DSwitch(tailOn, { on ->\n' +
          '                tailOn = on\n' +
          '                io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail = on\n' +
          '                tailCtx.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).edit().putBoolean("thinking_tail", on).apply()\n' +
          '            })\n' +
          '        }\n';
        s = s.replace(a, block + a);
        fs.writeFileSync(settings, s);
      }
    }
  }

  const brand = D + '/core/designsystem/Brand.kt';
  if (fs.existsSync(brand)) {
    let s = fs.readFileSync(brand, 'utf8');
    if (!s.includes('R.raw.thinking_tail')) {
      const a = 'fun SwimmingWhale(width: Dp = 14.dp, tint: Color = Dsh.colors.deepDiving) {\n';
      if (s.includes(a)) {
        const block = '    if (io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail) {\n' +
          '        androidx.compose.ui.viewinterop.AndroidView(\n' +
          '            factory = { ctx -> TailGifView(ctx) },\n' +
          '            modifier = Modifier.size(width * 1.5f, width * 1.5f),\n' +
          '        )\n' +
          '        return\n' +
          '    }\n';
        s = s.replace(a, a + block);
        fs.writeFileSync(brand, s);
      }
    }
  }

  for (const [file, zh] of [['app/src/main/res/values/strings.xml', true], ['app/src/main/res/values-en/strings.xml', false]]) {
    if (!fs.existsSync(file)) continue;
    let s = fs.readFileSync(file, 'utf8');
    if (s.includes('set_thinking_tail')) continue;
    const add = zh
      ? '    <string name="set_thinking_tail">官方鲸尾</string>\n    <string name="set_thinking_tail_desc">状态行改用官方鲸鱼尾巴动画</string>\n'
      : '    <string name="set_thinking_tail">Official tail</string>\n    <string name="set_thinking_tail_desc">Use the official whale-tail clip for the running status</string>\n';
    fs.writeFileSync(file, s.replace('</resources>', add + '</resources>'));
  }
  console.log('patch_fix155: thinking-tail preference added');
}
addThinkingTail();

process.exit(0);
