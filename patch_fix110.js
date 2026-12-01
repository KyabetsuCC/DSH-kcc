/* patch_fix110: the reading-density picker belongs inside the 界面 card.
 * lead-inside-card: it landed between the group title and the card, which reads as a stray block.
 * Idempotent: the marker comment stays on the moved block.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const f = root + '/app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
const src = fs.readFileSync(f, 'utf8');
if (src.includes('// lead-inside-card')) {
  console.log('SKIP     ' + path.relative(root, f));
} else {
  const block = [
    '    // read-lead: reading density',
    '    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {',
    '        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {',
    '            Text(stringResource(R.string.set_lead), style = DshType.s14m, color = Dsh.colors.labelPrimary)',
    '            Text(stringResource(when (s.lead) { 0 -> R.string.set_lead_tight; 2 -> R.string.set_lead_loose; else -> R.string.set_lead_normal }), style = DshType.xs13, color = Dsh.colors.labelSecondary)',
    '        }',
    '        Spacer(Modifier.height(8.dp))',
    '        Segmented(listOf(stringResource(R.string.set_lead_tight), stringResource(R.string.set_lead_normal), stringResource(R.string.set_lead_loose)), s.lead, { k -> vm.setLead(k) })',
    '    }',
    '',
  ].join('\n');
  if (!src.includes(block)) { console.log('ANCHOR0  ' + path.relative(root, f) + ' (block)'); }
  else {
    let s = src.replace(block, '');
    const anchor = '        SettingsRow(stringResource(R.string.set_cost_currency),';
    if (!s.includes(anchor)) { console.log('ANCHOR0  ' + path.relative(root, f) + ' (currency row)'); }
    else {
      const moved = block.split('\n').map((l) => (l.startsWith('    ') ? '        ' + l.slice(4) : l)).join('\n')
        .replace('// read-lead: reading density', '// lead-inside-card: inside the card, above the currency picker.\n        // read-lead: reading density');
      s = s.replace(anchor, moved + anchor);
      fs.writeFileSync(f, s);
      console.log('OK       ' + path.relative(root, f));
    }
  }
}
