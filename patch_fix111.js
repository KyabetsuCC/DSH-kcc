/* patch_fix111: 专注折叠 — thinking blocks read as one quiet line.
 * think-fold: pi-android keeps a thought to a single row; ours also prints the first line of the
 * model's reasoning beside "思考", which is noisy in a long turn. The setting picks either.
 * Idempotent: the // think-fold: markers.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';
const MARK = '// think-fold:';
const files = {
  prefs: D + '/core/data/UiPrefs.kt',
  repo: D + '/core/data/SettingsRepository.kt',
  vm: D + '/feature/settings/SettingsViewModel.kt',
  screen: D + '/feature/settings/SettingsScreen.kt',
  rows: D + '/feature/conversation/ToolRows.kt',
};
const rd = (k) => fs.readFileSync(files[k], 'utf8');
const wr = (k, s) => { fs.writeFileSync(files[k], s); console.log('OK       ' + path.relative(root, files[k])); };
const skip = (k) => console.log('SKIP     ' + path.relative(root, files[k]));

/* 1. UiPrefs: the switch itself, read by the composer surfaces. */
{
  const s = rd('prefs');
  if (s.includes(MARK)) skip('prefs');
  else {
    let n = s;
    n = n.replace('var leadScale by mutableFloatStateOf(1.5f)',
      'var leadScale by mutableFloatStateOf(1.5f)\n' + MARK + ' 专注折叠 keeps a thinking block to one line.\n    var focusThink by mutableStateOf(false)');
    if (!n.includes('focusThink')) throw new Error('missing anchor: leadScale');
    wr('prefs', n);
  }
}

/* 2. SettingsRepository: persisted field, key, mapper, mirror, setter. */
{
  const s = rd('repo');
  if (s.includes(MARK)) skip('repo');
  else {
    let n = s;
    n = n.replace('    val lead: Int = 1,',
      '    val lead: Int = 1,\n' + MARK + ' 专注折叠 (true) hides the reasoning preview and sets the opened text on a block.\n    val focusThink: Boolean = false,');
    if (!n.includes('val focusThink')) throw new Error('missing anchor: lead field');
    n = n.replace('        val lead = intPreferencesKey("read_lead")',
      '        val lead = intPreferencesKey("read_lead")\n        val focusThink = booleanPreferencesKey("focus_think")');
    if (!n.includes('focus_think')) throw new Error('missing anchor: lead key');
    n = n.replace('        lead = this[K.lead] ?: 1,',
      '        lead = this[K.lead] ?: 1,\n        focusThink = this[K.focusThink] ?: false,');
    n = n.replace('            UiPrefs.leadScale = when (it.lead) { 0 -> 1.3f; 2 -> 1.75f; else -> 1.5f }',
      '            UiPrefs.leadScale = when (it.lead) { 0 -> 1.3f; 2 -> 1.75f; else -> 1.5f }\n            UiPrefs.focusThink = it.focusThink');
    if (!n.includes('UiPrefs.focusThink = it.focusThink')) throw new Error('missing anchor: lead mirror');
    n = n.replace('    suspend fun setLead(v: Int) = context.store.edit { it[K.lead] = v }',
      '    suspend fun setLead(v: Int) = context.store.edit { it[K.lead] = v }\n    suspend fun setFocusThink(v: Boolean) = context.store.edit { it[K.focusThink] = v }');
    if (!n.includes('setFocusThink')) throw new Error('missing anchor: lead setter');
    wr('repo', n);
  }
}

/* 3. SettingsViewModel. */
{
  const s = rd('vm');
  if (s.includes(MARK)) skip('vm');
  else {
    let n = s;
    n = n.replace('    fun setLead(v: Int) = viewModelScope.launch { repo.setLead(v) }',
      '    fun setLead(v: Int) = viewModelScope.launch { repo.setLead(v) }\n    ' + MARK + ' 专注折叠 for thinking blocks.\n    fun setFocusThink(v: Boolean) = viewModelScope.launch { repo.setFocusThink(v) }');
    if (!n.includes('setFocusThink')) throw new Error('missing anchor: setLead');
    wr('vm', n);
  }
}

