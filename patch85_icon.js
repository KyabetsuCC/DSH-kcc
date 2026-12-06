const fs = require('fs');
if (fs.existsSync('app_icon.b64')) {
  const dir = 'app/src/main/res/drawable-nodpi';
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dir + '/app_icon.png', Buffer.from(fs.readFileSync('app_icon.b64', 'utf8').trim(), 'base64'));
  const mf = 'app/src/main/AndroidManifest.xml';
  if (fs.existsSync(mf)) {
    let m = fs.readFileSync(mf, 'utf8');
    m = m.replace(/android:icon="@mipmap\/ic_launcher"/g, 'android:icon="@drawable/app_icon"')
         .replace(/android:roundIcon="@mipmap\/ic_launcher"/g, 'android:roundIcon="@drawable/app_icon"');
    fs.writeFileSync(mf, m);
    console.log('icon manifest=', m.includes('@drawable/app_icon'));
  }
}
console.log('0.2.85 icon done');
