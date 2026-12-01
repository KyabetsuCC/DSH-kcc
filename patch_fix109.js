/* patch_fix109: strings for the editable price table.
 * price-book-strings: the page opened from the usage screen needs its labels in both locales.
 * Idempotent: the key check.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
for (const lang of ['values', 'values-en']) {
  const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
  if (!fs.existsSync(sf)) { console.log('SKIP     ' + path.relative(root, sf) + ' (absent)'); continue; }
  let x = fs.readFileSync(sf, 'utf8');
  if (x.includes('name="price_book"')) { console.log('SKIP     ' + path.relative(root, sf)); continue; }
  const zh = lang === 'values';
  const add = [
    '    <string name="price_book">' + (zh ? '价格表' : 'Price table') + '</string>',
    '    <string name="price_book_desc">' + (zh ? '按模型改单价，已发生的花费不会变' : 'Per-model prices; days already counted keep their cost') + '</string>',
    '    <string name="price_book_hint">' + (zh ? '输入 / 缓存读 / 输出，美元每百万 token。留空按内置价。' : 'Input / cached input / output, USD per million tokens. Empty means built-in.') + '</string>',
    '',
  ].join('\n');
  x = x.replace('</resources>', add + '</resources>');
  fs.writeFileSync(sf, x);
  console.log('OK       ' + path.relative(root, sf));
}

/* Also the empty-state line for the price page. */
for (const lang of ['values', 'values-en']) {
  const sf = root + '/app/src/main/res/' + lang + '/strings.xml';
  if (!fs.existsSync(sf)) continue;
  let x = fs.readFileSync(sf, 'utf8');
  if (x.includes('name="price_book_empty"')) continue;
  const line = lang === 'values' ? '还没有可以定价的模型（用量里没出现过）' : 'No models to price yet';
  x = x.replace('</resources>', '    <string name="price_book_empty">' + line + '</string>\n</resources>');
  fs.writeFileSync(sf, x);
  console.log('OK       ' + path.relative(root, sf) + ' (empty)');
}
