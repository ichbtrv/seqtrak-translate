# Scripts

## Common scripts

| Script | What it does | When to use it |
| --- | --- | --- |
| `npm run dev` | Next.js dev server (Turbopack) | working on the app |
| `npm test` / `typecheck` / `lint` / `build` | see [Testing](./02_testing.md) | before handing back |
| `npm run gen:tables` | regenerates [`src/core/tables.generated.ts`](../../src/core/tables.generated.ts) from the reference CSVs (`parameters.csv`, `cc-map.csv`) | after updating the protocol reference |

## Gotchas

- `gen:tables` reads `seqtrak-docs-main/data/` by default, a local and uncommitted copy of the reference. Pass another data directory as the first argument: `node scripts/gen-tables.mjs path/to/data`. Commit the generated file; never edit it by hand.
- A parameter's size comes from the Data List column, falling back to the official-app column when the Data List has none.
- Only exact addresses and per-part (`p`) addresses are generated. Element (`ep`, `eA`) and FM operator (`o9`) blocks aren't, so they decode as "Unknown parameter".
- The reference ships hardware probe scripts (Python + `rtmidi`) in `seqtrak-docs-main/tools/hardware-probe/`. Some of them **write** to the device; read one before running it.
