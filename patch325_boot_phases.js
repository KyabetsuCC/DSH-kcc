const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto')
const zipPath = path.join(__dirname, 'toolchains/out/engine/engine.zip')
if (!fs.existsSync(zipPath)) throw new Error('perf325: engine.zip missing')
const tmp = path.join(require('os').tmpdir(), 'dsh-boot-phases-' + process.pid)
fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true })
cp.execFileSync('unzip', ['-q', zipPath, '-d', tmp], { stdio: 'inherit' })
const f = path.join(tmp, 'node_modules/@deepseek-ai/dsh/lib/profile-boot-C14i-8IN.js')
let s = fs.readFileSync(f, 'utf8')
let status = []
if (s.includes('boot-probe] profile start')) status.push('already=1')
else {
  const reps = [
    ["const disposeProxy = await installProxyFromEnvironment(options.environment,", "const __bp0 = Date.now(); process.stderr.write('[boot-probe] profile start\\n');\n\tconst disposeProxy = await installProxyFromEnvironment(options.environment,"],
    ["\tconst app = {};\n\tlet disposal;", "\tconst app = {};\n\tprocess.stderr.write('[boot-probe] proxy setup ' + (Date.now() - __bp0) + 'ms\\n');\n\tlet disposal;"],
    ["\t\tconst composed = await composeProfile(options.profile, options.patchFiles, options.fromDefaultProfile, options.resolvedProfile);", "\t\tconst __bp1 = Date.now(); process.stderr.write('[boot-probe] compose start\\n');\n\t\tconst composed = await composeProfile(options.profile, options.patchFiles, options.fromDefaultProfile, options.resolvedProfile);\n\t\tprocess.stderr.write('[boot-probe] compose done ' + (Date.now() - __bp1) + 'ms\\n');"],
    ["\t\tconst ctx = await boot(NAME, rootConfig, readProfilePatches(NAME, profileContext, composed.profile), async (hostCtx) => {", "\t\tconst __bp2 = Date.now(); process.stderr.write('[boot-probe] boot start\\n');\n\t\tconst ctx = await boot(NAME, rootConfig, readProfilePatches(NAME, profileContext, composed.profile), async (hostCtx) => {"],
    ["\t\t\tawait hostCtx.plugin(PluginPackages, { resolution: composed.resolution });", "\t\t\tconst __bp3 = Date.now(); process.stderr.write('[boot-probe] plugin mount start\\n');\n\t\t\tawait hostCtx.plugin(PluginPackages, { resolution: composed.resolution });\n\t\t\tprocess.stderr.write('[boot-probe] plugin mount done ' + (Date.now() - __bp3) + 'ms\\n');"],
    ["\t\tapp.current = ctx;", "\t\tapp.current = ctx;\n\t\tprocess.stderr.write('[boot-probe] boot returned ' + (Date.now() - __bp2) + 'ms\\n');"]
  ]
  for (const [a, b] of reps) {
    const n = s.split(a).length - 1
    status.push('m' + n)
    if (n !== 1) throw new Error('perf325: expected one match, got ' + n + ' for ' + a.slice(0, 40))
    s = s.replace(a, b)
  }
  fs.writeFileSync(f, s); status.push('patched=1')
}
const py = `import sys,os,zipfile\ntmp,dst=sys.argv[1:3]\nwith zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED) as o:\n    for root,dirs,files in os.walk(tmp):\n        for f in files:\n            p=os.path.join(root,f)\n            o.write(p,os.path.relpath(p,tmp))\n`
cp.execFileSync('python3', ['-c', py, tmp, zipPath + '.new'], { stdio: 'inherit' })
fs.rmSync(zipPath); fs.renameSync(zipPath + '.new', zipPath)
const verify = cp.execFileSync('unzip', ['-p', zipPath, 'node_modules/@deepseek-ai/dsh/lib/profile-boot-C14i-8IN.js'], { encoding: 'utf8' }).includes('boot-probe] plugin mount done')
status.push('verify=' + verify); if (!verify) throw new Error('perf325 verify failed')
const hash = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex')
fs.writeFileSync(path.join(__dirname, 'toolchains/out/engine/engine.sha256'), hash + '  engine.zip\n')
fs.mkdirSync(path.join(__dirname, 'app/src/main/assets'), { recursive: true })
fs.writeFileSync(path.join(__dirname, 'app/src/main/assets/perf325-status.txt'), status.join(' ') + ' rebuilt=' + hash + '\n')
fs.rmSync(tmp, { recursive: true, force: true })
console.log('perf325 ' + status.join(' ') + ' rebuilt=' + hash)
