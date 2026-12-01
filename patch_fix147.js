/* patch_fix147.js — compact drawer, second notch: 34dp brand row, 26dp new-session button,
 * 22dp entries and session rows, 20dp folder headers, 12sp titles. */
const fs = require("fs");
const F = "app/src/main/java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt";

let s = fs.readFileSync(F, "utf8");
const before = s;
const all = (a, b) => { s = s.split(a).join(b); };
const one = (a, b) => { if (!s.includes(a)) { console.log("MISS " + a.slice(0, 60)); process.exitCode = 1; } s = s.replace(a, b); };

if (s.includes("(if (compact) 34.dp else 56.dp)")) {
  console.log("SKIP  compact-tightest");
} else {
  // brand row
  one("Row(Modifier.fillMaxWidth().height(if (compact) 40.dp else 56.dp).padding(start = 4.dp)",
    "Row(Modifier.fillMaxWidth().height(if (compact) 34.dp else 56.dp).padding(start = 4.dp)");
  // new session button
  one("padding(bottom = if (compact) 4.dp else 12.dp).fillMaxWidth().height(if (compact) 30.dp else 40.dp)",
    "padding(bottom = if (compact) 2.dp else 12.dp).fillMaxWidth().height(if (compact) 26.dp else 40.dp)");
  // the sessions header row and its icons
  one("Row(Modifier.fillMaxWidth().heightIn(min = if (compact) 32.dp else 40.dp).padding(start = 8.dp, top = 2.dp)",
    "Row(Modifier.fillMaxWidth().heightIn(min = if (compact) 26.dp else 40.dp).padding(start = 6.dp, top = 0.dp)");
  one("Box(Modifier.size(if (compact) 34.dp else 40.dp).pressable({ creating = true }",
    "Box(Modifier.size(if (compact) 30.dp else 40.dp).pressable({ creating = true }");
  one("IconBtn(R.drawable.ic_note, { notesOpen = true }, size = if (compact) 34.dp else 40.dp",
    "IconBtn(R.drawable.ic_note, { notesOpen = true }, size = if (compact) 30.dp else 40.dp");
  // panel entries and session rows
  all("heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 28.dp else 40.dp)",
    "heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 22.dp else 40.dp)");
  all("vertical = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 2.dp else 7.dp",
    "vertical = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 0.dp else 7.dp");
  all("heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 28.dp else 44.dp)",
    "heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 22.dp else 44.dp)");
  all("style = (if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) DshType.xs13 else DshType.s14).copy(lineHeight = DshType.xs13.lineHeight)",
    "style = (if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) DshType.xxs12 else DshType.s14).copy(lineHeight = DshType.xxs12.lineHeight)");
  // folder headers
  all("heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 24.dp else 34.dp)",
    "heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 20.dp else 34.dp)");
}

if (s === before) {
  /* already tight */
} else {
  fs.writeFileSync(F, s);
  console.log("OK    compact-tightest");
}
