---
name: with-comments
description: "Use when asked to remove, audit, classify, or clean up code comments or JSDoc in a path; when the project's lint fails on a comment count (`N comments, baseline allows M`) or `comment-baseline.json` must go down; when a project wants to ban code comments behind a ratchet and has none yet; when someone asks how many comments are left or wants the comment gains dashboard; or when a code comment, doc comment, or JSDoc is about to be added to a source file or is asked for, because its content needs another home. Triggers are with-comments, comment audit, delete comments, clear comments, add doc comments, add JSDoc, comment ratchet, comment baseline, WHY pointer, comment dashboard. Covers JavaScript, TypeScript, JSX, Svelte and Vue sources only. Don't use for prose docs, for review or issue-tracker comments, or for comments in a stylesheet (`.css`, `.scss`)."
argument-hint: "[path or glob]"
---

# With comments

Comments are banned. `lint-comments.mjs`, wired into the project's lint step, holds a per-file count in `comment-baseline.json`; a count may fall, never rise. This skill takes a path to zero.

Legal comments, which no step touches: tool directives (`@ts-expect-error`, `eslint-disable`, `biome-ignore`, `prettier-ignore`, `svelte-ignore`, `/// <reference`, `@license`, and the like) and `// WHY: docs/adr/<file>.md` (in Svelte or Vue markup `<!-- WHY: docs/adr/<file>.md -->`, inside an expression `/* WHY: docs/adr/<file>.md */`). A legal comment is outside the count: a file that holds only pointers and directives has no baseline entry.

Names used below:

- `$SKILL` → the directory that holds this file.
- `$LINT` → the project's copy of the lint, as its lint step runs it; in most projects `node scripts/lint-comments.mjs`.
- `$S` → the session scratch directory. Work files go there, not in the repo.
- `docs/adr` → the project's decision-record directory. A project that keeps its records elsewhere sets `whyDir` in `comment-ratchet.json`; read that file first when it exists.
- `<pm>` → the project's package manager: the `packageManager` field in `package.json`, else the lockfile (`pnpm-lock.yaml` → pnpm, `yarn.lock` → yarn, `bun.lock` → bun, `package-lock.json` → npm).

No `comment-baseline.json` in the project → the ratchet is not installed. **MANDATORY — READ [`references/setup.md`](references/setup.md)** and do the setup before anything else. The baseline exists → do NOT load `references/setup.md`.

## One new comment

A comment that is about to be added, or lint that is red on one added comment, is not a run. Skip steps 1 to 8:

- It says what the code shows → do not add it.
- It excuses a shortcut → fix the code, or add the hack to the module's excuse issue (step 6). No comment.
- It records a decision → first add a bullet to the area decision record (step 4 rules), then put the pointer as the whole comment. Two steps, in that order.

Never raise a count in `comment-baseline.json` to make room, by hand or with `--init --force`. Do not run `record.mjs`: no count fell, so there is no gain to record.

## The costly error

The two wrong verdicts do not cost the same. A decision called `tautology` deletes knowledge that only git history holds. A tautology called `decision` costs one pointer line and one record bullet. Doubt → `decision`. An `excuse` verdict files an issue, so a wrong one costs a person's time: confirm each one in the code.

## 1. Scope

- Argument given → that path or glob.
- No argument → the files with the highest counts in `comment-baseline.json`, in one directory, up to about 1,500 comments. Say which path was chosen. One directory keeps the change to one area a person can review.
- A file that a generator writes → fix the generator, not the output: the next generation puts the comment back and lint fails. Generated output that is committed and cannot be fixed at the source → add it to `ignore` in `comment-ratchet.json`, and say so.
- A third-party attribution or licence header that is not already legal → `keep`: the licence can require the notice. Name it in the change description.

## 2. Extract

```bash
node $SKILL/scripts/units.mjs <path>... > $S/units.json
```

One unit is one comment, or a run of consecutive `//` lines: `{file, line, text}`. The baseline counts each `//` line, so a file can have fewer units than its count: a three-line `//` run is one unit and three in the baseline. A legal comment is in neither number.

## 3. Classify

Read the code around each unit; the comment alone is not enough. Give each unit one category:

| Category | Test | Action |
|---|---|---|
| `tautology` | The code, names, or types already say it. Banners, step labels, JSDoc that restates a signature, a description of what the next lines do. | Delete |
| `stale` | Names a symbol, file, or behaviour the repo does not have, or tells the history of a change. Check with grep. | Delete |
| `excuse` | Exists so that a worse implementation can stay: a cast or suppression rationale, "for now", TODO, a swallowed error, "unreachable", duplication in place of a helper. | Delete, and file an issue |
| `decision` | A choice a reader cannot get from the code and is likely to "fix" wrongly: a security, privacy, ordering or concurrency constraint, an invariant another module relies on, an external quirk. It states or implies a why. | Move to a decision record, leave a `WHY:` pointer |
| `keep` | Attribution or licence header only. | None |

- Up to about 150 units → classify them yourself. Do NOT load `references/classifier-brief.md`.
- More, and the host can run subagents → split the units by file into batches of about 135, and give each batch to a subagent on a cheaper model. **MANDATORY — READ [`references/classifier-brief.md`](references/classifier-brief.md)** and pass its path in each brief with the batch file, the output path, and the decision-record directory.
- More, and no subagents → classify one batch of about 135 at a time, and write each batch's verdicts to `$S` before the next one.

Subagent verdicts are claims, not results. Read every `excuse` and `stale` verdict against the code, and read the `tautology` verdicts on units longer than three lines: classifiers call a long behaviour description a tautology, and that is where a decision is lost.

## 4. Write the decision records

- The decision is already in a record → use that record.
- Else add it to the area record that fits, or start a new record for a new area. One record per area (a top-level source folder or a package), not one per comment.
- The project has a record template → follow it. No template → `## Decisions`, then a `### \`path\`` heading per file, one bullet per decision. File name: the project's convention, else `NNNN-<area>.md` with the next free number.
- Each bullet is one to three full sentences in present tense that name the symbol. State the system as it is: no "used to", "no longer", "previously".

Write the record before step 5: the pointer is legal only when its file exists. A plan or a dry run keeps that order: the record edit is its own numbered step, after `units.mjs` and before `apply.mjs`. A record that is named only in a list of files has no place in the order.

## 5. Apply

Write `$S/verdicts.json`: an array of `{file, line, cat, adr}`; `adr` is the record's path from the project root, needed for `decision` only.

```bash
node $SKILL/scripts/apply.mjs $S/verdicts.json
```

The script deletes each unit, or puts the pointer in its place with no other text. It writes no file when one verdict is wrong. Then run the project's formatter on the changed files, and lower the baseline:

```bash
$LINT --update
```

| Failure | Cause | Do |
|---|---|---|
| `is not a comment unit` | The file changed after step 2 | Extract again, and carry the verdicts over by comment text |
| `names a decision record that does not exist` | Step 4 is not done for that unit, or the record is outside the decision-record directory | Write the record, then apply again |
| The project's lint fails on an empty block, an empty `{}` in JSX, an unused import, or a suppression with no effect | The deleted comment was the block's only content, or the last use of a type in JSDoc | Fix that line by hand; it is part of this change |
| `baseline still allows` | The baseline is not lowered | `$LINT --update` |

## 6. File the excuse issues

Find where the project tracks work: its agent or contributor docs (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`) name an issue tracker or a backlog file. They name none → ask once, and use the answer for the whole run. Do not pick a tracker by guess: an issue in the wrong place is public noise.

One issue per module (a source folder or a package), not per hack: one hack often repeats in a module, and one issue is one unit of work.

- Title: `Remove excused hacks in <module>`
- Body: one line on where the list came from, then one `- [ ] \`path\` \`symbol\` — <what the hack is>; <what a proper fix is>` per hack. Name the symbol, not the line: lines move when the comments go.

## 7. Verify

1. The project's typecheck, lint, and test commands, run with `<pm>` or as its CI runs them → all pass.
2. `git diff --stat` → only comment lines, pointers, decision records, and the baseline changed.

## 8. Record and hand over

1. Before the commit, record the run. The dashboard reads this file, so a run that is not recorded is not in the totals:

   ```bash
   node $SKILL/scripts/record.mjs $S/verdicts.json --scope "<path>" --issues <count>
   ```

   It appends the run to `comment-gains.json` in the project root. Commit that file with the change.
2. To see the totals: `node $SKILL/scripts/dashboard.mjs` writes one HTML file outside the repo and prints its path. Open it in a browser.
3. Commit. Push and open a pull request only when the user asked for one, in the project's own flow. The description gives: the path, the count per category, the records written or amended, the issues filed, each `keep`, and the baseline before and after.
