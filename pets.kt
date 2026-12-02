// pet-stage: the whole shelf owns one gesture layer; HomeScreen mounts it with the pet-dock marker.
/*
 * pets.kt — pixel companions that live on the input box.
 *
 * The sprites are 160×55 px sheets: 5 pose rows (idle, walk, happy, sleep, peek) × 8 frames of
 * 20×11 px, drawn at native resolution with nearest-neighbour filtering so the pixels stay
 * crisp at any density.
 *
 * Motion runs on the frame clock, not on a 100 ms timer: positions are integrated with the real
 * delta between frames, so walking and the drop after a lift are smooth instead of stepping ten
 * times a second.
 *
 * Companions stand along the top edge of the composer, remember where they were dragged, and
 * now and then stroll to a new spot with the walk cycle, facing the way they go. They keep a
 * body's width between them, so a walker stops at its neighbour instead of standing inside it.
 *
 * Dragging is handled by the row itself, not by the moving sprite: one stationary node receives
 * the press, finds whichever companion is under the finger, and from then on owns the gesture.
 * That keeps the finger's coordinates stable (a moving node would feed its own offset back into
 * the delta and make the sprite jitter), and it means a press lands on the companion you see
 * rather than on whatever box it happens to be drawn in. Lifted off its feet, a companion can be
 * carried over the others; when the finger lets go gravity drops it back onto the composer,
 * where it lands with a small squash and settles beside whoever is already there.
 *
 * On its own a companion picks a mood every few seconds: a stroll, a look around, a nap, a prop
 * to fiddle with, or just standing there. While the agent works it bobs on the spot like it is
 * typing, and when a turn finishes the whole shelf cheers.
 */
package io.github.jackwener.dsh.feature.conversation

import android.content.Context
import android.graphics.BitmapFactory
import io.github.jackwener.dsh.R
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.requiredHeight
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.absoluteValue
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

private const val PET_COLS = 8
private const val PET_ROWS = 48
private const val PET_CELL_W = 20f
private const val PET_CELL_H = 11f
/** Rows of head above the body in the sprite sheets, and the sheets' full cell height. */
private const val PET_HEAD = 9f
private const val PET_SHEET_H = 20f
// pose-48: the whole rig, in sheet order. Every row is one of the original's 48 moods, and a
// mood brings its own prop and its own little mark (a quill while writing, a flame while firing),
// so nothing has to be layered on afterwards.
private const val POSE_IDLE = 0
private const val POSE_WALK = 1
private const val POSE_SLEEP = 2
private const val POSE_FLAT = 3
private const val POSE_DANGLE = 4
private const val POSE_WRITE = 5
private const val POSE_HAPPY = 6
private const val POSE_PET = 7
private const val POSE_JIGGLE = 8
private const val POSE_PEEK = 9
private const val POSE_ANGRY = 10
private const val POSE_GROOM = 11
private const val POSE_TILT = 12
private const val POSE_WOW = 13
private const val POSE_SULK = 14
private const val POSE_POLISH = 15
private const val POSE_CHASE = 16
private const val POSE_STRETCH = 17
private const val POSE_SPIN = 18
private const val POSE_STICKS = 19
private const val POSE_GREET = 20
private const val POSE_BALANCE = 21
private const val POSE_WORRY = 22
private const val POSE_SALUTE = 23
private const val POSE_CARRY = 24
private const val POSE_EAT = 25
private const val POSE_FISH = 26
private const val POSE_CAT_STRETCH = 27
private const val POSE_FLAME = 28
private const val POSE_SPOUT = 29
private const val POSE_LETTER = 30
private const val POSE_RICKROLL = 31
private const val POSE_READ = 32
private const val POSE_YAWN = 33
private const val POSE_WAVE = 34
private const val POSE_PLAN = 35
private const val POSE_GOAL = 36
private const val POSE_BOOST = 37
private const val POSE_TEAM = 38
private const val POSE_SURF = 39
private const val POSE_COMPACT = 40
private const val POSE_SCHEDULE = 41
private const val POSE_GRILL = 42
private const val POSE_BOOK = 43
private const val POSE_BULB = 44
private const val POSE_NIGHT = 45
private const val POSE_COFFEE = 46
private const val POSE_DONUT = 47
private const val PROP_CELLS = 4
/** pet_syms.png: one 20×24 cell per mark — the 20×11 sprite box plus 13 px of head above it. */
private const val SYM_HEAD = 13f
private const val SYM_CELLS = 10
/** Per-species scale so the short ones do not look sunk next to the tall ones. */
private val PET_FIT = floatArrayOf(1f, 1f, 1f, 1f)
private const val EMOTE_BANG = 0
private const val EMOTE_Q = 1
private const val EMOTE_HEART = 2
private const val EMOTE_NOTE = 3
private const val EMOTE_SPARK = 4
private const val EMOTE_SWEAT = 6
private const val EMOTE_Z2 = 8
/** What each species pops above its head when it is pleased with itself. */
private val EMOTE_BY_SPECIES = intArrayOf(EMOTE_BANG, EMOTE_Q, EMOTE_SPARK, EMOTE_HEART)
private val PET_HEIGHT = 26.dp

