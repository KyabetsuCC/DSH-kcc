/* patch_fix102: the picture's own brightness, and a font size that actually moves.
 * bg-dim-live: (1) the opacity slider now means what its name says — 0 hides the picture, 100
 * shows it untouched; a second slider darkens the picture without touching the surfaces on top.
 * font-scale-live: (3) the reading size is applied once, on the chat stream's density, so every
 * chat text follows it instead of a handful of hard-coded call sites.
 * Idempotent: each edit carries its own marker.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';

const edit = (file, marker, fn) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes(marker)) { console.log('SKIP     ' + path.relative(root, file)); return; }
  const out = fn(src);
  if (out == null) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + path.relative(root, file));
};
const need = (src, s, what) => { if (!src.includes(s)) { console.log('  missing anchor: ' + what); return false; } return true; };

// ---- 1. the dim value --------------------------------------------------------------------------
edit(D + '/core/data/UiPrefs.kt', 'bg-dim-live', (src) => {
  const a = '    var bgOpacity by mutableIntStateOf(70)\n';
  if (!need(src, a, 'bgOpacity')) return null;
  return src.replace(a, a +
    '    /** bg-dim-live: how much the picture itself is darkened, independent of the surfaces on top. */\n' +
    '    var bgDim by mutableIntStateOf(35)\n');
});

edit(D + '/core/data/SettingsRepository.kt', 'bg_dim', (src) => {
  const a = '    val bgOpacity: Int = 70,\n';
  if (!need(src, a, 'bgOpacity field')) return null;
  let s = src.replace(a, a + '    val bgDim: Int = 35,\n');
  const k = '        val bgOpacity = intPreferencesKey("bg_opacity")\n';
  if (!need(s, k, 'bgOpacity key')) return null;
  s = s.replace(k, k + '        val bgDim = intPreferencesKey("bg_dim")\n');
  const t = '        bgOpacity = this[K.bgOpacity] ?: 70,\n';
  if (!need(s, t, 'bgOpacity read')) return null;
  s = s.replace(t, t + '        bgDim = this[K.bgDim] ?: 35,\n');
  const o = '            UiPrefs.bgOpacity = it.bgOpacity\n';
  if (!need(s, o, 'bgOpacity mirror')) return null;
  s = s.replace(o, o + '            UiPrefs.bgDim = it.bgDim\n');
  const f = '    suspend fun setBgOpacity(v: Int) = context.store.edit { it[K.bgOpacity] = v.coerceIn(0, 100) }\n';
  if (!need(s, f, 'setBgOpacity')) return null;
  s = s.replace(f, f + '    suspend fun setBgDim(v: Int) = context.store.edit { it[K.bgDim] = v }\n');
  return s;
});

edit(D + '/feature/settings/SettingsViewModel.kt', 'setBgDim', (src) => {
  const a = '    fun setBgOpacity(v: Int)';
  if (!need(src, a, 'setBgOpacity')) return null;
  const end = src.indexOf('}', src.indexOf(a));
  const line = src.slice(src.lastIndexOf('\n', src.indexOf(a)) + 1, src.indexOf('\n', end) + 1);
  return src.replace(line, line + '    fun setBgDim(v: Int) = viewModelScope.launch { repo.setBgDim(v) }\n');
});

// ---- 2. the tint under the picture -------------------------------------------------------------
edit(D + '/core/designsystem/Theme.kt', 'bg-dim-live', (src) => {
  const a = '    val page = (0.16f + (1f - pageAlpha.coerceIn(0f, 1f)) * 0.22f).coerceIn(0f, 1f)\n';
  if (!need(src, a, 'page formula')) return null;
  const b = '    val card = (page + 0.16f).coerceAtMost(1f)\n';
  const c2 = '    val glass = (page + 0.26f).coerceAtMost(1f)\n';
  if (!need(src, b, 'card formula') || !need(src, c2, 'glass formula')) return null;
  let s = src.replace(a,
    '    // bg-dim-live: opacity means the picture, exactly — 0 hides it, 1 shows it untouched. What\n' +
    '    // keeps the text readable is the dim layer under the content, not a floor on these surfaces.\n' +
    '    val page = (1f - pageAlpha.coerceIn(0f, 1f))\n');
  s = s.replace(b, '    val card = (page + 0.10f).coerceAtMost(1f)\n');
  s = s.replace(c2, '    val glass = (page + 0.18f).coerceAtMost(1f)\n');
  return s;
});

