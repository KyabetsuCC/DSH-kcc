/* patch_fix104: sections live inside their card, and the glass reaches the rest of the chrome.
 * card-headers: a preference group is titled inside the card, so the page reads as two blocks
 * instead of a stack of headings with gaps.
 * glass-more: the remaining surfaces (raised layer, menu fill, toast) follow the same tint, so the
 * home lists and popups stop looking solid next to a see-through chat.
 * Idempotent: marker comments.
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

// ---- 1. the primitive --------------------------------------------------------------------------
edit(D + '/core/designsystem/Primitives.kt', 'card-headers', (src) => {
  const a = '@Composable\nfun SettingsGroupTitle(text: String)';
  if (!need(src, a, 'SettingsGroupTitle')) return null;
  const ins =
    '/** card-headers: a group title inside its card, so a long preference page reads as a few blocks. */\n' +
    '@Composable\n' +
    'fun SettingsCardTitle(text: String) {\n' +
    '    Text(\n' +
    '        text,\n' +
    '        modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 2.dp),\n' +
    '        style = DshType.xxs12,\n' +
    '        color = Dsh.colors.labelTertiary,\n' +
    '    )\n' +
    '}\n\n';
  return src.replace(a, ins + a);
});

// ---- 2. the preference page --------------------------------------------------------------------
edit(D + '/feature/settings/SettingsScreen.kt', 'SettingsCardTitle(stringResource(', (src) => {
  const titles = ['set_display_group', 'chat_look_group', 'set_ui_group'];
  let s = src;
  for (const t of titles) {
    const line = '    SettingsGroupTitle(stringResource(R.string.' + t + '))\n';
    const i = s.indexOf(line);
    if (i < 0) { console.log('  missing anchor: ' + t); return null; }
    s = s.replace(line, '');
    const card = '    SettingsCard {\n';
    const cardIdx = s.indexOf(card, i);
    if (cardIdx < 0) { console.log('  missing card after ' + t); return null; }
    s = s.slice(0, cardIdx) + card + '        SettingsCardTitle(stringResource(R.string.' + t + '))\n' + s.slice(cardIdx + card.length);
  }
  const imp = 'import io.github.jackwener.dsh.core.designsystem.SettingsGroupTitle\n';
  if (!s.includes('import io.github.jackwener.dsh.core.designsystem.SettingsCardTitle')) {
    s = s.replace(imp, 'import io.github.jackwener.dsh.core.designsystem.SettingsCardTitle\n' + imp);
  }
  return s;
});

// ---- 3. the rest of the chrome -----------------------------------------------------------------
edit(D + '/core/designsystem/Theme.kt', 'glass-more', (src) => {
  const a = '            codeBlock = c.codeBlock.copy(alpha = glass),\n';
  if (!need(src, a, 'codeBlock line')) return null;
  return src.replace(a, a +
    '            // glass-more: raised layers, menus and toasts were the last solid surfaces left.\n' +
    '            bgLayer3 = c.bgLayer3.copy(alpha = glass),\n' +
    '            bgSkeleton = c.bgSkeleton.copy(alpha = glass),\n' +
    '            menuFill = c.menuFill.copy(alpha = glass),\n' +
    '            toastBg = c.toastBg.copy(alpha = glass),\n');
});
