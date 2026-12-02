// patch_fix151 — the bubble's border keeps its three state colours. A custom hue only dresses the
// idle bubble; working, done and failed stay blue, green and red instead of all taking the dial.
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

const BEFORE =
  '    private fun borderInk(status: CapsuleStatus?, s: io.github.jackwener.dsh.core.data.Settings): Int {\n' +
  '        val hue = s.bubbleBorderHue\n' +
  '        if (hue >= 0) return android.graphics.Color.HSVToColor(floatArrayOf((hue % 360).toFloat(), 0.72f, 0.95f))\n' +
  '        return when (status) {\n' +
  '            is CapsuleStatus.NeedsYou -> COLOR_NEEDS_YOU\n' +
  '            is CapsuleStatus.Working -> accentInk()\n' +
  '            is CapsuleStatus.Ended -> when (status.end) {\n' +
  '                CapsuleStatus.End.Done -> COLOR_DONE\n' +
  '                CapsuleStatus.End.Stopped -> COLOR_STOPPED\n' +
  '                CapsuleStatus.End.Failed -> COLOR_FAILED\n' +
  '            }\n' +
  '            null -> accentInk()\n' +
  '        }\n' +
  '    }\n';

const AFTER =
  '    private fun borderInk(status: CapsuleStatus?, s: io.github.jackwener.dsh.core.data.Settings): Int {\n' +
  '        // border-states: the three states keep the colours they always had, whatever the dial says.\n' +
  '        when (status) {\n' +
  '            is CapsuleStatus.Working -> return COLOR_WORKING\n' +
  '            is CapsuleStatus.NeedsYou -> return COLOR_NEEDS_YOU\n' +
  '            is CapsuleStatus.Ended -> return when (status.end) {\n' +
  '                CapsuleStatus.End.Done -> COLOR_DONE\n' +
  '                CapsuleStatus.End.Stopped -> COLOR_STOPPED\n' +
  '                CapsuleStatus.End.Failed -> COLOR_FAILED\n' +
  '            }\n' +
  '            else -> Unit\n' +
  '        }\n' +
  '        val hue = s.bubbleBorderHue\n' +
  '        if (hue >= 0) return android.graphics.Color.HSVToColor(floatArrayOf((hue % 360).toFloat(), if (s.bubbleAlpha < 0) 1f else 0.72f, 0.95f))\n' +
  '        return accentInk()\n' +
  '    }\n';

edit('bubble border keeps its state colours', SVC, s => s.includes('// border-states:'), s => {
  if (!s.includes(BEFORE)) return null;
  return s.replace(BEFORE, AFTER);
});

if (problemsBad()) {}
function problemsBad() {
  if (bad) { console.log('problems: ' + bad); process.exit(1); }
  console.log('done');
}
