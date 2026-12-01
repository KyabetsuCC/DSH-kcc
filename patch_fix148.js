/* patch_fix148.js — drawer rhythm: roomier panel entries, tighter session rows,
 * and the companions sit 6dp lower so their feet are on the box, not above it. */
const fs = require("fs");
const D = "app/src/main/java/io/github/jackwener/dsh/feature/conversation/";
const C = "io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer";

function edit(path, already, marker, fn) {
  if (!fs.existsSync(path)) { console.log("MISSING " + path); process.exitCode = 1; return; }
  let s = fs.readFileSync(path, "utf8");
  if (already(s)) { console.log("SKIP  " + marker); return; }
  const n = fn(s);
  if (n === s) { console.log("ANCHOR0 " + marker); process.exitCode = 1; return; }
  fs.writeFileSync(path, n);
  console.log("OK    " + marker);
}

// 1. the three panel entries (Automation tasks / Extensions / Browser) need air.
edit(D + "SessionDrawer.kt",
  s => s.includes(") 26.dp else 40.dp).pressable(onClick"),
  "drawer-air",
  s => s.split("heightIn(min = if (" + C + ") 22.dp else 40.dp)")
        .join("heightIn(min = if (" + C + ") 26.dp else 40.dp)")
       .split("vertical = if (" + C + ") 0.dp else 7.dp")
        .join("vertical = if (" + C + ") 4.dp else 7.dp"));

// 2. session rows and folder headers get denser instead.
edit(D + "SessionDrawer.kt",
  s => s.includes(") 19.dp else 44.dp"),
  "drawer-dense",
  s => s.split("heightIn(min = if (" + C + ") 22.dp else 44.dp)")
        .join("heightIn(min = if (" + C + ") 19.dp else 44.dp)")
       .split("heightIn(min = if (" + C + ") 20.dp else 34.dp)")
        .join("heightIn(min = if (" + C + ") 18.dp else 34.dp)"));

// 3. companions drop by 6dp.
edit(D + "HomeScreen.kt",
  s => s.includes("(-22).dp), working"),
  "pet-stage-lower",
  s => s.replace(
    "            PetStage(Modifier.align(Alignment.TopStart).offset(y = (-28).dp), working = live.running)",
    "            PetStage(Modifier.align(Alignment.TopStart).offset(y = (-22).dp), working = live.running)"));
