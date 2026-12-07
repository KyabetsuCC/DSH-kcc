const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'js','packages','bundle-android'),ef=path.join(root,'android-env.cjs'),mf=path.join(root,'main.mjs');
const ENV="if(isMainThread&&env.DSH_BOOT_PROBE!=='0'){\nconst t0=Date.now(),w=process.stderr.write.bind(process.stderr)\nprocess.stderr.write=function(c,e,b){try{return w(String(c).replace(/^(?=.)/gm,'[+'+(Date.now()-t0)+'ms] '),e,b)}catch{return w(c,e,b)}}\nconst M=require('node:module'),old=M._load\nM._load=function(r,p,i){const s=process.hrtime.bigint();try{return old.apply(this,arguments)}finally{const ms=Number(process.hrtime.bigint()-s)/1e6;if(ms>=40&&!String(r).startsWith('node:'))w('[boot-probe +'+(Date.now()-t0)+'ms] require '+r+' '+ms.toFixed(0)+'ms\\n')}}\nif(typeof globalThis.fetch==='function'){const f=globalThis.fetch;globalThis.fetch=async function(i,o){const u=typeof i==='string'?i:(i&&i.url)||'',s=performance.now();try{const r=await f.apply(this,arguments);w('[boot-probe +'+(Date.now()-t0)+'ms] fetch '+u+' '+(performance.now()-s).toFixed(0)+'ms '+r.status+'\\n');return r}catch(e){w('[boot-probe +'+(Date.now()-t0)+'ms] fetch '+u+' '+(performance.now()-s).toFixed(0)+'ms ERR '+(e&&e.message)+'\\n');throw e}}}\nw('[boot-probe +'+(Date.now()-t0)+'ms] preload installed\\n')\n}";
let e=fs.readFileSync(ef,'utf8');
if(!e.includes('boot-probe +')){fs.writeFileSync(ef,e+ENV);console.log('perf318 env patched')}else console.log('perf318 env already');
let m=fs.readFileSync(mf,'utf8');
if(!m.includes('boot-probe] main start')){
m=m.replace("import { installCrashRecorder, markBoot, prepareBoot } from '@dsh-android/plugin-extensions/boot.js'\n","$&\nprocess.stderr.write('[boot-probe] main start\\n')\n");
m=m.replace("const boot = prepareBoot(process.env)\n","const boot = prepareBoot(process.env)\nprocess.stderr.write('[boot-probe] prepareBoot done\\n')\n");
m=m.replace("const { runCli } = await import('@deepseek-ai/dsh/lib/bin.js')\n","process.stderr.write('[boot-probe] bin import start\\n')\n$&process.stderr.write('[boot-probe] bin import done\\n')\n");
m=m.replace("await runCli({ packageManager: boot.packageManager })\n","process.stderr.write('[boot-probe] runCli start\\n')\n$&process.stderr.write('[boot-probe] runCli returned\\n')\n");
fs.writeFileSync(mf,m);console.log('perf318 main patched')}else console.log('perf318 main already');
