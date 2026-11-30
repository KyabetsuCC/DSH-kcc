/* patch_fix93: the quiet paper pass — settings cards float a little, rows read like a grouped
 * iOS list, and the chat page gets the same rhythm.
 * paper-skin: purely visual (shadows, weights, spacing). No logic, no theme-level animation.
 * Idempotent: every edit checks for its marker first and returns null (SKIP) when it is there.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';

const D = root + '/app/src/main/java/io/github/jackwener/dsh';

const edit = (file, fn) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes('paper-skin')) { console.log('SKIP     ' + path.relative(root, file)); return; }
  const out = fn(src);
  if (out == null) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + path.relative(root, file));
};

const need = (src, s, what) => {
  if (!src.includes(s)) { console.log('  missing anchor: ' + what); return false; }
  return true;
};

// ---- 1. settings card: a hair of elevation, so the card separates from the page ----------------
edit(D + '/core/designsystem/Primitives.kt', (src) => {
  let s = src;
  const a = '/** dsh settings card: R20, 0.5 dp border-l4, bg-layer-2; rows separated by hairlines. */\n' +
    '@Composable\n' +
    'fun SettingsCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {\n' +
    '    val c = Dsh.colors\n' +
    '    Column(modifier.fillMaxWidth().clip(Radius.xl).background(c.bgLayer2).border(Hairline, c.borderL4, Radius.xl), content = content)\n' +
    '}\n';
  if (!need(s, a, 'SettingsCard')) return null;
  s = s.replace(a,
    '/**\n' +
    ' * dsh settings card: R20, 0.5 dp border-l4, bg-layer-2; rows separated by hairlines.\n' +
    ' * paper-skin: a 2 dp ambient shadow lifts the card off the page the way a grouped iOS list\n' +
    ' * does; the border stays so the edge is still crisp in dark mode where shadows vanish.\n' +
    ' */\n' +
    '@Composable\n' +
    'fun SettingsCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {\n' +
    '    val c = Dsh.colors\n' +
    '    Column(\n' +
    '        modifier.fillMaxWidth()\n' +
    '            .shadow(2.dp, Radius.xl, clip = false, ambientColor = Color(0x12000000), spotColor = Color(0x18000000))\n' +
    '            .clip(Radius.xl)\n' +
    '            .background(c.bgLayer2)\n' +
    '            .border(Hairline, c.borderL4, Radius.xl),\n' +
    '        content = content,\n' +
    '    )\n' +
    '}\n');

  // ---- 2. rows: tighter description, medium title.
  const b = '        val base = Modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(horizontal = 16.dp, vertical = 12.dp)\n';
  if (!need(s, b, 'row padding')) return null;
  s = s.replace(b, '        val base = Modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(horizontal = 16.dp, vertical = 11.dp)\n');

  const t = '                Text(title, style = DshType.s14, color = titleColor)\n';
  if (!need(s, t, 'row title stacked')) return null;
  s = s.split(t).join('                Text(title, style = DshType.s14m, color = titleColor)\n');
  const t2 = '                Text(title, style = DshType.s14, color = titleColor)\n';
  s = s.split(t2).join('                Text(title, style = DshType.s14m, color = titleColor)\n');

  const d = '                if (description != null) Text(description, style = DshType.xs13, color = c.labelTertiary)\n';
  if (!need(s, d, 'row description')) return null;
  s = s.split(d).join('                if (description != null) Text(description, style = DshType.xxs12, color = c.labelTertiary)\n');

  // ---- 3. group title: a little more air above.
  const g = "    Text(text, Modifier.padding(start = 4.dp, top = 20.dp, bottom = 8.dp), style = DshType.xs13m, color = Dsh.colors.labelTertiary)\n";
  if (!need(s, g, 'group title')) return null;
  s = s.replace(g, "    Text(text, Modifier.padding(start = 16.dp, top = 24.dp, bottom = 8.dp), style = DshType.xs13m, color = Dsh.colors.labelTertiary)\n");

  // ---- 4. top bar: a hairline under the title, so scrolling content never smears into it.
  const tb = '    Row(modifier.fillMaxWidth().height(56.dp).padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {\n';
  if (!need(s, tb, 'DTopBar row')) return null;
  s = s.replace(tb,
    '    Column(modifier.fillMaxWidth()) {\n' +
    '    Row(Modifier.fillMaxWidth().height(56.dp).padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {\n');
  const tbEnd = '        actions()\n    }\n}\n\n/** Empty-state text block. */';
  if (!need(s, tbEnd, 'DTopBar end')) return null;
  s = s.replace(tbEnd,
    '        actions()\n    }\n' +
    '    Box(Modifier.fillMaxWidth().height(Hairline).background(Dsh.colors.borderL2))\n' +
    '}\n}\n\n/** Empty-state text block. */');

  return s;
});
