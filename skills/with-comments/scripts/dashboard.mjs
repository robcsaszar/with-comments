import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./lint-comments.mjs";

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), "../assets");

export function render(gains) {
  const asset = (name) => readFileSync(join(ASSETS, name), "utf8");
  const data = JSON.stringify(gains).replace(/</g, "\\u003c");
  const parts = [
    ['<link rel="stylesheet" href="dashboard.css" />', `<style>\n${asset("dashboard.css")}</style>`],
    ['<script src="gains.js"></script>', `<script>window.WITH_COMMENTS_GAINS = ${data};</script>`],
    ['<script src="dashboard.js"></script>', `<script>\n${asset("dashboard.js")}</script>`],
  ];
  let html = asset("dashboard.html");
  for (const [tag, inline] of parts) {
    if (!html.includes(tag)) throw new Error(`dashboard.html has no ${tag}`);
    html = html.replace(tag, () => inline);
  }
  return html;
}

function main() {
  const args = process.argv.slice(2);
  const flag = (name) => {
    const at = args.indexOf(`--${name}`);
    return at < 0 ? undefined : args[at + 1];
  };
  const { config } = loadConfig(flag("config") ? ["--config", flag("config")] : []);
  const dataPath = flag("data") ?? config.gains;
  if (flag("data") && !existsSync(dataPath)) throw new Error(`${dataPath}: no such file`);
  const gains = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, "utf8")) : { runs: [] };
  if (!Array.isArray(gains.runs)) throw new Error(`${dataPath}: expected {"runs": [...]}`);
  const out = flag("out") ?? join(tmpdir(), "with-comments-dashboard.html");
  writeFileSync(out, render(gains));
  console.log(`${gains.runs.length} ${gains.runs.length === 1 ? "run" : "runs"} from ${dataPath}. Open ${out}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
