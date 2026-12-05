// 0.2.64: recover the last working hook from a pinned raw URL, then apply the
// state-driven tail and rotating status text.
const fs = require('fs');
const { spawnSync } = require('child_process');
const legacy = process.env.OLD_HOOK || '/tmp/patch_fix155_legacy.js';
process.on('uncaughtException', e => {
  console.error('::error::' + String((e && e.stack) || e).replace(/\n/g, '%0A'));
  process.exit(1);
});
if (!fs.existsSync(legacy) || fs.statSync(legacy).size < 5000) {
  const url = 'https://raw.githubusercontent.com/KyabetsuCC/DSH-kcc/e68bfbf08a9edff3659290ab9a7b0feb6eaca41a/patch_fix155.js';
  const dl = spawnSync('curl', ['-fsSL', '--max-time', '90', '-o', legacy, url], { stdio: 'inherit' });
  if (dl.status !== 0 || !fs.existsSync(legacy) || fs.statSync(legacy).size < 5000) {
    console.error('::error::legacy hook download failed');
    process.exit(1);
  }
}
const run = spawnSync(process.execPath, [legacy], { cwd: process.cwd(), stdio: 'inherit' });
if (run.status !== 0) process.exit(run.status);
// 0.2.64: tail motion driven by tool/state + gentle acceleration; rotating status text.
function writeTailSvgView64() {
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
import java.util.zip.GZIPInputStream

/** Official tail as 150 transparent vector frames (20 ms each at 1x, ~3 s loop). */
@Composable
fun TailSvg(width: Dp = 14.dp, tint: Color = Dsh.colors.deepDiving, motion: Int = 1, speed: Float = 1f) {
    val context = LocalContext.current
    val paths = remember(motion) { loadTailPaths(context, motion) }
    if (paths.isEmpty()) { Whale(width = width, tint = tint); return }
    var frame by remember { mutableIntStateOf(0) }
    LaunchedEffect(motion, speed) {
        val start = System.nanoTime()
        val step = (20_000_000.0 / speed.coerceIn(0.75f, 3f)).toLong().coerceAtLeast(4_000_000L)
        while (true) {
            withFrameNanos { now ->
                val elapsed = (now - start).coerceAtLeast(0L)
                frame = ((elapsed / step) % paths.size).toInt()
            }
        }
    }
    Canvas(Modifier.size(width, width)) {
        scale(size.width / 320f, size.height / 320f, pivot = Offset.Zero) {
            drawPath(paths[frame.coerceIn(0, paths.lastIndex)], tint)
        }
    }
}

private fun styleName(style: Int): String = when (style) {
    2 -> "wag"
    3 -> "sway"
    4 -> "twist"
    else -> "official"
}

private fun loadTailPaths(context: Context, style: Int): List<Path> = runCatching {
    val text = GZIPInputStream(context.resources.openRawResource(R.raw.tail_paths)).bufferedReader().use { it.readText() }
    val arr = org.json.JSONObject(text).getJSONArray(styleName(style))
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
writeTailSvgView64();

function fixWhale64() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Brand.kt';
  if (!fs.existsSync(file)) return;
  let s = fs.readFileSync(file, 'utf8');
  s = s.replace('fun SwimmingWhale(width: Dp = 14.dp, tint: Color = Dsh.colors.deepDiving) {',
    'fun SwimmingWhale(width: Dp = 14.dp, tint: Color = Dsh.colors.deepDiving, motion: Int = 1, speed: Float = 1f) {');
  const old = `    val whaleCtx = androidx.compose.ui.platform.LocalContext.current
    androidx.compose.runtime.LaunchedEffect(Unit) {
        val p = whaleCtx.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE)
        io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail = p.getBoolean("thinking_tail", false)
        io.github.jackwener.dsh.core.data.UiPrefs.tailStyle = p.getInt("thinking_tail_style", 1)
    }
    if (io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail) { TailSvg(width, tint); return }
`;
  const neu = `    val whaleCtx = androidx.compose.ui.platform.LocalContext.current
    androidx.compose.runtime.LaunchedEffect(Unit) {
        val p = whaleCtx.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE)
        io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail = p.getBoolean("thinking_tail", false)
        io.github.jackwener.dsh.core.data.UiPrefs.statusRotate = p.getBoolean("status_rotate", false)
    }
    if (io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail) { TailSvg(width, tint, motion, speed); return }
`;
  if (s.includes(old)) s = s.replace(old, neu);
  fs.writeFileSync(file, s);
}
fixWhale64();

function fixRunningIndicator64() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt';
  if (!fs.existsSync(file)) return;
  let s = fs.readFileSync(file, 'utf8');
  const start = s.indexOf('/** dsh RunningStatus: whale +');
  const end = s.indexOf('\n/**\n * Prompts DSH itself sends', start);
  if (start < 0 || end < 0) return;
  const code = `/** dsh RunningStatus: whale + "深度求索中，用时 …" in deep-diving blue with shimmer, ticking each second. */
@Composable
fun RunningIndicator(live: SessionLive, lastTurn: Turn?) {
    val c = Dsh.colors
    val context = LocalContext.current
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) { while (true) { delay(1000); now = System.currentTimeMillis() } }
    val start = lastTurn?.takeIf { it.status == TurnStatus.Running }?.let { it.user?.time ?: it.startTime } ?: live.runStartedAt ?: now
    val running = lastTurn?.takeIf { it.status == TurnStatus.Running }
    val tool = running?.blocks?.lastOrNull { it is Block.Tool && it.state == ToolState.Running } as Block.Tool?
    val toolCount = running?.blocks?.count { it is Block.Tool } ?: 0
    val elapsedMs = (now - start).coerceAtLeast(0L)
    val special = live.startingEngine || live.waitingForUnlock || live.waitingForNetwork || live.takeover != null ||
        live.approval != null || live.permission != null || live.question != null
    // Tool-heavy work turns the tail up through wag/sway/twist; plain thinking stays official.
    val tailMotion = when {
        special -> 1
        tool != null && toolCount >= 3 -> 4
        tool != null && toolCount >= 2 -> 3
        tool != null -> 2
        else -> 1
    }
    val baseSpeed = when {
        elapsedMs >= 300_000 -> 2.5f
        elapsedMs >= 180_000 -> 2.0f
        elapsedMs >= 120_000 -> 1.75f
        elapsedMs >= 60_000 -> 1.5f
        elapsedMs >= 30_000 -> 1.25f
        else -> 1f
    }
    val tailSpeed = baseSpeed + if (tool != null) 0.25f else 0f
    val statusText = when {
        live.startingEngine -> stringResource(R.string.starting_engine)
        live.waitingForUnlock -> stringResource(R.string.waiting_unlock)
        live.waitingForNetwork -> stringResource(R.string.waiting_network)
        live.takeover != null -> stringResource(R.string.takeover_title)
        live.approval != null || live.permission != null -> stringResource(R.string.waiting_approval_inline)
        live.question != null -> stringResource(R.string.waiting_answer_inline)
        tool != null -> stringResource(R.string.deep_diving_activity, stringResource(ToolPresentation.info(tool.name).activity.live), Fmt.duration(context, elapsedMs))
        else -> stringResource(R.string.deep_diving, Fmt.duration(context, elapsedMs))
    }
    val phrases = if (java.util.Locale.getDefault().language == "zh") listOf(
        "正在深度求索…", "整理思路中…", "核对上下文…", "推演下一步…", "翻查记忆…", "验证假设…",
        "压缩思考…", "寻找更短的解法…", "梳理关键点…", "准备动手…", "继续下潜…", "收尾检查…"
    ) else listOf(
        "Deep diving…", "Thinking it through…", "Checking context…", "Tracing the next step…", "Searching memory…", "Testing an assumption…",
        "Compressing thoughts…", "Looking for a shorter path…", "Sorting key points…", "Getting ready to act…", "Descending further…", "Wrapping up…"
    )
    val text = if (io.github.jackwener.dsh.core.data.UiPrefs.statusRotate && !special && tool == null)
        phrases[((now / 4000L) % phrases.size).toInt()] else statusText
    Column(Modifier.padding(top = 4.dp)) {
        if (lastTurn?.blocks?.isNotEmpty() == true) HDivider(Modifier.padding(bottom = 4.dp))
        Row(Modifier.height(28.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            SwimmingWhale(14.dp, c.deepDiving, tailMotion, tailSpeed)
            ShimmerText(text, DshType.xxs12.copy(lineHeight = DshType.xxs12.lineHeight), c.deepDiving, true, highlight = c.deepDivingShimmer)
        }
    }
}
`;
  s = s.slice(0, start) + code + s.slice(end);
  fs.writeFileSync(file, s);
}
fixRunningIndicator64();

