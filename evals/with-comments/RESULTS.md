# Eval Results — with-comments

## 0.1.0 — not yet run

The cases in `evals.json` have not been run against this version. No number below is a result for the published skill.

## Provenance

The skill was built and used inside a private project before it was made generic. That version was measured once, with-skill against no skill, on two cases of the same shape as the two here (plan a clear of one file; lint red on one new comment), model `sonnet`, one run each, graded by the session model and not by an independent grader:

| Case | with | baseline | delta |
|---|---|---|---|
| plan-clear-one-file | 1.00 | 0.40 | +0.60 |
| lint-fails-on-new-comment | 1.00 | 0.80 | +0.20 |

A simulated router (a subagent that reads each skill's name and description and picks one skill or none) scored recall 1.0 and precision 1.0 on 16 trigger queries, two passes.

What changed since that measurement, and so is unmeasured: the lint script ships with the skill and has its own scanner in place of a TypeScript dependency; commands are package-manager neutral; the decision-record directory and the place for excuse issues are found in the project, not fixed; the fixtures, prompts, and trigger queries are rewritten on invented code; a setup path exists for a project with no ratchet.
