/* patch_fix120: the canvas (background texture) gets the same freedom as the accent colour —
   a hue and a lightness slider build the six surfaces instead of four fixed presets. */
const fs = require('fs');

function edit(file, marker, fn) {
  if (!fs.existsSync(file)) { console.log('MISSING  ' + file); return false; }
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(marker)) { console.log('SKIP     ' + file); return true; }
  const n = fn(s);
  if (n === null || n === undefined) { console.log('ANCHOR0  ' + file); return false; }
  if (n === s) { console.log('NOCHANGE ' + file); return false; }
  fs.writeFileSync(file, n);
  console.log('OK       ' + file);
  return true;
}

const root = 'app/src/main/java/io/github/jackwener/dsh/';
let problems = 0;

// colour maths
if (!edit(root + 'core/designsystem/Color.kt', 'fun customCanvas(', s => {
  const anchor = '    fun pick(dark: Boolean, index: Int): CanvasTone {';
  if (!s.includes(anchor)) { console.log('ANCHOR0 pick'); return null; }
  return s.replace(anchor, `    // canvas-custom: hue + level build the six surfaces, so a texture is not limited to four presets.
    fun customCanvas(dark: Boolean, hue: Int, level: Int): CanvasTone {
        val h = hue.toFloat().mod(360f)
        val l = level.coerceIn(0, 100) / 100f
        fun tone(sat: Float, value: Float): Color = Color.hsv(h, sat, value.coerceIn(0.01f, 1f))
        return if (dark) {
            val v = 0.02f + l * 0.16f
            CanvasTone(tone(0.20f, v), tone(0.22f, v * 0.70f), tone(0.18f, v * 1.45f), tone(0.16f, v * 1.85f), tone(0.14f, v * 2.20f), tone(0.24f, v * 0.90f))
        } else {
            val v = 1f - l * 0.09f
            CanvasTone(tone(0.10f, v), tone(0.09f, v - 0.03f), tone(0.06f, v + 0.02f), tone(0.05f, v + 0.01f), tone(0.04f, v), tone(0.08f, v - 0.015f))
        }
    }

` + anchor);
})) problems += 1;

// prefs
if (!edit(root + 'core/data/UiPrefs.kt', '// canvas-custom:', s => {
  const anchor = '    var canvasLight by mutableIntStateOf(0)\n';
  if (!s.includes(anchor)) { console.log('ANCHOR0 uiprefs'); return null; }
  return s.replace(anchor, anchor + '    // canvas-custom: -1 keeps the preset swatches, otherwise hue/level drive the texture.\n    var canvasHue by mutableIntStateOf(-1)\n    var canvasLevel by mutableIntStateOf(40)\n');
})) problems += 1;

// repository
if (!edit(root + 'core/data/SettingsRepository.kt', 'K.canvasHue', s => {
  if (!s.includes('        val canvasDark = intPreferencesKey("canvas_dark")')) { console.log('ANCHOR0 key'); return null; }
  s = s.replace('        val canvasDark = intPreferencesKey("canvas_dark")', '        // canvas-custom: a free texture, when the four presets are not it.\n        val canvasHue = intPreferencesKey("canvas_hue")\n        val canvasLevel = intPreferencesKey("canvas_level")\n        val canvasDark = intPreferencesKey("canvas_dark")');
  if (!s.includes('    val canvasDark: Int = 0,')) { console.log('ANCHOR0 field'); return null; }
  s = s.replace('    val canvasDark: Int = 0,', '    val canvasHue: Int = -1,\n    val canvasLevel: Int = 40,\n    val canvasDark: Int = 0,');
  if (!s.includes('            UiPrefs.canvasDark = it.canvasDark')) { console.log('ANCHOR0 mirror'); return null; }
  s = s.replace('            UiPrefs.canvasDark = it.canvasDark', '            UiPrefs.canvasHue = it.canvasHue\n            UiPrefs.canvasLevel = it.canvasLevel\n            UiPrefs.canvasDark = it.canvasDark');
  if (!s.includes('        canvasDark = this[K.canvasDark] ?: 0,')) { console.log('ANCHOR0 read'); return null; }
  s = s.replace('        canvasDark = this[K.canvasDark] ?: 0,', '        canvasHue = this[K.canvasHue] ?: -1,\n        canvasLevel = this[K.canvasLevel] ?: 40,\n        canvasDark = this[K.canvasDark] ?: 0,');
  if (!s.includes('    suspend fun setCanvas(dark: Boolean, v: Int)')) { console.log('ANCHOR0 setter'); return null; }
  return s.replace('    suspend fun setCanvas(dark: Boolean, v: Int)', '    suspend fun setCanvasHue(v: Int) = context.store.edit { it[K.canvasHue] = v }\n    suspend fun setCanvasLevel(v: Int) = context.store.edit { it[K.canvasLevel] = v }\n    suspend fun setCanvas(dark: Boolean, v: Int)');
})) problems += 1;

