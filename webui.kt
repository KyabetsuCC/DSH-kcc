package io.github.jackwener.dsh.core.extensions

import android.content.Context
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.File

/**
 * The 「界面仅网页端」 fallback.
 *
 * A package whose manifest says `dsh.client.platform: "web"` ships pages, panels or a settings card for dsh's
 * desktop web client. DSH for Android has no web client, so that part never appears; the 插件 page says so
 * instead of looking broken. Newer engines report it as `rows[].client` — for an engine that does not, the app
 * reads the manifests of the profile's `node_modules` itself, so the note still shows up.
 */
object WebUiManifests {
    private val cache = HashMap<String, String?>()
    private val json = Json { ignoreUnknownKeys = true }

    /** A resolver for [ExtensionsClient] that answers `platform` for a module name. */
    fun platformer(context: Context): (String) -> String? = { module -> platform(context, module) }

    fun platform(context: Context, module: String): String? {
        if (module.isBlank()) return null
        synchronized(cache) { if (cache.containsKey(module)) return cache[module] }
        val value = read(context, module)
        synchronized(cache) { cache[module] = value }
        return value
    }

    private fun read(context: Context, module: String): String? {
        val profiles = File(context.filesDir, "dsh-home/profiles").listFiles()?.filter { it.isDirectory } ?: return null
        for (profile in profiles) {
            val manifest = File(profile, "node_modules/$module/package.json")
            if (!manifest.isFile) continue
            val platform = try {
                val dsh = json.parseToJsonElement(manifest.readText()).jsonObject["dsh"] as? JsonObject
                (dsh?.get("client") as? JsonObject)?.get("platform")?.jsonPrimitive?.content
            } catch (e: Exception) {
                null
            }
            if (!platform.isNullOrBlank()) return platform
        }
        return null
    }
}

/** Fills [ExtRow.client] from the package manifests for the rows an engine did not annotate. */
fun ExtList.withWebUi(webUiOf: (String) -> String?): ExtList {
    if (plugins.isEmpty()) return this
    return copy(plugins = plugins.map { p ->
        if (p.rows.isEmpty() || p.rows.all { it.client != null }) p
        else p.copy(rows = p.rows.map { r ->
            if (r.client != null) r else webUiOf(r.module)?.let { r.copy(client = it) } ?: r
        })
    })
}
