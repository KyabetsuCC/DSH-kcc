const fs = require('fs');
let problems = 0;
function done(f, state) { console.log(state.padEnd(8) + ' ' + f); }
function need(src, s, what) { if (!src.includes(s)) { console.log('ANCHOR0 ' + what); return false; } return true; }
function edit(f, marker, fn) {
  let s;
  try { s = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('MISSING  ' + f); problems++; return; }
  if (s.includes(marker)) { done(f, 'SKIP'); return; }
  const out = fn(s);
  if (out === null || out === s) { problems++; return; }
  fs.writeFileSync(f, out);
  done(f, 'OK');
}
const B = 'app/src/main/java/io/github/jackwener/dsh/';
const DS = B + 'core/designsystem/';

// 1. the tint of your own bubble: the theme's, or one you picked by hue, with its own transparency.
edit(DS + 'Color.kt', 'fun bubbleColor(', (s) => {
  const a = 'data class DshColors(';
  if (!need(s, a, 'colors class')) return null;
  const ins = '// bubble-look: the outgoing bubble keeps the theme tint unless you picked a hue; the\n' +
    '// transparency applies either way, on top of whatever the picture lets through.\n' +
    'fun bubbleColor(base: Color, dark: Boolean, hue: Int, alphaPct: Int): Color {\n' +
    '    val pct = alphaPct.coerceIn(0, 100) / 100f\n' +
    '    val tint = if (hue < 0) base\n' +
    '        else Color.hsv(hue.toFloat().mod(360f), if (dark) 0.30f else 0.16f, if (dark) 0.44f else 0.95f)\n' +
    '    return tint.copy(alpha = tint.alpha * pct)\n' +
    '}\n\n';
  return s.replace(a, ins + a);
});

// 2. the two settings live next to the other UI prefs.
edit(B + 'core/data/UiPrefs.kt', 'var bubbleHue by', (s) => {
  const a = '    var focusThink by mutableStateOf(false)\n';
  if (!need(s, a, 'uiprefs tail')) return null;
  return s.replace(a, a +
    '    // bubble-look: your own tint and transparency for the outgoing bubble.\n' +
    '    var bubbleHue by mutableIntStateOf(-1)\n' +
    '    var bubbleAlpha by mutableIntStateOf(100)\n');
});

// 3. repository: fields, keys, mapping, setters.
edit(B + 'core/data/SettingsRepository.kt', 'val bubbleHue: Int', (s) => {
  const a = '    val lead: Int = 1,\n';
  const k = '        val lead = intPreferencesKey("read_lead")\n';
  const t = '        lead = this[K.lead] ?: 1,\n';
  const m = '            UiPrefs.leadScale = when (it.lead) { 0 -> 1.3f; 2 -> 1.75f; else -> 1.5f }\n';
  const st = '    suspend fun setLead(v: Int) = context.store.edit { it[K.lead] = v }\n';
  if (!need(s, a, 'field') || !need(s, k, 'key') || !need(s, t, 'toSettings') || !need(s, m, 'mirror') || !need(s, st, 'setter')) return null;
  let out = s.replace(a, a + '    val chatBubbleHue: Int = -1,\n    val chatBubbleAlpha: Int = 100,\n');
  out = out.replace(k, k + '        val chatBubbleHue = intPreferencesKey("chat_bubble_hue")\n        val chatBubbleAlpha = intPreferencesKey("chat_bubble_alpha")\n');
  out = out.replace(t, t + '        chatBubbleHue = this[K.chatBubbleHue] ?: -1,\n        chatBubbleAlpha = this[K.chatBubbleAlpha] ?: 100,\n');
  out = out.replace(m, m + '            UiPrefs.bubbleHue = it.chatBubbleHue\n            UiPrefs.bubbleAlpha = it.chatBubbleAlpha\n');
  out = out.replace(st, st + '    suspend fun setBubbleHue(v: Int) = context.store.edit { it[K.chatBubbleHue] = v }\n' +
    '    suspend fun setBubbleAlpha(v: Int) = context.store.edit { it[K.chatBubbleAlpha] = v.coerceIn(0, 100) }\n');
  return out;
});

