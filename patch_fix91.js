const fs = require('fs'), path = require('path');
const root = process.argv[2] || '.';
let bad = 0, changed = 0;
function edit(file, fn) {
  const p = path.join(root, file);
  if (!fs.existsSync(p)) { console.log('MISSING  ' + file); bad++; return; }
  const src = fs.readFileSync(p, 'utf8'); const out = fn(src);
  if (out === null) { console.log('SKIP     ' + file); return; }
  if (out === src) { console.log('NOCHANGE ' + file); bad++; return; }
  fs.writeFileSync(p, out); console.log('OK       ' + file); changed++;
}
function need(src, s, what) { if (!src.includes(s)) { console.log('ANCHOR0 ' + what); bad++; return false; } return true; }
const D = 'app/src/main/java/io/github/jackwener/dsh';

// ---- 1. ProcessBlocks: incremental segmenting -----------------------------------------------
edit(D + '/feature/conversation/Stream.kt', (src) => {
  if (src.includes('process-blocks-incremental')) return null;
  let s = src;
  const a = '    val segments = remember(blocks) {\n' +
    '        val out = mutableListOf<List<Block>>()\n' +
    '        var run = mutableListOf<Block>()\n' +
    '        for (b in blocks) {\n' +
    '            if (b is Block.Reasoning || b is Block.Tool) run += b\n' +
    '            else { if (run.isNotEmpty()) { out += run; run = mutableListOf() }; out += listOf(b) }\n' +
    '        }\n' +
    '        if (run.isNotEmpty()) out += run\n' +
    '        out\n' +
    '    }\n';
  if (!need(s, a, 'ProcessBlocks segments')) return null;
  s = s.replace(a,
    '    // process-blocks-incremental: remember(blocks) re-segmented the whole list on every new\n' +
    '    // block, so a long tool-heavy turn redid O(n) work per recomposition. The cache is keyed by\n' +
    '    // the turn and only segments what was appended since the last pass.\n' +
    '    val segCache = remember(turnKey) { SegCache() }\n' +
    '    if (segCache.consumed > blocks.size) { segCache.segs.clear(); segCache.consumed = 0 }\n' +
    '    while (segCache.consumed < blocks.size) {\n' +
    '        val b = blocks[segCache.consumed++]\n' +
    '        val runnable = b is Block.Reasoning || b is Block.Tool\n' +
    '        val last = segCache.segs.lastOrNull()?.lastOrNull()\n' +
    '        val lastRunnable = last is Block.Reasoning || last is Block.Tool\n' +
    '        if (runnable && lastRunnable) segCache.segs.last() += b else segCache.segs += mutableListOf(b)\n' +
    '    }\n' +
    '    val segments: List<List<Block>> = segCache.segs\n');
  if (!s.includes('private class SegCache')) {
    s = s.replace('@Composable\nprivate fun ProcessBlocks(', '/** process-blocks-incremental: plain holder, so advancing the cache does not invalidate composition. */\nprivate class SegCache { val segs = ArrayList<MutableList<Block>>(); var consumed = 0 }\n\n@Composable\nprivate fun ProcessBlocks(');
  }
  return s;
});

