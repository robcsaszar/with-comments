import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = `Usage: node lint-comments.mjs [--update] [--init [--force]] [options]

Counts the comments in each source file and compares the counts with the
baseline. A count may fall. A count may never rise.

  (no flag)         exit 1 when a file has more comments than its baseline
                    allows, or fewer (the gain is not locked in yet)
  --update          lower the baseline to the current counts; never raises one
  --init            write the first baseline from the current counts
  --force           with --init: replace a baseline that already exists

Options (each one overrides the same key in the config file):
  --config <file>     config file            (default comment-ratchet.json)
  --baseline <file>   baseline file          (default comment-baseline.json)
  --ext <a,b>         file extensions        (default ${"ts,tsx,js,jsx,mjs,cjs,mts,cts,svelte,vue"})
  --include <a,b>     only these paths       (default: the whole project)
  --ignore <a,b>      paths or globs to skip, added to the defaults
  --directive <a,b>   more tool-directive words that make a comment legal
  --why-dir <dir>     where WHY pointers may point (default docs/adr)

Run it from the project root. Requires Node 18 or later. Uses git to list the
files when the project is a git repository, and walks the directory otherwise.`;

const SCRIPT_EXTENSIONS = ["ts", "tsx", "js", "jsx", "mjs", "cjs", "mts", "cts"];
const MARKUP_EXTENSIONS = ["svelte", "vue"];
const WALK_SKIPPED = new Set([".git", "node_modules"]);

export const DEFAULTS = {
  baseline: "comment-baseline.json",
  gains: "comment-gains.json",
  extensions: [...SCRIPT_EXTENSIONS, ...MARKUP_EXTENSIONS],
  include: [],
  ignore: [
    ".claude/",
    ".agents/",
    "node_modules/",
    "vendor/",
    "dist/",
    "**/*.min.js",
  ],
  directives: [],
  whyDir: "docs/adr",
};