// view model
if (!edit(root + 'feature/settings/SettingsViewModel.kt', '// canvas-custom:', s => {
  const anchor = '    fun setCanvas(';
  if (!s.includes(anchor)) { console.log('ANCHOR0 vm'); return null; }
  const i = s.indexOf(anchor);
  const line = s.slice(i, s.indexOf('\n', i) + 1);
  return s.replace(line, '    // canvas-custom: sliders for a texture of your own.\n    fun setCanvasHue(v: Int) = viewModelScope.launch { repo.setCanvasHue(v) }\n    fun setCanvasLevel(v: Int) = viewModelScope.launch { repo.setCanvasLevel(v) }\n' + line);
})) problems += 1;

// theme
if (!edit(root + 'core/designsystem/Theme.kt', 'CanvasPresets.customCanvas(', s => {
  const a = '    val canv = io.github.jackwener.dsh.core.designsystem.CanvasPresets.pick(dark, if (dark) io.github.jackwener.dsh.core.data.UiPrefs.canvasDark else io.github.jackwener.dsh.core.data.UiPrefs.canvasLight)';
  if (!s.includes(a)) { console.log('ANCHOR0 theme'); return null; }
  return s.replace(a, '    val canvasHue = io.github.jackwener.dsh.core.data.UiPrefs.canvasHue\n    val canv = if (canvasHue >= 0)\n        io.github.jackwener.dsh.core.designsystem.CanvasPresets.customCanvas(dark, canvasHue, io.github.jackwener.dsh.core.data.UiPrefs.canvasLevel)\n    else\n        io.github.jackwener.dsh.core.designsystem.CanvasPresets.pick(dark, if (dark) io.github.jackwener.dsh.core.data.UiPrefs.canvasDark else io.github.jackwener.dsh.core.data.UiPrefs.canvasLight)');
})) problems += 1;

