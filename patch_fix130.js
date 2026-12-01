// patch_fix130 — four things the user asked for in one go:
//  * the drawer's own picture is dimmed like the page behind it, so both sides match.
//  * the bubble's border colour follows the theme accent, and a hue dial overrides it.
//  * the bubble can be made shorter than 240dp.
//  * the app comes back to the conversation it was on instead of a fresh one.
const fs = require('fs');

let bad = 0;
let changed = 0;

function edit(label, file, already, fn) {
  if (!fs.existsSync(file)) { console.log('SKIP(missing) ' + label); return; }
  const s = fs.readFileSync(file, 'utf8');
  if (already(s)) { console.log('SKIP     ' + label); return; }
  const out = fn(s);
  if (out === null || out === s) { console.log('ANCHOR0  ' + label); bad++; return; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + label);
  changed++;
}

const D = 'app/src/main/java/io/github/jackwener/dsh/';
const DRAWER = D + 'feature/conversation/SessionDrawer.kt';
const SVC = D + 'service/FloatingBallService.kt';
const REPO = D + 'core/data/SettingsRepository.kt';
const SVM = D + 'feature/settings/SettingsViewModel.kt';
const CVM = D + 'feature/conversation/ConversationViewModel.kt';
const BALL_APP = D + 'feature/settings/BallLook.kt';
const BALL_SRC = 'ball_look.kt';
const STR_ZH = 'app/src/main/res/values/strings.xml';
const STR_EN = 'app/src/main/res/values-en/strings.xml';

// ── 1. drawer: dim the picture the same way the page under it is dimmed ────────────────
edit('drawer dim', DRAWER, s => s.includes('drawer-dim'), s => {
  const a = '                            dstSize = androidx.compose.ui.unit.IntSize(w, h),\n                        )\n';
  if (!s.includes(a)) return null;
  const add = a +
    '                        // drawer-dim: the page behind the drawer is dimmed by the picture\'s own dim dial;\n' +
    '                        // without the same layer the drawer looks far brighter than the chat beside it.\n' +
    '                        val dim = io.github.jackwener.dsh.core.data.UiPrefs.bgDim / 100f\n' +
    '                        if (dim > 0f) drawRect(\n' +
    '                            color = if (darkWall) androidx.compose.ui.graphics.Color.Black.copy(alpha = dim) else androidx.compose.ui.graphics.Color.White.copy(alpha = dim),\n' +
    '                            size = androidx.compose.ui.geometry.Size(size.width, size.height),\n' +
    '                        )\n';
  let out = s.replace(a, add);
  const anchor2 = '    val wallRoot = androidx.compose.ui.platform.LocalView.current\n';
  if (!out.includes(anchor2)) return null;
  out = out.replace(anchor2, anchor2 + '    val darkWall = c.isDark\n');
  return out;
});

// ── 2. settings: bubble border hue and bubble width ────────────────────────────────────
edit('settings fields', REPO, s => s.includes('bubbleBorderHue: Int'), s => {
  const a = '    val bubbleAlpha: Int = 100,\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a +
    '    val bubbleBorderHue: Int = -1, // bubble-border: -1 follows the status colour.\n' +
    '    val bubbleMaxWidth: Int = 160, // bubble-border: dp, the longest the capsule may get.\n');
});

edit('settings keys', REPO, s => s.includes('bubbleBorderHue = intPreferencesKey'), s => {
  const a = '        val bubbleAlpha = intPreferencesKey("bubble_alpha")\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a +
    '        val bubbleBorderHue = intPreferencesKey("bubble_border_hue")\n' +
    '        val bubbleMaxWidth = intPreferencesKey("bubble_max_width")\n');
});

edit('settings read', REPO, s => s.includes('bubbleBorderHue = this[K.bubbleBorderHue]'), s => {
  const a = '        bubbleAlpha = this[K.bubbleAlpha] ?: 100,\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a +
    '        bubbleBorderHue = this[K.bubbleBorderHue] ?: -1,\n' +
    '        bubbleMaxWidth = this[K.bubbleMaxWidth] ?: 160,\n');
});

edit('settings writer', REPO, s => s.includes('suspend fun setBubbleBorder'), s => {
  const a = '    suspend fun setLimits(';
  if (!s.includes(a)) return null;
  return s.replace(a,
    '    /** bubble-border: the capsule border colour (-1 = status colour) and its longest width in dp. */\n' +
    '    suspend fun setBubbleBorder(hue: Int, maxWidth: Int) = context.store.edit {\n' +
    '        it[K.bubbleBorderHue] = hue\n' +
    '        it[K.bubbleMaxWidth] = maxWidth\n' +
    '    }\n\n' + a);
});

edit('vm setter', SVM, s => s.includes('fun setBubbleBorder'), s => {
  const a = '    fun setLimits(daily: Long, session: Long) = viewModelScope.launch { repo.setLimits(daily, session) }\n';
  if (!s.includes(a)) return null;
  return s.replace(a,
    '    fun setBubbleBorder(hue: Int, maxWidth: Int) = viewModelScope.launch { repo.setBubbleBorder(hue, maxWidth) }\n' + a);
});

