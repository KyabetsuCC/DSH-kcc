/* patch_fix116: 画布质感 — four surfaces per mode (曜黑/纯黑/暖炭/深靛 · 画眉白/暖纸/宣纸/冷瓷).
 * canvas: the accent stays; the canvas only moves the surfaces under it.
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

/* 1. Color.kt: the eight canvases. */
{
  const s = rd('color');
  if (s.includes('// canvas:')) skip('color');
  else {
    let n = s;
    const anchor = 'data class DshColors(';
    if (!n.includes(anchor)) throw new Error('missing anchor: DshColors');
    const block = [
      '// canvas: four surfaces per mode; only the backgrounds move, every label keeps its role.',
      'data class CanvasTone(',
      '    val base: Color,',
      '    val grouped: Color,',
      '    val layer1: Color,',
      '    val layer2: Color,',
      '    val layer3: Color,',
      '    val sidebar: Color,',
      ')',
      '',
      'object CanvasPresets {',
      '    val dark: List<CanvasTone> = listOf(',
      '        CanvasTone(Color(0xFF0B0B0D), Color(0xFF070708), Color(0xFF141416), Color(0xFF1B1B1E), Color(0xFF242427), Color(0xFF101012)),',
      '        CanvasTone(Color(0xFF000000), Color(0xFF000000), Color(0xFF0A0A0A), Color(0xFF121212), Color(0xFF1A1A1A), Color(0xFF050505)),',
      '        CanvasTone(Color(0xFF16130F), Color(0xFF0F0D0A), Color(0xFF1E1A16), Color(0xFF262119), Color(0xFF302A20), Color(0xFF171310)),',
      '        CanvasTone(Color(0xFF0D1020), Color(0xFF090C18), Color(0xFF151A2E), Color(0xFF1C2238), Color(0xFF252D47), Color(0xFF101427)),',
      '    )',
      '    val light: List<CanvasTone> = listOf(',
      '        CanvasTone(Color(0xFFFFFFFF), Color(0xFFF2F2F7), Color(0xFFFFFFFF), Color(0xFFFFFFFF), Color(0xFFF4F4F7), Color(0xFFF7F7FA)),',
      '        CanvasTone(Color(0xFFFBF7F0), Color(0xFFF3EDE3), Color(0xFFFEFBF6), Color(0xFFFFFDF9), Color(0xFFF5EEE4), Color(0xFFF8F3EB)),',
      '        CanvasTone(Color(0xFFF7F4EC), Color(0xFFEFEADE), Color(0xFFFBF8F1), Color(0xFFFDFBF6), Color(0xFFF1EBDD), Color(0xFFF5F1E7)),',
      '        CanvasTone(Color(0xFFF7F9FB), Color(0xFFEDF1F5), Color(0xFFFBFCFD), Color(0xFFFFFFFF), Color(0xFFEEF2F7), Color(0xFFF3F6F9)),',
      '    )',
      '    fun of(dark: Boolean): List<CanvasTone> = if (dark) CanvasPresets.dark else CanvasPresets.light',
      '    fun pick(dark: Boolean, index: Int): CanvasTone {',
      '        val list = of(dark)',
      '        return list[index.coerceIn(0, list.lastIndex)]',
      '    }',
      '}',
      '',
      '',
    ].join('\n');
    n = n.replace(anchor, block + anchor);
    wr('color', n);
  }
}

/* 2. UiPrefs. */
{
  const s = rd('prefs');
  if (s.includes('// canvas:')) skip('prefs');
  else {
    let n = s;
    n = n.replace('    var accentTone by mutableIntStateOf(1)',
      '    var accentTone by mutableIntStateOf(1)\n    // canvas: the surface set per mode; 0 is the default (曜黑 / 画眉白).\n    var canvasDark by mutableIntStateOf(0)\n    var canvasLight by mutableIntStateOf(0)');
    if (!n.includes('canvasDark')) throw new Error('missing anchor: accentTone');
    wr('prefs', n);
  }
}

/* 3. SettingsRepository. */
{
  const s = rd('repo');
  if (s.includes('// canvas:')) skip('repo');
  else {
    let n = s;
    n = n.replace('    val accentTone: Int = 1,',
      '    val accentTone: Int = 1,\n    // canvas: which surface set each mode uses.\n    val canvasDark: Int = 0,\n    val canvasLight: Int = 0,');
    if (!n.includes('val canvasDark')) throw new Error('missing anchor: accentTone field');
    n = n.replace('        val accentTone = intPreferencesKey("accent_tone")',
      '        val accentTone = intPreferencesKey("accent_tone")\n        val canvasDark = intPreferencesKey("canvas_dark")\n        val canvasLight = intPreferencesKey("canvas_light")');
    n = n.replace('        accentTone = this[K.accentTone] ?: 1,',
      '        accentTone = this[K.accentTone] ?: 1,\n        canvasDark = this[K.canvasDark] ?: 0,\n        canvasLight = this[K.canvasLight] ?: 0,');
    n = n.replace('            UiPrefs.accentTone = it.accentTone',
      '            UiPrefs.accentTone = it.accentTone\n            UiPrefs.canvasDark = it.canvasDark\n            UiPrefs.canvasLight = it.canvasLight');
    n = n.replace('    suspend fun setAccentTone(v: Int) = context.store.edit { it[K.accentTone] = v }',
      '    suspend fun setAccentTone(v: Int) = context.store.edit { it[K.accentTone] = v }\n    suspend fun setCanvas(dark: Boolean, v: Int) = context.store.edit { if (dark) it[K.canvasDark] = v else it[K.canvasLight] = v }');
    if (!n.includes('setCanvas')) throw new Error('missing anchor: setAccentTone');
    wr('repo', n);
  }
}

