# AGENTS.md

## Mission

This repo publishes the `with-comments` skill for others to install. There is no build and no package to install; the deliverable is the contents of `skills/with-comments/`, scripts included. Judge changes by one test: would a stranger who installs this skill into their own project get a working comment ratchet and a correct clear of one path out of it, with their own package manager, their own decision-record directory, and their own tracker?

## Judgment boundaries

NEVER:
- Never let any script or instruction raise a baseline count to make lint pass. `--update` only lowers; `--init` refuses when a baseline exists. A ratchet that can be loosened on the way is not one.
- Never add a dependency to `scripts/lint-comments.mjs`, or an import of another file. Projects copy that one file into their own repo and run it in CI.
- Never let a script write into the installed skill directory. Run data (`comment-gains.json`, the baseline, the config) lives in the project that is being cleaned.
- Never ship run history, fixtures, or eval results that come from a real project. Fixtures are invented code.

ASK:
- Ask before adding a second skill; this repo is intentionally single-skill.
- Ask before adding a scanner for another language, or changing which comments are legal by default: both change every installed project's count.
- Ask before changing the license or copyright holder.

ALWAYS:
- Keep the skill's content generic: no package manager, formatter, tracker, or directory layout is assumed. Each is found in the project or asked for once.
- Keep the five category names (`tautology`, `stale`, `excuse`, `decision`, `keep`) identical in `SKILL.md`, `references/classifier-brief.md`, `scripts/apply.mjs`, `scripts/record.mjs`, and `assets/dashboard.js`.
- After a change to a script, run `node --check` on it and take the lint through `--init`, a raised count, a lowered count, and `--update` on a throwaway project.

## Releasing

Releases are cut by the **Release** workflow (`.github/workflows/release.yml`), never by hand. It is a manual `workflow_dispatch` with one input, `tag`, and it releases the commit at the tip of the branch it is run on. Run it on `main`.

The workflow, in order:
1. Rejects a tag that is not `vX.Y.Z`, or that already exists.
2. Fails unless `version` in `.claude-plugin/plugin.json` and `plugins[0].version` in `.claude-plugin/marketplace.json` both equal `X.Y.Z`.
3. Takes the `## [X.Y.Z]` block from `CHANGELOG.md` as the release notes, and fails if there is none.
4. Creates the tag at the checked-out commit and publishes the GitHub release with those notes.

Nothing is created until every check passes, so a failed run leaves nothing to clean up.

To prepare a release, in one PR:
- Set the same new version in `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`.
- Add a `## [X.Y.Z] - YYYY-MM-DD` block at the top of `CHANGELOG.md`, and its `[X.Y.Z]: …` link reference at the bottom.
- Merge to `main`.

Then run the workflow on `main` with `tag=vX.Y.Z`, from the Actions tab (**Release → Run workflow**) or from a shell:

```sh
gh workflow run release.yml --ref main -f tag=vX.Y.Z
```

Afterwards, confirm the release exists and its notes match the changelog block.

NEVER:
- Never push a tag or create a release outside the workflow. A hand-made tag makes the workflow refuse that version, and a hand-written release skips the changelog and version checks.
- Never work around a failed run by hand-writing notes or skipping a check. Fix the changelog or the manifests, merge, and re-run.