// ── 3. the service: accent ink, the hue override and the width cap ────────────────────
edit('service accent ink', SVC, s => s.includes('private fun accentInk()'), s => {
  const a = '    /** ball-look: the image alpha fades the artwork only, so idle/awake keeps its own alpha. */\n';
  if (!s.includes(a)) return null;
  return s.replace(a,
    '    // bubble-border: the working ring and the capsule border follow the app accent unless the dial overrides it.\n' +
    '    private fun accentInk(): Int {\n' +
    '        val hue = io.github.jackwener.dsh.core.data.UiPrefs.accentHue\n' +
    '        val tone = io.github.jackwener.dsh.core.data.UiPrefs.accentTone\n' +
    '        val col = if (hue >= 0) io.github.jackwener.dsh.core.designsystem.AccentPresets.fromHue(hue, tone)\n' +
    '        else io.github.jackwener.dsh.core.designsystem.AccentPresets.of(io.github.jackwener.dsh.core.data.UiPrefs.accent)\n' +
    '        return col.toArgb()\n' +
    '    }\n\n' +
    '    private fun borderInk(status: CapsuleStatus?, s: io.github.jackwener.dsh.core.data.Settings): Int {\n' +
    '        val hue = s.bubbleBorderHue\n' +
    '        if (hue >= 0) return android.graphics.Color.HSVToColor(floatArrayOf((hue % 360).toFloat(), if (s.bubbleAlpha < 0) 1f else 0.72f, 0.95f))\n' +
    '        return when (status) {\n' +
    '            is CapsuleStatus.NeedsYou -> COLOR_NEEDS_YOU\n' +
    '            is CapsuleStatus.Working -> accentInk()\n' +
    '            is CapsuleStatus.Ended -> when (status.end) {\n' +
    '                CapsuleStatus.End.Done -> COLOR_DONE\n' +
    '                CapsuleStatus.End.Stopped -> COLOR_STOPPED\n' +
    '                CapsuleStatus.End.Failed -> COLOR_FAILED\n' +
    '            }\n' +
    '            null -> accentInk()\n' +
    '        }\n' +
    '    }\n\n' + a);
});

edit('service border colour', SVC, s => s.includes('setStroke(dp(1), borderInk('), s => {
  const a =
    '            (c.background as? GradientDrawable)?.setStroke(dp(1), when (status) {\n' +
    '                is CapsuleStatus.NeedsYou -> COLOR_NEEDS_YOU\n' +
    '                is CapsuleStatus.Working -> COLOR_WORKING\n' +
    '                is CapsuleStatus.Ended -> when (status.end) {\n' +
    '                    CapsuleStatus.End.Done -> COLOR_DONE; CapsuleStatus.End.Stopped -> COLOR_STOPPED; CapsuleStatus.End.Failed -> COLOR_FAILED\n' +
    '                }\n' +
    '            })\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '            (c.background as? GradientDrawable)?.setStroke(dp(1), borderInk(status, settings.current())) // bubble-border:\n');
});

edit('service width cap', SVC, s => s.includes('s.bubbleMaxWidth'), s => {
  const m = s.match(/        c\.maxWidth = minOf\(dp\(\d+\), w - ball\.width - dp\(\d+\)\)\n/);
  if (!m) return null;
  return s.replace(m[0], '        c.maxWidth = minOf(dp(settings.current().bubbleMaxWidth.coerceIn(120, 420)), w - ball.width - dp(32)) // bubble-border:\n');
});

edit('service ring ink', SVC, s => s.includes('border?.ink = accentInk()'), s => {
  const a = '        capsule?.let { c ->\n            c.alpha = s.bubbleAlpha / 100f\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '        border?.ink = accentInk() // bubble-border:\n' + a);
});

// ── 4. the ball-look page: a hue dial for the border and a width dial ─────────────────
function ballPage(src, wrap) {
  let s = src;
  const a = '                    LookRow(R.string.bubble_alpha_setting, s.bubbleAlpha, 10f, 100f) { vm.setBallLook(bubbleAlpha = it) }\n';
  if (!s.includes(a)) return null;
  s = s.replace(a, a +
    '                    // bubble-border: the capsule border colour and how long the capsule may get.\n' +
    '                    BorderHueRow(s.bubbleBorderHue) { vm.setBubbleBorder(it, s.bubbleMaxWidth) }\n' +
    '                    LookRow(R.string.bubble_width_setting, s.bubbleMaxWidth, 120f, 360f) { vm.setBubbleBorder(s.bubbleBorderHue, it) }\n');
  return s;
}

for (const f of [BALL_SRC, BALL_APP]) {
  edit('ball page rows ' + f, f, s => s.includes('BorderHueRow'), ballPage);
}

