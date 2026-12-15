<!--
  Written once by ichbtrv-init. It is yours now; the CLI never touches it again.
  - Replace every TODO(maintainer) from what the code confirms. Delete any section that doesn't apply.
  - Keep it short. Every line should prevent a mistake an agent would otherwise make.
-->

# seqtrak-translate

A MIDI translation layer for the Yamaha SEQTRAK. Every interaction on the SEQTRAK (pads, knobs, FX sliders, sound, track and pattern changes, transport) is decoded and translated into MIDI that can control other devices.

What it is, who it's for, and the principles behind it: [`docs/PROJECT.md`](./docs/PROJECT.md).

## What makes seqtrak-translate special?

It lets a performer use the SEQTRAK as the controller for a whole rig. Downstream devices see only plain MIDI and never need to understand SEQTRAK SysEx.

### 1. Every interaction is translatable

If the SEQTRAK reports it, the decoder exposes it, including interactions that arrive only as SysEx (track and pattern changes, every parameter an FX slider moves). Don't silently drop messages you don't understand. Decode them as unknown events instead.

### 2. Live-safe

This sits in a performance signal path. No perceptible added latency, no blocking I/O in the core, and no crash on malformed input. Watch for per-message allocations or lookups that grow with traffic: clock alone sends about 48 messages a second, and one FX slider sends bursts of about 100 messages a second.

### 3. Surfaces / platforms

One app, built with Next.js as a static export on Web MIDI. It ships as a macOS desktop app: an Electron shell ([`electron/main.js`](./electron/main.js)) that serves the export and grants MIDI. The same export still runs in Chrome or Edge. Shared logic stays in the pure core [`src/core/`](./src/core/), which has no browser APIs, so another surface could reuse it.

## A note from the maintainers

Prefer simple systems and software that feels obvious. Don't preserve complexity just because it exists, and don't add machinery because it looks impressive. Understand the real constraint, then build the smallest thing that makes the correct behavior unsurprising. Measure twice, cut once — and YAGNI. Fight scope creep.

The rest of this document is good defaults, not hard rules. The developer's instructions override anything here.

## Terminology

- **you** = the agent reading this file. **we / maintainers** = TODO(maintainer): names or team. **user** = a musician using a SEQTRAK to drive other MIDI gear.
- Domain terms: [`docs/internals/00_glossary.md`](./docs/internals/00_glossary.md). This is the only glossary. Never create a root `GLOSSARY.md`, even if a tool defaults to one.

## Ways to hurt yourself

1. **Sending destructive SysEx to the SEQTRAK.** `01 34 00` (factory reset), `01 40 00` / `01 41 00` / `01 42 00` (remove project / sound / element) and `01 31 xx` (defragmentation) wipe user data. Never send them, not even in tests against hardware. The translator never writes to the SEQTRAK; it sends only Parameter Requests.
2. **Changing the user's device settings silently.** Transmit flags (`00 00 10`, `00 00 13`, `00 00 14`) are user settings. Read them first. Write only as an explicit action, and restore the previous value.
3. **Re-typing a track or writing a pattern.** `01 33 00` deletes the track's pattern, and pattern writes need a stopped sequencer. Both are outside this project's scope. Don't add them casually.
4. **Off-by-one between part and channel.** Parts are 0-10 and channels are 1-11. Name variables `part` or `channel`, never `track` for a number.

## Git rules

Local git hooks in `.githooks/` enforce these. They are managed by `ichbtrv-init`; don't edit them.

- **Check the hooks are on.** Run `git config core.hooksPath`. If it prints nothing, run `git config core.hooksPath .githooks`. Never use `--global`.
- **Never commit to a protected branch** (`main`, `master`). Work on a branch.
- **Conventional commits:** `type(scope)!: subject`, subject of 72 characters or fewer. Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. Example: `feat(auth): remember the last used login method`.
- **Never bypass the hooks.** No `--no-verify`, no unsetting `core.hooksPath`. If a hook blocks you, fix the cause or ask the developer.
- **Never push, open a PR, or merge** unless the developer asks.

## Definition of done: hit every surface

The most common defect is a change that works on the path you tested and is missing everywhere else. Before calling work done, walk this list and say which entries applied:

- **Entry points.** Every SEQTRAK transport (USB, BLE, MIDI TRS) and both voices of an interaction (CC and SysEx). In the app: Connect, the input picker, Learn, and the mapping editor.
- **Clients / platforms.** The desktop app (`npm run app`) and the same page in Chrome. Shared logic lives in `src/core/`.
- **Reverse states.** Every way in needs a way out and a way to see it (enable/disable, open/close). A one-way door is a bug.
- **Docs.** Check whether the change makes existing guidance inaccurate. See [Documentation](#documentation).

## Dev servers and test data

See [`docs/operations/00_development.md`](./docs/operations/00_development.md) for setup, ports, and seeding. Agent-specific rules:

- **Process lifecycle:** Start dev servers and builds from your own shell so they exit with your session. Never detach (`nohup`, `setsid`, `tmux`, etc.) unless asked.
- **Stopping processes:** Kill only a PID you captured at spawn or the confirmed owner of your port. Never kill by name/pattern.
- **Test data:** captured MIDI byte streams from a real SEQTRAK, copied into fixtures. No test may need hardware.

## Verifying

- Run `npm test`, `npm run typecheck` and `npm run lint` before handing back. There is no CI yet.
- For UI changes, check the app in Chrome. A fake `requestMIDIAccess` is enough when no SEQTRAK is connected.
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

- `src/core/` — pure decoder, live state and translator; read [`01_architecture.md`](./docs/internals/01_architecture.md) first.
- `electron/main.js` — the desktop shell: serves the static export, grants MIDI with SysEx, nothing else.
- `src/hooks/use-translator.ts` — Web MIDI wiring: decode → reduce → translate → send in the MIDI callback.
- `src/components/translator/` — the app's views; `src/components/ui/` — restyled shadcn primitives. Read [`04_design-system.md`](./docs/internals/04_design-system.md) before touching either.
- `scripts/gen-tables.mjs` — builds `src/core/tables.generated.ts` from the reference; never hand-edit the output.
- `seqtrak-docs-main/` is a local, uncommitted copy of the community SEQTRAK protocol reference. It is the source of truth for addresses, CCs and observed behaviour. Read its `AGENTS.md` before protocol work, and don't edit it from here.

### Internal docs by area

Read the matching doc before changing code in that area.

| Area              | Read first                                                      |
| ----------------- | --------------------------------------------------------------- |
| Project           | [`PROJECT.md`](./docs/PROJECT.md)                               |
| Vocabulary        | [`00_glossary.md`](./docs/internals/00_glossary.md)             |
| Architecture      | [`01_architecture.md`](./docs/internals/01_architecture.md)     |
| Testing           | [`02_testing.md`](./docs/internals/02_testing.md)               |
| Scripts           | [`03_scripts.md`](./docs/internals/03_scripts.md)               |
| Design system     | [`04_design-system.md`](./docs/internals/04_design-system.md)   |
| Local development | [`00_development.md`](./docs/operations/00_development.md)      |

## Taste

- Complexity belongs at the boundaries. Core logic stays pure, UI stays dumb.
- Inferred types over annotations. `any` is the enemy.
- Default to no comment. Write one only for a constraint, external quirk, or invariant the code can't show.
- Hex addresses uppercase and space-separated, as in the reference: `30 40 76`.
- When you rely on a protocol fact, check its confidence marker in the reference. `untested` facts need a comment and, if possible, a hardware check.
- If a rule here fights the task in front of you, say so loudly and get a human sign-off before breaking it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
