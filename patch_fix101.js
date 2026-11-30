/* patch_fix101: the settings list reads like a modern settings app instead of a wall of rows.
 * settings-tiles: (1) the section index gets a search field, (2) every row's icon sits in a tinted
 * rounded tile so it stops floating in the text column. Logic and destinations are untouched.
 * Idempotent: each edit writes its own marker comment.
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

// ---- 1. the icon tile --------------------------------------------------------------------------
edit(D + '/core/designsystem/Primitives.kt', 'settings-tiles', (src) => {
  const a = '            leading?.invoke()\n';
  if (!need(src, a, 'leading call')) return null;
  const rep =
    '            // settings-tiles: the icon sits in its own tile, so the row reads as icon + text\n' +
    '            // instead of an icon floating inside the text column.\n' +
    '            leading?.let {\n' +
    '                Box(\n' +
    '                    Modifier.size(30.dp).clip(Radius.tile).background(c.bgLayer2),\n' +
    '                    contentAlignment = Alignment.Center,\n' +
    '                ) { it() }\n' +
    '            }\n';
  return src.replace(a, rep);
});

// ---- 2. the search field on the section index ---------------------------------------------------
edit(D + '/feature/settings/SettingsScreen.kt', 'settings-tiles:', (src) => {
  const a = '@Composable\nprivate fun SettingsIndex(extUpdates: Int, onOpen: (SettingsSection) -> Unit) {\n';
  if (!need(src, a, 'SettingsIndex head')) return null;
  const b = '    Spacer(Modifier.height(8.dp))\n' +
    '    SettingsCard {\n' +
    '        SettingsSection.entries.forEachIndexed { i, s ->\n';
  if (!need(src, b, 'SettingsIndex body')) return null;
  let s = src.replace(a, a +
    '    // settings-tiles: the index is long enough that scrolling to find a section is worse than\n' +
    '    // typing three letters, so the list starts with a filter field.\n' +
    '    val indexContext = LocalContext.current\n' +
    '    var indexQuery by remember { mutableStateOf("") }\n');
  s = s.replace(b,
    '    Spacer(Modifier.height(8.dp))\n' +
    '    DInput(indexQuery, { indexQuery = it }, placeholder = indexContext.getString(R.string.set_search_hint))\n' +
    '    Spacer(Modifier.height(12.dp))\n' +
    '    val indexShown = SettingsSection.entries.filter {\n' +
    '        indexQuery.isBlank() || indexContext.getString(it.label).contains(indexQuery.trim(), ignoreCase = true)\n' +
    '    }\n' +
    '    if (indexShown.isEmpty()) {\n' +
    '        Spacer(Modifier.height(4.dp))\n' +
    '        Text(stringResource(R.string.set_search_empty), style = DshType.s14, color = Dsh.colors.labelTertiary)\n' +
    '        return\n' +
    '    }\n' +
    '    SettingsCard {\n' +
    '        indexShown.forEachIndexed { i, s ->\n');
  return s;
});

// ---- 3. strings --------------------------------------------------------------------------------
const addStrings = (file, pairs) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes('name="set_search_hint"')) { console.log('SKIP     ' + path.relative(root, file)); return; }
  let add = '';
  pairs.forEach(([k, v]) => { add += '    <string name="' + k + '">' + v + '</string>\n'; });
  const at = s.lastIndexOf('</resources>');
  if (at < 0) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  s = s.slice(0, at) + add + s.slice(at);
  fs.writeFileSync(file, s);
  console.log('OK       ' + path.relative(root, file));
};

addStrings(root + '/app/src/main/res/values/strings.xml', [
  ['set_search_hint', '搜索设置项'],
  ['set_search_empty', '没有匹配的设置项'],
]);
addStrings(root + '/app/src/main/res/values-en/strings.xml', [
  ['set_search_hint', 'Search settings'],
  ['set_search_empty', 'Nothing matches'],
]);