const DIRECTIVE_WORDS = [
  "@ts-expect-error",
  "@ts-ignore",
  "@ts-nocheck",
  "@ts-check",
  "eslint-disable",
  "eslint-enable",
  "eslint-env",
  "oxlint-disable",
  "oxlint-enable",
  "biome-ignore",
  "prettier-ignore",
  "deno-lint-ignore",
  "deno-fmt-ignore",
  "svelte-ignore",
  "istanbul ignore",
  "c8 ignore",
  "v8 ignore",
  "@vite-ignore",
  "@vitest-environment",
  "@jest-environment",
  "@jsx",
  "@jsxImportSource",
  "@jsxRuntime",
  "webpack[A-Z]\\w*:",
  "[#@]__PURE__",
  "[#@]__NO_SIDE_EFFECTS__",
  "[#@] sourceMappingURL=",
  "Stryker (disable|restore)",
  "@license",
  "@preserve",
  "SPDX-License-Identifier:",
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function directivePattern(extra) {
  const words = [...DIRECTIVE_WORDS, ...extra.map(escapeRegex)].join("|");
  return new RegExp(
    `^(?://|/\\*+|<!--)\\s*(?:\\*\\s*)?(?:${words})(?:\\b|(?<=\\W))|^///\\s*<(?:reference|amd-)|^/\\*!`,
  );
}

const KNOWN_FLAGS = new Set([
  "update",
  "init",
  "force",
  "help",
  "config",
  "baseline",
  "ext",
  "include",
  "ignore",
  "directive",
  "why-dir",
]);
const WHY = /^(?:\/\/ WHY: (\S+)|<!-- WHY: (\S+) -->|\/\* WHY: (\S+) \*\/)$/;

function parseArgs(argv) {
  const flags = {};
  const names = { config: 1, baseline: 1, ext: 1, include: 1, ignore: 1, directive: 1, "why-dir": 1 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const name = arg.slice(2);
    if (names[name]) {
      if (argv[i + 1] === undefined) throw new Error(`--${name} needs a value`);
      flags[name] = argv[i + 1];
      i += 1;
    } else {
      flags[name] = true;
    }
  }
  return flags;
}

const list = (value) =>
  String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export function loadConfig(argv = []) {
  const flags = parseArgs(argv);
  const path = flags.config ?? "comment-ratchet.json";
  if (flags.config && !existsSync(path)) throw new Error(`${path}: no such config file`);
  const file = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  for (const key of Object.keys(file)) {
    if (!(key in DEFAULTS)) throw new Error(`${path}: unknown key "${key}"`);
  }
  const config = { ...DEFAULTS, ...file };
  config.ignore = [...DEFAULTS.ignore, ...(file.ignore ?? [])];
  if (flags.baseline) config.baseline = flags.baseline;
  if (flags.ext) config.extensions = list(flags.ext);
  if (flags.include) config.include = list(flags.include);
  if (flags.ignore) config.ignore = [...config.ignore, ...list(flags.ignore)];
  if (flags.directive) config.directives = [...config.directives, ...list(flags.directive)];
  if (flags["why-dir"]) config.whyDir = flags["why-dir"];
  config.extensions = config.extensions.map((ext) => ext.replace(/^\./, ""));
  for (const ext of config.extensions) {
    if (!SCRIPT_EXTENSIONS.includes(ext) && !MARKUP_EXTENSIONS.includes(ext)) {
      throw new Error(
        `no scanner for ".${ext}". Supported: ${[...SCRIPT_EXTENSIONS, ...MARKUP_EXTENSIONS].join(", ")}`,
      );
    }
  }
  config.whyDir = config.whyDir.replace(/^\.\//, "").replace(/\/+$/, "");
  return { config, flags };
}

function globPattern(glob) {
  let body = "";
  for (let i = 0; i < glob.length; i += 1) {
    if (glob.startsWith("**/", i)) {
      body += "(?:.*/)?";
      i += 2;
    } else if (glob[i] === "*") {
      body += glob[i + 1] === "*" ? ".*" : "[^/]*";
      if (glob[i + 1] === "*") i += 1;
    } else {
      body += escapeRegex(glob[i]);
    }
  }
  return glob.endsWith("/") ? new RegExp(`^${body}`) : new RegExp(`^${body}(?:/|$)`);
}

function walk(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (WALK_SKIPPED.has(entry.name)) continue;
    const path = dir === "." ? entry.name : `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(path, out);
    else if (entry.isFile()) out.push(path);
  }
  return out;
}

export function listFiles(config, paths = config.include) {
  let files;
  try {
    files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "--", ...paths], {
      encoding: "utf8",
      maxBuffer: 1 << 28,
      stdio: ["ignore", "pipe", "ignore"],
    }).split("\n");
  } catch {
    const scopes = paths.map((path) => globPattern(path.replace(/^\.\//, "")));
    files = walk(".", []).filter((file) => scopes.length === 0 || scopes.some((scope) => scope.test(file)));
  }
  const source = new RegExp(`\\.(?:${config.extensions.map(escapeRegex).join("|")})$`);
  const ignored = config.ignore.map((glob) => globPattern(glob.replace(/^\.\//, "")));
  return [...new Set(files)]
    .filter((file) => source.test(file) && !ignored.some((glob) => glob.test(file)) && existsSync(file))
    .sort();
}

export function makeIsAllowed(config, fileExists = existsSync) {
  const directive = directivePattern(config.directives);
  return (comment) => {
    if (directive.test(comment)) return true;
    const why = WHY.exec(comment);
    if (why === null) return false;
    const path = why[1] ?? why[2] ?? why[3];
    return (
      path.startsWith(`${config.whyDir}/`) &&
      path.endsWith(".md") &&
      !path.split("/").includes("..") &&
      fileExists(path)
    );
  };
}

const REGEX_MAY_FOLLOW = new Set([
  "return",
  "typeof",
  "instanceof",
  "in",
  "of",
  "new",
  "delete",
  "void",
  "throw",
  "case",
  "do",
  "else",
  "yield",
  "await",
]);
const WORD_START = /[A-Za-z_$\u0080-￿]/;
const WORD_PART = /[\w$\u0080-￿]/;

function scriptComments(text) {
  const found = [];
  const size = text.length;
  const braces = [];
  let afterValue = false;
  let i = 0;

  const skipString = (from) => {
    const quote = text[from];
    let j = from + 1;
    while (j < size) {
      if (text[j] === "\\") j += 2;
      else if (text[j] === quote) return j + 1;
      else if (text[j] === "\n") return j;
      else j += 1;
    }
    return size;
  };
  const skipTemplate = (from) => {
    let j = from;
    while (j < size) {
      if (text[j] === "\\") j += 2;
      else if (text[j] === "`") return j + 1;
      else if (text[j] === "$" && text[j + 1] === "{") {
        braces.push("template");
        return j + 2;
      } else j += 1;
    }
    return size;
  };
  const regexEnd = (from) => {
    let j = from + 1;
    let inClass = false;
    while (j < size && text[j] !== "\n") {
      if (text[j] === "\\") j += 1;
      else if (inClass) inClass = text[j] !== "]";
      else if (text[j] === "[") inClass = true;
      else if (text[j] === "/") {
        j += 1;
        while (j < size && /[a-z]/i.test(text[j])) j += 1;
        return j;
      }
      j += 1;
    }
    return -1;
  };

  if (text.startsWith("#!")) {
    i = text.indexOf("\n");
    if (i < 0) return found;
  }
  while (i < size) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === "/" && next === "/") {
      let end = text.indexOf("\n", i);
      if (end < 0) end = size;
      if (text[end - 1] === "\r") end -= 1;
      found.push({ offset: i, text: text.slice(i, end) });
      i = end;
    } else if (ch === "/" && next === "*") {
      const close = text.indexOf("*/", i + 2);
      const end = close < 0 ? size : close + 2;
      found.push({ offset: i, text: text.slice(i, end) });
      i = end;
    } else if (ch === '"' || ch === "'") {
      i = skipString(i);
      afterValue = true;
    } else if (ch === "`") {
      i = skipTemplate(i + 1);
      afterValue = text[i - 1] === "`";
    } else if (ch === "{") {
      braces.push("block");
      afterValue = false;
      i += 1;
    } else if (ch === "}") {
      if (braces.pop() === "template") {
        i = skipTemplate(i + 1);
        afterValue = text[i - 1] === "`";
      } else {
        afterValue = true;
        i += 1;
      }
    } else if (ch === "<" && next === "/") {
      afterValue = false;
      i += 2;
    } else if (ch === "/") {
      const end = afterValue ? -1 : regexEnd(i);
      if (end < 0) {
        afterValue = false;
        i += 1;
      } else {
        afterValue = true;
        i = end;
      }
    } else if (WORD_START.test(ch)) {
      let j = i + 1;
      while (j < size && WORD_PART.test(text[j])) j += 1;
      afterValue = !REGEX_MAY_FOLLOW.has(text.slice(i, j));
      i = j;
    } else if (ch >= "0" && ch <= "9") {
      let j = i + 1;
      while (j < size && /[\w.]/.test(text[j])) j += 1;
      afterValue = true;
      i = j;
    } else if (ch === ")" || ch === "]") {
      afterValue = true;
      i += 1;
    } else {
      if (!/\s/.test(ch)) afterValue = false;
      i += 1;
    }
  }
  return found;
}

