/* patch_fix112: pi-style step rows — aligned columns, a quiet 已思考 line, folded long output,
 * a visible compaction block. Also keeps a long model id in the price table readable.
 * Idempotent: the // pane-fold: / step-align: / think-done: / compaction-card: markers.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';
const files = {
  content: D + '/core/designsystem/Content.kt',
  rows: D + '/feature/conversation/ToolRows.kt',
  usage: D + '/feature/settings/UsageSection.kt',
};
const rd = (k) => fs.readFileSync(files[k], 'utf8');
const wr = (k, s) => { fs.writeFileSync(files[k], s); console.log('OK       ' + path.relative(root, files[k])); };
const skip = (k) => console.log('SKIP     ' + path.relative(root, files[k]));

/* 1. CodeCard: a long block shows its head plus 展开全部 (还有 N 行，共 M 行). */
{
  const s = rd('content');
  if (s.includes('// pane-fold:')) skip('content');
  else {
    let n = s;
    const old = [
      '        if (header != null) Text(header, Modifier.padding(horizontal = 14.dp, vertical = 2.dp), style = DshType.mono11, color = c.labelPrimary)',
      '        SelectionContainer {',
      '            Text(text, Modifier.heightIn(max = maxHeight).verticalScroll(rememberScrollState()).horizontalScroll(rememberScrollState())',
      '                .padding(start = 14.dp, end = 14.dp, top = 4.dp, bottom = 12.dp), style = DshType.mono11, color = c.labelSecondary)',
      '        }',
    ].join('\n');
    const neu = [
      '        if (header != null) Text(header, Modifier.padding(horizontal = 14.dp, vertical = 2.dp), style = DshType.mono11, color = c.labelPrimary)',
      '        // pane-fold: a 200-line output is unreadable inline, so the block keeps its head and folds the rest.',
      '        val allLines = remember(text) { text.lines() }',
      '        val foldable = allLines.size > 14',
      '        var showAll by androidx.compose.runtime.saveable.rememberSaveable(text.hashCode()) { androidx.compose.runtime.mutableStateOf(false) }',
      '        val shown = if (foldable && !showAll) allLines.take(14).joinToString("\\n") else text',
      '        SelectionContainer {',
      '            Text(shown, Modifier.heightIn(max = maxHeight).verticalScroll(rememberScrollState()).horizontalScroll(rememberScrollState())',
      '                .padding(start = 14.dp, end = 14.dp, top = 4.dp, bottom = 12.dp), style = DshType.mono11, color = c.labelSecondary)',
      '        }',
      '        if (foldable) {',
      '            Row(Modifier.fillMaxWidth().clickable { showAll = !showAll }.padding(horizontal = 14.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {',
      '                Text(',
      '                    stringResource(if (showAll) R.string.pane_fold_less else R.string.pane_fold_all, allLines.size - 14, allLines.size),',
      '                    Modifier.weight(1f), style = DshType.xxs12, color = c.labelTertiary,',
      '                )',
      '                Text(if (showAll) "\\u2303" else "\\u2304", style = DshType.xxs12, color = c.labelTertiary)',
      '            }',
      '        }',
    ].join('\n');
    if (!n.includes(old)) throw new Error('missing anchor: CodeCard body');
    n = n.replace(old, neu);
    wr('content', n);
  }
}

