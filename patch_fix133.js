// patch_fix133 — strings for the bubble border dial and the bubble width dial.
const fs = require('fs');
let bad = 0, n = 0;

function add(file, label, after, lines) {
  let s = fs.readFileSync(file, 'utf8');
  if (lines.every(l => s.includes(l))) { console.log('SKIP     ' + label); return; }
  if (!s.includes(after)) { console.log('ANCHOR0  ' + label); bad++; return; }
  s = s.replace(after, after + lines.join('\n') + '\n');
  fs.writeFileSync(file, s);
  console.log('OK       ' + label);
  n++;
}

add('app/src/main/res/values/strings.xml', 'zh bubble border',
  '    <string name="bubble_alpha_setting">气泡不透明度</string>', [
  '    <string name="bubble_border_setting">气泡边框颜色</string>',
  '    <string name="bubble_border_follow">跟随状态</string>',
  '    <string name="bubble_width_setting">气泡最长宽度</string>',
]);

add('app/src/main/res/values-en/strings.xml', 'en bubble border',
  '    <string name="bubble_alpha_setting">Bubble opacity</string>', [
  '    <string name="bubble_border_setting">Bubble border colour</string>',
  '    <string name="bubble_border_follow">Follow status</string>',
  '    <string name="bubble_width_setting">Bubble max width</string>',
]);

if (bad) { console.log('problems: ' + bad); process.exit(1); }
console.log('patch_fix133 done (' + n + ' changed)');
