// patch_fix132 — the drawer's own rows stop painting grey plates over the picture: "new conversation"
// keeps plain white type, and the conversation you are in says so with the accent colour instead.
const fs = require('fs');
const F = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt';
let s = fs.readFileSync(F, 'utf8');
let bad = 0, n = 0;

function step(label, already, anchor, repl) {
  if (already(s)) { console.log('SKIP     ' + label); return; }
  if (!s.includes(anchor)) { console.log('ANCHOR0  ' + label); bad++; return; }
  s = s.replace(anchor, repl);
  console.log('OK       ' + label);
  n++;
}

// 1. the new-conversation plate is gone; the label stays white.
step('new session plate',
  s => s.includes('drawer-flat-new'),
  '.clip(Radius.md).background(c.hoverSolid).pressable(onNew, Radius.md), // compact-tight:',
  '.clip(Radius.md).background(androidx.compose.ui.graphics.Color.Transparent).pressable(onNew, Radius.md), // compact-tight: // drawer-flat-new');

// 2. the running conversation is not a plate either (no trailing comment: the modifier chain goes on).
step('session plate',
  s => s.includes('.clip(Radius.md).background(androidx.compose.ui.graphics.Color.Transparent)\n            .graphicsLayer(alpha = if (dragging)'),
  '.clip(Radius.md).background(if (selected) c.sidebarActive else androidx.compose.ui.graphics.Color.Transparent)\n            .graphicsLayer(alpha = if (dragging)',
  '.clip(Radius.md).background(androidx.compose.ui.graphics.Color.Transparent)\n            .graphicsLayer(alpha = if (dragging)');

// 3. …its title carries the accent instead.
step('session title ink',
  s => s.includes('color = if (selected) c.business else if (s.archived)'),
  'color = if (s.archived) c.labelCaption else c.labelPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)',
  'color = if (selected) c.business else if (s.archived) c.labelCaption else c.labelPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis) // drawer-flat-title:');

fs.writeFileSync(F, s);
if (bad) { console.log('problems: ' + bad); process.exit(1); }
console.log('patch_fix132 done (' + n + ' changed)');
