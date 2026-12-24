<p align="center"><img src=".github/with-comments.png" width="400" alt="with-comments banner"/></p>

# with-comments

Comment ratchet skill bans code comments. Count per file may fall, never rise. Noise deleted, decisions moved to records, hacks filed.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE) [![skills.sh](https://skills.sh/b/robcsaszar/with-comments)](https://skills.sh/robcsaszar/with-comments)

A skill that removes the comments from a codebase without losing what the good ones knew. A lint script holds a per-file comment count in `comment-baseline.json`; the skill classifies every comment in a path, deletes what the code already says, moves each real decision into a decision record behind a one-line `// WHY:` pointer, files the hacks that a comment was excusing, and lowers the count so it cannot come back.

This skill follows the [Agent Skills specification](https://agentskills.io/specification) so it can be used by any skills-compatible agent.

## Installation

### npx skills

```
npx skills add robcsaszar/with-comments
```

### Marketplace

```
/plugin marketplace add robcsaszar/with-comments
/plugin install robcsaszar-with-comments@with-comments
```

### Manually

Copy the `skills/with-comments/` directory into your project's `.claude/skills/`.

## Requirements

Node 18 or later. No packages to install. git is used to list files when the project is a git repository. The scanner reads `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts`, `.cts`, `.svelte`, and `.vue`; no other language is covered.

## What it does

Ask it to clear a path (`/with-comments src/billing`), or let it pick the directory with the most comments. On a project that has no ratchet yet, it installs one first.

**The ratchet.** `scripts/lint-comments.mjs` is one file with no dependency. It counts the comments in each source file and fails when a count is above the baseline, or below it and not yet locked in. `--init` writes the first baseline; `--update` lowers it and never raises it. A project wires it into its lint step once:

```json
{
  "scripts": {
    "lint": "<your existing lint command> && node scripts/lint-comments.mjs",
    "lint:comments": "node scripts/lint-comments.mjs"
  }
}
```

The script calls `node`, so the line is the same under npm, pnpm, yarn, and bun; a project with no `package.json` adds the same command to its lint task or CI step. [`references/setup.md`](skills/with-comments/references/setup.md) has the whole setup, and the `comment-ratchet.json` keys for scope, ignored paths, extra directives, and the decision-record directory.

**What stays legal.** Tool directives (`@ts-expect-error`, `eslint-disable`, `biome-ignore`, `prettier-ignore`, `@license`, and the like) and a pointer to a decision record that exists: `// WHY: docs/adr/0007-retries.md`. Neither is counted.

**The run.** Each comment gets one of five verdicts:

| Verdict | Meaning | What happens |
|---|---|---|
| `tautology` | The code already says it | Deleted |
| `stale` | Names something the repo no longer has | Deleted |
| `excuse` | Exists so that a hack can stay | Deleted, and the hack is filed in the project's tracker or backlog |
| `decision` | A choice the code cannot show | Moved to a decision record; a `WHY:` pointer stays |
| `keep` | Attribution or licence header | Left alone |

The two wrong verdicts do not cost the same, and the skill is built around that: a decision called a tautology is knowledge lost, so doubt goes to `decision`. A script applies the verdicts, the baseline is lowered, and the project's own typecheck, lint, and tests gate the change.

**The gains.** Each run is appended to `comment-gains.json` in the project. The skill's `scripts/dashboard.mjs` builds one self-contained HTML page from it: comments left after each run, what each run removed by category, and the totals. Run it with `--data` on the skill's `assets/gains.example.json` to see it with sample numbers.

The rest of my skills and agents are listed at [nhg.design/skills](https://nhg.design/skills).

## License

[MIT](LICENSE) © Rob Csaszar
