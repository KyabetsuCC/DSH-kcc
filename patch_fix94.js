/* patch_fix94: real contrast — a grouped page background plus a deeper card shadow.
 * paper-contrast: in light mode bgBase/bgLayer1/bgLayer2 were all #FFFFFF, so a settings card was
 * white on white and only its 0.5 dp border told it apart from the page: that flatness is what read
 * as "unfinished". Pages get bgGrouped (#F2F2F7 light / #101012 dark) while the card stays white /
 * #2C2C2E, which is how a grouped iOS list separates.
 * Idempotent: every edit checks for its marker first and returns null (SKIP) when it is there.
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

const need = (src, s, what) => {
  if (!src.includes(s)) { console.log('  missing anchor: ' + what); return false; }
  return true;
};

// ---- 1. one new surface token, kept next to bgBase so the palette still reads top-down.
edit(D + '/core/designsystem/Color.kt', 'bgGrouped: Color', (src) => {
  let s = src;
  const field = '    val bgBase: Color,\n';
  if (!need(s, field, 'bgBase field')) return null;
  s = s.replace(field, field + '    /** paper-contrast: the page under a grouped card list. */\n    val bgGrouped: Color,\n');

  const light = '    bgBase = Color(0xFFFFFFFF), bgLayer1 = Color(0xFFFFFFFF), bgLayer2 = Color(0xFFFFFFFF), bgLayer3 = Color(0xFFFFFFFF),\n';
  if (!need(s, light, 'light surfaces')) return null;
  s = s.replace(light, light + '    bgGrouped = Color(0xFFF2F2F7),\n');

  const dark = '    bgBase = Color(0xFF151517), bgLayer1 = Color(0xFF232324), bgLayer2 = Color(0xFF2C2C2E), bgLayer3 = Color(0xFF353638),\n';
  if (!need(s, dark, 'dark surfaces')) return null;
  s = s.replace(dark, dark + '    bgGrouped = Color(0xFF101012),\n');

  return s;
});

// ---- 2. settings pages sit on that surface.
edit(D + '/feature/settings/SettingsScreen.kt', 'c.bgGrouped', (src) => {
  let s = src;
  const a = 'Column(Modifier.fillMaxSize().background(c.bgBase).statusBarsPadding().imePadding()) {\n';
  if (!need(s, a, 'settings root')) return null;
  s = s.replace(a, 'Column(Modifier.fillMaxSize().background(c.bgGrouped).statusBarsPadding().imePadding()) {\n');

  const b = 'Column(Modifier.fillMaxSize().background(c.bgBase).statusBarsPadding().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),\n';
  if (!need(s, b, 'section root')) return null;
  s = s.replace(b, 'Column(Modifier.fillMaxSize().background(c.bgGrouped).statusBarsPadding().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),\n');
  return s;
});

// ---- 3. the card shadow was far too shy to see at 2 dp / 0x12.
edit(D + '/core/designsystem/Primitives.kt', 'shadow(6.dp, Radius.xl', (src) => {
  let s = src;
  const a = '            .shadow(2.dp, Radius.xl, clip = false, ambientColor = Color(0x12000000), spotColor = Color(0x18000000))\n';
  if (!need(s, a, 'card shadow')) return null;
  s = s.replace(a, '            .shadow(6.dp, Radius.xl, clip = false, ambientColor = Color(0x1A000000), spotColor = Color(0x26000000))\n');
  return s;
});
