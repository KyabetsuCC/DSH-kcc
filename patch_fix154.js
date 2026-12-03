// webui: tell the 插件 page that a plugin's UI lives in dsh's desktop web client (the phone has none).
const fs = require('fs')
let ok = 0, skip = 0, fail = 0
function patch(rel, anchor, replacement, label, done) {
  let s
  try { s = fs.readFileSync(rel, 'utf8') } catch (e) { console.log('MISSING ' + label + ' ' + rel); fail++; return }
  if (done && s.includes(done)) { console.log('SKIP ' + label); skip++; return }
  const i = s.indexOf(anchor)
  if (i < 0) { console.log('ANCHOR ' + label + ' ' + rel); fail++; return }
  s = s.slice(0, i) + replacement + s.slice(i + anchor.length)
  fs.writeFileSync(rel, s)
  console.log('OK ' + label)
  ok++
}
const EXT = 'app/src/main/java/io/github/jackwener/dsh/core/extensions/'
const FEAT = 'app/src/main/java/io/github/jackwener/dsh/feature/extensions/'

patch(EXT + 'ExtModels.kt',
  '    /** Explicit per-row switch state when the engine reports one; otherwise derived from [phase]. */\n    val enabled: Boolean? = null,\n) {',
  '    /** Explicit per-row switch state when the engine reports one; otherwise derived from [phase]. */\n    val enabled: Boolean? = null,\n' +
  '    /**\n' +
  '     * `dsh.client.platform` of the row (its) package ("web"): it has a browser face (pages, panels, a settings\n' +
  '     * card) that only dsh (its) web client renders. The phone ships no web client, so that part never shows.\n' +
  '     * Reported by the engine; an older engine leaves it null and the app fills it in from the manifest.\n' +
  '     */\n' +
  '    val client: String? = null,\n) {',
  'ExtRow.client', 'val client: String? = null')

patch(EXT + 'ExtModels.kt',
  '    val descriptionText: String? get() = description?.get()?.takeIf { it.isNotBlank() }',
  '    val descriptionText: String? get() = description?.get()?.takeIf { it.isNotBlank() }\n' +
  '    /** Some row of this plugin has a web-client face ([ExtRow.client]). */\n' +
  '    val webUi: Boolean get() = rows.any { it.client != null }\n' +
  '    /** ...and it offers nothing else: enabled here, but the phone has nothing to open. */\n' +
  '    val webOnly: Boolean get() = status == ExtStatus.ACTIVE && rows.isNotEmpty() && rows.all { it.client != null } &&\n' +
  '        tools.isEmpty() && skills.isEmpty() && commands.isEmpty()',
  'ExtPlugin.webUi', 'val webUi: Boolean')

patch(EXT + 'ExtensionsClient.kt',
  'class ExtensionsClient(private val rpc: ExtRpc) {',
  'class ExtensionsClient(private val rpc: ExtRpc, private val webUiOf: (String) -> String? = { null }) {',
  'client.ctor', 'private val webUiOf')

patch(EXT + 'ExtensionsClient.kt',
  '    suspend fun list(): ExtList = call(ExtMethods.LIST, ExtList.serializer())',
  '    suspend fun list(): ExtList = call(ExtMethods.LIST, ExtList.serializer()).withWebUi(webUiOf)',
  'client.list', '.withWebUi(webUiOf)')

patch(EXT + 'ExtensionsRepository.kt',
  '    val client = ExtensionsClient { method, params -> engine.control().request(method, params) }',
  '    val client = ExtensionsClient({ method, params -> engine.control().request(method, params) },\n' +
  '        webUiOf = WebUiManifests.platformer(context))',
  'repo.client', 'WebUiManifests.platformer(context)')