/* What a companion is up to while nobody is holding it. Pose moods sit below DO_WAIT, so a
 * companion's "doing" value is simply the sheet row it is showing. */
private const val DO_WAIT = 100
private const val DO_STROLL = 101
private const val DO_LOOK = 102
private const val DO_NAP = 103
private const val DO_PROP = 104

/** While a turn runs, each species kicks in with the chores its rig has: the crab boosts a chest
 * and tidies, the cat checks the schedule and reads, the dragon grills, the whale surfs. */
private val POSE_WORK = arrayOf(
    intArrayOf(POSE_BOOST, POSE_COMPACT, POSE_TEAM, POSE_SURF),
    intArrayOf(POSE_SCHEDULE, POSE_BOOK, POSE_BULB, POSE_TEAM),
    intArrayOf(POSE_GRILL, POSE_TEAM, POSE_BOOST),
    intArrayOf(POSE_SURF, POSE_BOOK, POSE_BULB),
)

/** Each species only does the poses its own body has: a whale does not groom fur. */
private val POSE_MOODS = arrayOf(
    intArrayOf(
        POSE_WOW, POSE_SULK, POSE_SPIN, POSE_WAVE, POSE_STICKS, POSE_SALUTE, POSE_BALANCE,
        POSE_HAPPY, POSE_POLISH, POSE_WRITE, POSE_READ, POSE_CARRY, POSE_CHASE, POSE_EAT,
        POSE_LETTER, POSE_RICKROLL, POSE_DONUT, POSE_GOAL,
    ),
    intArrayOf(
        POSE_GROOM, POSE_CAT_STRETCH, POSE_STRETCH, POSE_YAWN, POSE_ANGRY, POSE_TILT,
        POSE_SULK, POSE_SPIN, POSE_EAT, POSE_FISH, POSE_NIGHT, POSE_DONUT, POSE_LETTER,
        POSE_BALANCE, POSE_WAVE, POSE_STICKS,
    ),
    intArrayOf(
        POSE_FLAME, POSE_SPIN, POSE_WAVE, POSE_SALUTE, POSE_WOW, POSE_BALANCE, POSE_CARRY,
        POSE_COFFEE, POSE_TILT, POSE_GOAL, POSE_PLAN, POSE_STICKS, POSE_HAPPY,
    ),
    intArrayOf(
        POSE_SPOUT, POSE_BALANCE, POSE_WAVE, POSE_WORRY, POSE_SULK, POSE_FISH, POSE_NIGHT,
        POSE_STRETCH, POSE_TILT, POSE_EAT, POSE_DONUT, POSE_HAPPY, POSE_CAT_STRETCH,
    ),
)

/** The mark that comes with a pose, or -1 for none. */
private fun markFor(pose: Int): Int = when (pose) {
    POSE_ANGRY -> EMOTE_BANG
    POSE_YAWN -> EMOTE_Z2
    POSE_GROOM, POSE_WAVE -> EMOTE_NOTE
    POSE_STRETCH, POSE_FLAME, POSE_SPOUT -> EMOTE_SPARK
    POSE_TILT -> EMOTE_Q
    POSE_SPIN -> EMOTE_SPARK
    POSE_SULK -> EMOTE_SWEAT
    POSE_READ -> EMOTE_NOTE
    POSE_POLISH -> EMOTE_SPARK
    else -> -1
}

/** The four species, in bit order: 0 clawd, 1 cat, 2 dragon, 3 whale. */
private val PET_SHEETS = intArrayOf(
    R.drawable.pet_clawd,
    R.drawable.pet_cat,
    R.drawable.pet_dragon,
    R.drawable.pet_whale,
)

/** Where each companion stands, kept in the app's SharedPreferences (-1 = never dragged). */
object PetState {
    private const val FILE = "dsh-ui"
    private const val X = "pet_x_"
    private val fr = floatArrayOf(-1f, -1f, -1f, -1f)
    private var loaded = false

    fun load(context: Context) {
        if (loaded) return
        loaded = true
        val p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        for (i in fr.indices) fr[i] = p.getFloat(X + i, -1f)
    }

    fun saved(i: Int): Float = fr[i.coerceIn(0, fr.size - 1)]

    fun save(context: Context, i: Int, f: Float) {
        fr[i.coerceIn(0, fr.size - 1)] = f
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putFloat(X + i, f).apply()
    }
}

/** Which companion the finger is holding right now, if any (-1 = none). Drawn last, on top. */
private object PetGrip {
    var species by mutableStateOf(-1)
}

/**
 * Every mutable bit of one companion. Positions and heights are frame-driven float states, so the
 * draw pass follows the finger and gravity smoothly; the behaviour clock decides which pose row
 * to use and when to wander off.
 */
