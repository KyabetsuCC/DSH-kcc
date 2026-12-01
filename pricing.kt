package io.github.jackwener.dsh.core.session

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** USD per 1M tokens for one model. */
data class ModelPrice(val input: Double, val cachedInput: Double, val output: Double)

/**
 * Token -> money, for the cost rows (the engine counts tokens, never money).
 *
 * DeepSeek rows use the peak/off-peak weighted average: peak is Mon-Fri 01:00-04:00 and
 * 06:00-10:00 UTC (7 h x 5 d = 20.8% of the week) and costs twice the off-peak rate, so the
 * average is 1.2083 x off-peak. Currency is USD by default (the official tables are dollars);
 * [currency] switches the display to yuan at [cnyRate].
 */
object Pricing {
    private val table: List<Pair<String, ModelPrice>> = listOf(
        "deepseek-v4.1-flash" to ModelPrice(0.1813, 0.00363, 0.7250),
        "deepseek-v4-pro" to ModelPrice(0.7977, 0.02658, 2.3916),
        "deepseek-flash" to ModelPrice(0.1813, 0.00363, 0.7250),
        "deepseek-v4-flash" to ModelPrice(0.1813, 0.00363, 0.7250),
        "minimax-m3.1-flash" to ModelPrice(0.15, 0.015, 0.6),
        "minimax-m3" to ModelPrice(0.3, 0.06, 1.2),
        "glm-5.3-flash" to ModelPrice(0.15, 0.03, 0.5),
        "glm-5.3" to ModelPrice(1.4, 0.26, 4.4),
        "glm-4.7" to ModelPrice(0.6, 0.11, 2.2),
        "claude-haiku-5-5" to ModelPrice(0.1, 0.01, 0.5),
        "claude-opus-5-5" to ModelPrice(4.0, 0.2, 20.0),
        "claude-sonnet" to ModelPrice(3.0, 0.3, 15.0),
        "gpt-6-astra" to ModelPrice(10.0, 1.0, 50.0),
        "nemotron" to ModelPrice(0.0, 0.0, 0.0),
    )

    private val FREE = ModelPrice(0.0, 0.0, 0.0)

    /** "USD" or "CNY": what the cost rows print. */
    var currency by mutableStateOf("USD")
    /** Yuan per dollar, used while [currency] is CNY. */
    var cnyRate by mutableStateOf(6.67)
    /** USD per day (YYYY-MM-DD), summed over the models that spent it; filled from usage_model. */
    var dayCosts: Map<String, Double> by mutableStateOf(emptyMap())

    /** The model the open conversation runs; the cost rows price their tokens with it. */
    var model by mutableStateOf<String?>(null)

    // price-book: prices the user typed win over the built-in table.
    private var custom: Map<String, ModelPrice> = emptyMap()
    fun setCustom(map: Map<String, ModelPrice>) { custom = map }
    fun customPrices(): Map<String, ModelPrice> = custom
    fun knownIds(): List<String> = (table.map { it.first } + custom.keys).distinct().sorted()
    fun builtIn(id: String): ModelPrice? = table.firstOrNull { id == it.first }?.second

    fun priceOf(id: String?): ModelPrice? {
        val m = id?.lowercase() ?: return null
        if (m.isEmpty()) return null
        // "…-free" variants and the like cost nothing, whatever their base model's price is.
        if (m.contains("-free") || m.contains("free-") || m.endsWith("free")) return FREE
        custom[id]?.let { return it }
        custom[m]?.let { return it }
        return table.firstOrNull { m.contains(it.first) }?.second
    }

    /** USD for one usage record; null when the model has no price row (nothing is printed then). */
    fun cost(usage: Usage, id: String? = model): Double? {
        if (usage.isEmpty) return null
        val p = priceOf(id) ?: return null
        val prompt = usage.uncached.toDouble() + usage.cacheWrite.toDouble()
        return (prompt * p.input + usage.cacheRead.toDouble() * p.cachedInput + usage.output.toDouble() * p.output) / 1_000_000.0
    }