// 4. view model.
edit(B + 'feature/settings/SettingsViewModel.kt', 'fun setBubbleHue', (s) => {
  const a = '    fun setLead(v: Int) = viewModelScope.launch { repo.setLead(v) }\n';
  if (!need(s, a, 'setLead')) return null;
  return s.replace(a, a + '    fun setBubbleHue(v: Int) = viewModelScope.launch { repo.setBubbleHue(v) }\n' +
    '    fun setBubbleAlpha(v: Int) = viewModelScope.launch { repo.setBubbleAlpha(v) }\n');
});

// 5. settings screen: a row on 界面 card and the page behind it.
edit(B + 'feature/settings/SettingsScreen.kt', 'import androidx.compose.foundation.layout.widthIn', (s) => {
  const a = 'import androidx.compose.foundation.layout.width\n';
  if (!need(s, a, 'layout width import')) return null;
  return s.replace(a, 'import androidx.compose.foundation.layout.width\nimport androidx.compose.foundation.layout.widthIn\n');
});

edit(B + 'feature/settings/SettingsScreen.kt', 'bubble-look: the outgoing bubble', (s) => {
  const row = '        if (accentPage) AccentPage(s.accent, s.accentHue, s.accentTone, if (darkNow) s.canvasDark else s.canvasLight, s.canvasHue, s.canvasLevel, s.accentSaved, { vm.setAccent(it) }, { vm.setAccentHue(it) }, { vm.setAccentTone(it) }, { vm.setCanvas(darkNow, it) }, { vm.setCanvasHue(it) }, { vm.setCanvasLevel(it) }, { vm.setAccentSaved(it) }) { accentPage = false }\n';
  if (!need(s, row, 'accent row')) return null;
  const add = '        // bubble-look: the outgoing bubble has its own page too.\n' +
    '        var bubblePage by remember { mutableStateOf(false) }\n' +
    '        SettingsRow(\n' +
    '            stringResource(R.string.bubble_look),\n' +
    '            if (s.chatBubbleHue < 0) stringResource(R.string.bubble_look_default) else stringResource(R.string.bubble_look_custom),\n' +
    '            divider = true,\n' +
    '            onClick = { bubblePage = true },\n' +
    '            trailing = { DIcon(R.drawable.dsw_chevron_right_outline, size = 14.dp, tint = Dsh.colors.labelTertiary) },\n' +
    '        )\n' +
    '        if (bubblePage) BubblePage(s.chatBubbleHue, s.chatBubbleAlpha, darkNow, { vm.setBubbleHue(it) }, { vm.setBubbleAlpha(it) }) { bubblePage = false }\n';
  let out = s.replace(row, row + add);
  const page = '@Composable\nprivate fun AccentPage(';
  if (!need(out, page, 'accent page')) return null;
  const fn = '// bubble-look: colour and transparency for the bubble you send.\n' +
    '@Composable\n' +
    'private fun BubblePage(\n' +
    '    hue: Int,\n' +
    '    alpha: Int,\n' +
    '    dark: Boolean,\n' +
    '    onHue: (Int) -> Unit,\n' +
    '    onAlpha: (Int) -> Unit,\n' +
    '    onClose: () -> Unit,\n' +
    ') {\n' +
    '    val c = Dsh.colors\n' +
    '    var hueDraft by remember(hue) { mutableFloatStateOf(if (hue >= 0) hue.toFloat() else 215f) }\n' +
    '    var alphaDraft by remember(alpha) { mutableFloatStateOf(alpha.toFloat()) }\n' +
    '    val edge = if (dark) androidx.compose.ui.graphics.Color(0x33FFFFFF) else androidx.compose.ui.graphics.Color(0x18000000)\n' +
    '    DDialog(onDismiss = onClose, title = stringResource(R.string.bubble_look), buttons = {\n' +
    '        DButton(stringResource(R.string.close), onClose)\n' +
    '    }) {\n' +
    '        Box(Modifier.fillMaxWidth().padding(bottom = 14.dp), contentAlignment = Alignment.CenterEnd) {\n' +
    '            Text(\n' +
    '                stringResource(R.string.bubble_look_sample),\n' +
    '                Modifier\n' +
    '                    .widthIn(max = 220.dp)\n' +
    '                    .clip(Radius.xl)\n' +
    '                    .background(io.github.jackwener.dsh.core.designsystem.bubbleColor(c.bubble, dark, if (hueDraft >= 0f) hueDraft.toInt() else -1, alphaDraft.toInt()))\n' +
    '                    .border(0.5.dp, edge, Radius.xl)\n' +
    '                    .padding(horizontal = 16.dp, vertical = 10.dp),\n' +
    '                style = DshType.s14, color = c.labelPrimary,\n' +
    '            )\n' +
    '        }\n' +
    '        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {\n' +
    '            Text(stringResource(R.string.bubble_look_hue), Modifier.weight(1f), style = DshType.s14m, color = c.labelPrimary)\n' +
    '            if (hue >= 0) DButton(stringResource(R.string.bubble_look_follow), { onHue(-1) }, variant = BtnVariant.Outline, size = BtnSize.Sm)\n' +
    '        }\n' +
    '        Box(Modifier.fillMaxWidth().height(40.dp), contentAlignment = Alignment.Center) {\n' +
    '            Box(\n' +
    '                Modifier.fillMaxWidth().height(12.dp)\n' +
    '                    .clip(androidx.compose.foundation.shape.RoundedCornerShape(50))\n' +
    '                    .background(androidx.compose.ui.graphics.Brush.horizontalGradient((0..12).map { androidx.compose.ui.graphics.Color.hsv((it * 30f).mod(360f), 0.86f, 0.95f) })),\n' +
    '            )\n' +
    '            androidx.compose.material3.Slider(\n' +
    '                value = hueDraft,\n' +
    '                onValueChange = { hueDraft = it },\n' +
    '                onValueChangeFinished = { onHue(hueDraft.toInt()) },\n' +
    '                valueRange = 0f..360f,\n' +
    '                colors = androidx.compose.material3.SliderDefaults.colors(\n' +
    '                    thumbColor = androidx.compose.ui.graphics.Color.White,\n' +
    '                    activeTrackColor = androidx.compose.ui.graphics.Color.Transparent,\n' +
    '                    inactiveTrackColor = androidx.compose.ui.graphics.Color.Transparent,\n' +
    '                    activeTickColor = androidx.compose.ui.graphics.Color.Transparent,\n' +
    '                    inactiveTickColor = androidx.compose.ui.graphics.Color.Transparent,\n' +
    '                ),\n' +
    '            )\n' +
    '        }\n' +
    '        Row(Modifier.fillMaxWidth().padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {\n' +
    '            Text(stringResource(R.string.bubble_look_alpha), Modifier.weight(1f), style = DshType.s14m, color = c.labelPrimary)\n' +
    '            Text("${alphaDraft.toInt()}%", style = DshType.xs13, color = c.labelTertiary)\n' +
    '        }\n' +
    '        androidx.compose.material3.Slider(\n' +
    '            value = alphaDraft,\n' +
    '            onValueChange = { alphaDraft = it },\n' +
    '            onValueChangeFinished = { onAlpha(alphaDraft.toInt()) },\n' +
    '            valueRange = 0f..100f,\n' +
    '        )\n' +
    '    }\n' +
    '}\n\n';
  out = out.replace(page, fn + page);
  return out;
});

