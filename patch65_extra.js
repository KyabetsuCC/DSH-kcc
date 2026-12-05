// 0.2.65: phrase packs from dsh-status-rotator, praying ball text, new icon.
const fs = require('fs');
const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = process.cwd();
const IDS = ['deepseek', 'coding', 'sysadmin', 'slacking', 'internet-memes', 'daily'];

function curlTo(url, out) {
  const r = spawnSync('curl', ['-fsSL', '--max-time', '60', '-o', out, url], { stdio: 'ignore' });
  return r.status === 0 && fs.existsSync(out) && fs.statSync(out).size > 1000;
}

function loadConfig() {
  const local = path.join(ROOT, 'status-config.json');
  if (fs.existsSync(local) && fs.statSync(local).size > 10000) return JSON.parse(fs.readFileSync(local, 'utf8'));
  const tmp = '/tmp/status-config.json';
  if (!curlTo('https://raw.githubusercontent.com/01Virex/dsh-status-rotator/main/config.example.json', tmp) &&
      !curlTo('https://api.github.com/repos/01Virex/dsh-status-rotator/contents/config.example.json?ref=main', tmp)) {
    throw new Error('status config download failed');
  }
  let j = JSON.parse(fs.readFileSync(tmp, 'utf8'));
  if (j.content) j = JSON.parse(Buffer.from(j.content, 'base64').toString('utf8'));
  return j;
}

function uniq(a) {
  const seen = new Set();
  return a.filter(x => typeof x === 'string' && x.trim() && !seen.has(x) && seen.add(x));
}

function pools(cfg) {
  const out = { zh: { thinking: [], running: [], long: [] }, en: { thinking: [], running: [], long: [] } };
  for (const id of IDS) {
    const p = cfg.packs.find(x => x.id === id);
    if (!p) continue;
    for (const lang of ['zh', 'en']) {
      const ph = (p.phrases && p.phrases[lang]) || {};
      for (const phase of ['thinking', 'running', 'long']) {
        out[lang][phase].push(...(ph[phase] || []));
      }
    }
  }
  for (const lang of ['zh', 'en']) for (const phase of ['thinking', 'running', 'long']) out[lang][phase] = uniq(out[lang][phase]);
  out.zh.thinking.unshift('少女祈祷中…');
  out.en.thinking.unshift('Praying…');
  out.zh.thinking = uniq(out.zh.thinking);
  out.en.thinking = uniq(out.en.thinking);
  return out;
}

function kstr(s) {
  return '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/\r/g, '\\r').replace(/\n/g, '\\n') + '"';
}

function listLiteral(a) {
  if (!a.length) return 'listOf("…")';
  return 'listOf(\n        ' + a.map(kstr).join(',\n        ') + '\n    )';
}

function writePhrases(cfg) {
  const p = pools(cfg);
  const code = `package io.github.jackwener.dsh.feature.conversation

/** Generated from dsh-status-rotator packs: ${IDS.join(', ')}; 0.2.65. */
object StatusPhrases {
    private val zhThinking = ${listLiteral(p.zh.thinking)}
    private val zhRunning = ${listLiteral(p.zh.running)}
    private val zhLong = ${listLiteral(p.zh.long)}
    private val enThinking = ${listLiteral(p.en.thinking)}
    private val enRunning = ${listLiteral(p.en.running)}
    private val enLong = ${listLiteral(p.en.long)}

    /** thinking (<45s) -> running (45s-3m) -> long (>3m). */
    fun phrases(elapsedMs: Long): List<String> {
        val zh = java.util.Locale.getDefault().language == "zh"
        val phase = when {
            elapsedMs >= 180_000L -> 2
            elapsedMs >= 45_000L -> 1
            else -> 0
        }
        return when {
            zh && phase == 2 -> zhLong
            zh && phase == 1 -> zhRunning
            zh -> zhThinking
            phase == 2 -> enLong
            phase == 1 -> enRunning
            else -> enThinking
        }
    }
}
`;
  fs.mkdirSync('app/src/main/java/io/github/jackwener/dsh/feature/conversation', { recursive: true });
  fs.writeFileSync('app/src/main/java/io/github/jackwener/dsh/feature/conversation/StatusPhrases.kt', code);
  console.log('phrases', p.zh.thinking.length, p.zh.running.length, p.zh.long.length, '/', p.en.thinking.length, p.en.running.length, p.en.long.length);
}

function patchStream() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt';
  let s = fs.readFileSync(file, 'utf8');
  const a = s.indexOf('    val phrases = if');
  const b = s.indexOf('    val text = if', a);
  if (a < 0 || b < 0) throw new Error('phrase block not found');
  s = s.slice(0, a) + '    val phrases = StatusPhrases.phrases(elapsedMs)\n' + s.slice(b);
  fs.writeFileSync(file, s);
}

function patchStrings() {
  const f = 'app/src/main/res/values/strings.xml';
  let s = fs.readFileSync(f, 'utf8');
  s = s.replace('<string name="status_thinking">思考中…</string>', '<string name="status_thinking">祈祷中…</string>');
  fs.writeFileSync(f, s);
  const e = 'app/src/main/res/values-en/strings.xml';
  let t = fs.readFileSync(e, 'utf8');
  t = t.replace('<string name="status_thinking">Thinking…</string>', '<string name="status_thinking">Praying…</string>');
  fs.writeFileSync(e, t);
}

function patchIcon() {
  const b64 = path.join(ROOT, 'app_icon.b64');
  if (!fs.existsSync(b64)) { console.log('icon: no app_icon.b64, skipped'); return; }
  fs.mkdirSync('app/src/main/res/drawable-nodpi', { recursive: true });
  fs.writeFileSync('app/src/main/res/drawable-nodpi/app_icon.png', Buffer.from(fs.readFileSync(b64, 'utf8').trim(), 'base64'));
  const m = 'app/src/main/AndroidManifest.xml';
  let s = fs.readFileSync(m, 'utf8');
  s = s.replace('android:icon="@mipmap/ic_launcher"', 'android:icon="@drawable/app_icon"');
  fs.writeFileSync(m, s);
}

const cfg = loadConfig();
writePhrases(cfg);
patchStream();
patchStrings();
patchIcon();
console.log('0.2.65 extras applied');
