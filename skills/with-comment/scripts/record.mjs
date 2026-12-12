import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { loadConfig } from "./lint-comments.mjs";

const USAGE =
  'Usage: node record.mjs <verdicts.json> [--scope "<path>"] [--issues <count>] [--before <count>] [--config <file>]';

function main() {
  const args = process.argv.slice(2);
  if (!args[0] || args[0].startsWith("--")) throw new Error(USAGE);
  const flag = (name) => {
    const at = args.indexOf(`--${name}`);
    return at < 0 ? undefined : args[at + 1];
  };
  const { config } = loadConfig(flag("config") ? ["--config", flag("config")] : []);
  const verdicts = JSON.parse(readFileSync(args[0], "utf8"));
  const files = [...new Set(verdicts.map((v) => v.file))];
  const total = (json) => Object.values(JSON.parse(json)).reduce((sum, n) => sum + n, 0);
  const count = (cat) => verdicts.filter((v) => v.cat === cat).length;
  const git = (...argv) =>
    execFileSync("git", argv, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });

  let commentsBefore;
  if (flag("before") !== undefined) {
    commentsBefore = Number(flag("before"));
  } else {
    try {
      commentsBefore = total(git("show", `HEAD:${config.baseline}`));
    } catch {
      throw new Error(
        `Cannot read ${config.baseline} at HEAD. Commit the baseline before a run, or pass --before <count>.`,
      );
    }
  }
  let linesRemoved = 0;
  try {
    linesRemoved = git("diff", "--numstat", "HEAD", "--", ...files)
      .split("\n")
      .filter(Boolean)
      .reduce((sum, row) => {
        const [added, deleted] = row.split("\t").map(Number);
        return sum + deleted - added;
      }, 0);
  } catch {
    linesRemoved = 0;
  }

  const run = {
    date: new Date().toISOString().slice(0, 10),
    scope: flag("scope") ?? [...new Set(files.map((f) => dirname(f)))].slice(0, 3).join(", "),
    files: files.length,
    tautology: count("tautology"),
    stale: count("stale"),
    excuse: count("excuse"),
    decision: count("decision"),
    kept: count("keep"),
    linesRemoved,
    commentsBefore,
    commentsAfter: total(readFileSync(config.baseline, "utf8")),
    issues: Number(flag("issues") ?? 0),
  };
  if (run.commentsAfter >= run.commentsBefore) {
    throw new Error(
      `No count fell (${run.commentsBefore} before, ${run.commentsAfter} now), so there is no gain to record. Lower the baseline with lint-comments.mjs --update first.`,
    );
  }

  const gains = existsSync(config.gains) ? JSON.parse(readFileSync(config.gains, "utf8")) : { runs: [] };
  gains.runs.push(run);
  writeFileSync(config.gains, `${JSON.stringify(gains, null, 2)}\n`);
  console.log(
    `Run ${gains.runs.length} recorded in ${config.gains}: ${run.commentsBefore - run.commentsAfter} comments, ${run.linesRemoved} lines.`,
  );
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
