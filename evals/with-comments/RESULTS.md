# Eval Results — with-comments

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
