# Testing

## Commands

| Command | Use it for |
| --- | --- |
| `pnpm test` | the whole Vitest suite. `pnpm exec vitest run src/core/core.test.ts` runs one file |
| `pnpm typecheck` | TypeScript, strict |
| `pnpm lint` | ESLint: typescript-eslint, plus the React Hooks and React Compiler rules |
| `pnpm build` | production build into `out/` |

CI ([`ci.yml`](../../.github/workflows/ci.yml)) runs typecheck, lint, tests and the build on every PR and on `main`.

## What to test

- **`src/core/`:** unit tests from raw byte sequences → events → state → output messages. Use real SEQTRAK messages from the protocol reference. Cover both voices of an FX slider, the preset triplet, and the part/channel mapping.
- **`src/components/`, `src/hooks/`:** not unit-tested. Check it in the browser, either against a real SEQTRAK or by replacing `navigator.requestMIDIAccess` with a fake that has a SEQTRAK-named input (see [Development](../operations/00_development.md)). [`scripts/screenshots/fake-midi.cjs`](../../scripts/screenshots/fake-midi.cjs) is a working example.
- No test needs a real SEQTRAK.

## Proving a bug fix

Add a test that fails before the fix and passes after it. For a protocol bug, capture the offending bytes and turn them into a fixture.

## Async & timing

No sleeps or polling. The core is pure and synchronous: feed it messages and assert on the output. Time is passed into `reduce`, never read from a clock inside the core.

## Fixtures & test data

Byte fixtures are written inline in [`src/core/core.test.ts`](../../src/core/core.test.ts) as hex strings. Check each one against the reference's documented size for its address. A one-byte payload for a two-byte parameter decodes with `value: null`.

## Related

- [Development setup](../operations/00_development.md)
