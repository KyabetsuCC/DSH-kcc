const fs = require('fs');
const BASE = 'app/src/main/java/io/github/jackwener/dsh/';
let p = fs.readFileSync(BASE + 'feature/conversation/Pets.kt', 'utf8');
// Restore the nullable guard so drawProp still compiles.
p = p.replace(/\n    return\n    val pw = propSheet\.width/, '\n    if (propIdx < 0 || propSheet == null) return\n    val pw = propSheet.width');
// Disable prop drawing entirely: the sheet was landing as a block behind dragon/cactus.
p = p.split('drawProp(propSheet, propIdx, dst, dy)').join('// props disabled');
fs.writeFileSync(BASE + 'feature/conversation/Pets.kt', p);
console.log('0.2.83 applied');
