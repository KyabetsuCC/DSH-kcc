/* patch_fix100: the picture may be as clear as you like, but the words come first.
 * bg-legible: at full transparency the page tint fell to zero, so gray text sat straight on a bright
 * photo and disappeared. Every derived surface now keeps a floor — the page never goes fully clear,
 * cards and text-bearing surfaces stay a step above it at every slider position.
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

edit(D + '/core/designsystem/Theme.kt', 'bg-legible', (src) => {
  const a =
    '    val page = (1f - pageAlpha.coerceIn(0f, 1f)) * 0.30f\n' +
    '    val card = (page + 0.12f).coerceAtMost(1f)\n' +
    '    val glass = (page + 0.22f).coerceAtMost(1f)\n';
  if (!need(src, a, 'derived alphas')) return null;
  const rep =
    '    // bg-legible: a floor under every surface. Zero tint means gray-on-photo and unreadable text,\n' +
    '    // so the page never drops below a sixth and the two layers above it keep their own step.\n' +
    '    val page = (0.16f + (1f - pageAlpha.coerceIn(0f, 1f)) * 0.22f).coerceIn(0f, 1f)\n' +
    '    val card = (page + 0.16f).coerceAtMost(1f)\n' +
    '    val glass = (page + 0.26f).coerceAtMost(1f)\n';
  return src.replace(a, rep);
});
