/* patch_fix97: keep the picture fully visible, but stop the text from sitting on it.
 * bg-glass: the 0.1.44 mapping stays exactly as it was — page keeps (1 - opacity) of its own colour,
 * cards add 0.40 — and only the three surfaces that carry raw text on the chat page (bubbles, the
 * composer, code blocks) get a little more, so a photo behind them never fights the words.
 * Idempotent: the marker comment is written by the edit itself.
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

edit(D + '/core/designsystem/Theme.kt', 'bg-glass', (src) => {
  const a = '    val card = (page + 0.4f).coerceAtMost(1f)\n';
  if (!need(src, a, 'card line')) return null;
  const b = '            bgModule = c.bgModule.copy(alpha = card),\n';
  if (!need(src, b, 'bgModule line')) return null;
  let s = src.replace(a,
    '    val card = (page + 0.4f).coerceAtMost(1f)\n' +
    '    // bg-glass: surfaces with text on them sit a notch more opaque than cards, so a busy photo\n' +
    '    // behind the chat never competes with the words — everything else stays see-through.\n' +
    '    val glass = (page + 0.55f).coerceAtMost(1f)\n');
  s = s.replace(b, b +
    '            bubble = c.bubble.copy(alpha = glass),\n' +
    '            inputMajor = c.inputMajor.copy(alpha = glass),\n' +
    '            selector = c.selector.copy(alpha = glass),\n' +
    '            codeBlock = c.codeBlock.copy(alpha = glass),\n');
  return s;
});
