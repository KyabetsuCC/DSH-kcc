/* patch_fix149.js — companions: 2dp higher, free dragging back (no neighbour walls).
 * The walking / no-slip behaviour lives in pets.kt. */
const fs = require("fs");
const F = "app/src/main/java/io/github/jackwener/dsh/feature/conversation/HomeScreen.kt";
let s = fs.readFileSync(F, "utf8");
if (s.includes("(-24).dp), working")) {
  console.log("SKIP  pet-stage-up2");
} else if (!s.includes("            PetStage(Modifier.align(Alignment.TopStart).offset(y = (-22).dp), working = live.running)")) {
  console.log("ANCHOR0 pet-stage-up2"); process.exitCode = 1;
} else {
  s = s.replace(
    "            PetStage(Modifier.align(Alignment.TopStart).offset(y = (-22).dp), working = live.running)",
    "            PetStage(Modifier.align(Alignment.TopStart).offset(y = (-24).dp), working = live.running)");
  fs.writeFileSync(F, s);
  console.log("OK    pet-stage-up2");
}