    fun format(usd: Double): String {
        val cny = currency == "CNY"
        val v = if (cny) usd * cnyRate else usd
        val sym = if (cny) "¥" else "$"
        val body = when {
            v == 0.0 -> "0"
            v >= 1.0 -> String.format(java.util.Locale.US, "%.2f", v)
            v >= 0.01 -> String.format(java.util.Locale.US, "%.3f", v)
            else -> String.format(java.util.Locale.US, "%.4f", v)
        }
        return sym + body
    }
}

// price-book: money already counted stays counted. The first time a day+model shows up its cost is
// written here, and every later read uses that number, so editing the price table cannot rewrite
// what past days already cost.
object CostBook {
    private var frozen: Map<String, Double> = emptyMap()
    private var loaded = false

    private fun file(ctx: android.content.Context) = java.io.File(ctx.filesDir, "cost-book.json")

    @Synchronized
    fun load(ctx: android.content.Context) {
        if (loaded) return
        loaded = true
        frozen = runCatching {
            val f = file(ctx)
            if (!f.exists()) return@runCatching emptyMap<String, Double>()
            val o = org.json.JSONObject(f.readText())
            val m = HashMap<String, Double>()
            o.keys().forEach { k -> m[k] = o.optDouble(k, 0.0) }
            m
        }.getOrDefault(emptyMap())
    }

    @Synchronized
    fun get(ctx: android.content.Context, day: String, model: String): Double? {
        load(ctx)
        return frozen["$day|$model"]
    }

    @Synchronized
    fun freeze(ctx: android.content.Context, day: String, model: String, usd: Double) {
        load(ctx)
        val k = "$day|$model"
        if (frozen.containsKey(k)) return
        frozen = frozen + (k to usd)
        runCatching {
            val o = org.json.JSONObject()
            frozen.forEach { (key, v) -> o.put(key, v) }
            file(ctx).writeText(o.toString())
        }
    }

    /** price-book: today keeps moving, so its number is rewritten on every look instead of frozen once. */
    @Synchronized
    fun put(ctx: android.content.Context, day: String, model: String, usd: Double) {
        load(ctx)
        val k = "$day|$model"
        if (frozen[k] == usd) return
        frozen = frozen + (k to usd)
        runCatching {
            val o = org.json.JSONObject()
            frozen.forEach { (key, v) -> o.put(key, v) }
            file(ctx).writeText(o.toString())
        }
    }

    private fun priceFile(ctx: android.content.Context) = java.io.File(ctx.filesDir, "prices.json")

    @Synchronized
    fun loadPrices(ctx: android.content.Context) {
        runCatching { if (priceFile(ctx).exists()) Pricing.setCustom(decode(priceFile(ctx).readText())) }
    }

    @Synchronized
    fun savePrices(ctx: android.content.Context, map: Map<String, ModelPrice>) {
        Pricing.setCustom(map)
        runCatching { priceFile(ctx).writeText(encode(map)) }
    }

    fun decode(json: String?): Map<String, ModelPrice> = runCatching {
        if (json.isNullOrBlank()) emptyMap<String, ModelPrice>() else {
            val o = org.json.JSONObject(json)
            val m = HashMap<String, ModelPrice>()
            o.keys().forEach { k ->
                val e = o.optJSONObject(k) ?: return@forEach
                m[k] = ModelPrice(e.optDouble("i", 0.0), e.optDouble("c", 0.0), e.optDouble("o", 0.0))
            }
            m
        }
    }.getOrDefault(emptyMap())

    fun encode(map: Map<String, ModelPrice>): String = runCatching {
        val o = org.json.JSONObject()
        map.forEach { (k, p) ->
            o.put(k, org.json.JSONObject().put("i", p.input).put("c", p.cachedInput).put("o", p.output))
        }
        o.toString()
    }.getOrDefault("{}")
}
