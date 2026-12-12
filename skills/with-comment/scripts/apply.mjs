import { readFileSync, writeFileSync } from "node:fs";
import { loadConfig, makeIsAllowed } from "./lint-comments.mjs";
import { unitsOf } from "./units.mjs";

const CATEGORIES = new Set(["tautology", "stale", "excuse", "decision", "keep"]);

function pointerFor(unit, adr) {
  if (unit.html) return `<!-- WHY: ${adr} -->`;
  if (unit.text.startsWith("/*") && !unit.whole) return `/* WHY: ${adr} */`;
  return `// WHY: ${adr}`;
}

function main() {
  const [verdictsPath, ...rest] = process.argv.slice(2);
  if (!verdictsPath || verdictsPath.startsWith("--")) {
    throw new Error("Usage: node apply.mjs <verdicts.json> [--config <file>]");
  }
  const { config } = loadConfig(rest);
  const isAllowed = makeIsAllowed(config);
  const verdicts = JSON.parse(readFileSync(verdictsPath, "utf8"));
  const byFile = {};
  for (const v of verdicts) {
    if (!CATEGORIES.has(v.cat)) throw new Error(`${v.file}:${v.line} has no valid cat`);
    if (v.cat === "decision" && !isAllowed(`// WHY: ${v.adr}`)) {
      throw new Error(
        `${v.file}:${v.line} names a decision record that does not exist under ${config.whyDir}/: ${v.adr}`,
      );
    }
    (byFile[v.file] ??= new Map()).set(v.line, v);
  }

  const edits = [];
  let removed = 0;
  let pointers = 0;
  for (const [file, wanted] of Object.entries(byFile)) {
    let text = readFileSync(file, "utf8");
    const before = text.split("\n").length;
    const units = unitsOf(file, text, isAllowed);
    for (const line of wanted.keys()) {
      if (!units.some((u) => u.line === line)) throw new Error(`${file}:${line} is not a comment unit`);
    }
    for (const unit of units.reverse()) {
      const v = wanted.get(unit.line);
      if (!v || v.cat === "keep") continue;
      const lineStart = text.lastIndexOf("\n", unit.start - 1) + 1;
      const indent = text.slice(lineStart).match(/^[ \t]*/)[0];
      const pointer = v.cat === "decision" ? pointerFor(unit, v.adr) : null;
      if (pointer) pointers += 1;
      if (unit.whole) {
        const lineEnd = text.indexOf("\n", unit.end);
        const after = lineEnd < 0 ? text.length : lineEnd + 1;
        text = text.slice(0, lineStart) + (pointer ? `${indent}${pointer}\n` : "") + text.slice(after);
      } else if (pointer?.startsWith("/*")) {
        text = text.slice(0, unit.start) + pointer + text.slice(unit.end);
      } else {
        const kept = text.slice(lineStart, unit.start) + text.slice(unit.end);
        const lineEnd = kept.indexOf("\n");
        const first = (lineEnd < 0 ? kept : kept.slice(0, lineEnd)).trimEnd();
        text =
          text.slice(0, lineStart) +
          (pointer ? `${indent}${pointer}\n` : "") +
          first +
          (lineEnd < 0 ? "" : kept.slice(lineEnd));
      }
    }
    edits.push([file, text]);
    removed += before - text.split("\n").length;
  }
  for (const [file, text] of edits) writeFileSync(file, text);
  console.log(`${edits.length} files, ${removed} lines removed, ${pointers} WHY pointers.`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