/* 2. ToolRows: one left edge for every step, a quiet 已思考 heading, a compaction card. */
{
  const s = rd('rows');
  if (s.includes('// step-align:')) skip('rows');
  else {
    let n = s;
    const oldBody = '            Column(Modifier.padding(start = 8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {';
    if (!n.includes(oldBody)) throw new Error('missing anchor: StepGroup body indent');
    n = n.replace(oldBody, '            // step-align: the group body keeps the same left edge as its header, so 思考 and tool rows line up.\n            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {');

    const oldReasoning = [
      'fun ReasoningRow(b: Block.Reasoning, live: Boolean) {',
      '    var open by rememberSaveable(b.key) { mutableStateOf(false) }',
      '    // think-fold: 专注折叠 shows the heading alone, so a long turn keeps one line per step.',
      '    val fold = io.github.jackwener.dsh.core.data.UiPrefs.focusThink',
    ].join('\n');
    const newReasoning = [
      'fun ReasoningRow(b: Block.Reasoning, live: Boolean) {',
      '    var open by rememberSaveable(b.key) { mutableStateOf(false) }',
      '    // think-fold: 专注折叠 shows the heading alone, so a long turn keeps one line per step.',
      '    val fold = io.github.jackwener.dsh.core.data.UiPrefs.focusThink',
      '    // think-done: like pi, a finished thought reads 已思考 rather than the model\'s first line.',
    ].join('\n');
    if (n.includes(oldReasoning)) n = n.replace(oldReasoning, newReasoning);

    const oldDisp = '        DisclosureRow(R.drawable.dsw_think_outline, stringResource(R.string.think), if (fold) null else preview, open, { open = !open }, live = live)';
    if (!n.includes(oldDisp)) throw new Error('missing anchor: ReasoningRow row');
    n = n.replace(oldDisp, '        DisclosureRow(R.drawable.dsw_think_outline, stringResource(if (fold) (if (live) R.string.think_live else R.string.think_done) else R.string.think), if (fold) null else preview, open, { open = !open }, live = live)');

    const oldFold = [
      '            if (fold) {',
      '                val tc = Dsh.colors',
      '                Box(Modifier.fillMaxWidth().padding(start = 22.dp, top = 4.dp, bottom = 4.dp).clip(Radius.md).background(tc.codeBlock).border(Hairline, tc.borderL1, Radius.md).padding(horizontal = 12.dp, vertical = 8.dp)) {',
      '                    DshMarkdown(b.text, compact = true)',
      '                }',
      '            } else {',
      '                Box(Modifier.padding(start = 22.dp, top = 4.dp, bottom = 4.dp)) { DshMarkdown(b.text, compact = true) }',
      '            }',
    ].join('\n');
    const newFold = [
      '            // think-done: plain quiet prose under the heading, no second card.',
      '            Box(Modifier.fillMaxWidth().padding(start = 22.dp, top = 4.dp, bottom = 4.dp)) {',
      '                DshMarkdown(b.text, compact = true, color = if (fold) Dsh.colors.labelSecondary else Dsh.colors.labelTertiary)',
      '            }',
    ].join('\n');
    if (!n.includes(oldFold)) throw new Error('missing anchor: ReasoningRow fold body');
    n = n.replace(oldFold, newFold);

    const oldToolBody = '            Column(Modifier.padding(start = 4.dp, top = 4.dp, bottom = 4.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {';
    if (!n.includes(oldToolBody)) throw new Error('missing anchor: ToolRow body indent');
    n = n.replace(oldToolBody, '            // step-align: the opened tool body starts under the title text, not under the icon.\n            Column(Modifier.padding(start = 22.dp, top = 4.dp, bottom = 4.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {');

    const oldCompaction = [
      'fun CompactionRow(b: Block.Compaction) {',
      '    var open by rememberSaveable(b.key) { mutableStateOf(false) }',
      '    val summary = if (b.live) null else stringResource(R.string.compacted_detail, b.count, b.tokens)',
      '    Column {',
    ].join('\n');
    const newCompaction = [
      'fun CompactionRow(b: Block.Compaction) {',
      '    var open by rememberSaveable(b.key) { mutableStateOf(false) }',
      '    val summary = if (b.live) null else stringResource(R.string.compacted_detail, b.count, b.tokens)',
      '    // compaction-card: a folded history is worth a block of its own, not a bare line.',
      '    val cc = Dsh.colors',
      '    Column(Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(Radius.lg).background(cc.codeBlock).border(Hairline, cc.borderL1, Radius.lg).padding(horizontal = 10.dp, vertical = 2.dp)) {',
    ].join('\n');
    if (!n.includes(oldCompaction)) throw new Error('missing anchor: CompactionRow head');
    n = n.replace(oldCompaction, newCompaction);
    wr('rows', n);
  }
}

