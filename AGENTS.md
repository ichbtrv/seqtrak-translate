<!--
  Written once by ichbtrv-init. It is yours now; the CLI never touches it again.
  - Replace every TODO(maintainer) from what the code confirms. Delete any section that doesn't apply.
  - Keep it short. Every line should prevent a mistake an agent would otherwise make.
-->

# seqtrak-translate

this is a repo to translate all seqtrack interactions to a midi translation layer

What it is, who it's for, and the principles behind it: [`docs/PROJECT.md`](./docs/PROJECT.md).

## What makes seqtrak-translate special?

TODO(maintainer): Who relies on this project and why. These are the things we never compromise on.

### 1. TODO(maintainer): Principle name

TODO(maintainer): What it means in practice and what it rules out.

### 2. TODO(maintainer): Principle name, e.g. Performance

TODO(maintainer): The specific regressions you've seen before and want agents to watch for.

### 3. TODO(maintainer): Surfaces / platforms

TODO(maintainer): Each surface (web, desktop, mobile, CLI, API…), what it is, and whether new features must support it.

## A note from the maintainers

Prefer simple systems and software that feels obvious. Don't preserve complexity just because it exists, and don't add machinery because it looks impressive. Understand the real constraint, then build the smallest thing that makes the correct behavior unsurprising. Measure twice, cut once — and YAGNI. Fight scope creep.

The rest of this document is good defaults, not hard rules. The developer's instructions override anything here.

## Terminology

- **you** = the agent reading this file. **we / maintainers** = TODO(maintainer): names or team. **user** = TODO(maintainer): who uses the product.
- Domain terms: [`docs/internals/00_glossary.md`](./docs/internals/00_glossary.md). This is the only glossary. Never create a root `GLOSSARY.md`, even if a tool defaults to one.

## Ways to hurt yourself

TODO(maintainer): The few destructive mistakes that are easy to make here. Be specific about the safe alternative.

1. **TODO(maintainer): Hazard.** What not to do, why, and what to do instead.

## Git rules

Local git hooks in `.githooks/` enforce these. They are managed by `ichbtrv-init`; don't edit them.

- **Check the hooks are on.** Run `git config core.hooksPath`. If it prints nothing, run `git config core.hooksPath .githooks`. Never use `--global`.
- **Never commit to a protected branch** (`main`, `master`). Work on a branch.
- **Conventional commits:** `type(scope)!: subject`, subject of 72 characters or fewer. Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. Example: `feat(auth): remember the last used login method`.
- **Never bypass the hooks.** No `--no-verify`, no unsetting `core.hooksPath`. If a hook blocks you, fix the cause or ask the developer.
- **Never push, open a PR, or merge** unless the developer asks.

## Definition of done: hit every surface

The most common defect is a change that works on the path you tested and is missing everywhere else. Before calling work done, walk this list and say which entries applied:

