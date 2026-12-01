/* patch_fix115: the accent reaches the controls — switches, primary buttons, links.
 * accent-family: one hue, and the whole interactive family follows it.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const f = root + '/app/src/main/java/io/github/jackwener/dsh/core/designsystem/Theme.kt';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('// accent-family:')) {
  console.log('SKIP     ' + path.relative(root, f));
  process.exit(0);
}
if (!s.includes('import androidx.compose.ui.graphics.luminance'))
  s = s.replace('import androidx.compose.ui.graphics.Color', 'import androidx.compose.ui.graphics.Color\nimport androidx.compose.ui.graphics.luminance');
const old = [
  '    val colors = if (accentIndex == 0 && accentHue < 0) base else base.copy(',
  '        business = accentMain,',
  '        businessTertiary = accentMain.copy(alpha = if (dark) 0.22f else 0.16f),',
  '    )',
].join('\n');
if (!s.includes(old)) throw new Error('missing anchor: accent colours');
const nw = [
  '    // accent-family: switches, the primary button and links ride the same accent.',
  '    val onAccent = if (accentMain.luminance() > 0.55f) androidx.compose.ui.graphics.Color(0xFF111111)',
  '        else androidx.compose.ui.graphics.Color.White',
  '    val colors = if (accentIndex == 0 && accentHue < 0) base else base.copy(',
  '        business = accentMain,',
  '        businessTertiary = accentMain.copy(alpha = if (dark) 0.22f else 0.16f),',
  '        brandPrimary = accentMain,',
  '        info = accentMain,',
  '        link = accentMain,',
  '        labelOnPrimary = onAccent,',
  '    )',
].join('\n');
s = s.replace(old, nw);
fs.writeFileSync(f, s);
console.log('OK       ' + path.relative(root, f));
