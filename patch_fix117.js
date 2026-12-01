/* patch_fix117: save the picked hue/tone as a reusable colour, and let secondary text take a hint of it.
 * accent-save: 自由微调的色相可以存下来，下次一点就回。
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';
const files = {
  color: D + '/core/designsystem/Color.kt',
  theme: D + '/core/designsystem/Theme.kt',
  prefs: D + '/core/data/UiPrefs.kt',
  repo: D + '/core/data/SettingsRepository.kt',
  vm: D + '/feature/settings/SettingsViewModel.kt',
  screen: D + '/feature/settings/SettingsScreen.kt',
};
const rd = (k) => fs.readFileSync(files[k], 'utf8');
const wr = (k, s) => { fs.writeFileSync(files[k], s); console.log('OK       ' + path.relative(root, files[k])); };
const skip = (k) => console.log('SKIP     ' + path.relative(root, files[k]));

/* 1. Color.kt: a lerp helper. */
{
  const s = rd('color');
  if (s.includes('fun blend(')) skip('color');
  else {
    let n = s;
    const a = '    fun pick(dark: Boolean, index: Int): CanvasTone {';
    if (!n.includes(a)) throw new Error('missing anchor: CanvasPresets.pick');
    n = n.replace(a, '    // accent-save: pull one colour towards another, so labels can carry a hint of the accent.\n    fun blend(a: Color, b: Color, t: Float): Color = androidx.compose.ui.graphics.lerp(a, b, t)\n\n' + a);
    wr('color', n);
  }
}

/* 2. UiPrefs: the saved colours, encoded "hue:tone;hue:tone". */
{
  const s = rd('prefs');
  if (s.includes('// accent-save:')) skip('prefs');
  else {
    let n = s;
    n = n.replace('    var canvasLight by mutableIntStateOf(0)',
      '    var canvasLight by mutableIntStateOf(0)\n    // accent-save: hues the user kept, so a good one is one tap away.\n    var accentSaved by mutableStateOf("")');
    if (!n.includes('accentSaved')) throw new Error('missing anchor: canvasLight');
    wr('prefs', n);
  }
}

/* 3. SettingsRepository. */
{
  const s = rd('repo');
  if (s.includes('// accent-save:')) skip('repo');
  else {
    let n = s;
    n = n.replace('    val canvasLight: Int = 0,',
      '    val canvasLight: Int = 0,\n    // accent-save: a compact "hue:tone;…" list.\n    val accentSaved: String = "",');
    if (!n.includes('val accentSaved')) throw new Error('missing anchor: canvasLight field');
    n = n.replace('        val canvasLight = intPreferencesKey("canvas_light")',
      '        val canvasLight = intPreferencesKey("canvas_light")\n        val accentSaved = stringPreferencesKey("accent_saved")');
    n = n.replace('        canvasLight = this[K.canvasLight] ?: 0,',
      '        canvasLight = this[K.canvasLight] ?: 0,\n        accentSaved = this[K.accentSaved] ?: "",');
    n = n.replace('            UiPrefs.canvasLight = it.canvasLight',
      '            UiPrefs.canvasLight = it.canvasLight\n            UiPrefs.accentSaved = it.accentSaved');
    n = n.replace('    suspend fun setCanvas(dark: Boolean, v: Int) = context.store.edit { if (dark) it[K.canvasDark] = v else it[K.canvasLight] = v }',
      '    suspend fun setCanvas(dark: Boolean, v: Int) = context.store.edit { if (dark) it[K.canvasDark] = v else it[K.canvasLight] = v }\n    suspend fun setAccentSaved(v: String) = context.store.edit { it[K.accentSaved] = v }');
    if (!n.includes('setAccentSaved')) throw new Error('missing anchor: setCanvas');
    wr('repo', n);
  }
}

/* 4. SettingsViewModel. */
{
  const s = rd('vm');
  if (s.includes('// accent-save:')) skip('vm');
  else {
    let n = s;
    n = n.replace('    fun setCanvas(dark: Boolean, v: Int) = viewModelScope.launch { repo.setCanvas(dark, v) }',
      '    fun setCanvas(dark: Boolean, v: Int) = viewModelScope.launch { repo.setCanvas(dark, v) }\n    // accent-save: keep up to six picked hues.\n    fun setAccentSaved(v: String) = viewModelScope.launch { repo.setAccentSaved(v) }');
    if (!n.includes('setAccentSaved')) throw new Error('missing anchor: setCanvas vm');
    wr('vm', n);
  }
}

/* 5. Theme.kt: secondary text picks up a hint of the accent. */
{
  const s = rd('theme');
  if (s.includes('// accent-save:')) skip('theme');
  else {
    let n = s;
    const a = '        labelOnPrimary = onAccent,';
    if (!n.includes(a)) throw new Error('missing anchor: labelOnPrimary');
    n = n.replace(a, a + '\n        // accent-save: only a hint — the reading text keeps its contrast.\n        labelSecondary = io.github.jackwener.dsh.core.designsystem.CanvasPresets.blend(base.labelSecondary, accentMain, 0.10f),\n        labelTertiary = io.github.jackwener.dsh.core.designsystem.CanvasPresets.blend(base.labelTertiary, accentMain, 0.07f),');
    wr('theme', n);
  }
}