/* 4. SettingsScreen: the picker sits under 阅读密度, inside the same card. */
{
  const s = rd('screen');
  if (s.includes(MARK)) skip('screen');
  else {
    const anchor = '        SettingsRow(stringResource(R.string.set_cost_currency), stringResource(R.string.set_cost_currency_desc), divider = true, stacked = true) {';
    if (!s.includes(anchor)) throw new Error('missing anchor: currency row');
    const block = [
      '        ' + MARK + ' how a thinking block reads once the turn is done.',
      '        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {',
      '            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {',
      '                Text(stringResource(R.string.set_think), style = DshType.s14m, color = Dsh.colors.labelPrimary)',
      '                Text(stringResource(if (s.focusThink) R.string.set_think_focus else R.string.set_think_dsh), style = DshType.xs13, color = Dsh.colors.labelSecondary)',
      '            }',
      '            Spacer(Modifier.height(8.dp))',
      '            Segmented(listOf(stringResource(R.string.set_think_dsh), stringResource(R.string.set_think_focus)), if (s.focusThink) 1 else 0, { k -> vm.setFocusThink(k == 1) })',
      '        }',
      '',
    ].join('\n');
    const n = s.replace(anchor, block + anchor);
    if (!n.includes('setFocusThink')) throw new Error('missing anchor: screen insert');
    wr('screen', n);
  }
}

/* 5. ToolRows: no preview line, and the opened reasoning sits on its own quiet block. */
{
  const s = rd('rows');
  if (s.includes(MARK)) skip('rows');
  else {
    const before = [
      'fun ReasoningRow(b: Block.Reasoning, live: Boolean) {',
      '    var open by rememberSaveable(b.key) { mutableStateOf(false) }',
    ].join('\n');
    const after = [
      'fun ReasoningRow(b: Block.Reasoning, live: Boolean) {',
      '    var open by rememberSaveable(b.key) { mutableStateOf(false) }',
      '    ' + MARK + ' 专注折叠 shows the heading alone, so a long turn keeps one line per step.',
      '    val fold = io.github.jackwener.dsh.core.data.UiPrefs.focusThink',
    ].join('\n');
    let n = s.replace(before, after);
    if (!n.includes('val fold')) throw new Error('missing anchor: ReasoningRow head');
    const oldBody = [
      '        DisclosureRow(R.drawable.dsw_think_outline, stringResource(R.string.think), preview, open, { open = !open }, live = live)',
      '        ExpandBody(open) {',
      '            Box(Modifier.padding(start = 22.dp, top = 4.dp, bottom = 4.dp)) { DshMarkdown(b.text, compact = true) }',
      '        }',
    ].join('\n');
    const newBody = [
      '        DisclosureRow(R.drawable.dsw_think_outline, stringResource(R.string.think), if (fold) null else preview, open, { open = !open }, live = live)',
      '        ExpandBody(open) {',
      '            if (fold) {',
      '                val tc = Dsh.colors',
      '                Box(Modifier.fillMaxWidth().padding(start = 22.dp, top = 4.dp, bottom = 4.dp).clip(Radius.md).background(tc.codeBlock).border(Hairline, tc.borderL1, Radius.md).padding(horizontal = 12.dp, vertical = 8.dp)) {',
      '                    DshMarkdown(b.text, compact = true)',
      '                }',
      '            } else {',
      '                Box(Modifier.padding(start = 22.dp, top = 4.dp, bottom = 4.dp)) { DshMarkdown(b.text, compact = true) }',
      '            }',
      '        }',
    ].join('\n');
    n = n.replace(oldBody, newBody);
    if (!n.includes('val tc = Dsh.colors')) throw new Error('missing anchor: ReasoningRow body');
    wr('rows', n);
  }
}

/* 6. Strings. */
for (const lang of ['values', 'values-en']) {
  const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
  let x = fs.readFileSync(sf, 'utf8');
  if (x.includes('name="set_think"')) { console.log('SKIP     ' + path.relative(root, sf)); continue; }
  const zh = lang === 'values';
  const add = [
    '    <string name="set_think">' + (zh ? '思考块' : 'Thinking') + '</string>',
    '    <string name="set_think_dsh">' + (zh ? 'DSH 原版' : 'Default') + '</string>',
    '    <string name="set_think_focus">' + (zh ? '专注折叠' : 'Focused') + '</string>',
    '',
  ].join('\n');
  x = x.replace('</resources>', add + '</resources>');
  fs.writeFileSync(sf, x);
  console.log('OK       ' + path.relative(root, sf));
}
