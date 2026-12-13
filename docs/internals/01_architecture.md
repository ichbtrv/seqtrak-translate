# Architecture

seqtrak-translate is a one-way pipeline. MIDI comes in from the SEQTRAK, is decoded into SEQTRAK-specific events, goes through a pure mapping step, and goes out as plain MIDI to one or more targets.

> Status: **planned, no code yet.** This describes the intended shape. Update it as soon as the code disagrees.

## Overview

```mermaid
flowchart LR
  ST[SEQTRAK] --> IN[Input adapter]
  IN --> DEC[Decoder]
  DEC --> STATE[Live state]
  DEC --> TR[Translator]
  STATE --> TR
  TR --> OUT[Output adapter]
  OUT --> T1[Target devices]
```

I/O lives only in the two adapters. Decoder, live state and translator are pure functions over data, so they can be tested from captured byte streams without hardware.

## Components

### Input adapter

Owns the connection to the SEQTRAK: it opens the port and yields raw messages. It handles transport quirks:

- drops USB-MIDI null padding (code index `0x0`), which is about 95 % of USB traffic;
- reassembles SysEx fragmented across 4-byte USB packets;
- decodes BLE-MIDI timestamps. Never scan a BLE packet byte by byte for status bytes, because timestamps look like status bytes.

It must not interpret messages.

### Decoder

Turns raw messages into SeqtrakEvents, using the reference's parameter table and CC map. It knows that part = channel − 1, and it knows which addresses mean what. It must not know about targets or mappings.

### Live state

Folds events into a current picture of the machine: selected part, playing or stopped, current pattern per part, loaded preset per part. Mappings like "send to whichever track is selected" depend on this state.

### Translator

Applies the mappings: (event, state) → output messages. Pure, with no clock reads and no I/O.

### Output adapter

Sends output messages to target ports. If it ever writes to the SEQTRAK itself, it paces sends at 2 ms, the rate the official app uses.

TODO(maintainer): Pick the language and runtime, and how mappings are authored (config file, UI, code).

## Data flow

1. A user turns an FX slider.
2. The SEQTRAK emits a CC on the track's channel (Master FX: channel 1) **and** one or more SysEx Parameter Changes at the real parameter addresses.
3. The input adapter yields each as a raw message. The decoder produces `ParameterChanged` events, plus a `ControlChanged` event for the CC.
4. The translator matches mappings and emits, for example, CC 74 on channel 3 to a target synth.
5. The output adapter sends it.

## Key decisions

- **Passive listening, no polling.** The SEQTRAK broadcasts selected part, pattern, transport, preset and every parameter edit without being asked. Polling round trips take about 250 ms and are dropped about 1 time in 10, so they are no basis for live translation.
- **Prefer the SysEx voice where it exists, and still accept CC.** SysEx names every parameter a slider moved. The four per-track knobs (sound, mono/poly/chord, pan, volume) send CC only.
- **Read-only toward the SEQTRAK.** See principle 3 in [PROJECT.md](../PROJECT.md).

## Constraints & traps

- **The SEQTRAK's transmit settings gate everything.** SysEx is broadcast only when `Transmit System Exclusive` is on for the interface in use (`00 00 10` USB, `00 00 14` BLE). Over BLE, CC/PC also needs `00 00 13`. Read these before assuming the machine is silent. Published defaults don't match a machine that has been used.
- **Listen on all channels.** Master Effect and Send Effect CCs arrive on channel 1 whatever part is selected. Single and Insertion Effect CCs arrive on the track's channel.
- **`01 10 xx` is two blocks.** Low byte `< 0x30` is global session state. `>= 0x30` is part 0's per-part state.
- **Each track has its own pattern length.** One global playhead is only right when all tracks share the master length.
- **The `01 1p 5x` slider mirror is never broadcast.** Don't build on it. Follow the real parameter address.
- **Clock floods the link** (about 48 `F8`/s) whenever clock out is on, even while stopped. Filter timing bytes early.

## Related

- [Glossary](./00_glossary.md)
- [Testing](./02_testing.md)