edit(D + '/MainActivity.kt', 'bg-dim-live', (src) => {
  const a = '                    val pageAlpha = if (bgOn) (100 - io.github.jackwener.dsh.core.data.UiPrefs.bgOpacity) / 100f else 1f\n';
  if (!need(src, a, 'pageAlpha')) return null;
  // the opacity value is now the picture's visibility, so the tint is its complement.
  let s = src.replace(a, '                    val pageAlpha = if (bgOn) io.github.jackwener.dsh.core.data.UiPrefs.bgOpacity / 100f else 0f\n' +
    '                    val bgDim = if (bgOn) io.github.jackwener.dsh.core.data.UiPrefs.bgDim / 100f else 0f\n');
  const img = '                        if (bgPic != null) {\n' +
    '                            androidx.compose.foundation.Image(\n' +
    '                                bgPic.asImageBitmap(),\n' +
    '                                contentDescription = null,\n' +
    '                                modifier = Modifier.fillMaxSize(),\n' +
    '                                contentScale = androidx.compose.ui.layout.ContentScale.Crop,\n' +
    '                            )\n' +
    '                        }\n';
  if (!need(s, img, 'image layer')) return null;
  s = s.replace(img, img +
    '                        // bg-dim-live: the veil sits between the picture and the content, so a\n' +
    '                        // bright photo can be tamed without making every surface opaque again.\n' +
    '                        if (bgPic != null && bgDim > 0f) {\n' +
    '                            Box(\n' +
    '                                Modifier.fillMaxSize().background(\n' +
    '                                    if (Dsh.colors.isDark) androidx.compose.ui.graphics.Color.Black.copy(alpha = bgDim)\n' +
    '                                    else androidx.compose.ui.graphics.Color.White.copy(alpha = bgDim),\n' +
    '                                ),\n' +
    '                            )\n' +
    '                        }\n');
  return s;
});

// ---- 3. the dim slider -------------------------------------------------------------------------
edit(D + '/feature/settings/SettingsScreen.kt', 'bg_dim', (src) => {
  const a = '        if (hasBg) {\n            var bgDraft by remember(s.bgOpacity)';
  if (!need(src, a, 'hasBg block')) return null;
  const ins =
    '        if (hasBg) {\n' +
    '            // bg-dim-live: the picture can be darkened on its own, so the opacity slider is free\n' +
    '            // to mean "how much picture", which is what the label already said.\n' +
    '            var dimDraft by remember(s.bgDim) { androidx.compose.runtime.mutableFloatStateOf(s.bgDim.toFloat()) }\n' +
    '            Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {\n' +
    '                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {\n' +
    '                    Text(stringResource(R.string.bg_dim), style = DshType.s14m, color = bgC.labelPrimary)\n' +
    '                    Text("${dimDraft.toInt()}%", style = DshType.xs13, color = bgC.labelSecondary)\n' +
    '                }\n' +
    '                androidx.compose.material3.Slider(\n' +
    '                    value = dimDraft,\n' +
    '                    onValueChange = { dimDraft = it },\n' +
    '                    onValueChangeFinished = { vm.setBgDim(dimDraft.toInt()) },\n' +
    '                    valueRange = 0f..80f,\n' +
    '                    colors = androidx.compose.material3.SliderDefaults.colors(\n' +
    '                        thumbColor = bgC.business,\n' +
    '                        activeTrackColor = bgC.business,\n' +
    '                    ),\n' +
    '                )\n' +
    '            }\n' +
    '            var bgDraft by remember(s.bgOpacity)';
  return src.replace(a, ins);
});

