# Changelog

All notable changes to this project are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [SemVer](https://semver.org/).

## [0.1.0] - 2026-12-12

### Added

- Initial release: with-comments skill. Takes a path to zero comments under a ratchet: extracts each comment as a unit, classifies it (`tautology`, `stale`, `excuse`, `decision`, `keep`), deletes the noise, moves each decision to a decision record behind a `// WHY:` pointer, files the excused hacks where the project tracks work, lowers the baseline, and records the run.
- `scripts/lint-comments.mjs` — the ratchet itself. One dependency-free Node file that counts comments per file in JavaScript, TypeScript, JSX, Svelte, and Vue sources and compares them with `comment-baseline.json`; `--init` writes the first baseline, `--update` lowers it and never raises it. Scope, ignored paths, extra tool directives, and the decision-record directory are set in `comment-ratchet.json` or by flag.
- `references/setup.md` — how to install the ratchet in a project and wire it into the lint step with any package manager, or with none.
- `scripts/record.mjs` and `scripts/dashboard.mjs` — each run is appended to `comment-gains.json` in the project, and the dashboard is built from it as one self-contained HTML file. It renders an empty state when no run is recorded.
- Eval suite under `evals/with-comments/` with a self-contained fixture project: one case clears a file, one case handles two new comments of which one is a decision and one an excuse.
- The description also routes a request to add a comment, a doc comment, or JSDoc to a source file: under the ban that content needs another home.
- A plan or a dry run gives the decision-record edit as its own step before the code edit, and `SKILL.md` says why `units.mjs` reports fewer units than the baseline count (the baseline counts each `//` line).

[0.1.0]: https://github.com/robcsaszar/with-comments/releases/tag/v0.1.0