// ---- 2. one shared animation clock for Spinner / ShimmerText ---------------------------------
edit(D + '/core/designsystem/Theme.kt', (src) => {
  if (src.includes('shared-clock')) return null;
  let s = src;
  const imp = 'import androidx.compose.runtime.Composable\n';
  if (!need(s, imp, 'Theme imports')) return null;
  s = s.replace(imp, 'import androidx.compose.animation.core.LinearEasing\n' +
    'import androidx.compose.animation.core.RepeatMode\n' +
    'import androidx.compose.animation.core.StartOffset\n' +
    'import androidx.compose.animation.core.animateFloat\n' +
    'import androidx.compose.animation.core.infiniteRepeatable\n' +
    'import androidx.compose.animation.core.rememberInfiniteTransition\n' +
    'import androidx.compose.animation.core.tween\n' +
    'import androidx.compose.runtime.Composable\n' +
    'import androidx.compose.runtime.Immutable\n' +
    'import androidx.compose.runtime.getValue\n' +
    'import androidx.compose.runtime.mutableStateOf\n' +
    'import androidx.compose.runtime.setValue\n');

  const loc = 'val LocalReducedMotion = staticCompositionLocalOf { false }\n';
  if (!need(s, loc, 'LocalReducedMotion')) return null;
  s = s.replace(loc, loc + '\n' +
    '/**\n' +
    ' * shared-clock: every Spinner and ShimmerText on screen read one loop. Each used to open its own\n' +
    ' * rememberInfiniteTransition, so several expanded StepGroups meant several independent\n' +
    ' * 60 Hz-driven recomposition loops fighting for the same frame.\n' +
    ' */\n' +
    '@Immutable\n' +
    'data class DshClock(val spin: Float, val shimmer: Float)\n\n' +
    'val LocalDshClock = staticCompositionLocalOf { DshClock(0f, -1f) }\n\n' +
    '@Composable\n' +
    'private fun rememberDshClock(reduced: Boolean): DshClock {\n' +
    '    if (reduced) return DshClock(0f, -1f)\n' +
    '    val clock = rememberInfiniteTransition(label = "dsh-clock")\n' +
    '    val spin by clock.animateFloat(0f, 360f, infiniteRepeatable(tween(1500, easing = LinearEasing)), label = "spin")\n' +
    '    val shimmer by clock.animateFloat(-1f, 2f, infiniteRepeatable(tween(1500, easing = LinearEasing), RepeatMode.Restart, StartOffset(300)), label = "shimmer")\n' +
    '    return DshClock(spin, shimmer)\n' +
    '}\n');

  const red = '    val reduced = remember { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }\n';
  if (!need(s, red, 'reduced flag')) return null;
  s = s.replace(red, red + '    val clock = rememberDshClock(reduced)\n');

  // patch_fix43 rewrites the tail of this list (LocalOverscrollFactory), so anchor on the
  // selection-colours line alone and insert the clock right after it.
  const prov = '        LocalTextSelectionColors provides TextSelectionColors(colors.business, Color(0x663B82F6)),\n';
  if (!need(s, prov, 'provider list')) return null;
  s = s.replace(prov, prov + '        LocalDshClock provides clock,\n');
  return s;
});

edit(D + '/core/designsystem/Primitives.kt', (src) => {
  if (src.includes('shared-clock')) return null;
  let s = src;
  const a = '    val reduced = LocalReducedMotion.current\n' +
    '    val angle = if (reduced) 0f else rememberInfiniteTransition(label = "spin")\n' +
    '        .animateFloat(0f, 360f, infiniteRepeatable(tween(1500, easing = LinearEasing)), label = "a").value\n';
  if (!need(s, a, 'Spinner angle')) return null;
  s = s.replace(a, '    // shared-clock: read the app-wide loop instead of opening another infinite transition.\n' +
    '    val angle = LocalDshClock.current.spin\n');

  const b = '    val t by rememberInfiniteTransition(label = "shimmer").animateFloat(\n' +
    '        -1f, 2f, infiniteRepeatable(tween(1500, easing = LinearEasing), RepeatMode.Restart, StartOffset(300)), label = "s")\n';
  if (!need(s, b, 'ShimmerText t')) return null;
  s = s.replace(b, '    // shared-clock: same loop every other Spinner/ShimmerText reads.\n' +
    '    val t = LocalDshClock.current.shimmer\n');
  return s;
});

