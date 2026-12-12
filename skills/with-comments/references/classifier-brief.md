# Classifier brief

Give this file's path to each classifier subagent, with its batch file, its output path, and the project's decision-record directory. The subagent sees nothing else.

## Input

- The batch file: a JSON array of comment units `{file, line, text}`. `file` is relative to the repo root. A unit is one comment, or a run of consecutive `//` lines.
- The decision-record directory (`docs/adr` when the brief names no other): the existing records.

## Task

For every unit, read the code around it in the file, then give it exactly one category:

- `tautology` — says what the code, the names, or the types already show. Section banners, test step labels, JSDoc that restates a signature, a route line above a route, a description of what the next lines do. Long is not a reason: a long description of behaviour that the code shows is still tautology.
- `stale` — names a symbol, file, or behaviour the repo does not have, or tells the history of a change ("used to", "no longer", "replaces"). Check each named symbol or file with grep and put the result in `evidence`.
- `excuse` — exists so that a worse implementation can stay: a cast, `any`, or suppression rationale that hides a type hole; "for now"; TODO or FIXME; a swallowed error; "unreachable"; duplication in place of a shared helper; a deprecated field kept for callers.
- `decision` — a choice a reader cannot get from the code and is likely to "fix" wrongly: a security, privacy, ordering, or concurrency constraint; an invariant another module relies on; a deliberate deviation; an external-system quirk. It states or clearly implies a why.
- `keep` — a third-party attribution or licence header only.

Doubt between tautology and decision → "if this comment goes, will a competent engineer who reads the code make a wrong change?" Yes → `decision`. A wrong `tautology` loses the text; a wrong `decision` costs one pointer line.

## Output

Write one JSON array to the output path, one object per unit, same order, every unit present:

```json
[
  {"file": "src/a.ts", "line": 12, "cat": "tautology"},
  {"file": "src/a.ts", "line": 20, "cat": "stale", "evidence": "names `fooBar`; grep finds no such symbol"},
  {"file": "src/a.ts", "line": 31, "cat": "excuse", "hack": "What the hack is, and what a proper fix is, in one or two full sentences."},
  {"file": "src/a.ts", "line": 44, "cat": "decision", "related": "docs/adr/0007-retries.md", "topic": "retry-budget", "decision": "The decision and its reason in one to three full sentences, present tense, with the symbol named."}
]
```

- `related`: the path of an existing record, only when that file was opened and records the same decision; else `null`.
- `topic`: a short kebab-case subject. Use the same topic for related units.
- `decision` states the system as it is. No "used to", "no longer", "previously".

## Rules

- Edit, create, or delete nothing in the repo. No git command that writes. No commit. The output file is the only file written.
- Do not run typecheck, lint, or tests.
- Before the reply, check that the output has one object for each input unit.
- Reply with one line: the count per category.
