// patch_fix134 — follow-ups for patch_fix130: the service needs toArgb(), the width dial must read "dp"
// rather than %, and the accent-to-HSV line loses a leftover branch.
const fs = require('fs');
const D = 'app/src/main/java/io/github/jackwener/dsh/';
const SVC = D + 'service/FloatingBallService.kt';
let bad = 0, n = 0;

function edit(label, file, already, fn) {
  const s = fs.readFileSync(file, 'utf8');
  if (already(s)) { console.log('SKIP     ' + label); return; }
  const out = fn(s);
  if (out === null || out === s) { console.log('ANCHOR0  ' + label); bad++; return; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + label);
  n++;
}

edit('toArgb import', SVC, s => s.includes('import androidx.compose.ui.graphics.toArgb'), s => {
  const a = 'import android.graphics.BlurMaskFilter\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a + 'import androidx.compose.ui.graphics.toArgb\n');
});

edit('hsv sat', SVC, s => s.includes('HSVToColor(floatArrayOf((hue % 360).toFloat(), 0.72f, 0.95f))'), s => {
  const a = 'HSVToColor(floatArrayOf((hue % 360).toFloat(), if (s.bubbleAlpha < 0) 1f else 0.72f, 0.95f))';
  if (!s.includes(a)) return null;
  return s.replace(a, 'HSVToColor(floatArrayOf((hue % 360).toFloat(), 0.72f, 0.95f))');
});

// the width dial is in dp: LookRow learns a unit, and the width row asks for it.
for (const f of ['ball_look.kt', D + 'feature/settings/BallLook.kt']) {
  edit('lookrow unit ' + f, f, s => s.includes('unit: String = "%"'), s => {
    const a = 'private fun LookRow(title: Int, current: Int, from: Float, to: Float, onPick: (Int) -> Unit) {\n';
    if (!s.includes(a)) return null;
    let out = s.replace(a, 'private fun LookRow(title: Int, current: Int, from: Float, to: Float, unit: String = "%", onPick: (Int) -> Unit) {\n');
    const b = 'Text("${draft.roundToInt()}%", style = DshType.xs13, color = c.labelSecondary)';
    if (!out.includes(b)) return null;
    out = out.replace(b, 'Text("${draft.roundToInt()}$unit", style = DshType.xs13, color = c.labelSecondary)');
    const c = 'LookRow(R.string.bubble_width_setting, s.bubbleMaxWidth, 120f, 360f) { vm.setBubbleBorder(s.bubbleBorderHue, it) }';
    if (!out.includes(c)) return null;
    out = out.replace(c, 'LookRow(R.string.bubble_width_setting, s.bubbleMaxWidth, 120f, 360f, unit = "dp") { vm.setBubbleBorder(s.bubbleBorderHue, it) }');
    return out;
  });
}

if (bad) { console.log('problems: ' + bad); process.exit(1); }
console.log('patch_fix134 done (' + n + ' changed)');
