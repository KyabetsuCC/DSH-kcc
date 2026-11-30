/* patch_fix105: a readable section title, and the accent colour the user picks.
 * card-title-bright: the in-card group titles were too quiet to read, so they gain one step of
 * size, weight and contrast — still subordinate to a row title, but no longer a whisper.
 * accent-presets: eight accent presets (plus the shipped blue) drive business/businessTertiary,
 * so buttons, switches, sliders and selection colours all follow one choice.
 * Idempotent: marker comments.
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

// ---- 1. the title -----------------------------------------------------------------------------
edit(D + '/core/designsystem/Primitives.kt', 'card-title-bright', (src) => {
  const a = '        style = DshType.xxs12,\n' +
    '        color = Dsh.colors.labelTertiary,\n';
  if (!need(src, a, 'title style')) return null;
  return src.replace(a,
    '        // card-title-bright: one step up in size, weight and contrast — a group title has to be\n' +
    '        // readable against a picture, not just quieter than a row title.\n' +
    '        style = DshType.xs13.copy(fontWeight = androidx.compose.ui.text.font.FontWeight(600)),\n' +
    '        color = Dsh.colors.labelSecondary,\n');
});

// ---- 2. the palette ---------------------------------------------------------------------------
edit(D + '/core/designsystem/Color.kt', 'accent-presets', (src) => {
  const at = src.indexOf('data class DshColors');
  if (at < 0) { console.log('  missing anchor: DshColors'); return null; }
  const ins =
    '/** accent-presets: the one colour the user owns. Index 0 is the shipped blue. */\n' +
    'object AccentPresets {\n' +
    '    val all: List<Color> = listOf(\n' +
    '        Color(0xFF4176E6),\n' +
    '        Color(0xFF22C55E),\n' +
    '        Color(0xFF14B8A6),\n' +
    '        Color(0xFF8B5CF6),\n' +
    '        Color(0xFFEC4899),\n' +
    '        Color(0xFFF97316),\n' +
    '        Color(0xFFEF4444),\n' +
    '        Color(0xFFEAB308),\n' +
    '    )\n\n' +
    '    fun of(index: Int): Color = all.getOrElse(index) { all[0] }\n' +
    '}\n\n';
  return src.slice(0, at) + ins + src.slice(at);
});

// ---- 3. wire the accent into the theme --------------------------------------------------------
edit(D + '/core/designsystem/Theme.kt', 'accent-presets', (src) => {
  const a = '    val colors = if (dark) DarkDsh else LightDsh\n';
  if (!need(src, a, 'colors')) return null;
  return src.replace(a,
    '    // accent-presets: one chosen colour drives the whole accent family.\n' +
    '    val base = if (dark) DarkDsh else LightDsh\n' +
    '    val accentIndex = io.github.jackwener.dsh.core.data.UiPrefs.accent\n' +
    '    val accentMain = io.github.jackwener.dsh.core.designsystem.AccentPresets.of(accentIndex)\n' +
    '    val colors = if (accentIndex == 0) base else base.copy(\n' +
    '        business = accentMain,\n' +
    '        businessTertiary = accentMain.copy(alpha = if (dark) 0.22f else 0.16f),\n' +
    '    )\n');
});

// ---- 4. the setting ---------------------------------------------------------------------------
edit(D + '/core/data/UiPrefs.kt', 'accent-presets', (src) => {
  const a = '    var bgDim by mutableIntStateOf(35)\n';
  if (!need(src, a, 'bgDim')) return null;
  return src.replace(a, a +
    '    /** accent-presets: index into AccentPresets; 0 is the shipped blue. */\n' +
    '    var accent by mutableIntStateOf(0)\n');
});

edit(D + '/core/data/SettingsRepository.kt', 'accent_color', (src) => {
  const a = '    val bgDim: Int = 35,\n';
  if (!need(src, a, 'bgDim field')) return null;
  let s = src.replace(a, a + '    val accent: Int = 0,\n');
  const k = '        val bgDim = intPreferencesKey("bg_dim")\n';
  if (!need(s, k, 'bgDim key')) return null;
  s = s.replace(k, k + '        val accent = intPreferencesKey("accent_color")\n');
  const t = '        bgDim = this[K.bgDim] ?: 35,\n';
  if (!need(s, t, 'bgDim read')) return null;
  s = s.replace(t, t + '        accent = this[K.accent] ?: 0,\n');
  const o = '            UiPrefs.bgDim = it.bgDim\n';
  if (!need(s, o, 'bgDim mirror')) return null;
  s = s.replace(o, o + '            UiPrefs.accent = it.accent\n');
  const f = '    suspend fun setBgDim(v: Int) = context.store.edit { it[K.bgDim] = v }\n';
  if (!need(s, f, 'setBgDim')) return null;
  s = s.replace(f, f + '    suspend fun setAccent(v: Int) = context.store.edit { it[K.accent] = v }\n');
  return s;
});

edit(D + '/feature/settings/SettingsViewModel.kt', 'setAccent', (src) => {
  const a = '    fun setBgDim(v: Int) = viewModelScope.launch { repo.setBgDim(v) }\n';
  if (!need(src, a, 'setBgDim')) return null;
  return src.replace(a, a + '    fun setAccent(v: Int) = viewModelScope.launch { repo.setAccent(v) }\n');
});

// ---- 5. the swatches --------------------------------------------------------------------------
edit(D + '/feature/settings/SettingsScreen.kt', 'accent-presets', (src) => {
  const a = '        SettingsCardTitle(stringResource(R.string.set_ui_group))\n';
  if (!need(src, a, 'ui group title')) return null;
  const ins =
    '        // accent-presets: presets first — one tap changes every accent in the app.\n' +
    '        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {\n' +
    '            Text(stringResource(R.string.set_accent), style = DshType.s14m, color = Dsh.colors.labelPrimary)\n' +
    '            Spacer(Modifier.height(8.dp))\n' +
    '            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {\n' +
    '                io.github.jackwener.dsh.core.designsystem.AccentPresets.all.forEachIndexed { i, col ->\n' +
    '                    val picked = s.accent == i\n' +
    '                    Box(\n' +
    '                        Modifier.size(30.dp).clip(CircleShape).background(col)\n' +
    '                            .then(if (picked) Modifier.border(2.dp, Dsh.colors.labelPrimary, CircleShape) else Modifier)\n' +
    '                            .clickable { vm.setAccent(i) },\n' +
    '                    )\n' +
    '                }\n' +
    '            }\n' +
    '        }\n';
  let out = src.replace(a, a + ins);
  if (!out.includes('import androidx.compose.foundation.border')) {
    out = out.replace('import androidx.compose.foundation.background\n', 'import androidx.compose.foundation.background\nimport androidx.compose.foundation.border\n');
  }
  return out;
});

// ---- 6. strings -------------------------------------------------------------------------------
const addStrings = (file, pairs) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes('name="set_accent"')) { console.log('SKIP     ' + path.relative(root, file)); return; }
  let add = '';
  pairs.forEach(([k, v]) => { add += '    <string name="' + k + '">' + v + '</string>\n'; });
  const at = s.lastIndexOf('</resources>');
  if (at < 0) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  fs.writeFileSync(file, s.slice(0, at) + add + s.slice(at));
  console.log('OK       ' + path.relative(root, file));
};
addStrings(root + '/app/src/main/res/values/strings.xml', [['set_accent', '主题色']]);
addStrings(root + '/app/src/main/res/values-en/strings.xml', [['set_accent', 'Accent colour']]);