function addStatusRotate64() {
  const pref = 'app/src/main/java/io/github/jackwener/dsh/core/data/UiPrefs.kt';
  if (fs.existsSync(pref)) {
    let s = fs.readFileSync(pref, 'utf8');
    if (!s.includes('var statusRotate')) {
      s = s.replace('    var immersive by mutableStateOf(false)', '    var immersive by mutableStateOf(false)\n\n    /** 思考中的状态文案每 4 秒轮换一句。 */\n    var statusRotate by mutableStateOf(false)');
      fs.writeFileSync(pref, s);
    }
  }
  const settings = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
  if (fs.existsSync(settings)) {
    let s = fs.readFileSync(settings, 'utf8');
    const anchor = `        SettingsRow(stringResource(R.string.set_busy_send), stringResource(R.string.set_busy_send_desc), stacked = true) {
            Segmented(listOf(stringResource(R.string.busy_queue), stringResource(R.string.busy_steer)), s.busySend.ordinal, { vm.setBusySend(BusySend.entries[it]) })
        }`;
    if (!s.includes('set_status_rotate') && s.includes(anchor)) {
      const rows = `
        SettingsRow(stringResource(R.string.set_status_rotate), stringResource(R.string.set_status_rotate_desc), trailing = {
            DSwitch(io.github.jackwener.dsh.core.data.UiPrefs.statusRotate, { on ->
                io.github.jackwener.dsh.core.data.UiPrefs.statusRotate = on
                context.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).edit().putBoolean("status_rotate", on).apply()
            })
        })
        SettingsRow(stringResource(R.string.set_thinking_tail), stringResource(R.string.set_thinking_tail_desc), trailing = {
            DSwitch(io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail, { on ->
                io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail = on
                context.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).edit().putBoolean("thinking_tail", on).apply()
            })
        })`;
      s = s.replace(anchor, anchor + rows);
      fs.writeFileSync(settings, s);
    }
  }
  for (const [file, zh] of [['app/src/main/res/values/strings.xml', true], ['app/src/main/res/values-en/strings.xml', false]]) {
    if (!fs.existsSync(file)) continue;
    let s = fs.readFileSync(file, 'utf8');
    if (s.includes('set_status_rotate')) continue;
    const add = zh
      ? '    <string name="set_status_rotate">状态文案轮换</string>\n    <string name="set_status_rotate_desc">思考时每 4 秒换一句状态提示</string>\n'
      : '    <string name="set_status_rotate">Rotating status text</string>\n    <string name="set_status_rotate_desc">Change the thinking hint every 4 seconds</string>\n';
    s = s.replace('</resources>', add + '</resources>');
    fs.writeFileSync(file, s);
  }
}
addStatusRotate64();
