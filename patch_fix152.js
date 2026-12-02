// patch_fix152 — the bubble border colour dial is gone: the border keeps the three state colours
// and an idle bubble follows the accent. The dial kept snapping back to blue, so remove it.
const fs = require('fs');

let bad = 0;
let changed = 0;

function edit(label, file, already, fn) {
  if (!fs.existsSync(file)) { console.log('SKIP(missing) ' + label); return; }
  const s = fs.readFileSync(file, 'utf8');
  if (already(s)) { console.log('SKIP     ' + label); return; }
  const out = fn(s);
  if (out === null || out === s) { console.log('ANCHOR0  ' + label); bad++; return; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + label);
  changed++;
}

const D = 'app/src/main/java/io/github/jackwener/dsh/';
const SVC = D + 'service/FloatingBallService.kt';
const BALL = [ 'ball_look.kt', D + 'feature/settings/BallLook.kt' ];

const HUE_ROW =
  '                    BorderHueRow(s.bubbleBorderHue) { vm.setBubbleBorder(it, s.bubbleMaxWidth) }\n';

const CMT_IN =
  '                    // bubble-border: the capsule border colour and how long the capsule may get.\n';

const CMT_OUT =
  '                    // bubble-width: the dial is gone, only how long the capsule may get is left.\n';

BALL.forEach((f) => edit('bubble width only ' + f, f, s => s.includes('// bubble-width:'), s => {
  if (!s.includes(HUE_ROW)) return null;
  return s.replace(HUE_ROW, '').replace(CMT_IN, CMT_OUT);
}));

const HUE_IN =
  '        val hue = s.bubbleBorderHue\n' +
  '        if (hue >= 0) return android.graphics.Color.HSVToColor(floatArrayOf((hue % 360).toFloat(), if (s.bubbleAlpha < 0) 1f else 0.72f, 0.95f))\n' +
  '        return accentInk()\n';

const HUE_OUT =
  '        // border-fixed: the dial is gone; an idle bubble takes the accent colour.\n' +
  '        return accentInk()\n';

edit('bubble border drops the dial', SVC, s => s.includes('// border-fixed:'), s => {
  if (!s.includes(HUE_IN)) return null;
  return s.replace(HUE_IN, HUE_OUT);
});

console.log('patch_fix152: ' + (bad === 0 ? 'all done' : bad + ' anchor misses') + ', ' + changed + ' changed');
if (bad > 0) process.exitCode = 1;
