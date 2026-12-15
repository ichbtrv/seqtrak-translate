# Scripts

## Common scripts

| Script | What it does | When to use it |
| --- | --- | --- |
| `pnpm dev` | Next.js dev server (Turbopack) | working on the app |
| `pnpm app` | builds the export and opens it in the desktop shell | checking the desktop app |
| `pnpm app:dev` | starts `next dev` and opens the desktop shell on it ([`scripts/app-dev.mjs`](../../scripts/app-dev.mjs)); quitting the app stops the server | working on the app with hot reload in the desktop shell |
| `pnpm dist` | builds the export and packages `dist/seqtrak-translate-<version>-arm64.dmg` with electron-builder | making a build to install |
| `pnpm test` / `typecheck` / `lint` / `build` | see [Testing](./02_testing.md) | before handing back |
| `pnpm build:bridge` | rebuilds `bridge/SEQTRAK Bridge.amxd` from [`scripts/build-bridge.mjs`](../../scripts/build-bridge.mjs) | after changing the bridge device's patcher |
| `pnpm gen:tables` | regenerates [`src/core/tables.generated.ts`](../../src/core/tables.generated.ts) from the reference CSVs (`parameters.csv`, `cc-map.csv`) | after updating the protocol reference |

## Gotchas

- Everything is a `devDependency`. The desktop app ships only `electron/` and the built `out/`, and electron-builder packs every runtime `dependency` into the app, so keep it that way.
- `dist` is unsigned: macOS asks to confirm the first launch (right-click → Open). TODO(maintainer): set up Developer ID signing and notarization if the app is shared.
- pnpm runs a dependency's install scripts only if [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) allows it under `allowBuilds`, and fails the install on one that isn't listed. Review a new one before allowing it.
- The first `electron` run downloads its binary, so it needs network once.
- `build:bridge` only writes the device shell (MIDI pass-through plus the two script objects). The scripts it loads, `bridge/seqtrak-bridge.js` and `bridge/seqtrak-clip.js`, are plain files that must sit next to the `.amxd`; edit them directly. The device is untested in versions of Live older than 11, which lack the note API it uses.

- `gen:tables` reads `seqtrak-docs-main/data/` by default, a local and uncommitted copy of the reference. Pass another data directory as the first argument: `node scripts/gen-tables.mjs path/to/data`. Commit the generated file; never edit it by hand.
- A parameter's size comes from the Data List column, falling back to the official-app column when the Data List has none.
- Only exact addresses and per-part (`p`) addresses are generated. Element (`ep`, `eA`) and FM operator (`o9`) blocks aren't, so they decode as "Unknown parameter".
- The reference ships hardware probe scripts (Python + `rtmidi`) in `seqtrak-docs-main/tools/hardware-probe/`. Some of them **write** to the device; read one before running it.