private class PetShelf {
    /** Frame counter: bumped once per frame so layout and draw know the shelf moved. */
    var rev by mutableIntStateOf(0)
    val x = FloatArray(4)
    val air = FloatArray(4)
    val bob = FloatArray(4)
    val squash = FloatArray(4)
    val cheer = FloatArray(4)
    val jiggle = FloatArray(4)
    val pose = IntArray(4) { POSE_IDLE }
    val frame = IntArray(4)
    val facing = IntArray(4) { 1 }
    val prop = IntArray(4) { -1 }
    val emote = IntArray(4) { -1 }
    val emoteT = FloatArray(4)
    val vy = FloatArray(4)
    val phase = FloatArray(4)
    val left = FloatArray(4)
    val goal = FloatArray(4) { Float.NaN }
    val doing = IntArray(4)
    val stack = IntArray(4) { -1 }
}

@Composable
fun PetStage(modifier: Modifier = Modifier, working: Boolean = false) {
    if (!io.github.jackwener.dsh.core.data.UiPrefs.petsOn) return
    PetState.load(LocalContext.current)
    val density = LocalDensity.current
    val context = LocalContext.current
    val mask = io.github.jackwener.dsh.core.data.UiPrefs.petMask
    val shown = remember(mask) { PET_SHEETS.indices.filter { (mask shr it) and 1 == 1 } }
    if (shown.isEmpty()) return
    val n = shown.size
    val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)
    val petWidthPx = with(density) { petWidth.toPx() }
    // The cactus ornament stands at the far right, so the companions stop a little short of it.
    val plantOn = io.github.jackwener.dsh.core.data.UiPrefs.petPlant
    val reserve = if (plantOn) petWidth * 1.27f else 8.dp
    val roomPx = with(density) { (LocalConfiguration.current.screenWidthDp.dp - petWidth - reserve).toPx() }
        .coerceAtLeast(1f)
    // One body's width of breathing room: how close two companions may stand.
    val gapPx = petWidthPx * 0.72f
    val liftPx = with(density) { 112.dp.toPx() }
    val petHeightPx = with(density) { PET_HEIGHT.toPx() }
    // A mark's cell is drawn over the sprite's box plus the headroom above it.
    // The cell is 20 px wide and 24 px tall, so it scales with the sprite: 24/11 of a pet height.
    val markHeight = PET_HEIGHT * (24f / 11f)
    // Four pixels lower than the rig: over the head, not floating above it.
    val markShift = petHeightPx * ((SYM_HEAD - 4f) / 11f)
    val gravity = with(density) { 2600.dp.toPx() }
    val walkPx = with(density) { 20.dp.toPx() }
    val shelf = remember(mask) { PetShelf() }
    // Per-companion cooldown so a meeting is an event, not a loop.
    val pairCd = remember(mask) { FloatArray(4) }

    fun settleFor(v: Float): Float = v.coerceIn(0f, roomPx)

    // What a companion can stand on: the composer, or the head of one standing right below it.
    // stack-back: a companion let go above another one's head settles on that head and rides
    // along when the one below walks. Move out from under it and it falls back to the floor.
    fun floorFor(i: Int, cur: Float): Float {
        var best = -1
        var bestTop = -1f
        shown.forEach { o ->
            if (o != i && abs(shelf.x[o] - shelf.x[i]) < petWidthPx * 0.55f) {
                val top = shelf.air[o] + petHeightPx
                if (cur >= top - petHeightPx * 0.06f && top > bestTop) {
                    bestTop = top
                    best = o
                }
            }
        }
        if (best >= 0) {
            shelf.stack[i] = best
            return bestTop
        }
        return 0f
    }

    // Dropping a companion onto another one's head is the only way a pile forms.
    // stack-back: let go above a companion's head and the companion stays up there.
    fun stackOf(i: Int) {
        var best = -1
        var bestTop = Float.MAX_VALUE
        shown.forEach { o ->
            if (o != i && abs(shelf.x[o] - shelf.x[i]) < petWidthPx * 0.55f) {
                val top = shelf.air[o] + petHeightPx
                val over = shelf.air[i] - top
                if (over > -petHeightPx * 0.35f && over < petHeightPx * 1.2f && top < bestTop) {
                    bestTop = top
                    best = o
                }
            }
        }
        if (best >= 0) {
            shelf.stack[i] = best
            shelf.x[i] = shelf.x[best]
            shelf.air[i] = bestTop
            shelf.vy[i] = 0f
        } else {
            shelf.stack[i] = -1
        }
    }

    fun plan(i: Int, work: Boolean) {
        // Steady state is standing about and the odd stroll. Poses are a treat, and only while
        // the agent is busy, so a quiet screen stays quiet.
        val roll = Random.nextFloat()
        when {
            roll < if (work) 0.14f else 0.20f -> {
                val list = POSE_MOODS[i]
                shelf.doing[i] = list[Random.nextInt(list.size)]
                shelf.left[i] = 2.4f + Random.nextFloat() * 2.6f
            }
            roll < if (work) 0.34f else 0.46f -> {
                shelf.doing[i] = DO_WAIT
                shelf.left[i] = 5f + Random.nextFloat() * 6f
            }
            roll < if (work) 0.62f else 0.82f -> {
                shelf.doing[i] = DO_STROLL
                // Half the strolls head for a neighbour, so the companions actually meet.
                val mate = shown.firstOrNull { it != i && shelf.x[it] > 0f }
                shelf.goal[i] = if (mate != null && Random.nextFloat() < 0.22f) {
                    val sign = if (shelf.x[mate] > roomPx / 2f) -1f else 1f
                    (shelf.x[mate] + sign * petWidthPx * 1.5f).coerceIn(0f, roomPx)
                } else {
                    // Never aim at a spot that is already occupied: stopping there would overlap.
                    var spot = (0.02f + Random.nextFloat() * 0.96f) * roomPx
                    var guard = 0
                    while (guard++ < 6 && shown.any { it != i && abs(shelf.x[it] - spot) < petWidthPx * 1.1f }) {
                        spot = (0.02f + Random.nextFloat() * 0.96f) * roomPx
                    }
                    spot
                }
                shelf.left[i] = 12f
            }
            roll < if (work) 0.78f else 0.91f -> {
                shelf.doing[i] = DO_LOOK
                shelf.left[i] = 2.4f + Random.nextFloat() * 2.2f
            }
            work && roll < 0.90f -> {
                val chores = POSE_WORK[i]
                shelf.doing[i] = when {
                    Random.nextFloat() < 0.34f -> POSE_READ
                    Random.nextFloat() < 0.34f -> POSE_PLAN
                    else -> chores[Random.nextInt(chores.size)]
                }
                shelf.left[i] = 2.4f + Random.nextFloat() * 2f
            }
            !work && roll < 0.97f -> {
                shelf.doing[i] = if (Random.nextFloat() < 0.35f) POSE_FLAT else DO_NAP
                shelf.left[i] = 12f + Random.nextFloat() * 10f
            }
            else -> {
                shelf.doing[i] = DO_WAIT
                shelf.left[i] = 5f + Random.nextFloat() * 5f
            }
        }
        if (shelf.doing[i] != DO_STROLL) shelf.goal[i] = Float.NaN
    }

    LaunchedEffect(mask, roomPx) {
        shown.forEachIndexed { k, i ->
            val saved = PetState.saved(i)
            val f = if (saved < 0f) (if (n == 1) 0.55f else 0.12f + k.toFloat() * (0.76f / (n - 1))) else saved
            shelf.x[i] = (f * roomPx).coerceIn(0f, roomPx)
            shelf.left[i] = 0.3f + Random.nextFloat() * 1.6f
            shelf.phase[i] = Random.nextFloat() * 3f
        }
    }
    // One frame loop for the whole shelf: gravity, strolling, moods and the animation clock.
    LaunchedEffect(mask, roomPx, working) {
        var last = 0L
        while (true) {
            withFrameNanos { now ->
                val dt = if (last == 0L) 0.016f else ((now - last) / 1_000_000_000.0).toFloat().coerceIn(0.001f, 0.05f)
                last = now
                shown.forEach { i ->
                    shelf.phase[i] += dt
                    if (shelf.cheer[i] > 0f) shelf.cheer[i] = (shelf.cheer[i] - dt).coerceAtLeast(0f)
                    if (shelf.jiggle[i] > 0f) shelf.jiggle[i] = (shelf.jiggle[i] - dt).coerceAtLeast(0f)
                    if (shelf.squash[i] > 0f) shelf.squash[i] = (shelf.squash[i] - dt / 0.20f).coerceAtLeast(0f)
                    // A passenger is glued to its carrier; if the carrier is grabbed it slides off.
                    val carrier = shelf.stack[i]
                    if (carrier >= 0) {
                        if (carrier == i || PetGrip.species == carrier || PetGrip.species == i) {
                            shelf.stack[i] = -1
                        } else if (shelf.goal[i] < 0f &&
                            abs(shelf.x[i] - shelf.x[carrier]) < petWidthPx * 0.25f
                        ) {
                            shelf.x[i] = shelf.x[carrier]
                            shelf.air[i] = shelf.air[carrier] + petHeightPx
                            shelf.vy[i] = 0f
                        }
                    }
                    // Height: held up by the finger, otherwise falling under gravity.
                    if (PetGrip.species == i) {
                        shelf.air[i] = liftPx
                        shelf.vy[i] = 0f
                    } else {
                        val floor = floorFor(i, shelf.air[i])
                        if (shelf.air[i] > floor + 0.01f) {
                            shelf.vy[i] += gravity * dt
                            shelf.air[i] -= shelf.vy[i] * dt
                            if (shelf.air[i] <= floor) {
                                shelf.air[i] = floor
                                if (shelf.vy[i] > gravity * 0.10f) shelf.squash[i] = 1f
                                shelf.vy[i] = 0f
                                shelf.x[i] = settleFor(shelf.x[i])
                            }
                        } else {
                            shelf.air[i] = floor
                            shelf.vy[i] = 0f
                        }
                    }
                    if (PetGrip.species == i) {
                        shelf.pose[i] = POSE_DANGLE
                        shelf.frame[i] = ((shelf.phase[i] / 0.24f).toInt()) % PET_COLS
                        shelf.bob[i] = 0f
                        return@forEach
                    }
                    // Two companions on the floor keep a body's width apart: overlap reads as one
                    // pet torn in half.
                    if (shelf.air[i] <= 0.5f) {
                        shown.forEach { o ->
                            if (o > i && shelf.air[o] <= 0.5f) {
                                val d = shelf.x[o] - shelf.x[i]
                                val minD = petWidthPx * 0.92f
                                if (abs(d) < minD) {
                                    val dir = if (d >= 0f) 1f else -1f
                                    val half = ((minD - abs(d)) * 0.5f).coerceAtMost(petWidthPx * 0.10f)
                                    val lo = settleFor(shelf.x[i] - dir * half)
                                    val moved = (shelf.x[i] - lo) * dir
                                    shelf.x[i] = lo
                                    shelf.x[o] = settleFor(shelf.x[o] + dir * (half * 2f - moved))
                                }
                            }
                        }
                    }
                    // Strolling towards a goal, one step per frame.
                    val g = shelf.goal[i]
                    if (!g.isNaN()) {
                        val d = g - shelf.x[i]
                        val step = walkPx * dt
                        if (abs(d) <= step) {
                            shelf.x[i] = g
                            shelf.goal[i] = Float.NaN
                        } else {
                            shelf.facing[i] = if (d > 0f) -1 else 1
                            shelf.x[i] = (shelf.x[i] + if (d > 0f) step else -step).coerceIn(0f, roomPx)
                        }
                    }
                    // A prop only lives while the companion is holding it.
                    if (shelf.doing[i] != DO_PROP) shelf.prop[i] = -1
                    // Mood clock.
                    shelf.left[i] -= dt
                    if (shelf.left[i] <= 0f) plan(i, working)
                    if (shelf.doing[i] == DO_WAIT && Random.nextFloat() < dt * 0.25f) shelf.doing[i] = DO_LOOK
                    // Which row of the sheet to draw, and how fast to cycle its frames.
                    val busy = working && shelf.cheer[i] <= 0f
                    if (shelf.jiggle[i] > 0f) {
                        shelf.pose[i] = POSE_JIGGLE
                        shelf.frame[i] = ((shelf.phase[i] / 0.10f).toInt()) % PET_COLS
                        shelf.bob[i] = 0f
                    } else if (shelf.cheer[i] > 0f) {
                        shelf.pose[i] = POSE_PET
                        shelf.frame[i] = ((shelf.phase[i] / 0.12f).toInt()) % PET_COLS
                        shelf.bob[i] = if (shelf.air[i] > 0f) 0f else (sin(shelf.phase[i] * 12f).absoluteValue * 1.4f) * density.density
                    } else if (!shelf.goal[i].isNaN()) {
                        shelf.pose[i] = POSE_WALK
                        shelf.frame[i] = ((shelf.phase[i] / 0.10f).toInt()) % PET_COLS
                        shelf.bob[i] = 0f
                    } else {
                        val doing = shelf.doing[i]
                        when {
                            doing == DO_NAP -> {
                                shelf.pose[i] = POSE_SLEEP
                                shelf.frame[i] = ((shelf.phase[i] / 0.30f).toInt()) % PET_COLS
                                shelf.bob[i] = 0f
                            }
                            doing == DO_LOOK || doing == DO_PROP -> {
                                shelf.pose[i] = POSE_PEEK
                                shelf.frame[i] = ((shelf.phase[i] / 0.18f).toInt()) % PET_COLS
                                shelf.bob[i] = 0f
                            }
                            doing < DO_WAIT -> {
                                shelf.pose[i] = doing
                                shelf.frame[i] = ((shelf.phase[i] / 0.20f).toInt()) % PET_COLS
                                shelf.bob[i] = 0f
                            }
                            else -> {
                                shelf.pose[i] = if (busy) POSE_WRITE else POSE_IDLE
                                shelf.frame[i] = ((shelf.phase[i] / (if (busy) 0.13f else 0.20f)).toInt()) % PET_COLS
                                // While the agent works, bob on the spot as if typing.
                                shelf.bob[i] = if (busy) (sin(shelf.phase[i] * 5.5f).absoluteValue * 0.8f) * density.density else 0f
                            }
                        }
                    }
                    // Marks live exactly as long as the pose that carries them.
                    if (shelf.emoteT[i] > 0f) {
                        shelf.emoteT[i] = (shelf.emoteT[i] - dt).coerceAtLeast(0f)
                        if (shelf.emoteT[i] <= 0f) shelf.emote[i] = -1
                    }
                }
                    // Two companions meeting: a face-to-face bump, or a greeting when one walks by.
                    shown.forEach { pairCd[it] = (pairCd[it] - dt).coerceAtLeast(0f) }
                    for (ai in shown.indices) for (bi in ai + 1 until shown.size) {
                        val pa = shown[ai]
                        val pb = shown[bi]
                        if (pairCd[pa] > 0f || pairCd[pb] > 0f) continue
                        if (PetGrip.species == pa || PetGrip.species == pb) continue
                        if (abs(shelf.x[pa] - shelf.x[pb]) > petWidthPx * 0.95f) continue
                        if (abs(shelf.air[pa] - shelf.air[pb]) > 2f) continue
                        val walkA = !shelf.goal[pa].isNaN()
                        val walkB = !shelf.goal[pb].isNaN()
                        if (walkA && walkB) {
                            // Step back the way each came, then carry on somewhere else.
                            shelf.goal[pa] = (shelf.x[pa] + if (shelf.x[pa] < shelf.x[pb]) -petWidthPx * 2.4f else petWidthPx * 2.4f)
                                .coerceIn(0f, roomPx)
                            shelf.goal[pb] = (shelf.x[pb] + if (shelf.x[pb] < shelf.x[pa]) -petWidthPx * 2.4f else petWidthPx * 2.4f)
                                .coerceIn(0f, roomPx)
                            shelf.cheer[pa] = 1.1f
                            shelf.cheer[pb] = 1.1f
                            shelf.doing[pa] = DO_STROLL
                            shelf.doing[pb] = DO_STROLL
                            shelf.left[pa] = 2.6f
                            shelf.left[pb] = 2.6f
                            pairCd[pa] = 22f
                            pairCd[pb] = 22f
                        } else if (walkA != walkB) {
                            val stay = if (walkA) pb else pa
                            val mover = if (walkA) pa else pb
                            if (shelf.doing[stay] == DO_WAIT || shelf.doing[stay] == DO_LOOK) {
                                shelf.doing[stay] = POSE_WOW
                                shelf.left[stay] = 1.6f
                                shelf.doing[mover] = POSE_GREET
                                shelf.left[mover] = 1.4f
                                pairCd[stay] = 16f
                                pairCd[mover] = 16f
                            }
                        }
                    }
                shelf.rev++
            }
        }
    }
    // When a turn ends, the companions that were bobbing along all celebrate for a moment.
    var wasWorking by remember { mutableStateOf(working) }
    LaunchedEffect(working) {
        if (wasWorking && !working) shown.forEach { shelf.cheer[it] = 1.5f }
        wasWorking = working
    }
    // Who stands in front is reshuffled now and then, so overlaps are not always the same way.
    var order by remember(mask) { mutableStateOf(shown.indices.toList()) }
    LaunchedEffect(mask) {
        while (true) {
            kotlinx.coroutines.delay(2400L + Random.nextLong(1800L))
            order = order.shuffled()
        }
    }
    // A companion lifted out of the row is drawn above it, and a touch only reaches this row
    // while it is inside the row's own bounds: so the row must be as tall as the pile on it.
    // The companion under the finger is left out on purpose: while one is being lifted the dock
    // must not grow and shove the composer up under it.
    val pilePx = shown
        .filter { it != PetGrip.species && shelf.air[it] > 0f && abs(shelf.vy[it]) < 1f }
        .maxOfOrNull { shelf.air[it] } ?: 0f
    val bandPx = petHeightPx + pilePx
    val bandDp = with(density) { bandPx.toDp() }
    // Live copy for the gesture handler: a pointerInput must not restart mid-drag, so the
    // handler reads the band height from here instead of capturing it.
    val band = remember(mask) { FloatArray(1) }
    band[0] = bandPx
    // The sprite is drawn taller than its box (headroom), so a body's centre sits higher than
    // the box would suggest.
    val headPx = petHeightPx * (PET_HEAD / PET_CELL_H)
    val grip = PetGrip.species
    val drawOrder = order.filter { shown[it] != grip } + order.filter { shown[it] == grip }

    Box(
        modifier
            .fillMaxWidth()
            .height(bandDp)
            // Bottom-anchored: growing for a pile lifts the band's top edge, never the feet.
            .offset { IntOffset(0, -(band[0] - petHeightPx).roundToInt()) }
            // The row owns the gesture: a stationary node keeps the finger's coordinates stable.
            .pointerInput(shown, roomPx, petWidthPx) {
                val claim = 3.dp.toPx()
                try {
                awaitPointerEventScope {
                    while (true) {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        var grabbed = -1
                        var bestDist = Float.MAX_VALUE
                        // Each companion is lifted by its air, so its body sits between -air and -air + height
                        // in the row: the finger takes whichever body is nearest to it vertically.
                        shown.forEach { i ->
                            if (down.position.x < shelf.x[i] || down.position.x > shelf.x[i] + petWidthPx) return@forEach
                            val centre = band[0] - shelf.air[i] - (petHeightPx + headPx) * 0.5f
                            val dist = abs(down.position.y - centre)
                            if (dist < bestDist) {
                                bestDist = dist
                                grabbed = i
                            }
                        }
                        // Far away from every body, including the headroom above a stack: leave it to the drawer.
                        if (bestDist > (petHeightPx + headPx) * 0.62f) grabbed = -1
                        // Empty space between companions: leave the gesture to the screen behind.
                        if (grabbed < 0) continue
                        down.consume()
                        val who = grabbed
                        var dragging = false
                        var last = down.position
                        var done = false
                        while (!done) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id } ?: break
                            if (!dragging && (change.position.x - down.position.x).absoluteValue > claim) {
                                dragging = true
                                PetGrip.species = who
                                shelf.stack[who] = -1
                                shown.forEach { o -> if (shelf.stack[o] == who) shelf.stack[o] = -1 }
                                shelf.jiggle[who] = 0.30f
                                shelf.vy[who] = 0f
                                shelf.goal[who] = Float.NaN
                            }
                            if (dragging) {
                                change.consume()
                                shelf.x[who] = (shelf.x[who] + (change.position.x - last.x)).coerceIn(0f, roomPx)
                            }
                            last = change.position
                            if (!change.pressed) {
                                change.consume()
                                done = true
                            }
                        }
                        if (dragging) {
                            PetGrip.species = -1
                            shelf.x[who] = settleFor(shelf.x[who])
                            stackOf(who)
                            PetState.save(context, who, (shelf.x[who] / roomPx).coerceIn(0f, 1f))
                        } else {
                            shelf.cheer[who] = 1.4f
                            shelf.prop[who] = Random.nextInt(PROP_CELLS - 1)
                            shelf.emote[who] = EMOTE_BY_SPECIES[who]
                            shelf.emoteT[who] = 1.4f
                        }
                    }
                }
                } finally {
                    // Whatever happened, a lift must end: a stuck grip would leave one pet in the air.
                    if (PetGrip.species >= 0) {
                        val held = PetGrip.species
                        PetGrip.species = -1
                        stackOf(held)
                    }
                }
            },
    ) {
        drawOrder.forEach { k ->
            val i = shown[k]
            if (shelf.x[i] >= 0f) {
                // A stable key per species: reshuffling the draw order must not reset a pet's state.
                androidx.compose.runtime.key(i) {
                    PetOne(Modifier.align(Alignment.BottomStart), i, shelf)
                }
            }
        }
        // Marks float above the heads, so they get their own layer instead of the sprite's box.
        val marks: ImageBitmap? = remember {
            runCatching { BitmapFactory.decodeResource(context.resources, R.drawable.pet_syms)?.asImageBitmap() }.getOrNull()
        }
        if (marks != null) {
            drawOrder.forEach { k ->
                val i = shown[k]
                val buried = shown.any { o ->
                    o != i && abs(shelf.x[o] - shelf.x[i]) < petWidthPx * 0.5f && shelf.air[o] > shelf.air[i] + 0.5f
                }
                if (shelf.emote[i] >= 0 && shelf.x[i] >= 0f && !buried) {
                    Canvas(
                        Modifier
                            .offset {
                                shelf.rev.let {
                                    IntOffset(
                                        shelf.x[i].roundToInt(),
                                        (band[0] - petHeightPx).roundToInt() - (shelf.air[i] + shelf.bob[i] + markShift).toInt(),
                                    )
                                }
                            }
                            .width(petWidth)
                            .requiredHeight(markHeight),
                    ) {
                        val cw = marks.width / SYM_CELLS.toFloat()
                        val col = shelf.emote[i].coerceIn(0, SYM_CELLS - 1)
                        drawImage(
                            marks,
                            IntOffset((col * cw).toInt(), 0),
                            IntSize(cw.toInt(), marks.height),
                            IntOffset.Zero,
                            IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1)),
                            filterQuality = FilterQuality.None,
                        )
                    }
                }
            }
        }
        if (plantOn) {
            val plant: ImageBitmap? = remember {
                runCatching { BitmapFactory.decodeResource(context.resources, R.drawable.pet_hab)?.asImageBitmap() }
                    .getOrNull()
            }
            Canvas(
                Modifier
                    .align(Alignment.BottomEnd)
                    .offset(x = -(petWidth * 0.55f))
                    .width(petWidth)
                    .height(PET_HEIGHT),
            ) {
                val art = plant ?: return@Canvas
                drawImage(
                    art,
                    IntOffset.Zero,
                    IntSize(art.width, art.height),
                    IntOffset.Zero,
                    IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1)),
                    filterQuality = FilterQuality.None,
                )
            }
        }
    }
}

