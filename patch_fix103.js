/* patch_fix103: a failed turn should read as one block, not as loose red text.
 * error-card: the error row gets a soft tinted card with a hairline, so a long turn that died is
 * visually one event with its explanation and its two buttons — not five disconnected lines.
 * Idempotent: the marker comment is the check.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';
const f = D + '/feature/conversation/Stream.kt';
const src = fs.readFileSync(f, 'utf8');
if (src.includes('// error-card:')) {
  console.log('SKIP     ' + path.relative(root, f));
} else {
  const head = '    Row(Modifier.padding(top = 12.dp)) {\n' +
    '        Box(Modifier.padding(top = 5.dp).size(10.dp).clip(CircleShape).background(c.error))\n' +
    '        Spacer(Modifier.width(8.dp))\n';
  const tail = '        }\n    }\n}\n\n/**\n * A turn that ended with work left';
  if (!src.includes(head)) { console.log('ANCHOR0  head'); process.exit(1); }
  if (!src.includes(tail)) { console.log('ANCHOR0  tail'); process.exit(1); }
  let s = src.replace(head,
    '    // error-card: one tinted block per failed turn, so the cause, the detail and the two ways\n' +
    '    // out stay visually together.\n' +
    '    Box(\n' +
    '        Modifier.fillMaxWidth().padding(top = 12.dp).clip(Radius.lg)\n' +
    '            .background(c.error.copy(alpha = 0.10f))\n' +
    '            .border(1.dp, c.error.copy(alpha = 0.28f), Radius.lg)\n' +
    '            .padding(horizontal = 12.dp, vertical = 10.dp),\n' +
    '    ) {\n' +
    '    Row {\n' +
    '        Box(Modifier.padding(top = 5.dp).size(10.dp).clip(CircleShape).background(c.error))\n' +
    '        Spacer(Modifier.width(8.dp))\n');
  s = s.replace(tail, '        }\n    }\n    }\n}\n\n/**\n * A turn that ended with work left');
  if (!s.includes('import androidx.compose.foundation.border')) {
    s = s.replace('import androidx.compose.foundation.background\n', 'import androidx.compose.foundation.background\nimport androidx.compose.foundation.border\n');
  }
  fs.writeFileSync(f, s);
  console.log('OK       ' + path.relative(root, f));
}
