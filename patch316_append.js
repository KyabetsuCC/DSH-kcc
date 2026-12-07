#!/usr/bin/env node
const fs=require('fs'),path=require('path');
const root=__dirname;
const f=path.join(root,'app/src/main/java/io/github/jackwener/dsh/core/session/SessionStore.kt');
let s=fs.readFileSync(f,'utf8');
if(s.includes('perf316-parallel-parse')){console.log('perf316 already applied');process.exit(0)}
const old=`        val events = dao.events(sessionId).let { rows -> withContext(Dispatchers.Default) { rows.map { it.toLogged() } } }`;
const neu=`        // perf316-parallel-parse: JSON of a long log is CPU-bound; parse in chunks on all Default workers.
        val events = dao.events(sessionId).let { rows ->
            withContext(Dispatchers.Default) {
                val t0 = System.currentTimeMillis()
                val parsed = if (rows.size < 400) rows.map { it.toLogged() } else coroutineScope {
                    rows.chunked(256).map { part -> async { part.map { it.toLogged() } } }.awaitAll().flatten()
                }
                android.util.Log.i(TAG, "session $sessionId parsed \${rows.size} events in \${System.currentTimeMillis() - t0}ms")
                parsed
            }
        }`;
if(!s.includes(old)){console.error('perf316 anchor missing');process.exit(1)}
s=s.replace(old,neu);
if(!s.includes('import kotlinx.coroutines.async')) s=s.replace('import kotlinx.coroutines.CompletableDeferred','import kotlinx.coroutines.CompletableDeferred\nimport kotlinx.coroutines.async\nimport kotlinx.coroutines.awaitAll\nimport kotlinx.coroutines.coroutineScope');
fs.writeFileSync(f,s);
console.log('perf316 applied');
