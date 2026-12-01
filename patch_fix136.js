// patch_fix136 — two compile breaks from 130: a Flow has no .value, and settings.current() is suspend.
const fs = require('fs');
const VM = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/ConversationViewModel.kt';
const SVC = 'app/src/main/java/io/github/jackwener/dsh/service/FloatingBallService.kt';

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

step('resume without the flow', edit(VM, s => s.includes('// resume-last: open it straight away'), s => {
  const a = '            val known = store.conversations.value\n            if (known.any { it.id == last }) open(last)\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '            // resume-last: open it straight away; an unknown id simply shows nothing.\n            open(last)\n');
}));

step('cached look', edit(SVC, s => s.includes('private var look: Settings? = null'), s => {
  const a = '    private var border: ControlBorder? = null\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a + '    // bubble-border: placeCapsule/showCapsule cannot suspend, so the last applied settings ride along.\n    @Volatile private var look: io.github.jackwener.dsh.core.data.Settings? = null\n');
}));

step('cache on apply', edit(SVC, s => s.includes('look = s\n'), s => {
  const a = '    private fun applyLook(s: io.github.jackwener.dsh.core.data.Settings) {\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a + '        look = s\n');
}));

step('width cap uses the cache', edit(SVC, s => s.includes('dp((look?.bubbleMaxWidth ?: 160)'), s => {
  const a = '        c.maxWidth = minOf(dp(settings.current().bubbleMaxWidth.coerceIn(120, 420)), w - ball.width - dp(32)) // bubble-border:\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '        c.maxWidth = minOf(dp((look?.bubbleMaxWidth ?: 160).coerceIn(120, 420)), w - ball.width - dp(32)) // bubble-border:\n');
}));

step('border ink uses the cache', edit(SVC, s => s.includes('borderInk(status, look ?:'), s => {
  const a = '            (c.background as? GradientDrawable)?.setStroke(dp(1), borderInk(status, settings.current())) // bubble-border:\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '            (c.background as? GradientDrawable)?.setStroke(dp(1), borderInk(status, look ?: io.github.jackwener.dsh.core.data.Settings())) // bubble-border:\n');
}));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
