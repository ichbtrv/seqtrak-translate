# Testing

## Commands

| Command | Use it for |
| --- | --- |
| TODO(maintainer): test command, once a language is chosen | running one file or the whole suite |
| TODO(maintainer): typecheck / lint command | confirm or remove |

## What to test

- **Decoder:** unit tests from captured raw byte streams → expected SeqtrakEvents. Cover USB padding, fragmented SysEx, both voices of an FX slider, and the preset triplet.
- **Live state and translator:** unit tests over plain data. They are pure, so they need no mocks.
- **Adapters:** thin. Test them by hand against hardware (see [Development](../operations/00_development.md)), not in CI.
- No test needs a real SEQTRAK.

## Proving a bug fix

Add a test that fails before the fix and passes after it. For a protocol bug, capture the offending bytes and turn them into a fixture.

## Async & timing

No sleeps or polling. The core is pure and synchronous. Feed it messages and assert on the output. Timestamps are inputs, never read from a clock inside the core.

## Fixtures & test data

TODO(maintainer): Where captured MIDI streams live. Capture whole streams or use cumulative counters. A scrolling live log can't prove that the machine *doesn't* send something.

## Related

- [Development setup](../operations/00_development.md)
