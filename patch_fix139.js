// patch_fix139 — live bubble border, shorter bubbles, and a picture dim that can go all the way.
const fs = require('fs');
const SVC = 'app/src/main/java/io/github/jackwener/dsh/service/FloatingBallService.kt';
const LOOK_APP = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/BallLook.kt';
const LOOK_ROOT = 'ball_look.kt';
const SET = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
const PRIM = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Primitives.kt';

function edit(file, already, fn) {
  let s;
  try { s = fs.readFileSync(file, 'utf8'); } catch (e) { return 'MISSING ' + file; }
  if (already(s)) return 'SKIP ' + file;
  const out = fn(s);
  if (out == null) return 'ANCHOR0 ' + file;
  fs.writeFileSync(file, out);
  return 'OK ' + file;
}
const problems = [];
function step(name, res) {
  if (res.startsWith('ANCHOR0')) problems.push(res);
  console.log(res.startsWith('OK') || res.startsWith('SKIP') ? res.padEnd(8) + ' ' + name : res + '  ' + name);
}

step('watch the ring and width', edit(SVC, s => s.includes('it.bubbleBorderHue, it.bubbleMaxWidth) }'), s => {
  const a = '            settings.settings.map { listOf(it.ballSize, it.ballAlpha, it.bubbleSize, it.bubbleAlpha) }\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '            // bubble-live: the ring colour and the bubble width repaint straight away.\n' +
    '            settings.settings.map { listOf(it.ballSize, it.ballAlpha, it.bubbleSize, it.bubbleAlpha, it.bubbleBorderHue, it.bubbleMaxWidth) }\n');
}));

step('shorter bubble floor', edit(SVC, s => s.includes('.coerceIn(80, 420)'), s => {
  const a = '.coerceIn(120, 420)';
  if (!s.includes(a)) return null;
  return s.replace(a, '.coerceIn(80, 420)');
}));

[LOOK_APP, LOOK_ROOT].forEach(f => step('look floor ' + f, edit(f, s => s.includes('s.bubbleMaxWidth, 80f, 360f'), s => {
  const a = 'LookRow(R.string.bubble_width_setting, s.bubbleMaxWidth, 120f, 360f, unit = "dp")';
  if (!s.includes(a)) return null;
  return s.replace(a, 'LookRow(R.string.bubble_width_setting, s.bubbleMaxWidth, 80f, 360f, unit = "dp")');
})));

step('dim to 100', edit(SET, s => s.includes('bg-dim-full'), s => {
  const a = '                valueRange = 0f..80f,\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '                // bg-dim-full: 100 % hides the picture completely.\n                valueRange = 0f..100f,\n');
}));

step('menu dimmed too', edit(PRIM, s => s.includes('val dim = io.github.jackwener.dsh.core.data.UiPrefs.bgDim'), s => {
  const a = '        .background(tint)\n}\n\n';
  if (!s.includes(a)) return null;
  const dim =
    '        .drawWithCache {\n' +
    '            val dim = io.github.jackwener.dsh.core.data.UiPrefs.bgDim / 100f\n' +
    '            val shade = if (c.isDark) Color.Black.copy(alpha = dim) else Color.White.copy(alpha = dim)\n' +
    '            onDrawBehind { drawRect(shade) }\n' +
    '        }.background(tint)\n}\n\n';
  return s.replace(a, dim);
}));


if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
