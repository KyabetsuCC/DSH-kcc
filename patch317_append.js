#!/usr/bin/env node
const fs=require('fs'),path=require('path');
const root=__dirname;
const f=path.join(root,'app/src/main/java/io/github/jackwener/dsh/MainActivity.kt');
let s=fs.readFileSync(f,'utf8');
if(s.includes('perf317-early-session')){console.log('perf317 already applied');process.exit(0)}
const anchor=`        setContent {\n            val vm: MainViewModel = hiltViewModel()`;
if(!s.includes(anchor)){console.error('perf317 anchor missing');process.exit(1)}
const add=`        // perf317-early-session: read the latest conversation while the first frame is composed, so the\n        // HomeViewModel open below gets an already-parsed log instead of starting the read after composition.\n        lifecycleScope.launch(Dispatchers.Default) {\n            runCatching {\n                val latest = sessions.conversations.first().firstOrNull()?.id\n                if (latest != null) sessions.state(latest)\n            }\n        }\n`;
s=s.replace(anchor, add+anchor);
if(!s.includes('import kotlinx.coroutines.Dispatchers')) s=s.replace('import kotlinx.coroutines.flow.map','import kotlinx.coroutines.Dispatchers\nimport kotlinx.coroutines.flow.first\nimport kotlinx.coroutines.flow.map');
fs.writeFileSync(f,s);
console.log('perf317 applied');