patch(FEAT + 'PluginDetail.kt',
  '        p.descriptionText?.let { Text(it, Modifier.padding(start = 16.dp, end = 16.dp, bottom = 12.dp), style = DshType.xs13, color = c.labelSecondary) }',
  '        p.descriptionText?.let { Text(it, Modifier.padding(start = 16.dp, end = 16.dp, bottom = 12.dp), style = DshType.xs13, color = c.labelSecondary) }\n' +
  '        // Its pages / panels / settings card belong to the web client, which the phone does not have.\n' +
  '        if (p.webUi) SettingsRow(stringResource(R.string.ext_web_ui_title), listOfNotNull(\n' +
  '            stringResource(R.string.ext_web_ui_desc),\n' +
  '            stringResource(if (p.webOnly) R.string.ext_web_ui_only else R.string.ext_web_ui_host),\n' +
  '            if (p.rows.any { it.configurable && it.entryId != null }) stringResource(R.string.ext_web_ui_settings) else null,\n' +
  '        ).joinToString("\\n"), leading = { StateDot(DotKind.Info) })',
  'detail.webui', 'R.string.ext_web_ui_title')

patch(FEAT + 'ExtensionsScreen.kt',
  '    if (p.update != null && !p.update.compatible) parts += stringResource(R.string.ext_update_needs_app, p.update.version)',
  '    if (p.webUi) parts += stringResource(if (p.webOnly) R.string.ext_status_web_only else R.string.ext_status_web_ui)\n' +
  '    if (p.update != null && !p.update.compatible) parts += stringResource(R.string.ext_update_needs_app, p.update.version)',
  'screen.status', 'R.string.ext_status_web_ui')

const ZH = '    <string name="mode_tool_extensions_desc">插件和 MCP 服务提供的工具</string>\n</resources>'
patch('app/src/main/res/values/strings_extensions.xml', ZH,
  '    <string name="mode_tool_extensions_desc">插件和 MCP 服务提供的工具</string>\n' +
  '    <string name="ext_status_web_ui">界面仅网页端</string>\n' +
  '    <string name="ext_status_web_only">仅网页端可用</string>\n' +
  '    <string name="ext_web_ui_title">界面部分只在网页端显示</string>\n' +
  '    <string name="ext_web_ui_desc">这个插件带有网页客户端的界面（设置页、侧栏或面板），只在电脑端 dsh 网页里显示。Android 版没有网页界面，这部分不会出现。</string>\n' +
  '    <string name="ext_web_ui_host">它的工具、命令等其他部分照常工作。</string>\n' +
  '    <string name="ext_web_ui_only">它在手机上没有提供工具、命令或技能，功能主要在这些界面里，所以启用后没有可打开的内容。</string>\n' +
  '    <string name="ext_web_ui_settings">它的配置可以在下方「设置」里修改。</string>\n</resources>',
  'strings.zh', 'ext_web_ui_title')

const EN = '    <string name="mode_tool_extensions_desc">Tools from plugins and MCP servers</string>\n</resources>'
patch('app/src/main/res/values-en/strings_extensions.xml', EN,
  '    <string name="mode_tool_extensions_desc">Tools from plugins and MCP servers</string>\n' +
  '    <string name="ext_status_web_ui">UI is web-only</string>\n' +
  '    <string name="ext_status_web_only">Web client only</string>\n' +
  '    <string name="ext_web_ui_title">Its UI only shows in the web client</string>\n' +
  '    <string name="ext_web_ui_desc">This plugin has web-client UI (a settings page, sidebar or panels) that only dsh\\\'s desktop web client shows. DSH for Android has no web client, so that part does not appear.</string>\n' +
  '    <string name="ext_web_ui_host">Its tools, commands and other parts work as usual.</string>\n' +
  '    <string name="ext_web_ui_only">It adds no tools, commands or skills here; what it offers is in that UI, so on the phone there is nothing to open.</string>\n' +
  '    <string name="ext_web_ui_settings">Its configuration can be changed under Settings below.</string>\n</resources>',
  'strings.en', 'ext_web_ui_title')

console.log('\nRESULT ok=' + ok + ' skip=' + skip + ' fail=' + fail)
if (fail > 0) process.exit(1)
