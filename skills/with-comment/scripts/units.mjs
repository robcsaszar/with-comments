import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findComments, listFiles, loadConfig, makeIsAllowed } from "./lint-comments.mjs";

export function unitsOf(file, text, isAllowed) {
  const units = [];
  for (const c of findComments(file, text).filter((c) => !isAllowed(c.text))) {
    const lineStart = text.lastIndexOf("\n", c.start - 1) + 1;
    const lineEnd = text.indexOf("\n", c.end);
    const whole =
      text.slice(lineStart, c.start).trim() === "" &&
      text.slice(c.end, lineEnd < 0 ? text.length : lineEnd).trim() === "";
    const last = units[units.length - 1];
    const joins =
      last?.whole &&
      whole &&
      last.text.startsWith("//") &&
      c.text.startsWith("//") &&
      text.slice(last.end, c.start).trim() === "" &&
      !/\n[ \t\r]*\n/.test(text.slice(last.end, c.start));
    if (joins) {
      last.end = c.end;
      last.text += `\n${c.text}`;
    } else {
      units.push({ file, line: c.line, start: c.start, end: c.end, whole, html: c.html, text: c.text });
    }
  }
  return units;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const argv = process.argv.slice(2);
    const paths = [];
    const flags = [];
    for (let i = 0; i < argv.length; i += 1) {
      if (argv[i].startsWith("--")) flags.push(argv[i], argv[(i += 1)]);
      else paths.push(argv[i]);
    }
    if (paths.length === 0) throw new Error("Usage: node units.mjs <path>... [--config <file>]");
    const { config } = loadConfig(flags);
    const isAllowed = makeIsAllowed(config);
    const out = listFiles(config, paths).flatMap((file) =>
      unitsOf(file, readFileSync(file, "utf8"), isAllowed).map(({ line, text }) => ({ file, line, text })),
    );
    console.log(JSON.stringify(out, null, 1));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
