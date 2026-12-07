#!/usr/bin/env node
// perf311: cache parsed markdown ASTs and reuse style bundles across stream ticks.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'app/src/main/java/io/github/jackwener/dsh/core/designsystem/Content.kt');
const snippet = fs.readFileSync(path.join(__dirname, 'dshmarkdown311.kt'), 'utf8');
const gradle = path.join(__dirname, 'app/build.gradle.kts');
let g = fs.readFileSync(gradle, 'utf8');
if (!g.includes('multiplatform-markdown-renderer:0.46.0')) {
  g = g.replace('    implementation(libs.markdown.m3)', '    implementation(libs.markdown.m3)\n    implementation("com.mikepenz:multiplatform-markdown-renderer:0.46.0")');
  fs.writeFileSync(gradle, g);
  console.log('perf311 gradle: core markdown compile dependency added');
}
let s = fs.readFileSync(file, 'utf8');
if (s.includes('perf311: ASTs survive')) { console.log('perf311 already applied'); process.exit(0); }
s = s.replace('import com.mikepenz.markdown.model.markdownPadding',
  'import com.mikepenz.markdown.model.markdownPadding\nimport com.mikepenz.markdown.model.State\nimport com.mikepenz.markdown.model.parseMarkdown\nimport androidx.compose.runtime.LaunchedEffect\nimport kotlinx.coroutines.Dispatchers\nimport kotlinx.coroutines.withContext');
const start = s.indexOf('@Composable\nfun DshMarkdown(');
const endMark = '/** dsh CodeBlock / TerminalBlock';
const end = s.indexOf(endMark, start);
if (start < 0 || end < 0) throw new Error('perf311: DshMarkdown block anchors missing');
s = s.slice(0, start) + snippet + '\n\n' + s.slice(end);
fs.writeFileSync(file, s);
console.log('perf311 OK: markdown AST cache + stable styles');