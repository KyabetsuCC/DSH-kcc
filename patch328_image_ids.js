// patch328: 图片气泡点不开——把 imageIds 真正填进 UserMsg。
// 用法 node patch328_image_ids.js [repoRoot]（幂等）
const fs = require('fs')
const path = require('path')
const root = process.argv[2] || '.'
const PROJ = 'app/src/main/java/io/github/jackwener/dsh/core/session/Projection.kt'
const f = path.join(root, PROJ)
if (!fs.existsSync(f)) { console.error('patch328: missing ' + PROJ); process.exit(1) }
let s = fs.readFileSync(f, 'utf8')
let changed = false

function rep(from, to, label) {
  if (s.includes(to)) { console.log('SKIP ' + label); return }
  const n = s.split(from).length - 1
  if (n !== 1) { console.error('patch328: anchor ' + label + ' count=' + n); return }
  s = s.replace(from, to)
  changed = true
  console.log('OK ' + label)
}

if (!s.includes('fun imageIdsOf(')) {
  rep(
    'private fun countOf(content: JsonElement?, type: String) = (content as? JsonArray)?.count { (it as? JsonObject)?.s("type") == type } ?: 0',
    'private fun countOf(content: JsonElement?, type: String) = (content as? JsonArray)?.count { (it as? JsonObject)?.s("type") == type } ?: 0\n'
      + '\n/** patch328: a message\'s image attachment ids (sha256 hex, no scheme), in order. */\n'
      + 'private fun imageIdsOf(content: JsonElement?): List<String> = (content as? JsonArray)?.mapNotNull { part ->\n'
      + '    ((part as? JsonObject)?.o("attachment"))?.s("attachmentId")?.substringAfterLast(\':\')\n'
      + '} ?: emptyList()',
    'imageIdsOf helper',
  )
}

const start = s.indexOf('data class UserMsg(')
if (start < 0) { console.error('patch328: UserMsg data class not found'); process.exit(1) }
const open = s.indexOf('(', start)
let depth = 0, close = -1
for (let i = open; i < s.length; i++) {
  const c = s[i]
  if (c === '(') depth++
  else if (c === ')') { depth--; if (depth === 0) { close = i; break } }
}
if (close < 0) { console.error('patch328: unbalanced UserMsg(...)'); process.exit(1) }
const params = s.slice(open + 1, close)
if (params.includes('imageIds')) console.log('SKIP UserMsg.imageIds param')
else {
  const multi = params.includes('\n')
  const head = params.replace(/\s+$/, '').replace(/,\s*$/, '')
  const tail = multi
    ? ',\n    val imageIds: List<String> = emptyList()\n'
    : ', val imageIds: List<String> = emptyList()'
  s = s.slice(0, open + 1) + head + tail + s.slice(close)
  changed = true
  console.log('OK UserMsg.imageIds param')
}

let added = 0
s = s.replace(/UserMsg\((?:[^()]|\([^()]*\))*\)/g, (call) => {
  if (!call.includes('countOf(content') || call.includes('imageIds')) return call
  added++
  return call.slice(0, -1) + ', imageIds = imageIdsOf(content))'
})
if (added) { changed = true; console.log('OK ' + added + ' construction site(s)') }
else console.log('SKIP construction sites')

fs.writeFileSync(f, s)
console.log(changed ? 'patch328: done' : 'patch328: nothing to do')