export function findComments(file, text) {
  const located = (start, body, html = false) => ({
    line: text.slice(0, start).split("\n").length,
    start,
    end: start + body.length,
    text: body,
    html,
  });
  if (!MARKUP_EXTENSIONS.some((ext) => file.endsWith(`.${ext}`))) {
    return scriptComments(text).map((c) => located(c.offset, c.text));
  }
  const found = [];
  const blank = (block) => block.replace(/[^\n]/g, " ");
  const markup = text
    .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/g, (block, body, start) => {
      const bodyStart = start + block.indexOf(">") + 1;
      for (const c of scriptComments(body)) {
        found.push(located(bodyStart + c.offset, c.text));
      }
      return blank(block);
    })
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, blank);
  for (const match of markup.matchAll(/<!--[\s\S]*?-->/g)) {
    found.push(located(match.index, match[0], true));
  }
  return found.sort((a, b) => a.start - b.start);
}

export function compare(counts, baseline) {
  const grown = [];
  const shrunk = [];
  for (const file of new Set([...Object.keys(counts), ...Object.keys(baseline)])) {
    const now = counts[file] ?? 0;
    const allowed = baseline[file] ?? 0;
    if (now > allowed) grown.push({ file, now, allowed });
    if (now < allowed) shrunk.push({ file, now, allowed });
  }
  return { grown, shrunk };
}