// 6. the bubbles themselves: a hairline edge so they stay crisp on a picture.
edit(B + 'feature/conversation/Stream.kt', '// bubble-look:', (s) => {
  const head = '    val showCopy = io.github.jackwener.dsh.core.data.UiPrefs.showCopy\n';
  if (!need(s, head, 'user row head')) return null;
  const loc = '    // bubble-look: a hairline edge keeps the bubble from melting into the picture.\n' +
    '    val bubbleBg = io.github.jackwener.dsh.core.designsystem.bubbleColor(c.bubble, c.isDark, io.github.jackwener.dsh.core.data.UiPrefs.bubbleHue, io.github.jackwener.dsh.core.data.UiPrefs.bubbleAlpha)\n' +
    '    val bubbleEdge = if (c.isDark) androidx.compose.ui.graphics.Color(0x33FFFFFF) else androidx.compose.ui.graphics.Color(0x18000000)\n';
  let out = s.replace(head, head + loc);
  const oldB = '.clip(Radius.xl).background(c.bubble).padding(horizontal = 16.dp, vertical = 10.dp)';
  const newB = '.clip(Radius.xl).background(bubbleBg).border(0.5.dp, bubbleEdge, Radius.xl).padding(horizontal = 16.dp, vertical = 10.dp)';
  if (!need(out, oldB, 'bubble bg')) return null;
  out = out.split(oldB).join(newB);
  const steerHead = 'private fun PendingSteer(m: SteerMessage) {\n    val c = Dsh.colors\n';
  const queueHead = 'private fun PendingQueued(m: QueuedMessage, onDrop: (String) -> Unit) {\n    val c = Dsh.colors\n';
  if (!need(out, steerHead, 'steer head') || !need(out, queueHead, 'queue head')) return null;
  const loc2 = '    val bubbleBg = io.github.jackwener.dsh.core.designsystem.bubbleColor(c.bubble, c.isDark, io.github.jackwener.dsh.core.data.UiPrefs.bubbleHue, io.github.jackwener.dsh.core.data.UiPrefs.bubbleAlpha)\n' +
    '    val bubbleEdge = if (c.isDark) androidx.compose.ui.graphics.Color(0x33FFFFFF) else androidx.compose.ui.graphics.Color(0x18000000)\n';
  out = out.replace(steerHead, steerHead + loc2).replace(queueHead, queueHead + loc2);
  const chip = 'Tag(\n                        stringResource(R.string.images_n, u.images),\n                        modifier = Modifier.clickable(enabled = u.imageIds.isNotEmpty()) { viewer = true },\n                    )';
  if (!need(out, chip, 'images chip')) return null;
  out = out.replace(chip, 'Tag(\n                        stringResource(R.string.images_n, u.images),\n                        modifier = Modifier.clickable(enabled = u.imageIds.isNotEmpty()) { viewer = true }.border(0.5.dp, bubbleEdge, CircleShape),\n                    )');
  const chip2 = '                if (u.files > 0) Tag(stringResource(R.string.files_n, u.files))';
  if (!need(out, chip2, 'files chip')) return null;
  out = out.replace(chip2, '                if (u.files > 0) Tag(stringResource(R.string.files_n, u.files), modifier = Modifier.border(0.5.dp, bubbleEdge, CircleShape))');
  return out;
});