// ---- 3. take-over failure is no longer silent ------------------------------------------------
edit(D + '/feature/conversation/AgentPreview.kt', (src) => {
  if (src.includes('takeover-feedback')) return null;
  let s = src;
  const a = '    var busy by remember { mutableStateOf(false) }\n' +
    '    var taken by remember { mutableStateOf(false) }\n' +
    '    DDialog(onClose, stringResource(R.string.agent_preview_working), buttons = {\n' +
    '        DButton(stringResource(R.string.agent_preview_close), onClose, variant = BtnVariant.Outline)\n' +
    '        DButton(stringResource(if (taken) R.string.agent_preview_taken else R.string.agent_preview_take_over), {\n' +
    '            busy = true\n' +
    '            vm.takeOverAgentScreen { ok -> busy = false; if (ok) { taken = true; onClose() } }\n' +
    '        }, enabled = !busy && !taken)\n' +
    '    }) {\n' +
    '        Box(Modifier.fillMaxWidth().heightIn(max = 520.dp), contentAlignment = Alignment.Center) {\n' +
    '            if (frame != null) Image(frame, null, Modifier.clip(Radius.sm), contentScale = ContentScale.Fit)\n' +
    '            else Box(Modifier.height(200.dp), contentAlignment = Alignment.Center) { Spinner() }\n' +
    '        }\n' +
    '    }\n}';
  if (!need(s, a, 'AgentScreenDialog')) return null;
  s = s.replace(a,
    '    var busy by remember { mutableStateOf(false) }\n' +
    '    var taken by remember { mutableStateOf(false) }\n' +
    '    // takeover-feedback: handToUser returns null when there is nothing on the agent screen to move,\n' +
    '    // and the button then just looked dead. Say why instead.\n' +
    '    var failed by remember { mutableStateOf(false) }\n' +
    '    DDialog(onClose, stringResource(R.string.agent_preview_working), buttons = {\n' +
    '        DButton(stringResource(R.string.agent_preview_close), onClose, variant = BtnVariant.Outline)\n' +
    '        DButton(stringResource(if (taken) R.string.agent_preview_taken else R.string.agent_preview_take_over), {\n' +
    '            busy = true; failed = false\n' +
    '            vm.takeOverAgentScreen { ok -> busy = false; if (ok) { taken = true; onClose() } else failed = true }\n' +
    '        }, enabled = !busy && !taken)\n' +
    '    }) {\n' +
    '        Box(Modifier.fillMaxWidth().heightIn(max = 520.dp), contentAlignment = Alignment.Center) {\n' +
    '            if (frame != null) Image(frame, null, Modifier.clip(Radius.sm), contentScale = ContentScale.Fit)\n' +
    '            else Box(Modifier.height(200.dp), contentAlignment = Alignment.Center) { Spinner() }\n' +
    '        }\n' +
    '        if (failed) Text(stringResource(R.string.agent_preview_take_over_failed), Modifier.padding(top = 8.dp), style = DshType.xxs12, color = c.error)\n' +
    '    }\n}');
  return s;
});

// ---- 4. an agent screen that is on but empty is rebuilt ---------------------------------------
edit(D + '/core/capability/AgentScreen.kt', (src) => {
  if (src.includes('agent-screen-empty-recover')) return null;
  let s = src;
  const a = '        /** The user took the app over from the preview; agent-screen actions stop until they speak. */\n' +
    '        @Volatile var userTookOver = false\n    }';
  if (!need(s, a, 'Slot')) return null;
  s = s.replace(a, '        /** The user took the app over from the preview; agent-screen actions stop until they speak. */\n' +
    '        @Volatile var userTookOver = false\n' +
    '        /** agent-screen-empty-recover: when the display first showed no task of its own. */\n' +
    '        @Volatile var emptySince: Long? = null\n    }');

  const b = '                slots.entries.filter { now - it.value.lastUsed > IDLE_MS && it.value.holds.get() == 0 }.forEach { release(it.key) }\n' +
    '                unmuteOnMain()\n';
  if (!need(s, b, 'tick')) return null;
  s = s.replace(b, b + '                recoverEmptyIfNeeded()\n');

  const c = '    /** Muted apps the user opened on the main screen get their sound back. */\n' +
    '    private suspend fun unmuteOnMain() {\n' +
    '        if (slots.values.all { it.muted.isEmpty() }) return\n' +
    '        val rows = tasks()\n' +
    '        slots.values.forEach { s -> s.muted.filter { TaskRow.inUseOnMain(rows, it) }.forEach { unmute(s, it) } }\n    }\n';
  if (!need(s, c, 'unmuteOnMain')) return null;
  s = s.replace(c, c + '\n' +
    '    /**\n' +
    '     * agent-screen-empty-recover: the display can stay on while showing nothing — its one task left\n' +
    '     * by a path other than handToUser/pullBack. [awake] only watches for the display going off, so\n' +
    '     * the model then kept capturing black frames forever. Treated like a display Android turned off:\n' +
    '     * recreated once it has been empty for [EMPTY_MS].\n' +
    '     */\n' +
    '    private suspend fun recoverEmptyIfNeeded() {\n' +
    '        if (slots.isEmpty()) return\n' +
    '        val rows = tasks()\n' +
    '        val now = SystemClock.elapsedRealtime()\n' +
    '        slots.values.toList().forEach { s ->\n' +
    '            val busy = rows.any { it.displayId == s.displayId } || s.handedOver != null || s.holds.get() > 0\n' +
    '            if (busy || !alive(s.displayId) || displayOff(state(s.displayId))) { s.emptySince = null; return@forEach }\n' +
    '            val since = s.emptySince\n' +
    '            if (since == null) { s.emptySince = now; return@forEach }\n' +
    '            if (now - since < EMPTY_MS) return@forEach\n' +
    '            mutex.withLock {\n' +
    '                val since2 = s.emptySince\n' +
    '                if (since2 != null && SystemClock.elapsedRealtime() - since2 >= EMPTY_MS) {\n' +
    '                    Log.w(TAG, "agent display ${s.displayId} was empty for ${EMPTY_MS}ms; recreating it")\n' +
    '                    recreate(s)\n' +
    '                    s.emptySince = null\n' +
    '                }\n' +
    '            }\n' +
    '        }\n    }\n');

  const d = '        const val SPILL_WINDOW_MS = 3_000L\n';
  if (!need(s, d, 'consts')) return null;
  s = s.replace(d, d + '        const val EMPTY_MS = 20_000L\n');
  return s;
});

