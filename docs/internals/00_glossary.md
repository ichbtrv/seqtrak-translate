# Glossary

Shared vocabulary for seqtrak-translate. One line per term. This is not a feature index, and it is the only glossary: never add a root `GLOSSARY.md`.

## Terms

- **SEQTRAK** — the Yamaha groovebox this project listens to. The *source* device. _Avoid:_ "the device" when a target could be meant.
- **Target** — a downstream device or app that receives translated MIDI. _Avoid:_ "destination", "slave".
- **Part** — one of the SEQTRAK's 11 fixed tracks, numbered **0-10** on the wire. _Avoid:_ mixing it up with channel.
- **Track** — the user-facing name of a part: KICK, SNARE, CLAP, HAT 1, HAT 2, PERC 1, PERC 2, SYNTH 1, SYNTH 2, DX, SAMPLER.
- **Channel** — MIDI channel, **1-based**. On the SEQTRAK, channel = part + 1, and this is fixed. Off-by-one between part and channel is the most common error.
- **Interaction** — anything the user does on the SEQTRAK that produces MIDI: a pad hit, a knob turn, a slider move, a sound, track or pattern change, play or stop. _Avoid:_ "gesture" in code. Use "gesture" only when quoting the reference.
- **Raw message** — one complete MIDI message as received, after transport framing is removed and SysEx is reassembled.
- **SeqtrakEvent** ([`decode.ts`](../../src/core/decode.ts)) — a raw message decoded into something with SEQTRAK meaning: `PartSelected(7)`, `ParameterChanged(30 45 05, 64)`, `SoundChanged(part, msb, lsb, program)`.
- **CC voice / SysEx voice** — the two ways the SEQTRAK reports the same interaction. FX sliders send both. Only the SysEx voice names every parameter that moved. The per-track knobs send only CC.
- **Parameter Change** — a SysEx message that carries a value at a 3-byte address (`ah am al`, hex, e.g. `30 40 76` = tempo).
- **Live state** — our picture of the machine ([`state.ts`](../../src/core/state.ts)), mostly built from the SEQTRAK's `01 xx xx` address zone: selected part, transport status, current project, and similar. Partly broadcast without polling.
- **Preset triplet** — Bank Select MSB (CC 0), LSB (CC 32), then Program Change. The SEQTRAK sends this on every sound change and requires it on reception.
- **Mapping** ([`mapping.ts`](../../src/core/mapping.ts)) — a user-defined rule that turns a SeqtrakEvent into zero or more output messages for a target.
- **Translator** — `translate()` in [`mapping.ts`](../../src/core/mapping.ts): applies mappings to an event. It has no I/O.
- **Learn** — fills a mapping's match from the next non-clock event the SEQTRAK sends.

## Related

- [Architecture](./01_architecture.md)
