/* patch_fix113: 主题色 gets its own page — presets, a 0-360° hue slider and three tones.
 * accent-hue: eight fixed presets felt stiff; the accent is a continuous hue with a tone on top.
 * Also drops the trailing value labels next to 阅读密度 / 思考块 (the segmented control already says it).
 * Idempotent: the // accent-hue: / flat-labels: markers.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';
const files = {
  prefs: D + '/core/data/UiPrefs.kt',
  repo: D + '/core/data/SettingsRepository.kt',
  vm: D + '/feature/settings/SettingsViewModel.kt',
  screen: D + '/feature/settings/SettingsScreen.kt',
  color: D + '/core/designsystem/Color.kt',
  theme: D + '/core/designsystem/Theme.kt',
};
const rd = (k) => fs.readFileSync(files[k], 'utf8');
const wr = (k, s) => { fs.writeFileSync(files[k], s); console.log('OK       ' + path.relative(root, files[k])); };
const skip = (k) => console.log('SKIP     ' + path.relative(root, files[k]));

/* 1. UiPrefs: hue (-1 = keep the preset) and tone. */
{
  const s = rd('prefs');
  if (s.includes('// accent-hue:')) skip('prefs');
  else {
    let n = s;
    n = n.replace('    var accent by mutableIntStateOf(0)',
      '    var accent by mutableIntStateOf(0)\n    // accent-hue: -1 keeps the preset; 0..360 is the free hue, tone picks how saturated it reads.\n    var accentHue by mutableIntStateOf(-1)\n    var accentTone by mutableIntStateOf(1)');
    if (!n.includes('accentHue')) throw new Error('missing anchor: accent');
    wr('prefs', n);
  }
}

/* 2. SettingsRepository. */
{
  const s = rd('repo');
  if (s.includes('// accent-hue:')) skip('repo');
  else {
    let n = s;
    n = n.replace('    val accent: Int = 0,',
      '    val accent: Int = 0,\n    // accent-hue: -1 = a fixed preset, otherwise the hue the workshop slider set.\n    val accentHue: Int = -1,\n    val accentTone: Int = 1,');
    if (!n.includes('val accentHue')) throw new Error('missing anchor: accent field');
    n = n.replace('        val accent = intPreferencesKey("accent_color")',
      '        val accent = intPreferencesKey("accent_color")\n        val accentHue = intPreferencesKey("accent_hue")\n        val accentTone = intPreferencesKey("accent_tone")');
    if (!n.includes('accent_hue')) throw new Error('missing anchor: accent key');
    n = n.replace('        accent = this[K.accent] ?: 0,',
      '        accent = this[K.accent] ?: 0,\n        accentHue = this[K.accentHue] ?: -1,\n        accentTone = this[K.accentTone] ?: 1,');
    n = n.replace('            UiPrefs.accent = it.accent',
      '            UiPrefs.accent = it.accent\n            UiPrefs.accentHue = it.accentHue\n            UiPrefs.accentTone = it.accentTone');
    if (!n.includes('UiPrefs.accentHue')) throw new Error('missing anchor: accent mirror');
    n = n.replace('    suspend fun setAccent(v: Int) = context.store.edit { it[K.accent] = v }',
      '    suspend fun setAccent(v: Int) = context.store.edit { it[K.accent] = v; it[K.accentHue] = -1 }\n    suspend fun setAccentHue(v: Int) = context.store.edit { it[K.accentHue] = v }\n    suspend fun setAccentTone(v: Int) = context.store.edit { it[K.accentTone] = v }');
    if (!n.includes('setAccentHue')) throw new Error('missing anchor: accent setter');
    wr('repo', n);
  }
}

/* 3. SettingsViewModel. */
{
  const s = rd('vm');
  if (s.includes('// accent-hue:')) skip('vm');
  else {
    let n = s;
    n = n.replace('    fun setAccent(v: Int) = viewModelScope.launch { repo.setAccent(v) }',
      '    fun setAccent(v: Int) = viewModelScope.launch { repo.setAccent(v) }\n    // accent-hue: the workshop page writes the hue and the tone on their own.\n    fun setAccentHue(v: Int) = viewModelScope.launch { repo.setAccentHue(v) }\n    fun setAccentTone(v: Int) = viewModelScope.launch { repo.setAccentTone(v) }');
    if (!n.includes('setAccentHue')) throw new Error('missing anchor: setAccent');
    wr('vm', n);
  }
}

/* 4. Color.kt: hue + tone → accent. */
{
  const s = rd('color');
  if (s.includes('fun fromHue(')) skip('color');
  else {
    let n = s;
    n = n.replace('    fun of(index: Int): Color = all.getOrElse(index) { all[0] }',
      '    fun of(index: Int): Color = all.getOrElse(index) { all[0] }\n\n    // accent-hue: a free hue; the tone decides how far the accent is from grey.\n    fun fromHue(hue: Int, tone: Int): Color {\n        val (sat, bri) = when (tone) {\n            0 -> 0.45f to 0.62f\n            2 -> 0.95f to 0.98f\n            else -> 0.74f to 0.86f\n        }\n        return Color.hsv(hue.toFloat().mod(360f), sat, bri)\n    }');
    if (!n.includes('fromHue')) throw new Error('missing anchor: AccentPresets.of');
    wr('color', n);
  }
}