// ---- 5. stop: idle the sessions before the process actually dies ------------------------------
edit(D + '/core/session/SessionStore.kt', (src) => {
  if (src.includes('stop-reset-first')) return null;
  let s = src;
  const a = '    private suspend fun stopEngine() {\n' +
    '        val running = states.values.map { it.value }.filter { it.running }.map { it.sessionId }.toSet()\n' +
    '        stopping = true\n' +
    '        try { engine.stop() } finally { stopping = false }\n' +
    '        cancelPending()\n' +
    '        running.forEach { id ->\n' +
    '            dao.setRunning(id, false)\n' +
    '            autoContinued.remove(id)\n' +
    '            appendLocal(id, "app/stopped", JsonObject(emptyMap()))\n' +
    '            mutate(id) { it.idle() }\n' +
    '        }\n    }';
  if (!need(s, a, 'stopEngine')) return null;
  s = s.replace(a, '    private suspend fun stopEngine() {\n' +
    '        val running = states.values.map { it.value }.filter { it.running }.map { it.sessionId }.toSet()\n' +
    '        // stop-reset-first: idle the sessions before the process actually dies. Killing it takes a\n' +
    '        // few seconds now (see EngineManager), and a message sent in that window still saw\n' +
    '        // running == true, went to the queue, and was then wiped by idle() below — it looked sent\n' +
    '        // and quietly reappeared as a draft. Idling first means such a resend just starts a new\n' +
    '        // engine instead of being swallowed.\n' +
    '        running.forEach { id ->\n' +
    '            dao.setRunning(id, false)\n' +
    '            autoContinued.remove(id)\n' +
    '            appendLocal(id, "app/stopped", JsonObject(emptyMap()))\n' +
    '            mutate(id) { it.idle() }\n' +
    '        }\n' +
    '        stopping = true\n' +
    '        try { engine.stop() } finally { stopping = false }\n' +
    '        cancelPending()\n    }');
  return s;
});

// ---- strings ---------------------------------------------------------------------------------
for (const [file, text] of [
  ['app/src/main/res/values/strings_agent_screen.xml', '接管失败：后台屏上没有可移动的窗口'],
  ['app/src/main/res/values-en/strings_agent_screen.xml', 'Take-over failed: nothing on the agent screen to move'],
]) {
  edit(file, (src) => {
    if (src.includes('name="agent_preview_take_over_failed"')) return null;
    if (!need(src, '</resources>', file)) return null;
    return src.replace('</resources>', '    <string name="agent_preview_take_over_failed">' + text + '</string>\n</resources>');
  });
}

console.log(bad === 0 ? 'patch_fix91: all done (' + changed + ' files)' : 'patch_fix91: ' + bad + ' problem(s)');
process.exit(bad === 0 ? 0 : 1);
