/* patch_fix98: the picture should be the page, not something seen through a tinted plate.
 * bg-clear: the three derived alphas drop to a fraction of what they were — the page barely tints at
 * all, cards are a faint plate, and only the surfaces carrying raw text get a little more so words
 * stay readable. Slider semantics unchanged: 70% means the photo shows at 70%.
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

edit(D + '/core/designsystem/Theme.kt', 'bg-clear', (src) => {
  const a =
    '    val page = pageAlpha.coerceIn(0f, 1f)\n' +
    '    val card = (page + 0.4f).coerceAtMost(1f)\n';
  if (!need(src, a, 'page/card lines')) return null;
  const b = '    val glass = (page + 0.55f).coerceAtMost(1f)\n';
  if (!need(src, b, 'glass line')) return null;
  const rep =
    '    // bg-clear: a nearly clear page is the whole point of a background picture, so the tint is\n' +
    '    // a fraction of the surface: the page keeps under a tenth, cards a fifth, and only the\n' +
    '    // surfaces that carry raw text go a little further.\n' +
    '    val page = (1f - pageAlpha.coerceIn(0f, 1f)) * 0.30f\n' +
    '    val card = (page + 0.12f).coerceAtMost(1f)\n' +
    '    val glass = (page + 0.22f).coerceAtMost(1f)\n';
  let s = src.replace(a, rep);
  s = s.replace(b, '');
  return s;
});
