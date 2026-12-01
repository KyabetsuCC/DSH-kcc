// patch_fix129 — ink rules: only a fenced block with its own dark backing keeps the accent ink.
// Tables, inline code and the copy page go back to the ordinary text colour.
const fs = require('fs');

const DRAWER = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt';
const CONTENT = 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Content.kt';

let bad = 0;
let done = 0;

// apply(file, kind, presentCheck, anchor, replacement)
//   kind 'add': skip when presentCheck(source) is true, otherwise require anchor.
//   kind 'sub': skip when anchor is already gone and replacement is present, otherwise require anchor.
function step(file, label, already, anchor, replacement) {
  const s = fs.readFileSync(file, 'utf8');
  if (already(s)) { console.log('SKIP     ' + label); return; }
  if (!s.includes(anchor)) { console.log('ANCHOR0  ' + label); bad++; return; }
  fs.writeFileSync(file, replacement(s));
  console.log('OK       ' + label);
  done++;
}

const IMPORT = 'import androidx.compose.ui.layout.positionInWindow\n';

step(DRAWER, 'import positionInWindow',
  s => s.includes(IMPORT),
  'import androidx.compose.ui.layout.boundsInRoot\n',
  s => s.replace('import androidx.compose.ui.layout.boundsInRoot\n',
    'import androidx.compose.ui.layout.boundsInRoot\n' + IMPORT));

step(CONTENT, 'table ink',
  s => s.includes('table = body.copy(fontSize = 13.sp, lineHeight = 22.sp),'),
  'table = body.copy(fontSize = 13.sp, lineHeight = 22.sp, color = c.business),',
  s => s.replace('table = body.copy(fontSize = 13.sp, lineHeight = 22.sp, color = c.business),',
    'table = body.copy(fontSize = 13.sp, lineHeight = 22.sp), // table-ink: back to the body ink.'));

step(CONTENT, 'inline code ink',
  s => s.includes('fontSize = body.fontSize * 0.875f, fontWeight = FontWeight(500)),'),
  'fontSize = body.fontSize * 0.875f, fontWeight = FontWeight(500), color = c.business),',
  s => s.replace('fontSize = body.fontSize * 0.875f, fontWeight = FontWeight(500), color = c.business),',
    'fontSize = body.fontSize * 0.875f, fontWeight = FontWeight(500)), // inline-code-ink: plain ink.'));

if (bad) { console.log('problems: ' + bad); process.exit(1); }
console.log('patch_fix129 done (' + done + ' changed)');