// 7. strings.
edit('app/src/main/res/values/strings.xml', 'name="bubble_look"', (s) => {
  const a = '    <string name="bubble_alpha_setting">气泡不透明度</string>\n';
  if (!need(s, a, 'bubble strings')) return null;
  return s.replace(a, a +
    '    <string name="bubble_look">我的气泡</string>\n' +
    '    <string name="bubble_look_default">跟随主题色</string>\n' +
    '    <string name="bubble_look_custom">自定义颜色</string>\n' +
    '    <string name="bubble_look_hue">气泡底色</string>\n' +
    '    <string name="bubble_look_follow">跟随主题</string>\n' +
    '    <string name="bubble_look_alpha">透明度</string>\n' +
    '    <string name="bubble_look_sample">这是一条示例消息</string>\n');
});

edit('app/src/main/res/values-en/strings.xml', 'name="bubble_look"', (s) => {
  const a = '    <string name="bubble_alpha_setting">Bubble opacity</string>\n';
  if (!need(s, a, 'bubble strings en')) return null;
  return s.replace(a, a +
    '    <string name="bubble_look">My bubble</string>\n' +
    '    <string name="bubble_look_default">Theme colour</string>\n' +
    '    <string name="bubble_look_custom">Custom colour</string>\n' +
    '    <string name="bubble_look_hue">Bubble colour</string>\n' +
    '    <string name="bubble_look_follow">Use theme</string>\n' +
    '    <string name="bubble_look_alpha">Opacity</string>\n' +
    '    <string name="bubble_look_sample">This is a sample message</string>\n');
});

if (problems) { console.log('patch_fix122: ' + problems + ' problem(s)'); process.exit(1); }
console.log('patch_fix122: done');