/* 4. SettingsViewModel. */
{
  const s = rd('vm');
  if (s.includes('// canvas:')) skip('vm');
  else {
    let n = s;
    n = n.replace('    fun setAccentTone(v: Int) = viewModelScope.launch { repo.setAccentTone(v) }',
      '    fun setAccentTone(v: Int) = viewModelScope.launch { repo.setAccentTone(v) }\n    // canvas: the surface set of the mode on screen.\n    fun setCanvas(dark: Boolean, v: Int) = viewModelScope.launch { repo.setCanvas(dark, v) }');
    if (!n.includes('setCanvas')) throw new Error('missing anchor: setAccentTone vm');
    wr('vm', n);
  }
}

/* 5. Theme.kt: the canvas sits under the accent. */
{
  const s = rd('theme');
  if (s.includes('// canvas:')) skip('theme');
  else {
    let n = s;
    n = n.replace('    val base = if (dark) DarkDsh else LightDsh',
      '    // canvas: 曜黑/纯黑/暖炭/深靛 or 画眉白/暖纸/宣纸/冷瓷 — backgrounds only.\n    val canv = io.github.jackwener.dsh.core.designsystem.CanvasPresets.pick(dark, if (dark) io.github.jackwener.dsh.core.data.UiPrefs.canvasDark else io.github.jackwener.dsh.core.data.UiPrefs.canvasLight)\n    val base = (if (dark) DarkDsh else LightDsh).copy(\n        bgBase = canv.base, bgGrouped = canv.grouped, bgLayer1 = canv.layer1,\n        bgLayer2 = canv.layer2, bgLayer3 = canv.layer3, sidebar = canv.sidebar,\n    )');
    if (!n.includes('CanvasPresets.pick')) throw new Error('missing anchor: base colors');
    wr('theme', n);
  }
}

/* 6. SettingsScreen: the canvas row inside the accent page. */
{
  const s = rd('screen');
  if (s.includes('// canvas:')) skip('screen');
  else {
    let n = s;
    n = n.replace('    tone: Int,\n    onPreset: (Int) -> Unit,',
      '    tone: Int,\n    canvas: Int,\n    onPreset: (Int) -> Unit,');
    n = n.replace('    onTone: (Int) -> Unit,\n    onClose: () -> Unit,\n) {',
      '    onTone: (Int) -> Unit,\n    onCanvas: (Int) -> Unit,\n    onClose: () -> Unit,\n) {');
    if (!n.includes('onCanvas: (Int) -> Unit')) throw new Error('missing anchor: AccentPage params');
    n = n.replace('if (accentPage) AccentPage(s.accent, s.accentHue, s.accentTone, { vm.setAccent(it) }, { vm.setAccentHue(it) }, { vm.setAccentTone(it) }) { accentPage = false }',
      'val darkNow = Dsh.colors.isDark\n        if (accentPage) AccentPage(s.accent, s.accentHue, s.accentTone, if (darkNow) s.canvasDark else s.canvasLight, { vm.setAccent(it) }, { vm.setAccentHue(it) }, { vm.setAccentTone(it) }, { vm.setCanvas(darkNow, it) }) { accentPage = false }'
    );
    if (!n.includes('vm.setCanvas(darkNow, it)')) throw new Error('missing anchor: AccentPage call');

    const toneAnchor = '        Text(stringResource(R.string.accent_preset), style = DshType.s14m, color = c.labelPrimary)';
    if (!n.includes(toneAnchor)) throw new Error('missing anchor: accent_preset title');
    const block = [
      '        Spacer(Modifier.height(14.dp))',
      '        // canvas: four surfaces for the mode on screen; switch 深浅 to set the other four.',
      '        Text(stringResource(R.string.canvas_title), style = DshType.s14m, color = c.labelPrimary)',
      '        Spacer(Modifier.height(8.dp))',
      '        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {',
      '            io.github.jackwener.dsh.core.designsystem.CanvasPresets.of(c.isDark).forEachIndexed { i, cv ->',
      '                val picked = canvas == i',
      '                Box(',
      '                    Modifier.size(46.dp, 34.dp).clip(Radius.sm).background(cv.base)',
      '                        .then(if (picked) Modifier.border(2.dp, c.business, Radius.sm) else Modifier.border(0.5.dp, c.borderL2, Radius.sm))',
      '                        .clickable { onCanvas(i) },',
      '                )',
      '            }',
      '        }',
      '        Spacer(Modifier.height(14.dp))',
    ].join('\n');
    n = n.replace(toneAnchor, block + '\n' + toneAnchor);
    wr('screen', n);
  }
}

/* 7. Strings. */
for (const lang of ['values', 'values-en']) {
  const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
  let x = fs.readFileSync(sf, 'utf8');
  if (x.includes('name="canvas_title"')) { console.log('SKIP     ' + path.relative(root, sf)); continue; }
  const zh = lang === 'values';
  const add = [
    '    <string name="canvas_title">' + (zh ? '画布质感' : 'Canvas') + '</string>',
    '',
  ].join('\n');
  x = x.replace('</resources>', add + '</resources>');
  fs.writeFileSync(sf, x);
  console.log('OK       ' + path.relative(root, sf));
}
