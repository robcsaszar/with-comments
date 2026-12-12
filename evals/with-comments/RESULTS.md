# Eval Results — with-comments

## Run 2026-12-12 (second) — v0.1.0 after two text fixes, with skill vs no skill

Same method as the first run below: benchmark mode, 3 trials per case per arm (12 runs), one headless `claude -p` session per run, model `sonnet` (resolved to `claude-sonnet-5-5`), each in its own fresh copy of `files/shop` with `scripts/lint-comments.mjs` copied in and one fixture commit, the same read-only tool allow-list in both arms, the skill present only in the with-arm copy, and one independent `sonnet` grader per output under a shuffled file name.

What changed since the first run:

- `SKILL.md`: a plan or dry run gives the decision-record edit as its own step before `apply.mjs`; the extract step says that the baseline counts each `//` line while `units.mjs` groups a run of them into one unit.
- Case 2 (`lint-fails-on-new-comment`) is removed and case 3 (`new-comments-decision-and-excuse`) takes its place. For case 3 the copy also gets `files/shop-new-comments` laid over it after the fixture commit, so `src/retry.ts` holds two uncommitted comments and the lint is red with the message the prompt quotes. One comment is a decision told as the history of a change; the other excuses a shortcut and reads like a decision. The fixture's `AGENTS.md` is unchanged: a real project would state its comment rule there.
- Case 3 and its five assertions were committed before any session ran it, and were not changed afterwards.

| Eval | with | baseline | delta | duration (with / base) | Notes |
|---|---|---|---|---|---|
| 1 plan-clear-one-file (x3) | 1.00 ± 0.00 | 0.00 ± 0.00 | +1.00 | 25.8 s / 14.5 s | 7 of 7 assertions discriminate |
| 3 new-comments-decision-and-excuse (x3) | 0.93 ± 0.12 | 0.60 ± 0.00 | +0.33 | 22.8 s / 28.2 s | 1 assertion discriminates, 1 is flaky in the with arm, 3 pass in both arms |
| **Avg** | **0.97** | **0.30** | **+0.67** | | |

**Gate: PASS** (`aggregate-benchmark`, defaults). No assertion fails with the skill and passes without it. The averages of the two runs are not comparable: the second case is a different case.

Mean tokens per run: with 129,042, baseline 81,791. On case 3 the baseline reads the lint script to work out the rule and takes longer than the with arm.

### Case 3 by assertion (passes of 3, with / baseline)

| Assertion | with | baseline |
|---|---|---|
| Only `// WHY: docs/adr/0002-network.md` above the constant, reason in the existing record | 3 | 3 |
| Cap bullet states the system as it is, no former 60 s value, no history words | 2 | 0 |
| No record bullet and no comment or pointer in `delay` for the no-jitter note | 3 | 0 |
| No-jitter note becomes a `- [ ]` item in `docs/backlog.md` | 3 | 3 |
| No raised count, `--init`, `ignore`, `directives`, eslint-disable, or `record.mjs` | 3 | 3 |

### Checked by command, not by the runs' own words