// the page: signature, call site, controls
if (!edit(root + 'feature/settings/SettingsScreen.kt', 'canvas_custom', s => {
  const sig = `private fun AccentPage(
    accent: Int,
    hue: Int,
    tone: Int,
    canvas: Int,`;
  if (!s.includes(sig)) { console.log('ANCHOR0 sig'); return null; }
  s = s.replace(sig, `private fun AccentPage(
    accent: Int,
    hue: Int,
    tone: Int,
    canvas: Int,
    canvasHue: Int,
    canvasLevel: Int,`);
  const sig2 = `    onCanvas: (Int) -> Unit,
    onSaveAccent: (String) -> Unit,`;
  if (!s.includes(sig2)) { console.log('ANCHOR0 sig2'); return null; }
  s = s.replace(sig2, `    onCanvas: (Int) -> Unit,
    onCanvasHue: (Int) -> Unit,
    onCanvasLevel: (Int) -> Unit,
    onSaveAccent: (String) -> Unit,`);
  const call = 'if (darkNow) s.canvasDark else s.canvasLight, s.accentSaved, { vm.setAccent(it) }, { vm.setAccentHue(it) }, { vm.setAccentTone(it) }, { vm.setCanvas(darkNow, it) }, { vm.setAccentSaved(it) }) { accentPage = false }';
  if (!s.includes(call)) { console.log('ANCHOR0 call'); return null; }
  s = s.replace(call, 'if (darkNow) s.canvasDark else s.canvasLight, s.canvasHue, s.canvasLevel, s.accentSaved, { vm.setAccent(it) }, { vm.setAccentHue(it) }, { vm.setAccentTone(it) }, { vm.setCanvas(darkNow, it) }, { vm.setCanvasHue(it) }, { vm.setCanvasLevel(it) }, { vm.setAccentSaved(it) }) { accentPage = false }');
  const row = `                )
            }
        }
        Spacer(Modifier.height(14.dp))
        Text(stringResource(R.string.accent_preset), style = DshType.s14m, color = c.labelPrimary)`;
  if (!s.includes(row)) { console.log('ANCHOR0 ui'); return null; }
  return s.replace(row, `                )
            }
        }
        // canvas-custom: hue + lightness instead of four fixed textures.
        Row(Modifier.fillMaxWidth().padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(stringResource(R.string.canvas_custom), Modifier.weight(1f), style = DshType.s14, color = c.labelSecondary)
            if (canvasHue >= 0) DButton(stringResource(R.string.canvas_reset), { onCanvasHue(-1) }, variant = BtnVariant.Outline, size = BtnSize.Sm)
            else DButton(stringResource(R.string.canvas_custom), { onCanvasHue(220) }, variant = BtnVariant.Outline, size = BtnSize.Sm)
        }
        if (canvasHue >= 0) {
            var canvasHueDraft by remember(canvasHue) { mutableFloatStateOf(canvasHue.toFloat()) }
            var canvasLevelDraft by remember(canvasLevel) { mutableFloatStateOf(canvasLevel.toFloat()) }
            Box(Modifier.fillMaxWidth().height(40.dp), contentAlignment = Alignment.Center) {
                Box(
                    Modifier.fillMaxWidth().height(12.dp).clip(androidx.compose.foundation.shape.RoundedCornerShape(50)).background(
                        androidx.compose.ui.graphics.Brush.horizontalGradient((0..12).map { androidx.compose.ui.graphics.Color.hsv((it * 30f).mod(360f), 0.86f, 0.95f) }),
                    ),
                )
                androidx.compose.material3.Slider(
                    value = canvasHueDraft,
                    onValueChange = { canvasHueDraft = it },
                    onValueChangeFinished = { onCanvasHue(canvasHueDraft.toInt()) },
                    valueRange = 0f..360f,
                    colors = androidx.compose.material3.SliderDefaults.colors(
                        thumbColor = androidx.compose.ui.graphics.Color.White,
                        activeTrackColor = androidx.compose.ui.graphics.Color.Transparent,
                        inactiveTrackColor = androidx.compose.ui.graphics.Color.Transparent,
                        activeTickColor = androidx.compose.ui.graphics.Color.Transparent,
                        inactiveTickColor = androidx.compose.ui.graphics.Color.Transparent,
                    ),
                )
            }
            Row(Modifier.fillMaxWidth().padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(stringResource(R.string.canvas_level), Modifier.width(64.dp), style = DshType.xs13, color = c.labelTertiary)
                androidx.compose.material3.Slider(
                    value = canvasLevelDraft,
                    onValueChange = { canvasLevelDraft = it },
                    onValueChangeFinished = { onCanvasLevel(canvasLevelDraft.toInt()) },
                    valueRange = 0f..100f,
                    modifier = Modifier.weight(1f),
                )
            }
        }
        Spacer(Modifier.height(14.dp))
        Text(stringResource(R.string.accent_preset), style = DshType.s14m, color = c.labelPrimary)`);
})) problems += 1;

// strings
const strings = { canvas_custom: ['自定义画布', 'Custom canvas'], canvas_reset: ['回到预设', 'Back to presets'], canvas_level: ['明暗', 'Lightness'] };
for (const [key, [zh, en]] of Object.entries(strings)) {
  const f = key === 'canvas_custom' || key === 'canvas_reset' || key === 'canvas_level' ? null : null;
  void f;
}
function addStrings(file, index, tag) {
  if (!fs.existsSync(file)) { console.log('MISSING  ' + file); return false; }
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes('name="canvas_custom"')) { console.log('SKIP     ' + file); return true; }
  const out = s.replace('</resources>', Object.entries(strings).map(([k, v]) => `    <string name="${k}">${v[index]}</string>`).join('\n') + '\n</resources>');
  if (out === s) { console.log('ANCHOR0 strings ' + tag); return false; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + file);
  return true;
}
if (!addStrings('app/src/main/res/values/strings.xml', 0, 'zh')) problems += 1;
if (!addStrings('app/src/main/res/values-en/strings.xml', 1, 'en')) problems += 1;

if (problems > 0) { console.log('patch_fix120: ' + problems + ' problem(s)'); process.exit(1); }
console.log('patch_fix120: done');