function ballHelper(src) {
  let s = src;
  const a = '@Composable\nprivate fun LookRow(';
  if (!s.includes(a)) return null;
  return s.replace(a,
    '@Composable\n' +
    'private fun BorderHueRow(current: Int, onPick: (Int) -> Unit) {\n' +
    '    val c = Dsh.colors\n' +
    '    val spectrum = (0..12).map { androidx.compose.ui.graphics.Color.hsv((it * 30f).mod(360f), 0.86f, 0.95f) }\n' +
    '    var draft by remember(current) { mutableFloatStateOf(if (current < 0) 210f else current.toFloat()) }\n' +
    '    var follow by remember(current) { androidx.compose.runtime.mutableStateOf(current < 0) }\n' +
    '    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {\n' +
    '        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {\n' +
    '            Text(stringResource(R.string.bubble_border_setting), style = DshType.s14, color = c.labelPrimary)\n' +
    '            Text(\n' +
    '                if (follow) stringResource(R.string.bubble_border_follow) else "${draft.roundToInt()}°",\n' +
    '                style = DshType.xs13, color = c.labelSecondary,\n' +
    '                modifier = Modifier.clickable {\n' +
    '                    follow = !follow\n' +
    '                    if (follow) onPick(-1) else onPick(draft.roundToInt())\n' +
    '                },\n' +
    '            )\n' +
    '        }\n' +
    '        androidx.compose.foundation.layout.Box(Modifier.fillMaxWidth().height(36.dp), contentAlignment = Alignment.Center) {\n' +
    '            androidx.compose.foundation.layout.Box(\n' +
    '                Modifier.fillMaxWidth().height(12.dp).clip(RoundedCornerShape(50)).background(\n' +
    '                    androidx.compose.ui.graphics.Brush.horizontalGradient(spectrum),\n' +
    '                ),\n' +
    '            )\n' +
    '            androidx.compose.material3.Slider(\n' +
    '                value = draft,\n' +
    '                onValueChange = { v -> draft = v; if (follow) follow = false },\n' +
    '                onValueChangeFinished = { onPick(draft.roundToInt()) },\n' +
    '                valueRange = 0f..360f,\n' +
    '                colors = androidx.compose.material3.SliderDefaults.colors(\n' +
    '                    thumbColor = androidx.compose.ui.graphics.Color.White,\n' +
    '                    activeTrackColor = androidx.compose.ui.graphics.Color.Transparent,\n' +
    '                    inactiveTrackColor = androidx.compose.ui.graphics.Color.Transparent,\n' +
    '                    activeTickColor = androidx.compose.ui.graphics.Color.Transparent,\n' +
    '                    inactiveTickColor = androidx.compose.ui.graphics.Color.Transparent,\n' +
    '                ),\n' +
    '                modifier = Modifier.fillMaxWidth(),\n' +
    '            )\n' +
    '        }\n' +
    '    }\n' +
    '}\n\n' + a);
}

for (const f of [BALL_SRC, BALL_APP]) {
  edit('ball hue helper ' + f, f, s => s.includes('private fun BorderHueRow'), ballHelper);
}

// the helper needs a clickable and RoundedCornerShape import in both copies.
for (const f of [BALL_SRC, BALL_APP]) {
  edit('ball imports ' + f, f, s => s.includes('import androidx.compose.foundation.clickable'), s => {
    const a = 'import androidx.compose.foundation.background\n';
    if (!s.includes(a)) return null;
    return s.replace(a, a +
      'import androidx.compose.foundation.clickable\n' +
      'import androidx.compose.foundation.shape.RoundedCornerShape\n');
  });
}

// ── 5. come back to the conversation that was open ────────────────────────────────────
edit('resume last', CVM, s => s.includes('resume-last'), s => {
  const a = 'class HomeViewModel @Inject constructor(\n    store: SessionStore,\n    engine: EngineManager,\n    settings: SettingsRepository,\n    private val agentScreen: AgentScreen,\n) : ConversationController(store, engine, settings) {\n';
  if (!s.includes(a)) return null;
  return s.replace(a,
    'class HomeViewModel @Inject constructor(\n    store: SessionStore,\n    engine: EngineManager,\n    settings: SettingsRepository,\n    private val agentScreen: AgentScreen,\n    @ApplicationContext private val app: Context,\n) : ConversationController(store, engine, settings) {\n' +
    '    // resume-last: the app reopens the conversation it was on, not a fresh one, after the process was\n' +
    '    // dropped in the background (the system does that often here). A new conversation clears the mark.\n' +
    '    private val resume = app.getSharedPreferences("dsh-ui", Context.MODE_PRIVATE)\n\n' +
    '    init {\n' +
    '        viewModelScope.launch {\n' +
    '            val last = resume.getString("last_session", null) ?: return@launch\n' +
    '            val known = store.conversations.value\n' +
    '            if (known.any { it.id == last }) open(last)\n' +
    '        }\n' +
    '    }\n\n' +
    '    override fun open(id: String) {\n' +
    '        super.open(id)\n' +
    '        resume.edit().putString("last_session", id).apply()\n' +
    '    }\n\n' +
    '    override fun newSession() {\n' +
    '        super.newSession()\n' +
    '        resume.edit().remove("last_session").apply()\n' +
    '    }\n');
});

if (bad) { console.log('problems: ' + bad); process.exit(1); }
console.log('patch_fix130 done (' + changed + ' changed)');
