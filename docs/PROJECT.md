# seqtrak-translate

A MIDI translation layer for the Yamaha SEQTRAK. It listens to everything the SEQTRAK emits: notes, knobs, FX sliders, sound changes, pattern and track changes, transport. It turns each of those interactions into MIDI that other devices understand, so the SEQTRAK can act as a controller for the rest of a setup.

## Who it's for

- **Performers and producers** who own a SEQTRAK and want it to drive other gear: synths, drum machines, effects units, DAWs or lighting software that speaks MIDI.
- **Their downstream devices.** Those devices only see standard MIDI (notes, CC, program change, clock, transport). They never need to understand SEQTRAK SysEx.

TODO(maintainer): Who else relies on it (a specific rig, a product, other developers building on it)?

## Principles

1. **Every interaction is translatable.** If the SEQTRAK reports a gesture, the translator decodes it and exposes it to the mapping. That includes gestures that arrive only as SysEx. A gesture that is silently dropped is a bug.
2. **Live-safe.** The translator sits in a performance signal path. It must add no perceptible latency, and it must not stall or crash on malformed or unexpected input.
3. **Read-only toward the SEQTRAK by default.** The translator observes the machine and does not reconfigure it. Any write, such as turning on a transmit flag, is explicit, reversible, and restores the previous value.
4. **Protocol facts come from the reference, with their confidence level.** Behaviour marked `verified on hardware` in the SEQTRAK reference can be relied on. Anything marked `untested` is treated as a guess until it is observed.

TODO(maintainer): Confirm or replace these. They are proposed from the project's stated goal.

## Non-goals

- Not a SEQTRAK editor, librarian or replacement for the official app. No pattern editing, preset management, sample transfer or firmware work.
- Not an audio tool. USB audio and the Wi-Fi transport are out of scope.
- Not a general-purpose MIDI router for arbitrary devices. The input side is the SEQTRAK. Generic routing exists only as far as the output side needs it.

TODO(maintainer): Confirm these non-goals.

## Protocol reference

Protocol facts come from the community SEQTRAK protocol reference (*seqtrak-docs*, MIT). There is currently a local, uncommitted copy at `seqtrak-docs-main/`. Read its `AGENTS.md` first, then `docs/05-live-state.md` (what the machine broadcasts) and `docs/11-controllers.md` (the CC map).

TODO(maintainer): Decide how this repo pins the reference (git submodule, vendored copy, or an external link).