/* 3. Price table: the model id gets its own line, so a long one is never cut. */
{
  const s = rd('usage');
  if (s.includes('// price-fit:')) skip('usage');
  else {
    let n = s;
    const old = [
      '            known.forEach { id ->',
      '                val cur = draft[id] ?: Pricing.priceOf(id) ?: ModelPrice(0.0, 0.0, 0.0)',
      '                Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {',
      '                    Text(id, style = DshType.xs13, color = Dsh.colors.labelPrimary, modifier = Modifier.weight(1.2f), maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)',
      '                    Spacer(Modifier.width(6.dp))',
    ].join('\n');
    const neu = [
      '            known.forEach { id ->',
      '                val cur = draft[id] ?: Pricing.priceOf(id) ?: ModelPrice(0.0, 0.0, 0.0)',
      '                // price-fit: the id owns a full line; three inputs did not leave room for deepseek-v4.1-flash.',
      '                Column(Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 2.dp)) {',
      '                    Text(id, style = DshType.mono11, color = Dsh.colors.labelSecondary, modifier = Modifier.fillMaxWidth())',
      '                    Spacer(Modifier.height(2.dp))',
      '                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {',
    ].join('\n');
    if (!n.includes(old)) throw new Error('missing anchor: price row');
    n = n.replace(old, neu);
    const oldEnd = [
      '                    PriceField(cur.output, Modifier.weight(1f)) { v -> draft = draft + (id to ModelPrice(cur.input, cur.cachedInput, v)) }',
      '                }',
      '            }',
    ].join('\n');
    const newEnd = [
      '                        PriceField(cur.output, Modifier.weight(1f)) { v -> draft = draft + (id to ModelPrice(cur.input, cur.cachedInput, v)) }',
      '                    }',
      '                }',
      '            }',
    ].join('\n');
    if (!n.includes(oldEnd)) throw new Error('missing anchor: price row end');
    n = n.replace(oldEnd, newEnd);
    // re-indent the two middle fields + spacers that now sit one level deeper
    n = n.replace('                    PriceField(cur.input, Modifier.weight(1f)) { v -> draft = draft + (id to ModelPrice(v, cur.cachedInput, cur.output)) }',
      '                        PriceField(cur.input, Modifier.weight(1f)) { v -> draft = draft + (id to ModelPrice(v, cur.cachedInput, cur.output)) }');
    n = n.replace('                    Spacer(Modifier.width(4.dp))\n                    PriceField(cur.cachedInput, Modifier.weight(1f)) { v -> draft = draft + (id to ModelPrice(cur.input, v, cur.output)) }',
      '                        Spacer(Modifier.width(4.dp))\n                        PriceField(cur.cachedInput, Modifier.weight(1f)) { v -> draft = draft + (id to ModelPrice(cur.input, v, cur.output)) }');
    n = n.replace('                    Spacer(Modifier.width(4.dp))\n                        PriceField(cur.output',
      '                        Spacer(Modifier.width(4.dp))\n                        PriceField(cur.output');
    wr('usage', n);
  }
}

/* 4. Strings. */
for (const lang of ['values', 'values-en']) {
  const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
  let x = fs.readFileSync(sf, 'utf8');
  if (x.includes('name="pane_fold_all"')) { console.log('SKIP     ' + path.relative(root, sf)); continue; }
  const zh = lang === 'values';
  const add = [
    '    <string name="pane_fold_all">' + (zh ? '展开全部（还有 %1$d 行，共 %2$d 行）' : 'Show all (%1$d more of %2$d lines)') + '</string>',
    '    <string name="pane_fold_less">' + (zh ? '收起' : 'Fold') + '</string>',
    '    <string name="think_live">' + (zh ? '思考中' : 'Thinking') + '</string>',
    '    <string name="think_done">' + (zh ? '已思考' : 'Thought') + '</string>',
    '',
  ].join('\n');
  x = x.replace('</resources>', add + '</resources>');
  fs.writeFileSync(sf, x);
  console.log('OK       ' + path.relative(root, sf));
}
