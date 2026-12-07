const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto')

const OLD = `const outcome = await connection.ready;`
const NEW = `const outcome = await Promise.race([connection.ready, new Promise((resolve) => { const timer = setTimeout(() => resolve({ error: void 0 }), 1500); if (typeof timer.unref === 'function') timer.unref() })]); // perf324: never block boot longer than 1.5s on one MCP server`

const repoEngine = path.join(__dirname, 'toolchains/out/engine')
const zipPath = path.join(repoEngine, 'engine.zip')
const status = []
status.push('zip=' + fs.existsSync(zipPath))
if (!fs.existsSync(zipPath)) {
  fs.writeFileSync(path.join(__dirname, 'app/src/main/assets/perf324-status.txt'), status.join('\n') + '\n')
  throw new Error('perf324: engine.zip missing')
}
const tmp = path.join(require('os').tmpdir(), 'dsh-mcp-cap-' + process.pid)
fs.rmSync(tmp, { recursive: true, force: true })
fs.mkdirSync(tmp, { recursive: true })
cp.execFileSync('unzip', ['-q', zipPath, '-d', tmp], { stdio: 'inherit' })
const f = path.join(tmp, 'node_modules/@deepseek-ai/dsh-mcp-client/lib/index.js')
if (!fs.existsSync(f)) throw new Error('perf324: mcp-client index.js missing')
let s = fs.readFileSync(f, 'utf8')
if (s.includes('perf324: never block boot')) {
  status.push('already=1')
} else {
  const n = s.split(OLD).length - 1
  status.push('matches=' + n)
  if (n !== 1) throw new Error('perf324: expected exactly one connection.ready await, got ' + n)
  s = s.replace(OLD, NEW)
  fs.writeFileSync(f, s)
  status.push('patched=1')
}
const py = `import sys,os,zipfile\ntmp,dst=sys.argv[1:3]\nwith zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED) as o:\n    for root,dirs,files in os.walk(tmp):\n        for f in files:\n            p=os.path.join(root,f)\n            o.write(p,os.path.relpath(p,tmp))\n`
cp.execFileSync('python3', ['-c', py, tmp, zipPath + '.new'], { stdio: 'inherit' })
fs.rmSync(zipPath); fs.renameSync(zipPath + '.new', zipPath)
const verify = cp.execFileSync('unzip', ['-p', zipPath, 'node_modules/@deepseek-ai/dsh-mcp-client/lib/index.js'], { encoding: 'utf8' }).includes('perf324: never block boot')
const probe = cp.execFileSync('unzip', ['-p', zipPath, 'node_modules/@dsh-android/bundle-android/android-env.cjs'], { encoding: 'utf8' }).includes('boot-probe +')
status.push('verify=' + verify, 'probe=' + probe)
if (!verify) throw new Error('perf324 verify failed')
const hash = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex')
fs.writeFileSync(path.join(repoEngine, 'engine.sha256'), hash + '  engine.zip\n')
status.push('rebuilt=' + hash)
fs.rmSync(tmp, { recursive: true, force: true })
fs.mkdirSync(path.join(__dirname, 'app/src/main/assets'), { recursive: true })
fs.writeFileSync(path.join(__dirname, 'app/src/main/assets/perf324-status.txt'), status.join('\n') + '\n')
console.log('perf324 ' + status.join(' | '))