- **Entry points.** TODO(maintainer): All the ways a user reaches a feature (views, settings, shortcuts, CLI flags…).
- **Clients / platforms.** TODO(maintainer): List them, and where shared logic lives.
- **Reverse states.** Every way in needs a way out and a way to see it (enable/disable, open/close). A one-way door is a bug.
- **Docs.** Check whether the change makes existing guidance inaccurate. See [Documentation](#documentation).

## Dev servers and test data

See [`docs/operations/00_development.md`](./docs/operations/00_development.md) for setup, ports, and seeding. Agent-specific rules:

- **Process lifecycle:** Start dev servers and builds from your own shell so they exit with your session. Never detach (`nohup`, `setsid`, `tmux`, etc.) unless asked.
- **Stopping processes:** Kill only a PID you captured at spawn or the confirmed owner of your port. Never kill by name/pattern.
- **Test data:** TODO(maintainer): Where it comes from, copy vs symlink, which files.

## Verifying

- TODO(maintainer): The commands to run before handing back (tests, typecheck, lint), and which ones CI owns.
- Follow [`docs/internals/02_testing.md`](./docs/internals/02_testing.md) for what to test and how to prove a bug fix (a test that fails before the fix). No sleeps or polling in tests.

## Pull requests

- Never open a PR unless the developer explicitly asks.
- Conventional commit titles in plain language: `fix(web): new threads no longer spike CPU`.
- Body: the problem in a sentence or two, then how you fixed it.
- One request is one PR. Split only when asked.

## Documentation

Most code changes don't need a docs change. Agents can read the code.

- **When a doc needs updating:** the change makes something a doc says untrue, or adds a decision or trap a maintainer would get wrong without being told.
- `docs/internals/` is for architectural decisions and their reasons, cross-component constraints, and traps that are hard to discover from source. Don't enumerate fields, constants, or file catalogs, narrate control flow, or append PR summaries.
- When a documented decision changes, **rewrite or remove the old text**. Don't append a second account.
- `docs/user/` is task-focused user help in the product's voice. `docs/operations/` holds maintainer setup, release, and debugging runbooks. Decisions with lasting consequences get an ADR in [`docs/internals/adr/`](./docs/internals/adr/README.md).
- All links between docs are **relative repo paths**. Never link to a doc that doesn't exist.

### The docs map

[`docs/docs-map`](./docs/docs-map) links code to the docs that describe it, one rule per line: `<shell glob> <doc path>`, e.g. `src/server/* docs/internals/04_server.md`. `*` also matches `/`.

- The commit hook **blocks** a commit that stages a file matching a rule without also staging that rule's doc.
- Update the doc. If the change truly doesn't affect it, add a trailer to the commit message saying why: `Docs-Skip: rename only, no behavior change`.
- Every new `docs/internals/NN_*.md` needs a docs-map entry for the code it describes, and a row in [Internal docs by area](#internal-docs-by-area).

## Creating the project docs

If a doc linked here is still a skeleton, fill it **from the actual code** before working in that area. Never invent behavior.

1. **Read first.** Skim the relevant code, scripts, configs, and CI files. Only write what you confirmed.
2. **Mark unknowns.** If you can't confirm something, write `TODO(maintainer): <question>` instead of guessing.
3. **Link to source,** don't copy it.
4. **Tell the developer** which docs you filled and list the open `TODO(maintainer)` items in your hand-back message.

Add more `docs/internals/NN_<area>.md` files only when an area has decisions or traps the code can't show. Number them sequentially. Start from this shape:

```md
# Area name

One or two sentences: what this area is responsible for.

## Key decisions

- **Decision** — why. See [`path`](../../path).

## Constraints & traps

- Something a maintainer would get wrong without being told.
```

## Plans and work artifacts

- Don't commit implementation plans, research notes, or scratch files.
- TODO(maintainer): Where active work is tracked (issues, project board).

## Where code lives

- TODO(maintainer): `path/` — what it does; key patterns; doc to read first.

### Internal docs by area

Read the matching doc before changing code in that area.

| Area              | Read first                                                      |
| ----------------- | --------------------------------------------------------------- |
| Project           | [`PROJECT.md`](./docs/PROJECT.md)                               |
| Vocabulary        | [`00_glossary.md`](./docs/internals/00_glossary.md)             |
| Architecture      | [`01_architecture.md`](./docs/internals/01_architecture.md)     |
| Testing           | [`02_testing.md`](./docs/internals/02_testing.md)               |
| Scripts           | [`03_scripts.md`](./docs/internals/03_scripts.md)               |
| Local development | [`00_development.md`](./docs/operations/00_development.md)      |

## Taste

- Complexity belongs at the boundaries. Core logic stays pure, UI stays dumb.
- Inferred types over annotations. `any` is the enemy.
- Default to no comment. Write one only for a constraint, external quirk, or invariant the code can't show.
- TODO(maintainer): Project-specific patterns and framework rules.
- If a rule here fights the task in front of you, say so loudly and get a human sign-off before breaking it.
