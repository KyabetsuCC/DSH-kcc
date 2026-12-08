#!/usr/bin/env node
// perf311: cache parsed markdown ASTs and reuse style bundles across stream ticks.
// 已停用（0.3.29）：这个补丁用 dshmarkdown311.kt 整段替换 DshMarkdown，把此前补丁加进
// 这个函数里的东西全冲掉了——表格 maxLines 修复、代码块复制按钮、font-scale-live、
// read-lead、inline-chip 全部退回上游原样（表现为表格又被截成一行省略号）。
// 现在直接跳过；AST 缓存等以后用「增量注入」的方式重做，不再整段替换。
console.log('perf311: skipped (it replaced DshMarkdown and reverted table/copy/font-scale fixes)');
process.exit(0);