@Composable
private fun PetOne(modifier: Modifier = Modifier, index: Int, shelf: PetShelf) {
    // pet-dbg: one line per pet that actually composes.
    val context = LocalContext.current
    val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)
    val sheet: ImageBitmap? = remember(index) {
        runCatching { BitmapFactory.decodeResource(context.resources, PET_SHEETS[index])?.asImageBitmap() }.getOrNull()
    }
    val propSheet: ImageBitmap? = remember {
        runCatching { BitmapFactory.decodeResource(context.resources, R.drawable.pet_props)?.asImageBitmap() }.getOrNull()
    }

    Canvas(
        modifier
            .offset {
                // Reading the frame counter here makes layout follow the shelf every frame.
                shelf.rev.let {
                    IntOffset(shelf.x[index].roundToInt(), -(shelf.air[index] + shelf.bob[index]).roundToInt())
                }
            }
            .width(petWidth)
            .height(PET_HEIGHT),
    ) {
        if (shelf.rev < 0) return@Canvas
        val sheetNow = sheet ?: return@Canvas
        val cellW = sheetNow.width / PET_COLS.toFloat()
        val cellH = sheetNow.height / PET_ROWS.toFloat()
        val row = shelf.pose[index].coerceIn(0, PET_ROWS - 1)
        val col = shelf.frame[index].coerceIn(0, PET_COLS - 1)
        val src = IntOffset((col * cellW).toInt(), (row * cellH).toInt())
        val srcSize = IntSize(cellW.toInt(), cellH.toInt())
        // The cell is taller than the body: draw it upward so the feet stay on the same line.
        // size-back: the body rows fill the box height, the headroom above them rides along, so
        // the feet stay on the box's bottom edge.
        val headPx = size.height * (PET_HEAD / PET_CELL_H)
        val dst = IntSize(size.width.toInt().coerceAtLeast(1), (size.height + headPx).toInt().coerceAtLeast(1))
        val dy = -headPx.roundToInt()
        val flipped = shelf.facing[index] < 0 && shelf.pose[index] == POSE_WALK
        val centerPivot = Offset(size.width / 2f, size.height / 2f)
        // Landing squash: the body dips and spreads for a moment.
        val sq = shelf.squash[index]
        val fit = PET_FIT[index]
        // whale-sway: the whale has no legs, so its lifted row in the rig is a still picture.
        // Swing it a little, so being held is not frozen (the others wobble on their legs).
        val liftSway = if (index == 3 && PetGrip.species == index) sin(shelf.phase[index] * 3.4f) * 2.6f else 0f
        scale(
            scaleX = if (sq > 0f) 1f + 0.12f * sq else 1f,
            scaleY = (if (sq > 0f) 1f - 0.22f * sq else 1f) * fit,
            pivot = Offset(size.width / 2f, size.height),
        ) {
            if (liftSway != 0f) {
                rotate(degrees = liftSway, pivot = centerPivot) {
                    petBody(sheetNow, src, srcSize, dst, dy, flipped, centerPivot, propSheet, shelf.prop[index])
                }
            } else {
                petBody(sheetNow, src, srcSize, dst, dy, flipped, centerPivot, propSheet, shelf.prop[index])
            }
        }
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.petBody(
    sheet: ImageBitmap,
    src: IntOffset,
    srcSize: IntSize,
    dst: IntSize,
    dy: Int,
    flipped: Boolean,
    pivot: Offset,
    propSheet: ImageBitmap?,
    propIdx: Int,
) {
    if (flipped) {
        scale(scaleX = -1f, scaleY = 1f, pivot = pivot) {
            drawImage(sheet, src, srcSize, IntOffset(0, dy), dst, filterQuality = FilterQuality.None)
            drawProp(propSheet, propIdx, dst, dy)
        }
    } else {
        drawImage(sheet, src, srcSize, IntOffset(0, dy), dst, filterQuality = FilterQuality.None)
        drawProp(propSheet, propIdx, dst, dy)
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawProp(
    propSheet: ImageBitmap?,
    propIdx: Int,
    dst: IntSize,
    dy: Int,
) {
    if (propIdx < 0 || propSheet == null) return
    val pw = propSheet.width / PROP_CELLS.toFloat()
    val ph = propSheet.height.toFloat()
    if (pw <= 0f || ph <= 0f) return
    val psrc = IntOffset((propIdx * pw).toInt(), 0)
    val psize = IntSize(pw.toInt(), ph.toInt())
    // The prop row is 11 rows tall, the sprite cell taller: match the width scale, sit on the feet.
    val k = dst.width / pw
    val h = (ph * k).toInt().coerceAtLeast(1)
    drawImage(
        propSheet,
        psrc,
        psize,
        IntOffset(0, dy + dst.height - h),
        IntSize(dst.width, h),
        filterQuality = FilterQuality.None,
    )
}