/* 5. Theme.kt: the chosen accent wins over the preset. */
{
  const s = rd('theme');
  if (s.includes('// accent-hue:')) skip('theme');
  else {
    let n = s;
    n = n.replace('    val accentIndex = io.github.jackwener.dsh.core.data.UiPrefs.accent',
      '    val accentIndex = io.github.jackwener.dsh.core.data.UiPrefs.accent\n    // accent-hue: a free hue from the workshop beats the preset row.\n    val accentHue = io.github.jackwener.dsh.core.data.UiPrefs.accentHue');
    if (!n.includes('val accentHue =')) throw new Error('missing anchor: accentIndex');
    n = n.replace('    val accentMain = io.github.jackwener.dsh.core.designsystem.AccentPresets.of(accentIndex)',
      '    val accentMain = if (accentHue >= 0) io.github.jackwener.dsh.core.designsystem.AccentPresets.fromHue(accentHue, io.github.jackwener.dsh.core.data.UiPrefs.accentTone)\n        else io.github.jackwener.dsh.core.designsystem.AccentPresets.of(accentIndex)');
    if (!n.includes('fromHue(accentHue')) throw new Error('missing anchor: accentMain');
    n = n.replace('    val colors = if (accentIndex == 0) base else base.copy(',
      '    val colors = if (accentIndex == 0 && accentHue < 0) base else base.copy(');
    if (!n.includes('accentIndex == 0 && accentHue < 0')) throw new Error('missing anchor: colors');
    wr('theme', n);
  }
}

