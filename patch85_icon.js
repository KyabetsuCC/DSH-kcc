const fs = require('fs');
if (fs.existsSync('app_icon.b64')) {
  const raw = fs.readFileSync('app_icon.b64');
  const png = (raw.length > 4 && raw[0] === 0x89 && raw[1] === 0x50) ? raw : Buffer.from(raw.toString('utf8').trim(), 'base64');
  const dir = 'app/src/main/res/drawable-nodpi';
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dir + '/app_icon.png', png);
  const mf = 'app/src/main/AndroidManifest.xml';
  if (fs.existsSync(mf)) {
    let m = fs.readFileSync(mf, 'utf8');
    m = m.replace(/android:icon="@mipmap\/ic_launcher"/g, 'android:icon="@drawable/app_icon"')
         .replace(/android:roundIcon="@mipmap\/ic_launcher"/g, 'android:roundIcon="@drawable/app_icon"');
    fs.writeFileSync(mf, m);
    console.log('icon manifest=', m.includes('@drawable/app_icon'));
  }
}
console.log('0.2.93 icon done');
