/* patch_fix107: move the two background sliders into their own page.
 * bg-page: two full-width sliders sitting in the settings list read as two stray bars; the row
 * now opens a page with the picture controls, the way the floating ball page already works.
 * Idempotent: the marker comment.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';
const f = D + '/feature/settings/SettingsScreen.kt';
const src = fs.readFileSync(f, 'utf8');
const MARK = '// bg-page:';
if (src.includes(MARK)) {
  console.log('SKIP     ' + path.relative(root, f));
} else {
  let s = src;
  const need = (needle, what) => {
    if (!s.includes(needle)) throw new Error('missing anchor: ' + what);
  };
  need('        SettingsRow(\n            stringResource(R.string.bg_image),\n', 'bg row');
  need('        if (hasBg) {\n', 'hasBg block');
  need('            SettingsRow(\n                stringResource(R.string.bg_image_clear),\n', 'clear row');
  need('                titleColor = bgC.error,\n            )\n        }\n', 'clear row tail');

  const i1 = s.indexOf('        if (hasBg) {\n');
  const i2 = s.indexOf('            SettingsRow(\n                stringResource(R.string.bg_image_clear),\n');
  if (i2 < i1) throw new Error('anchor order: bg block');
  const body = s.slice(i1 + '        if (hasBg) {\n'.length, i2);

  s = s.slice(0, i1) + '        if (hasBg) {\n' + s.slice(i2);

  s = s.replace(
    '        SettingsRow(\n            stringResource(R.string.bg_image),\n            stringResource(if (hasBg) R.string.bg_image_set else R.string.bg_image_none),\n            onClick = { pickBg.launch("image/*") },\n        )\n',
    '        ' + MARK + ' the picture controls live on their own page.\n' +
    '        var bgPage by remember { mutableStateOf(false) }\n' +
    '        SettingsRow(\n' +
    '            stringResource(R.string.bg_image),\n' +
    '            stringResource(if (hasBg) R.string.bg_image_set else R.string.bg_image_none),\n' +
    '            onClick = { bgPage = true },\n' +
    '            trailing = { DIcon(R.drawable.dsw_chevron_right_outline, size = 14.dp, tint = Dsh.colors.labelTertiary) },\n' +
    '        )\n',
  );

  s = s.replace(
    '                titleColor = bgC.error,\n            )\n        }\n',
    '                titleColor = bgC.error,\n            )\n        }\n' +
    '        if (bgPage) BgLookPage(s, vm, hasPic = hasBg, onPick = { pickBg.launch("image/*") }, onClear = {\n' +
    '            io.github.jackwener.dsh.core.data.AppBackground.clear(context)\n' +
    '            vm.setBgImage(false)\n' +
    '            bgPage = false\n' +
    '        }, onClose = { bgPage = false })\n',
  );

  const page = [
    '',
    '// ' + MARK.slice(0, -1) + ' the page behind the background picture row.',
    '@Composable',
    'private fun BgLookPage(',
    '    s: io.github.jackwener.dsh.core.data.Settings,',
    '    vm: SettingsViewModel,',
    '    hasPic: Boolean,',
    '    onPick: () -> Unit,',
    '    onClear: () -> Unit,',
    '    onClose: () -> Unit,',
    ') {',
    '    DDialog(',
    '        onDismiss = onClose,',
    '        title = stringResource(R.string.bg_image),',
    '        buttons = {',
    '            DButton(stringResource(R.string.cancel), onClose, variant = BtnVariant.Outline)',
    '            DButton(stringResource(R.string.save), onClose)',
    '        },',
    '    ) {',
    '        if (!hasPic) {',
    '            Column {',
    '                Text(stringResource(R.string.bg_image_none), style = DshType.s14, color = Dsh.colors.labelSecondary)',
    '                Spacer(Modifier.height(12.dp))',
    '                DButton(stringResource(R.string.bg_image_pick), onPick, variant = BtnVariant.Outline)',
    '            }',
    '        } else {',
    '        val bgC = Dsh.colors',
    body.split('\n').map((l) => (l.startsWith('            ') ? l.slice(4) : l)).join('\n'),
    '        Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {',
    '            DButton(stringResource(R.string.bg_image_pick), onPick, variant = BtnVariant.Outline, size = BtnSize.Sm)',
    '            DButton(stringResource(R.string.bg_image_clear), onClear, variant = BtnVariant.Outline, size = BtnSize.Sm)',
    '        }',
    '        }',
    '    }',
    '}',
    '',
  ].join('\n');

  s = s + page;
  fs.writeFileSync(f, s);
  console.log('OK       ' + path.relative(root, f));
}
  for (const lang of ['values', 'values-en']) {
    const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
    let x = fs.readFileSync(sf, 'utf8');
    if (!x.includes('name="bg_image_pick"')) {
      x = x.replace('</resources>', '    <string name="bg_image_pick">' + (lang === 'values' ? '更换图片' : 'Change picture') + '</string>\n</resources>');
      fs.writeFileSync(sf, x);
      console.log('OK       ' + path.relative(root, sf));
    } else {
      console.log('SKIP     ' + path.relative(root, sf));
    }
  }

