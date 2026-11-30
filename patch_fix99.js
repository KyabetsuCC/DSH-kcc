/* patch_fix99: the session drawer joins the picture too.
 * bg-drawer: the sidebar used to stay fully opaque, which made the drawer look like a different app.
 * It now sits at roughly half strength so the photo shows through faintly while the rows stay
 * readable — and a hair stronger on the active row so the selection still reads at a glance.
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

edit(D + '/core/designsystem/Theme.kt', 'bg-drawer', (src) => {
  const a = '            bgModule = c.bgModule.copy(alpha = card),\n';
  if (!need(src, a, 'bgModule line')) return null;
  const add =
    '            // bg-drawer: the drawer follows the picture instead of cutting it off.\n' +
    '            sidebar = c.sidebar.copy(alpha = (page + 0.42f).coerceAtMost(1f)),\n' +
    '            sidebarActive = c.sidebarActive.copy(alpha = (page + 0.55f).coerceAtMost(1f)),\n';
  return src.replace(a, a + add);
});
