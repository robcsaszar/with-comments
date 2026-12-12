# Contributing

Thanks for considering a contribution to `with-comments`. This is a small, single-skill repo.

## Before you start

- **The scanner miscounted?** Open an issue with the smallest file that shows it, the count you expected, and the count you got. A comment the lint misses, or code it takes for a comment, is the highest-value kind of report here.
- **The skill gave a wrong verdict?** Open an issue with the comment, the code around it, the verdict it got, and the verdict it should have had. A decision that was deleted as a tautology matters most.
- **Proposing a change to the flow?** Open an issue describing the gap. The ratchet rule (a count may fall, never rise) and the doubt-goes-to-`decision` rule are deliberate; if you're proposing to change them, explain why the existing structure doesn't already cover your case.
- **License or copyright holder:** don't change without asking first.

## Making a change

1. Fork and branch from `main`.
2. Keep edits inside `skills/with-comments/`, and `evals/with-comments/` when a case changes.
3. Keep `scripts/lint-comments.mjs` one file with no import outside Node: projects copy that file alone.
4. Keep the five category names identical in `SKILL.md`, `references/classifier-brief.md`, `scripts/apply.mjs`, `scripts/record.mjs`, and `assets/dashboard.js`.
5. Run `node --check` on each script you touched, and run the lint through `--init`, a raised count, a lowered count, and `--update` on a throwaway project.

## Questions

Open an issue. There's no separate chat or forum for this project.