function main() {
  const { config, flags } = loadConfig(process.argv.slice(2));
  for (const name of Object.keys(flags)) {
    if (!KNOWN_FLAGS.has(name)) throw new Error(`unknown flag --${name}\n\n${USAGE}`);
  }
  if (flags.help) {
    console.log(USAGE);
    return;
  }
  const isAllowed = makeIsAllowed(config);
  const counts = {};
  const banned = {};
  for (const file of listFiles(config)) {
    const comments = findComments(file, readFileSync(file, "utf8")).filter((c) => !isAllowed(c.text));
    if (comments.length > 0) {
      counts[file] = comments.length;
      banned[file] = comments;
    }
  }
  const total = (map) => Object.values(map).reduce((sum, n) => sum + n, 0);
  const write = (next) => {
    writeFileSync(config.baseline, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`${config.baseline}: ${total(next)} comments allowed.`);
  };
  const self = relative(process.cwd(), fileURLToPath(import.meta.url)) || "lint-comments.mjs";

  if (flags.init) {
    if (existsSync(config.baseline) && !flags.force) {
      throw new Error(
        `${config.baseline} exists. --init would raise counts that the ratchet holds. Use --update to lower it.`,
      );
    }
    const next = {};
    for (const file of Object.keys(counts).sort()) next[file] = counts[file];
    write(next);
    return;
  }
  if (!existsSync(config.baseline)) {
    throw new Error(`${config.baseline} not found. Write the first baseline: node ${self} --init`);
  }
  const baseline = JSON.parse(readFileSync(config.baseline, "utf8"));
  const { grown, shrunk } = compare(counts, baseline);

  if (flags.update) {
    const next = {};
    for (const file of Object.keys(counts).sort()) {
      const kept = Math.min(counts[file], baseline[file] ?? 0);
      if (kept > 0) next[file] = kept;
    }
    write(next);
    shrunk.length = 0;
  }

  for (const { file, now, allowed } of grown) {
    console.error(`${file}: ${now} comments, baseline allows ${allowed}.`);
    if (allowed === 0) {
      for (const c of banned[file]) {
        console.error(`  ${file}:${c.line} ${c.text.split("\n")[0].slice(0, 100)}`);
      }
    }
  }
  for (const { file, now, allowed } of shrunk) {
    console.error(`${file}: ${now} comments, baseline still allows ${allowed}.`);
  }
  if (grown.length > 0) {
    console.error(
      `\nComments are banned. Delete the comment. A decision that the code cannot show goes in a decision record, with \`// WHY: ${config.whyDir}/<file>.md\` as the only comment.`,
    );
  }
  if (shrunk.length > 0) {
    console.error(`\nLock the gain in: node ${self} --update`);
  }
  if (grown.length > 0 || shrunk.length > 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
