const fs = require('fs');
const { spawnSync } = require('child_process');

function repairStreamSegments() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt';
  if (!fs.existsSync(file)) return;
  let s = fs.readFileSync(file, 'utf8');
  if (!s.includes('segCache.segs.last() += b')) return;
  const start = s.indexOf('    // process-blocks-incremental: remember(blocks)');
  const end = s.indexOf('\n    Column(verticalArrangement', start);
  if (start < 0 || end < 0) return;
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
  fs.writeFileSync(file, s.slice(0, start) + original + s.slice(end + 1));
}
repairStreamSegments();

function repairBallEdge() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/service/FloatingBallService.kt';
  if (!fs.existsSync(file)) return;
  let s = fs.readFileSync(file, 'utf8');
  const marker = '        val margin = 0\n';
  if (s.includes(marker)) return;
  const old = '        val margin = (8 * resources.displayMetrics.density).toInt()\n';
  const at = s.indexOf(old);
  if (at < 0) return;
  fs.writeFileSync(file, s.slice(0, at) + marker + s.slice(at + old.length));
}
repairBallEdge();

function repairCompactDrawer() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt';
  if (!fs.existsSync(file)) return;
  let s = fs.readFileSync(file, 'utf8');
  const reps = [
    ['height(if (compact) 34.dp else 56.dp)', 'height(56.dp)'],
    ['padding(bottom = if (compact) 2.dp else 12.dp).fillMaxWidth().height(if (compact) 26.dp else 40.dp)', 'padding(bottom = 12.dp).fillMaxWidth().height(40.dp)'],
    ['heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 26.dp else 40.dp)', 'heightIn(min = 40.dp)'],
    ['vertical = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 4.dp else 7.dp', 'vertical = 7.dp'],
  ];
  for (const [a, b] of reps) s = s.split(a).join(b);
  fs.writeFileSync(file, s);
}
repairCompactDrawer();

function repairPetDock() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt';
  if (!fs.existsSync(file)) return;
  let s = fs.readFileSync(file, 'utf8');
  const old = '.filter { it != PetGrip.species && shelf.air[it] > 0f && abs(shelf.vy[it]) < 1f }';
  const fixed = '.filter { it != PetGrip.species && shelf.stack[it] >= 0 && shelf.air[it] > 0f && abs(shelf.vy[it]) < 1f }';
  if (!s.includes(old)) return;
  fs.writeFileSync(file, s.replace(old, fixed));
}
repairPetDock();

function writeTailSvgView() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/TailSvgView.kt';
  const code = `package io.github.jackwener.dsh.core.designsystem

import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.github.jackwener.dsh.R

/** Official tail as 150 transparent vector frames (20 ms each, 3 s loop). */
@Composable
fun TailSvg(width: Dp = 14.dp, tint: Color = Dsh.colors.deepDiving) {
    val context = LocalContext.current
    val paths = remember { loadTailPaths(context) }
    if (paths.isEmpty()) { Whale(width = width, tint = tint); return }
    var frame by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        val start = System.nanoTime()
        while (true) {
            withFrameNanos { now ->
                frame = (((now - start) / 20_000_000L) % paths.size).toInt()
            }
        }
    }
    Canvas(Modifier.size(width, width)) {
        scale(size.width / 320f, size.height / 320f, pivot = Offset.Zero) {
            drawPath(paths[frame], tint)
        }
    }
}

private fun loadTailPaths(context: Context): List<Path> = runCatching {
    val text = context.resources.openRawResource(R.raw.tail_official).bufferedReader().readText()
    val arr = org.json.JSONArray(text)
    List(arr.length()) { parseTailPath(arr.getString(it)) }
}.getOrDefault(emptyList())

private fun parseTailPath(data: String): Path {
    val path = Path()
    val tokens = data.split(' ')
    var i = 0
    while (i < tokens.size) {
        when (tokens[i]) {
            "M" -> { path.moveTo(tokens[i + 1].toFloat(), tokens[i + 2].toFloat()); i += 3 }
            "L" -> { path.lineTo(tokens[i + 1].toFloat(), tokens[i + 2].toFloat()); i += 3 }
            "Z" -> { path.close(); i += 1 }
            else -> i += 1
        }
    }
    return path
}
`;
  fs.writeFileSync(file, code);
}
writeTailSvgView();

function writeTailSvgData() {
  const raw = 'app/src/main/res/raw';
  fs.mkdirSync(raw, { recursive: true });
  const out = raw + '/tail_official.json';
  fs.writeFileSync(out, '[]');
  const tmp = 'tail-client.js';
  const url = 'https://raw.githubusercontent.com/01Virex/dsh-status-rotator/main/lib/client.js';
  const dl = spawnSync('curl', ['-sL', '-f', '--max-time', '90', '-o', tmp, url], { encoding: 'utf8' });
  if (dl.status !== 0) return console.log('patch_fix155: tail SVG download failed; vector fallback');
  try {
    const src = fs.readFileSync(tmp, 'utf8');
    const grab = name => {
      const m = src.match(new RegExp('const ' + name + ' = (\\[[\\s\\S]*?\\]);'));
      if (!m) throw new Error('missing ' + name);
      return JSON.parse(m[1].replace(/,\s*\]/g, ']'));
    };
    const base = grab('TAIL_OFFICIAL_BASE');
    const deltas = grab('TAIL_OFFICIAL_DELTAS');
    const timeline = grab('TAIL_OFFICIAL_TIMELINE');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const shapes = deltas.map(encoded => {
      const points = [];
      for (let i = 0; i < encoded.length; i += 2) {
        points.push((base[i] + alphabet.indexOf(encoded[i]) - 32) + ' ' +
                    (base[i + 1] + alphabet.indexOf(encoded[i + 1]) - 32));
      }
      return 'M ' + points.join(' L ') + ' Z';
    });
    const paths = timeline.map(i => shapes[i]);
    fs.writeFileSync(out, JSON.stringify(paths));
    console.log('patch_fix155: tail SVG frames ' + paths.length);
  } catch (e) {
    console.log('patch_fix155: tail SVG decode failed: ' + e.message);
  }
}
writeTailSvgData();

function addThinkingTail() {
  const D = 'app/src/main/java/io/github/jackwener/dsh';
  const prefFile = D + '/core/data/UiPrefs.kt';
  if (fs.existsSync(prefFile)) {
    let s = fs.readFileSync(prefFile, 'utf8');
    if (!s.includes('var thinkingTail')) {
      const a = '    var immersive by mutableStateOf(false)';
      if (s.includes(a)) s = s.replace(a, '    var immersive by mutableStateOf(false)\n\n    /** Running status uses the official whale-tail vector instead of the vector whale. */\n    var thinkingTail by mutableStateOf(false)');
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
    if (!s.includes('TailSvg(')) {
      const a = 'fun SwimmingWhale(width: Dp = 14.dp, tint: Color = Dsh.colors.deepDiving) {\n';
      if (s.includes(a)) {
        const block = '    if (io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail) { TailSvg(width, tint); return }\n';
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
}
addThinkingTail();
process.exit(0);
