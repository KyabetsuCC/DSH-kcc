const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto')
const ENV = `if(isMainThread&&env.DSH_BOOT_PROBE!=='0'){
const t0=Date.now(),w=process.stderr.write.bind(process.stderr)
process.stderr.write=function(c,e,b){try{return w(String(c).replace(/^(?=.)/gm,'[+'+(Date.now()-t0)+'ms] '),e,b)}catch{return w(c,e,b)}}
const M=require('node:module'),old=M._load
M._load=function(r,p,i){const s=process.hrtime.bigint();try{return old.apply(this,arguments)}finally{const ms=Number(process.hrtime.bigint()-s)/1e6;if(ms>=40&&!String(r).startsWith('node:'))w('[boot-probe +'+(Date.now()-t0)+'ms] require '+r+' '+ms.toFixed(0)+'ms\\n')}}
if(typeof globalThis.fetch==='function'){const f=globalThis.fetch;globalThis.fetch=async function(i,o){const u=typeof i==='string'?i:(i&&i.url)||'',s=performance.now();try{const r=await f.apply(this,arguments);w('[boot-probe +'+(Date.now()-t0)+'ms] fetch '+u+' '+(performance.now()-s).toFixed(0)+'ms '+r.status+'\\n');return r}catch(e){w('[boot-probe +'+(Date.now()-t0)+'ms] fetch '+u+' '+(performance.now()-s).toFixed(0)+'ms ERR '+(e&&e.message)+'\\n');throw e}}}
w('[boot-probe +'+(Date.now()-t0)+'ms] preload installed\\n')
}`
const MARKERS = [
  ["import { installCrashRecorder, markBoot, prepareBoot } from '@dsh-android/plugin-extensions/boot.js'\n", "$&\nprocess.stderr.write('[boot-probe] main start\\n')\n"],
  ["const boot = prepareBoot(process.env)\n", "$&\nprocess.stderr.write('[boot-probe] prepareBoot done\\n')\n"],
  ["const { runCli } = await import('@deepseek-ai/dsh/lib/bin.js')\n", "process.stderr.write('[boot-probe] bin import start\\n')\n$&process.stderr.write('[boot-probe] bin import done\\n')\n"],
  ["await runCli({ packageManager: boot.packageManager })\n", "process.stderr.write('[boot-probe] runCli start\\n')\n$&process.stderr.write('[boot-probe] runCli returned\\n')\n"],
]
const status = []
function patchDir(root, label) {
  const ef = path.join(root, 'node_modules/@dsh-android/bundle-android/android-env.cjs')
  const mf = path.join(root, 'node_modules/@dsh-android/bundle-android/main.mjs')
  if (!fs.existsSync(ef) || !fs.existsSync(mf)) { status.push(label + ':missing main=' + fs.existsSync(mf) + ' env=' + fs.existsSync(ef)); return false }
  let e = fs.readFileSync(ef, 'utf8'), changed = false
  if (!e.includes('boot-probe +')) { fs.writeFileSync(ef, e + '\n' + ENV + '\n'); changed = true }
  let m = fs.readFileSync(mf, 'utf8')
  if (!m.includes('boot-probe] main start')) {
    for (const [from, to] of MARKERS) {
      if (!m.includes(from)) { status.push(label + ':marker missing ' + from.slice(0, 35)); return false }
      m = m.replace(from, to)
    }
    fs.writeFileSync(mf, m); changed = true
  }
  status.push(label + ':changed=' + changed)
  return changed
}
const repoEngine = path.join(__dirname, 'toolchains/out/engine')
const zipPath = path.join(repoEngine, 'engine.zip')
status.push('zip=' + fs.existsSync(zipPath) + ' root=' + __dirname)
if (fs.existsSync(zipPath)) {
  const tmp = path.join(require('os').tmpdir(), 'dsh-probe-engine-' + process.pid)
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true })
  cp.execFileSync('unzip', ['-q', zipPath, '-d', tmp], { stdio: 'inherit' })
  const changed = patchDir(tmp, 'engine.zip')
  if (changed) {
    const py = `import sys,os,zipfile\ntmp,dst=sys.argv[1:3]\nwith zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED) as o:\n    for root,dirs,files in os.walk(tmp):\n        for f in files:\n            p=os.path.join(root,f)\n            o.write(p,os.path.relpath(p,tmp))\n`
    cp.execFileSync('python3', ['-c', py, tmp, zipPath + '.new'], { stdio: 'inherit' })
    fs.rmSync(zipPath); fs.renameSync(zipPath + '.new', zipPath)
    const verify = cp.execFileSync('unzip', ['-p', zipPath, 'node_modules/@dsh-android/bundle-android/android-env.cjs'], { encoding: 'utf8' }).includes('boot-probe +')
    status.push('verify=' + verify)
    if (!verify) throw new Error('perf318 verify failed')
    const hash = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex')
    fs.writeFileSync(path.join(repoEngine, 'engine.sha256'), hash + '  engine.zip\n')
    status.push('rebuilt=' + hash)
  }
  fs.rmSync(tmp, { recursive: true, force: true })
}
patchDir(path.join(__dirname, 'js/packages/bundle-android'), 'js')
const assetDir = path.join(__dirname, 'app/src/main/assets')
fs.mkdirSync(assetDir, { recursive: true })
fs.writeFileSync(path.join(assetDir, 'perf318-status.txt'), status.join('\n') + '\n')
console.log('perf318 ' + status.join(' | '))
