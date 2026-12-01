/* patch_fix114: the hue slider gets a rainbow track — a plain accent-coloured bar told you nothing.
 * accent-rainbow: spectrum under a transparent Slider, so dragging still feels native.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const f = root + '/app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('// accent-rainbow:')) {
  console.log('SKIP     ' + path.relative(root, f));
  process.exit(0);
}
const old = [
  '        androidx.compose.material3.Slider(',
  '            value = hueDraft,',
  '            onValueChange = { hueDraft = it },',
  '            onValueChangeFinished = { onHue(hueDraft.toInt()) },',
  '            valueRange = 0f..360f,',
  '        )',
].join('\n');
if (!s.includes(old)) throw new Error('missing anchor: hue slider');
const rainbow = [
  '        // accent-rainbow: the track is the spectrum; only the thumb moves.',
  '        val spectrum = remember {',
  '            (0..12).map { androidx.compose.ui.graphics.Color.hsv((it * 30f).mod(360f), 0.86f, 0.95f) }',
  '        }',
  '        Box(Modifier.fillMaxWidth().height(40.dp), contentAlignment = Alignment.Center) {',
  '            Box(',
  '                Modifier.fillMaxWidth().height(12.dp)',
  '                    .clip(androidx.compose.foundation.shape.RoundedCornerShape(50))',
  '                    .background(androidx.compose.ui.graphics.Brush.horizontalGradient(spectrum)),',
  '            )',
  '            androidx.compose.material3.Slider(',
  '                value = hueDraft,',
  '                onValueChange = { hueDraft = it },',
  '                onValueChangeFinished = { onHue(hueDraft.toInt()) },',
  '                valueRange = 0f..360f,',
  '                colors = androidx.compose.material3.SliderDefaults.colors(',
  '                    thumbColor = androidx.compose.ui.graphics.Color.White,',
  '                    activeTrackColor = androidx.compose.ui.graphics.Color.Transparent,',
  '                    inactiveTrackColor = androidx.compose.ui.graphics.Color.Transparent,',
  '                    activeTickColor = androidx.compose.ui.graphics.Color.Transparent,',
  '                    inactiveTickColor = androidx.compose.ui.graphics.Color.Transparent,',
  '                ),',
  '            )',
  '        }',
].join('\n');
s = s.replace(old, rainbow);
fs.writeFileSync(f, s);
console.log('OK       ' + path.relative(root, f));
