const fs = require('fs');
for (const f of ['app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt','pets.kt']) {
  if (!fs.existsSync(f)) continue;
  let s = fs.readFileSync(f, 'utf8');
  // The 5th species exposed a stale 4-slot shelf; keep the four stable companions for this build.
  s = s.replace(/\n\s*R\.drawable\.pet_fox,/, '');
  s = s.replace(/\.filter \{ \(mask shr it\) and 1 == 1 \}/, '.filter { (mask shr it) and 1 == 1 && it < 4 }');
  s = s.replace('fun plan(i: Int, work: Boolean) {', 'fun plan(i: Int, work: Boolean) {\n        if (i !in shelf.air.indices || i >= 4) return');
  // Never draw a 5th companion while the shelf mismatch is being investigated.
  s = s.replace('if (i !in shelf.air.indices) return@forEach', 'if (i !in shelf.air.indices || i >= 4) return@forEach');
  s = s.replace('if (i !in shelf.air.indices) return@forEachIndexed', 'if (i !in shelf.air.indices || i >= 4) return@forEachIndexed');
  fs.writeFileSync(f, s);
}
const sf='app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
if(fs.existsSync(sf)){let t=fs.readFileSync(sf,'utf8');const a=t.indexOf('Text("Fox"');if(a>=0){const b=t.indexOf('val cactusOn',a);if(b>a)t=t.slice(0,a)+t.slice(b);}fs.writeFileSync(sf,t);}
console.log('0.2.79 stable-four applied');
