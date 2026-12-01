/* patch_fix108: a reading-density picker for the chat text.
 * read-lead: line height was fixed at 1.7x, which suits neither dense logs nor slow reading.
 * Idempotent: the marker comments.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';
const MARK = '// read-lead:';
const files = {
  prefs: D + '/core/data/UiPrefs.kt',
  repo: D + '/core/data/SettingsRepository.kt',
  vm: D + '/feature/settings/SettingsViewModel.kt',
  screen: D + '/feature/settings/SettingsScreen.kt',
  content: D + '/core/designsystem/Content.kt',
};
const rd = (k) => fs.readFileSync(files[k], 'utf8');
const wr = (k, s) => { fs.writeFileSync(files[k], s); console.log('OK       ' + path.relative(root, files[k])); };
const skip = (k) => console.log('SKIP     ' + path.relative(root, files[k]));

/* 1. UiPrefs: the multiplier the chat text uses. */
{
  const s = rd('prefs');
  if (s.includes(MARK)) skip('prefs');
  else {
    let n = s;
    n = n.replace('var accent by mutableIntStateOf(0)',
      MARK + ' one place for the chat line height.\nvar leadScale by mutableFloatStateOf(1.5f)');
    if (!n.includes('leadScale')) throw new Error('missing anchor: accent');
    wr('prefs', n);
  }
}

/* 2. Settings: the level stays an int (0 tight, 1 normal, 2 loose). */
{
  const s = rd('repo');
  if (s.includes('// read-lead')) skip('repo');
  else {
    let n = s;
    const A1 = '    val accent: Int = 0,';
    const A2 = '        val accent = intPreferencesKey("accent_color")';
    const A3 = '        accent = this[K.accent] ?: 0,';
    const A4 = '            UiPrefs.accent = it.accent';
    const A5 = '    suspend fun setAccent(';
    for (const [a, name] of [[A1, 'accent field'], [A2, 'accent key'], [A3, 'accent read'], [A4, 'accent mirror'], [A5, 'setAccent']]) {
      if (!n.includes(a)) throw new Error('missing anchor: ' + name);
    }
    n = n.replace(A1, A1 + '\n    // read-lead: chat line height.\n    val lead: Int = 1,');
    n = n.replace(A2, A2 + '\n        val lead = intPreferencesKey("read_lead")');
    n = n.replace(A3, A3 + '\n        lead = this[K.lead] ?: 1,');
    n = n.replace(A4, A4 + '\n            UiPrefs.leadScale = when (it.lead) { 0 -> 1.3f; 2 -> 1.75f; else -> 1.5f }');
    n = n.replace(A5, '    suspend fun setLead(v: Int) = context.store.edit { it[K.lead] = v }\n' + A5);
    wr('repo', n);
  }
}

/* 3. ViewModel passthrough. */
{
  const s = rd('vm');
  if (s.includes('// read-lead')) skip('vm');
  else {
    let n = s.replace(/(\n    fun setAccent\()/, '\n    // read-lead: line height level.\n    fun setLead(v: Int) = viewModelScope.launch { repo.setLead(v) }\n$1');
    if (!n.includes('fun setLead')) throw new Error('missing anchor: setAccent');
    wr('vm', n);
  }
}

/* 4. The picker, right under the reading size row. */
{
  const s = rd('screen');
  if (s.includes(MARK)) skip('screen');
  else {
    let n = s;
    const anchor = '    SettingsGroupTitle(stringResource(R.string.set_ui_group))\n';
    if (!n.includes(anchor)) throw new Error('missing anchor: ui group');
    const block = [
      '    ' + MARK + ' reading density',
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
    n = n.replace(anchor, anchor + block);
    wr('screen', n);
  }
}

/* 5. Apply it to the body text. */
{
  const s = rd('content');
  if (s.includes(MARK)) skip('content');
  else {
    let n = s.replace('    // font-scale-live: the reading size is applied once, as a density on the chat stream.\n    val body = bodyBase.copy(color = color)',
      '    // font-scale-live: the reading size is applied once, as a density on the chat stream.\n' +
      '    ' + MARK + ' line height is a user choice now.\n' +
      '    val body = bodyBase.copy(color = color, lineHeight = bodyBase.lineHeight * io.github.jackwener.dsh.core.data.UiPrefs.leadScale)');
    if (!n.includes('leadScale')) throw new Error('missing anchor: body style');
    wr('content', n);
  }
}

/* 6. Strings. */
for (const lang of ['values', 'values-en']) {
  const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
  let x = fs.readFileSync(sf, 'utf8');
  if (x.includes('name="set_lead"')) { console.log('SKIP     ' + path.relative(root, sf)); continue; }
  const zh = lang === 'values';
  const add = [
    '    <string name="set_lead">' + (zh ? '阅读密度' : 'Reading density') + '</string>',
    '    <string name="set_lead_tight">' + (zh ? '紧凑' : 'Tight') + '</string>',
    '    <string name="set_lead_normal">' + (zh ? '舒适' : 'Normal') + '</string>',
    '    <string name="set_lead_loose">' + (zh ? '舒展' : 'Loose') + '</string>',
    '',
  ].join('\n');
  x = x.replace('</resources>', add + '</resources>');
  fs.writeFileSync(sf, x);
  console.log('OK       ' + path.relative(root, sf));
}