/* 6. SettingsScreen: the presets move into the accent page; the two value labels go away. */
{
  const s = rd('screen');
  if (s.includes('// accent-hue:')) skip('screen');
  else {
    let n = s;

    // accent-hue: the page needs a float slider state.
    n = n.replace('import androidx.compose.runtime.mutableStateOf', 'import androidx.compose.runtime.mutableFloatStateOf\nimport androidx.compose.runtime.mutableStateOf');

    // flat-labels: the segmented control already shows the choice, so the right-hand value is noise.
    n = n.replace('                Text(stringResource(when (s.lead) { 0 -> R.string.set_lead_tight; 2 -> R.string.set_lead_loose; else -> R.string.set_lead_normal }), style = DshType.xs13, color = Dsh.colors.labelSecondary)\n', '');
    n = n.replace('                Text(stringResource(if (s.focusThink) R.string.set_think_focus else R.string.set_think_dsh), style = DshType.xs13, color = Dsh.colors.labelSecondary)\n', '');
    if (n.includes('R.string.set_think_focus else R.string.set_think_dsh')) throw new Error('anchor: think label not removed');

    const oldAccent = [
      '        // accent-presets: presets first — one tap changes every accent in the app.',
      '        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {',
      '            Text(stringResource(R.string.set_accent), style = DshType.s14m, color = Dsh.colors.labelPrimary)',
      '            Spacer(Modifier.height(8.dp))',
      '            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {',
      '                io.github.jackwener.dsh.core.designsystem.AccentPresets.all.forEachIndexed { i, col ->',
      '                    val picked = s.accent == i',
      '                    Box(',
      '                        Modifier.size(30.dp).clip(CircleShape).background(col)',
      '                            .then(if (picked) Modifier.border(2.dp, Dsh.colors.labelPrimary, CircleShape) else Modifier)',
      '                            .clickable { vm.setAccent(i) },',
      '                    )',
      '                }',
      '            }',
      '        }',
    ].join('\n');
    const newAccent = [
      '        // accent-hue: the workshop lives on its own page, like 背景图片.',
      '        var accentPage by remember { mutableStateOf(false) }',
      '        SettingsRow(',
      '            stringResource(R.string.set_accent),',
      '            stringResource(R.string.set_accent_desc),',
      '            onClick = { accentPage = true },',
      '            trailing = { DIcon(R.drawable.dsw_chevron_right_outline, size = 14.dp, tint = Dsh.colors.labelTertiary) },',
      '        )',
    ].join('\n');
    if (!n.includes(oldAccent)) throw new Error('missing anchor: accent presets block');
    n = n.replace(oldAccent, newAccent);

    // the page itself, right before the BgLookPage composable
    const bgAnchor = '@Composable\nprivate fun BgLookPage(';
    if (!n.includes(bgAnchor)) throw new Error('missing anchor: BgLookPage');
    const page = [
      '/** accent-hue: 主题工坊 — presets, a 0-360° hue and three tones, previewed live. */',
      '@Composable',
      'private fun AccentPage(',
      '    accent: Int,',
      '    hue: Int,',
      '    tone: Int,',
      '    onPreset: (Int) -> Unit,',
      '    onHue: (Int) -> Unit,',
      '    onTone: (Int) -> Unit,',
      '    onClose: () -> Unit,',
      ') {',
      '    val c = Dsh.colors',
      '    val current = if (hue >= 0) io.github.jackwener.dsh.core.designsystem.AccentPresets.fromHue(hue, tone)',
      '        else io.github.jackwener.dsh.core.designsystem.AccentPresets.of(accent)',
      '    var hueDraft by remember(hue) { mutableFloatStateOf(if (hue >= 0) hue.toFloat() else 210f) }',
      '    DDialog(onDismiss = onClose, title = stringResource(R.string.set_accent), buttons = {',
      '        DButton(stringResource(R.string.close), onClose)',
      '    }) {',
      '        Text(stringResource(R.string.accent_hue_desc), style = DshType.xxs12, color = c.labelTertiary)',
      '        Spacer(Modifier.height(10.dp))',
      '        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {',
      '            Box(Modifier.size(34.dp).clip(CircleShape).background(current).border(0.5.dp, c.borderL2, CircleShape))',
      '            Column(Modifier.weight(1f)) {',
      '                Text(stringResource(R.string.accent_hue), style = DshType.s14m, color = c.labelPrimary)',
      '                Text(stringResource(R.string.accent_hue_value, hueDraft.toInt()), style = DshType.xxs12, color = c.labelTertiary)',
      '            }',
      '        }',
      '        androidx.compose.material3.Slider(',
      '            value = hueDraft,',
      '            onValueChange = { hueDraft = it },',
      '            onValueChangeFinished = { onHue(hueDraft.toInt()) },',
      '            valueRange = 0f..360f,',
      '        )',
      '        Text(stringResource(R.string.accent_tone), style = DshType.s14m, color = c.labelPrimary)',
      '        Spacer(Modifier.height(8.dp))',
      '        Segmented(',
      '            listOf(stringResource(R.string.accent_tone_soft), stringResource(R.string.accent_tone_std), stringResource(R.string.accent_tone_vivid)),',
      '            tone, { onTone(it) },',
      '        )',
      '        Spacer(Modifier.height(14.dp))',
      '        Text(stringResource(R.string.accent_preset), style = DshType.s14m, color = c.labelPrimary)',
      '        Spacer(Modifier.height(8.dp))',
      '        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {',
      '            io.github.jackwener.dsh.core.designsystem.AccentPresets.all.forEachIndexed { i, col ->',
      '                val picked = hue < 0 && accent == i',
      '                Box(',
      '                    Modifier.size(28.dp).clip(CircleShape).background(col)',
      '                        .then(if (picked) Modifier.border(2.dp, c.labelPrimary, CircleShape) else Modifier)',
      '                        .clickable { onPreset(i) },',
      '                )',
      '            }',
      '        }',
      '    }',
      '}',
      '',
    ].join('\n');
    n = n.replace(bgAnchor, page + bgAnchor);

    const callAnchor = '    SettingsGroupTitle(stringResource(R.string.set_ui_group))';
    if (!n.includes(callAnchor)) throw new Error('missing anchor: ui group title');
    // the page is rendered from inside the 界面 card, next to the row that opens it
    n = n.replace(newAccent, newAccent + '\n        if (accentPage) AccentPage(s.accent, s.accentHue, s.accentTone, { vm.setAccent(it) }, { vm.setAccentHue(it) }, { vm.setAccentTone(it) }) { accentPage = false }');
    wr('screen', n);
  }
}

/* 7. Strings. */
for (const lang of ['values', 'values-en']) {
  const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
  let x = fs.readFileSync(sf, 'utf8');
  if (x.includes('name="accent_hue"')) { console.log('SKIP     ' + path.relative(root, sf)); continue; }
  const zh = lang === 'values';
  const add = [
    '    <string name="set_accent_desc">' + (zh ? '色相、调性与预设' : 'Hue, tone and presets') + '</string>',
    '    <string name="accent_hue">' + (zh ? '色相' : 'Hue') + '</string>',
    '    <string name="accent_hue_value">' + (zh ? '%1$d°' : '%1$d°') + '</string>',
    '    <string name="accent_hue_desc">' + (zh ? '选一个固定主题色，或拖动色相条自定义；选中预设会覆盖色相。' : 'Pick a fixed accent, or drag the hue; choosing a preset overrides the hue.') + '</string>',
    '    <string name="accent_tone">' + (zh ? '色彩调性' : 'Tone') + '</string>',
    '    <string name="accent_tone_soft">' + (zh ? '克制' : 'Soft') + '</string>',
    '    <string name="accent_tone_std">' + (zh ? '标准' : 'Standard') + '</string>',
    '    <string name="accent_tone_vivid">' + (zh ? '鲜活' : 'Vivid') + '</string>',
    '    <string name="accent_preset">' + (zh ? '主题强调色预设' : 'Accent presets') + '</string>',
    '',
  ].join('\n');
  x = x.replace('</resources>', add + '</resources>');
  fs.writeFileSync(sf, x);
  console.log('OK       ' + path.relative(root, sf));
}