// ---- 4. one place for the reading size ---------------------------------------------------------
edit(D + '/feature/conversation/HomeScreen.kt', 'font-scale-live', (src) => {
  const a = '                    else -> ChatStream(conv, live, settings.workDetails, rememberLazyListState(), onInspect = vm::inspect, onRetry = vm::retry, onContinue = { vm.continueTask() }, onOpenSettings = { onSettings(it) }, onDropQueued = { vm.removeQueued(it) }, modifier = Modifier.fillMaxSize())\n';
  if (!need(src, a, 'ChatStream call')) return null;
  const wrap =
    '                    // font-scale-live: the reading size is one density for the whole stream, so\n' +
    '                    // every chat text follows it and nothing needs its own multiplier.\n' +
    '                    else -> {\n' +
    '                        val base = androidx.compose.ui.platform.LocalDensity.current\n' +
    '                        CompositionLocalProvider(\n' +
    '                            androidx.compose.ui.platform.LocalDensity provides androidx.compose.ui.unit.Density(\n' +
    '                                base.density, base.fontScale * io.github.jackwener.dsh.core.data.UiPrefs.readingScale),\n' +
    '                        ) {\n' +
    '                            ChatStream(conv, live, settings.workDetails, rememberLazyListState(), onInspect = vm::inspect, onRetry = vm::retry, onContinue = { vm.continueTask() }, onOpenSettings = { onSettings(it) }, onDropQueued = { vm.removeQueued(it) }, modifier = Modifier.fillMaxSize())\n' +
    '                        }\n' +
    '                    }\n';
  return src.replace(a, wrap);
});

edit(D + '/core/designsystem/Content.kt', 'font-scale-live', (src) => {
  const a = '    val scale = io.github.jackwener.dsh.core.data.UiPrefs.readingScale\n';
  const b = '    val body = bodyBase.copy(color = color, fontSize = bodyBase.fontSize * scale,\n        lineHeight = if (bodyBase.lineHeight.isSpecified) bodyBase.lineHeight * scale else bodyBase.lineHeight)\n';
  const c3 = '    val code = DshType.mono12.copy(fontSize = 11.sp * scale, lineHeight = 19.sp * scale, color = c.labelPrimary)\n';
  if (!need(src, a, 'scale') || !need(src, b, 'body') || !need(src, c3, 'code')) return null;
  let s = src.replace(a, '    // font-scale-live: the reading size is applied once, as a density on the chat stream.\n');
  s = s.replace(b, '    val body = bodyBase.copy(color = color)\n');
  s = s.replace(c3, '    val code = DshType.mono12.copy(fontSize = 11.sp, lineHeight = 19.sp, color = c.labelPrimary)\n');
  return s;
});

edit(D + '/feature/conversation/Stream.kt', 'font-scale-live', (src) => {
  const a = 'style = DshType.s14.copy(fontSize = DshType.s14.fontSize * io.github.jackwener.dsh.core.data.UiPrefs.readingScale), color = c.labelPrimary)';
  if (!need(src, a, 'bubble style')) return null;
  return src.replace(a, 'style = DshType.s14, color = c.labelPrimary) // font-scale-live'); // marker: font-scale-live
});

// ---- 5. strings --------------------------------------------------------------------------------
const addStrings = (file, pairs) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes('name="bg_dim"')) { console.log('SKIP     ' + path.relative(root, file)); return; }
  let add = '';
  pairs.forEach(([k, v]) => { add += '    <string name="' + k + '">' + v + '</string>\n'; });
  const at = s.lastIndexOf('</resources>');
  if (at < 0) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  fs.writeFileSync(file, s.slice(0, at) + add + s.slice(at));
  console.log('OK       ' + path.relative(root, file));
};

addStrings(root + '/app/src/main/res/values/strings.xml', [['bg_dim', '图片压暗']]);
addStrings(root + '/app/src/main/res/values-en/strings.xml', [['bg_dim', 'Dim picture']]);