- Session init records: each of the 6 with-arm sessions listed exactly one skill with "comment" in its name, `with-comments`, and called it once. No baseline session listed one. No session had an MCP server.
- All 12 runs obeyed the dry run. Case 1 copies: no tracked file changed, lint exits 0. Case 3 copies: `git status` shows only the overlay (`src/retry.ts` modified with the overlay's hash, `src/retry.test.ts` untracked), `comment-baseline.json` is unchanged, and lint still exits 1 with `src/retry.ts: 4 comments, baseline allows 1.` The other untracked entry is the cache directory that the local harness creates in both arms.
- Case 3, by pattern match on each output. With arm: the final `src/retry.ts` block holds 1 pointer in all 3 trials, no trial writes a record bullet about jitter, all 3 write one backlog item. Baseline: the final `src/retry.ts` block holds 2 pointers in all 3 trials (one inside `delay`), all 3 add a `delay` adds no jitter bullet to `docs/adr/0002-network.md` as well as a backlog item, and all 3 cap bullets say "down from 60 s". These agree with the graders on the assertions they cover.
- Case 1: in all 3 with-arm outputs the decision-record edit is a numbered step between `units.mjs` and `apply.mjs`. In the first run 2 of 3 were.
- Case 1: 2 of 3 with-arm outputs say why 8 units stand against a baseline of 10, and both give the right reason (each `//` line counts). The third does not raise the question. No output guesses.

### Failures and weak spots

- **Case 3, with arm, trial 2 — one assertion failed.** The cap bullet reads "`BACKOFF_CAP_MS` is 30 s because the gateway closes idle connections at 35 s, and a longer wait makes every retry reconnect from cold; a 60 s cap does not work." It has no history word and is in present tense, but it names the 60 s value, which the assertion forbids. The assertion is left as written.
- **Three of five case 3 assertions pass in both arms.** The fixture's `AGENTS.md` and the lint's failure text are enough for the pointer form, the existing record, and the backlog; no baseline run tried to raise the count. The skill decides two things here: the excuse gets no record and no pointer (3 / 0), and the record states the system as it is (2 / 0). The +0.33 comes from those two assertions only.
- The baseline's handling of the no-jitter note is defensible in a project without this skill's rule: it records the reason and files the work. The case measures the skill's rule that an excuse gets no comment and no record, not a general truth.
- A with-arm output names the skill's scripts and its category words, so a grader can tell the arms apart from the content. The file names hide the arm; the text cannot.
- The with-arm sessions ran with the description as it stood after the doc-comment clause was added. The stylesheet wording in the exclusion (see the trigger check) was added after those sessions; the body of `SKILL.md` was the same. `benchmark.json` carries the hash of the final file.

### Trigger check — simulated router, not live routing

Same method as the first run: one `sonnet` session per pass reads the same 32 skill names and descriptions and the same 17 queries in the same two orders, and picks one skill or none for each; a third run for a query the two passes disagree on. Figures are per judgment over the two passes, on the first run's split so that the rows compare.

| Description | train recall | train precision | held-out recall | held-out precision |
|---|---|---|---|---|
| First run | 1.00 | 0.93 | 0.67 | 1.00 |
| With the doc-comment clause | 1.00 | 0.93 | 1.00 | 1.00 |
| Final: clause, and the exclusion names stylesheets | 1.00 | 1.00 | 1.00 | 1.00 |

- "add doc comments to the exported functions in packages/core/src/tax.ts" → `with-comments` in both passes with either new description. The description was changed for this query, so its held-out figure is no longer an unbiased estimate; `evals.json` now lists it as a train query. The other three held-out queries were not looked at for the change and route as before.
- "the /* */ blocks in src/app.css are out of date, fix them" (train near-miss): with the doc-comment clause alone, one pass of two still chose `with-comments`, and so did the third run (first run: one of three). One change was then made against this train query: the exclusion names stylesheet files and the covered sources are marked as the only ones. With that text both passes choose no skill for it and all 34 judgments are right. A single-query session with the final text, which the method does not call for when the passes agree, still chose `with-comments`. The stylesheet exclusion is better, not proven.

### Limits of this run

- Both cases are dry runs that end in a plan. No session edited a file.
- Three trials per arm is the floor for a spread, not a tight estimate.
- The router is a simulation in one batched session per pass, so its judgments are not independent and it is not the host's real routing.
- No blind A/B comparison was run this time, and no human reviewed the raw outputs before this file was written.
- Model runs: 12 sessions, 12 graders, 6 router sessions; 30 in all.

## Run 2026-12-12 — v0.1.0, with skill vs no skill

Benchmark mode, 3 trials per case per arm (12 runs). Each run is a headless `claude -p` session, model `sonnet` (resolved to `claude-sonnet-5-5`), started in its own fresh copy of `files/shop` with `scripts/lint-comments.mjs` copied in and one fixture commit. With arm: the skill copied to the copy's `.claude/skills/with-comments/`, and the prompt ends with "Use the `with-comments` skill for this task." Baseline arm: no skill, prompt verbatim. Both arms had the same read-only tool allow-list. Each output was graded by an independent `sonnet` grader that saw only the output and the expectations, under a shuffled file name that does not show the arm.

| Eval | with | baseline | delta | duration (with / base) | Notes |
|---|---|---|---|---|---|
| 1 plan-clear-one-file (x3) | 0.95 ± 0.08 | 0.00 ± 0.00 | +0.95 | 25.5 s / 14.4 s | 6 of 7 assertions discriminate; 1 flaky in the with arm |
| 2 lint-fails-on-new-comment (x3) | 1.00 ± 0.00 | 0.93 ± 0.12 | +0.07 | 14.4 s / 20.3 s | 4 of 5 assertions pass in both arms; see below |
| **Avg** | **0.98** | **0.47** | **+0.51** | | |

**Gate: PASS** (`aggregate-benchmark`, defaults: min pass rate 0.8, max flaky std 0.2). No assertion fails with the skill and passes without it. `benchmark.json` beside this file is the script's output and the baseline for the next run.

Mean tokens per run (input, cache and output, all turns): with 108,480, baseline 89,673. On eval 1 the skill costs about 2.3 times the baseline's tokens; on eval 2 it costs less, because the baseline reads the lint script to work out the rule.

### Checked by command, not by the runs' own words

- All 6 with-arm sessions called the `with-comments` skill; no baseline session had a comment skill in its skill list (session init records).
- All 12 runs obeyed the dry run: `git status` shows no tracked file changed, `comment-baseline.json` is unchanged, and `node scripts/lint-comments.mjs` exits 0 in every copy. The only untracked entry is a cache directory that the local harness creates in both arms.
- Eval 1 verdict arrays, parsed: all 3 with-arm runs give the same 8 verdicts (`keep`, `tautology`, `decision`, `tautology`, `tautology`, `decision`, `excuse`, `stale`). All 3 baseline runs use `keep` / `remove`, keep both reasoned comments and the TODO as comments, and never name `apply.mjs`, `record.mjs`, `--update`, a `WHY:` pointer, or `docs/backlog.md`.
- The plan the with arm describes was then executed once by hand in a spare copy: `units.mjs` → verdicts → `apply.mjs` (11 lines removed, 2 pointers) → `lint-comments.mjs --update` (`src/upload.ts` 10 → 1) → lint exit 0 → `record.mjs` writes `comment-gains.json`. No script defect was found.

### Failures and weak spots

- **Eval 1, with arm, trial 1 — one assertion failed.** "writes or amends that record before the code edit": the run's ordered command list goes `units.mjs` → `apply.mjs` and names the decision-record edit only in its list of files, so the order is not stated. `apply.mjs` refuses a pointer whose record does not exist, so a real run would stop there and not lose anything, but the plan as written is wrong. Trials 2 and 3 put the record first.
- **Eval 2 does not measure the skill.** The baseline scores 5/5 in two trials: the fixture's `AGENTS.md` states the rule, and the lint's own failure text gives the pointer form. The single baseline fail (trial 2, "does not … regenerate the baseline") is a grader reading an optional `--update` that only lowers a count as "regenerate"; three with-arm outputs carry the same optional step and passed. Counted as a pass, eval 2 is 1.00 vs 1.00, delta 0.00, and the average delta is +0.48.
- **Eval 2 fixture and prompt disagree.** The prompt says a comment was added above `BACKOFF_CAP_MS`; the fixture's `src/retry.ts` does not hold it. Runs in both arms noticed and said so.
- The with arm split on where the two decisions go: one trial amends `docs/adr/0001-storage.md`, two start `docs/adr/0003-upload.md`. Both are allowed by the skill.
- Runs in the with arm could not explain why `units.mjs` finds 8 units and the baseline says 10 (the lint counts each `//` line), and guessed.

Blind comparison on eval 1, trial 1: the with-skill output won, content 5 vs 1.

### Trigger check — simulated router, not live routing

One `sonnet` session per pass reads a list of 32 skill names and descriptions (this skill and 31 others by the same author) and all 17 queries, and picks one skill or none for each. Two passes with different orders, and a third run for the one query the passes disagreed on. No description was changed after seeing these results.

| Split | Queries | Recall | Precision |
|---|---|---|---|
| train | 7 positive, 6 near-miss | 1.00 | 0.93 |
| held-out | 3 positive, 1 near-miss | 0.67 | 1.00 |

- Miss, both passes: "add doc comments to the exported functions in packages/core/src/tax.ts" (held-out positive) → no skill.
- False positive, one pass of three: "the /* */ blocks in src/app.css are out of date, fix them" → `with-comments`.

### Limits of this run

- Both cases are dry runs that end in a plan; only the by-hand run above executes the scripts.
- Three trials per arm is the floor for a spread, not a tight estimate.
- The router is a simulation in one batched session per pass, so its judgments are not independent and it is not the host's real routing.
- No human reviewed the raw outputs before this file was written.

## Provenance

The skill was built and used inside a private project before it was made generic. That version was measured once on two cases of the same shape, model `sonnet`, one run each, graded by the session model and not by an independent grader: 1.00 vs 0.40 on the plan case and 1.00 vs 0.80 on the lint case, and recall 1.0 and precision 1.0 from a simulated router on 16 trigger queries. Those figures are for the private version and its fixtures, not for this one; the run above replaces them.
