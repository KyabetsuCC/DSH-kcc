/* patch_fix106: put the preference group titles back outside their cards.
 * group-titles-restore: a title inside the card reads as just another row, and the page loses the
 * "this block is a block" cue — the shipped layout (title above, card below) was clearer.
 * Idempotent: the marker comment.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';
const f = D + '/feature/settings/SettingsScreen.kt';
const src = fs.readFileSync(f, 'utf8');
if (src.includes('// group-titles-restore:')) {
  console.log('SKIP     ' + path.relative(root, f));
} else {
  const titles = ['set_display_group', 'chat_look_group', 'set_ui_group'];
  let s = src;
  let bad = false;
  for (const t of titles) {
    const inner = '        SettingsCardTitle(stringResource(R.string.' + t + '))\n';
    const i = s.indexOf(inner);
    if (i < 0) { console.log('  missing anchor: ' + t); bad = true; break; }
    s = s.slice(0, i) + s.slice(i + inner.length);
    const card = '    SettingsCard {\n';
    const cardIdx = s.lastIndexOf(card, i);
    if (cardIdx < 0) { console.log('  missing card before ' + t); bad = true; break; }
    s = s.slice(0, cardIdx) + '    SettingsGroupTitle(stringResource(R.string.' + t + '))\n' + s.slice(cardIdx);
  }
  if (bad) {
    console.log('ANCHOR0  ' + path.relative(root, f));
  } else {
    s = s.replace('    SettingsGroupTitle(stringResource(R.string.set_display_group))\n',
      '    // group-titles-restore: a group title above its card, not a row inside it.\n' +
      '    SettingsGroupTitle(stringResource(R.string.set_display_group))\n');
    fs.writeFileSync(f, s);
    console.log('OK       ' + path.relative(root, f));
  }
}
