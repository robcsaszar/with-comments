# Setup

Once per project, when it has no `comment-baseline.json`. Run every command from the project root. The scripts need Node 18 or later and nothing else; they use git to list files when the project is a git repository.

## 1. Find the decision-record directory

`WHY:` pointers may point only into one directory.

- The project has one (`docs/adr`, `docs/decisions`, `doc/adr`, `adr`) → use it.
- It has none → ask once where decisions go. No preference → `docs/adr`.
- The directory is not `docs/adr` → write `{"whyDir": "<dir>"}` to `comment-ratchet.json`.

## 2. Put the lint where the project's lint step can run it

The lint step runs in CI and on other machines, so the script must be in the repo.

- This skill's directory is committed in the project → call the script where it is: `node <path to skill>/scripts/lint-comments.mjs`.
- Else → copy `$SKILL/scripts/lint-comments.mjs` to the project's scripts folder (`scripts/lint-comments.mjs`). It is one file with no imports outside Node. After an update of the skill, copy it again.

Do not copy `units.mjs`, `apply.mjs`, `record.mjs`, or `dashboard.mjs`: only this skill runs them, from `$SKILL`.

## 3. Wire it into the lint step

Find the command that CI runs as lint, and add the script to it so that one failure fails both.

- `package.json` has a `lint` script → add a `lint:comments` script, and append it to `lint`:

  ```json
  {
    "scripts": {
      "lint": "<the existing lint command> && node scripts/lint-comments.mjs",
      "lint:comments": "node scripts/lint-comments.mjs"
    }
  }
  ```

  This form is the same for npm, pnpm, yarn, and bun: the script calls `node`, not the package manager.
- `package.json` has no `lint` script → add both; `lint` is then `node scripts/lint-comments.mjs`.
- No `package.json` (Deno, a Makefile, a task runner) → add `node scripts/lint-comments.mjs` to the lint task or target, or as a step in the CI workflow next to the other linters.
- A pre-commit hook runs lint → no change is needed when it calls the `lint` script.

## 4. Set what is counted

The defaults: every `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts`, `.cts`, `.svelte`, and `.vue` file that git tracks or does not ignore, outside `.claude/`, `.agents/`, `node_modules/`, `vendor/`, `dist/`, and `*.min.js`. Change them in `comment-ratchet.json` only when the project needs it:

| Key | Default | Meaning |
|---|---|---|
| `baseline` | `comment-baseline.json` | Where the counts are held |
| `gains` | `comment-gains.json` | Where `record.mjs` appends each run |
| `extensions` | the ten above | Which files are scanned. No other language has a scanner |
| `include` | `[]` (the whole project) | Paths to limit the scan to |
| `ignore` | `[]` | Paths (`generated/`) or globs (`**/*.gen.ts`), added to the built-in list |
| `directives` | `[]` | More words that make a comment legal when it starts with one |
| `whyDir` | `docs/adr` | The decision-record directory |

Each key has a flag for one call (`--baseline`, `--ext`, `--include`, `--ignore`, `--directive`, `--why-dir`, and `--config` for another config file), but a setting that must hold for every call belongs in the file: `units.mjs` and `apply.mjs` read the file, not the flags in the lint script.

- A JavaScript project that gets its types from JSDoc → the JSDoc is code. Add the tags it uses to `directives`, for example `["@type", "@typedef", "@param", "@returns", "@template"]`. Say that this was done: a comment that starts with one of these tags is then never counted.
- Committed generated code → `ignore`.

## 5. Write the first baseline

```bash
node scripts/lint-comments.mjs --init
node scripts/lint-comments.mjs
```

The first writes `comment-baseline.json` with today's counts; the second → exit 0. Commit the script, the config file when there is one, the `package.json` change, and the baseline together.

`--init` refuses when a baseline exists. `--init --force` writes a new one and can raise counts: use it only when `extensions`, `include`, or `ignore` changed and the user asked for the new scope.

## 6. State the rule where contributors read it

Add one line to the project's agent or contributor doc: comments are banned; `<pm> run lint:comments` holds the count; a decision goes in `<whyDir>` behind a `// WHY:` pointer. Without it, the next contributor meets the rule as a lint failure.

## Known limits of the scanner

- It is a lexer, not a parser. Text between JSX tags that holds `//` (a bare URL) is counted as a comment, and an apostrophe in JSX text can hide a comment later on the same line. Put such text in a string expression: `{"https://example.com"}`.
- In `.svelte` and `.vue` files it counts comments in `<script>` blocks and `<!-- -->` in markup. It does not count comments in `<style>` blocks or inside markup expressions.
