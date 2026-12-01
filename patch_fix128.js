// patch_fix128 — the copy page gets a firm backing: it was riding on the translucent page colour,
// so the wallpaper showed through the code and made it hard to read.
const fs = require('fs');
const F = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/CopyPage.kt';
let s = fs.readFileSync(F, 'utf8');
const from = 'Column(Modifier.fillMaxSize().background(c.bgBase).statusBarsPadding().navigationBarsPadding().padding(horizontal = 12.dp)) {';
if (!s.includes(from)) { console.log('ANCHOR MISS'); process.exit(1); }
s = s.replace(from, 'Column(Modifier.fillMaxSize().background(c.bgBase.copy(alpha = 0.94f)).statusBarsPadding().navigationBarsPadding().padding(horizontal = 12.dp)) { // copy-solid:');
const card = 'Column(Modifier.fillMaxWidth().clip(Radius.md).background(c.bgLayer1).padding(12.dp)) {';
if (s.includes(card)) s = s.replace(card, 'Column(Modifier.fillMaxWidth().clip(Radius.md).background(c.bgLayer1.copy(alpha = 0.96f)).padding(12.dp)) { // copy-solid:');
fs.writeFileSync(F, s);
console.log('ok ' + F);
