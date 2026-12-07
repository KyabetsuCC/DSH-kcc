#!/usr/bin/env node
// 0.3.06: flatten turn bodies into LazyColumn items (hotspot 2).
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const rel = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt';
const p = path.join(root, rel);
let src = fs.readFileSync(p, 'utf8');
if (src.includes('perf304-flatten')) { console.log('SKIP ' + rel); process.exit(0); }
const snippet = fs.readFileSync(path.join(__dirname, 'chat304.kt'), 'utf8');
const start = src.indexOf('@Composable\nfun ChatStream(');
const end = src.indexOf('@Composable\nprivate fun TurnView(');
if (start < 0 || end < 0 || end <= start) throw new Error('ANCHOR ChatStream/TurnView');
src = src.slice(0, start) + snippet + '\n' + src.slice(end);
if (!src.includes('import androidx.compose.runtime.mutableStateMapOf')) {
  const a = 'import androidx.compose.runtime.mutableStateOf';
  if (!src.includes(a)) throw new Error('ANCHOR import');
  src = src.replace(a, 'import androidx.compose.runtime.mutableStateMapOf\n' + a);
}
fs.writeFileSync(p, src);
console.log('OK  ' + rel);
