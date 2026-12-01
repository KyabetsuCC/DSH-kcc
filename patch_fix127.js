// patch_fix127 — compact mode actually compacts: shorter header, entries, session rows and folder
// headers, so a full session list fits without the empty air between rows.
const fs = require('fs');
let bad = 0;
const C = 'io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer';
const rep = (file, from, to, all) => {
  let s = fs.readFileSync(file, 'utf8');
  if (!s.includes(from)) { console.log('ANCHOR MISS ' + file + '\n  ' + from.slice(0, 110).replace(/\n/g, '\\n')); bad++; return; }
  s = all ? s.split(from).join(to) : s.replace(from, to);
  fs.writeFileSync(file, s);
  console.log('ok ' + file);
};
const F = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt';

// header row
rep(F, 'Row(Modifier.fillMaxWidth().height(if (compact) 46.dp else 56.dp).padding(start = 4.dp), verticalAlignment = Alignment.CenterVertically) {',
  'Row(Modifier.fillMaxWidth().height(if (compact) 40.dp else 56.dp).padding(start = 4.dp), verticalAlignment = Alignment.CenterVertically) { // compact-tight:');

// new session button
rep(F, 'Row(Modifier.padding(horizontal = 2.dp).padding(bottom = if (compact) 6.dp else 12.dp).fillMaxWidth().height(if (compact) 34.dp else 40.dp).clip(Radius.md).background(c.hoverSolid).pressable(onNew, Radius.md),',
  'Row(Modifier.padding(horizontal = 2.dp).padding(bottom = if (compact) 4.dp else 12.dp).fillMaxWidth().height(if (compact) 30.dp else 40.dp).clip(Radius.md).background(c.hoverSolid).pressable(onNew, Radius.md), // compact-tight:');

// panel entries (automation / extensions / browser)
rep(F, 'Row(Modifier.fillMaxWidth().heightIn(min = 40.dp).pressable(onClick, Radius.md).padding(horizontal = 8.dp, vertical = 7.dp),',
  'Row(Modifier.fillMaxWidth().heightIn(min = if (' + C + ') 28.dp else 40.dp).pressable(onClick, Radius.md).padding(horizontal = 8.dp, vertical = if (' + C + ') 2.dp else 7.dp), // compact-tight:', true);

// session row height (no trailing comment: the modifier chain continues on the next line)
rep(F, 'Row(Modifier.fillMaxWidth().heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 34.dp else 44.dp).clip(Radius.md).background(if (selected) c.sidebarActive else androidx.compose.ui.graphics.Color.Transparent)',
  'Row(Modifier.fillMaxWidth().heightIn(min = if (' + C + ') 28.dp else 44.dp).clip(Radius.md).background(if (selected) c.sidebarActive else androidx.compose.ui.graphics.Color.Transparent)');

rep(F, 'Text(s.title.ifBlank { stringResource(R.string.untitled) }, Modifier.weight(1f), style = DshType.s14.copy(lineHeight = DshType.xs13.lineHeight),',
  'Text(s.title.ifBlank { stringResource(R.string.untitled) }, Modifier.weight(1f), style = (if (' + C + ') DshType.xs13 else DshType.s14).copy(lineHeight = DshType.xs13.lineHeight),');

// folder header (again: the chain continues, so no trailing comment)
rep(F, 'Modifier.fillMaxWidth().heightIn(min = 34.dp).clip(Radius.sm).background(if (highlight) c.hoverSolid else androidx.compose.ui.graphics.Color.Transparent, Radius.sm)',
  'Modifier.fillMaxWidth().heightIn(min = if (' + C + ') 24.dp else 34.dp).clip(Radius.sm).background(if (highlight) c.hoverSolid else androidx.compose.ui.graphics.Color.Transparent, Radius.sm)');

if (bad) { console.log('FAILED ' + bad); process.exit(1); }
console.log('patch_fix127 done');