/* 6. SettingsScreen: the save row and the saved swatches. */
{
  const s = rd('screen');
  if (s.includes('// accent-save:')) skip('screen');
  else {
    let n = s;
    // the doubled spacer from the canvas block
    n = n.replace('        Spacer(Modifier.height(14.dp))\n        Spacer(Modifier.height(14.dp))\n        // canvas:', '        Spacer(Modifier.height(14.dp))\n        // canvas:');
    // params
    n = n.replace('    canvas: Int,\n    onPreset: (Int) -> Unit,',
      '    canvas: Int,\n    savedAccents: String,\n    onPreset: (Int) -> Unit,');
    n = n.replace('    onCanvas: (Int) -> Unit,\n    onClose: () -> Unit,\n) {',
      '    onCanvas: (Int) -> Unit,\n    onSaveAccent: (String) -> Unit,\n    onClose: () -> Unit,\n) {');
    if (!n.includes('onSaveAccent')) throw new Error('missing anchor: AccentPage params');
    // call site
    n = n.replace('{ vm.setCanvas(darkNow, it) }) { accentPage = false }',
      '{ vm.setCanvas(darkNow, it) }) { accentPage = false }');
    n = n.replace('if (accentPage) AccentPage(s.accent, s.accentHue, s.accentTone, if (darkNow) s.canvasDark else s.canvasLight,',
      'if (accentPage) AccentPage(s.accent, s.accentHue, s.accentTone, if (darkNow) s.canvasDark else s.canvasLight, s.accentSaved,');
    n = n.replace('{ vm.setCanvas(darkNow, it) }) { accentPage = false }', '{ vm.setCanvas(darkNow, it) }, { vm.setAccentSaved(it) }) { accentPage = false }');
    // the saved section, after the preset row
    const tail = '                    .clickable { onPreset(i) },\n                )\n            }\n        }\n    }\n}';
    if (!n.includes(tail)) throw new Error('missing anchor: preset row tail');
    const added = [
      '                    .clickable { onPreset(i) },',
      '                )',
      '            }',
      '        }',
      '        Spacer(Modifier.height(14.dp))',
      '        // accent-save: keep the hue you just tuned, then reuse it with one tap.',
      '        val savedList = remember(savedAccents) {',
      '            savedAccents.split(";").filter { it.isNotBlank() }.mapNotNull {',
      '                val p = it.split(":")',
      '                val h = p.getOrNull(0)?.toIntOrNull() ?: return@mapNotNull null',
      '                h to (p.getOrNull(1)?.toIntOrNull() ?: 1)',
      '            }',
      '        }',
      '        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {',
      '            Text(stringResource(R.string.accent_saved), style = DshType.s14m, color = c.labelPrimary)',
      '            DButton(stringResource(R.string.accent_save), {',
      '                val entry = hueDraft.toInt().toString() + ":" + tone',
      '                val merged = (savedList.filter { it.first.toString() + ":" + it.second != entry }.take(5) + (hueDraft.toInt() to tone))',
      '                onSaveAccent(merged.joinToString(";") { it.first.toString() + ":" + it.second })',
      '            }, variant = BtnVariant.Outline, size = BtnSize.Sm)',
      '        }',
      '        if (savedList.isNotEmpty()) {',
      '            Spacer(Modifier.height(8.dp))',
      '            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {',
      '                savedList.forEach { (h, t) ->',
      '                    val col = io.github.jackwener.dsh.core.designsystem.AccentPresets.fromHue(h, t)',
      '                    val picked = hue == h && tone == t',
      '                    Box(',
      '                        Modifier.size(28.dp).clip(CircleShape).background(col)',
      '                            .then(if (picked) Modifier.border(2.dp, c.labelPrimary, CircleShape) else Modifier)',
      '                            .clickable { onHue(h); onTone(t) },',
      '                    )',
      '                }',
      '            }',
      '        }',
      '    }',
      '}',
    ].join('\n');
    n = n.replace(tail, added);
    wr('screen', n);
  }
}

/* 7. Strings. */
for (const lang of ['values', 'values-en']) {
  const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
  let x = fs.readFileSync(sf, 'utf8');
  if (x.includes('name="accent_save"')) { console.log('SKIP     ' + path.relative(root, sf)); continue; }
  const zh = lang === 'values';
  const add = [
    '    <string name="accent_save">' + (zh ? '保存当前色' : 'Save this colour') + '</string>',
    '    <string name="accent_saved">' + (zh ? '我的颜色' : 'My colours') + '</string>',
    '',
  ].join('\n');
  x = x.replace('</resources>', add + '</resources>');
  fs.writeFileSync(sf, x);
  console.log('OK       ' + path.relative(root, sf));
}
