# Architecture

seqtrak-translate is a single-page web app (Vite, React 19 with the React Compiler) that ships inside an Electron shell as a desktop app, with a one-way pipeline. MIDI comes in from the SEQTRAK through Web MIDI, is decoded into SEQTRAK-specific events, goes through a pure mapping step, and goes out as plain MIDI to other devices. The UI shows the same events.

## Overview

```mermaid
flowchart LR
  ST[SEQTRAK] --> IN[Web MIDI input]
  IN --> DEC[decode]
  DEC --> STATE[reduce: live state]
  DEC --> TR[translate]
  TR --> OUT[Web MIDI outputs]
  STATE --> UI[UI, once per frame]
```

Everything in [`src/core/`](../../src/core/) is pure and has no browser APIs. Web MIDI wiring lives in [`src/hooks/use-translator.ts`](../../src/hooks/use-translator.ts); views live in [`src/components/translator/`](../../src/components/translator/).

## Components

- **Decoder** ([`decode.ts`](../../src/core/decode.ts)) — one complete MIDI message → one `SeqtrakEvent`. It names parameters and CCs from [`tables.generated.ts`](../../src/core/tables.generated.ts). It must not know about mappings or targets.
- **Live state** ([`state.ts`](../../src/core/state.ts)) — folds events into the current picture: selected track, transport, BPM (from the tempo parameter `30 40 76`, or from clock when clock out is on), per-track notes, volume, pan, preset, pattern.
- **Translator** ([`mapping.ts`](../../src/core/mapping.ts)) — `translate(event, raw, mappings)` → output messages. Also `matchFromEvent` for Learn.
- **Wiring** ([`use-translator.ts`](../../src/hooks/use-translator.ts)) — owns `MIDIAccess`, runs decode → reduce → translate → send inside `onmidimessage`, and stores mappings in `localStorage`.
- **UI** ([`src/components/translator/`](../../src/components/translator/)) — dumb views over a per-frame snapshot, built on restyled shadcn primitives. See [Design system](./04_design-system.md).

## Key decisions

- **No virtual ports of our own.** Web MIDI can only use ports that exist. To reach a DAW on the same Mac, the user enables the IAC Driver; the app hints at it when no IAC port is present.
- **Web MIDI in the browser, no native binding.** Chrome and Edge give direct MIDI and SysEx access to the SEQTRAK and to any output port. Web MIDI also delivers whole messages: it handles USB-MIDI padding, SysEx reassembly and running status itself. Safari has no Web MIDI.
- **The desktop app is a thin Electron shell over the same build.** See [ADR 0001](./adr/0001-electron-desktop-shell.md). [`electron/main.js`](../../electron/main.js) serves `out/` on a privileged `app://` scheme, because the build links assets from the root (`/assets/...`), which `file://` can't resolve, and a secure scheme gives the page a secure context for Web MIDI and its own `localStorage`. It grants only `midi` and `midiSysex`, and only to its own page. MIDI, translation and storage stay in the renderer, unchanged from the browser.
- **Translation runs in the MIDI callback, not in React.** Outputs are sent before any rendering. The UI reads refs and redraws at most once per animation frame, so a flood of clock ticks or slider bursts can't delay output.
- **Passive listening; reads only on request.** The SEQTRAK broadcasts selected track, pattern, transport, preset, step toggles and every parameter edit without being asked, so translation never polls. The one exception is reading a pattern, which the user starts: Parameter Requests go out one at a time, each waits 250 ms for its reply and is retried twice, because about 1 in 10 is dropped and a dropped request looks like no reply. After a read, step presses keep the pattern current with no further requests.
- **One event per message.** The track-change (`01 10 27`), pattern-change (`30 5p 0F`) and step-toggle (`70 0p 00` add / `70 2p 00` remove) SysEx become `partSelected`, `pattern` and `step` events. Every other Parameter Change stays a `param` event keyed by its reference address (`30 5p 00`, where `p` is the part nibble).
- **Never writes to the SEQTRAK.** The only messages sent to it are Parameter Requests (`F0 43 3n …`), built in [`pattern.ts`](../../src/core/pattern.ts). Step reads are limited to drum tracks (parts 0-6), the only ones verified; synth tracks store notes in a piano roll with its own read addresses.
- **Live clip sync goes through a Max for Live device over loopback HTTP.** Web MIDI can't reach a clip, so with **Sync to Ableton** on, the app reads all seven drum tracks and POSTs clip edits to the bridge device ([`bridge/`](../../bridge/)) at `127.0.0.1:7477`: one whole-clip edit, then one edit per step press, and a fresh read plus whole-clip edit when a drum track changes pattern. Everything lands in one clip for a Drum Rack: each part plays its pad note (General MIDI defaults, editable), not the note the SEQTRAK step holds, and step edits remove notes on that pad only, so tracks never clobber each other. Node for Max serves HTTP with built-ins only, so there's nothing to `npm install`; `[js]` applies the edits through the Live API. The beat maths lives in [`bridge.ts`](../../src/core/bridge.ts), so the Max side only removes a range and adds notes. Bodies are `text/plain` so the browser sends no CORS preflight.
- **No framework: Vite and React 19 with the React Compiler.** See [ADR 0002](./adr/0002-vite-and-react-compiler.md). There is one page, no routing and no server, and [`src/main.tsx`](../../src/main.tsx) renders it straight into `index.html`. The compiler memoizes components, so new UI code doesn't need hand-written `useMemo` or `useCallback`; the React Hooks lint rules flag code it can't compile.
- **New mappings start with no output.** A mapping that silently forwards to the first port it finds (often a network session) is a surprise; the user picks the destination.

## Constraints & traps

- **The reported pattern length is not a bound.** A KICK whose `30 5p 16` said 1 step held notes on steps 8 and 16 (observed 2026-12-13). Reads and exports cover whole 16-step pages, at least one; steps past the reported length are only dimmed.
- **A pattern change forgets the steps.** They belong to the old pattern; read again to see the new one.
- **Step presses are toggles, and all of a track's step buttons share one address.** The button is the first data byte (0-based step), and the `0x20` bit in the mid byte means "removed". A step match keys on the step number and fires for both on and off; Learn leaves the track open, because the buttons edit whichever track is selected. Observed on hardware 2026-12-13 from front-panel presses; the reference documents the same format only as a host write.
- **Gestures arrive with status chatter.** A step press is followed by `MasterKnobMode` (`01 10 2D`) and `PatternKnobMode` (`01 1p 39`) for every track. `isStatus()` marks these; Learn ignores them and the monitor hides them unless asked.

- **Our own pattern read answers at `30 5p 0F`,** the same address as a pattern change. A resync fires only when a known pattern changes to a different one outside a read, or it would loop.
- **One bridge, one clip.** The bridge listens on a fixed port, so a second device fails to bind. A whole-clip edit picks the clip slot of the selected scene on the device's track (creating a clip if empty); step edits go to that clip. Edits sent while the bridge isn't loaded are lost, not queued.
- **Tracks loop on their own lengths; a clip has one.** The clip is as long as the longest drum track, and shorter tracks repeat to fill it, so a step edit is applied at every repeat. Lengths that don't divide (32 and 48 steps) drift from the SEQTRAK after the first pass.
- **Live pads can't tell pad hits from the sequence.** The SEQTRAK sends its own sequence as notes on the track channels, the same as a pad hit. **Play live to** moves every drum note to its pad, so while the SEQTRAK plays it doubles the synced clip; stop the SEQTRAK and let the clip play.
- **A busy SEQTRAK drops more replies.** While notes are streaming, whole requests went unanswered. Sync skips a track that doesn't answer, retries it once at the end, and names the tracks it couldn't read rather than failing the whole sync.
- **Step edits own half a step either side.** Micro timing moves a note by up to ±60 ticks, so a step edit clears the notes starting within that window, not exactly on the grid line.

- **The desktop window never throttles.** `backgroundThrottling` is off: on macOS a fully covered window counts as hidden, and throttled timers would stall Parameter Request timeouts and sync mid-performance.
- **Closing the window quits the app.** The page is the translator, so a Dock icon with no window would be translating nothing.
- **Parameter keys keep the reference's lowercase `p` placeholder** (`30 5p 0F`). A key typed in uppercase won't match. The editor normalizes this.
- **Multi-byte parameters only get a value when the byte count matches the documented size.** Strings and blobs keep their raw `data` and `value: null`, and they can't drive a CC mapping.
- **Some app-only addresses have no Data List size** (e.g. `01 10 2D` MasterKnobMode). The generator falls back to the official-app size column; without it, multi-byte values decode as raw bytes.
- **The reference CSV packs adjacent two-byte fields into one name cell.** The generator picks the field that starts at the address. See [`scripts/gen-tables.mjs`](../../scripts/gen-tables.mjs).
- **The SEQTRAK's transmit settings gate everything.** SysEx is broadcast only when `Transmit System Exclusive` is on for the interface in use (`00 00 10` USB, `00 00 14` BLE).
- **Master Effect and Send CCs arrive on channel 1** whatever track is selected. Single and Insertion Effect CCs arrive on the track's channel.
- **Each track has its own pattern length.** One global playhead is only right when all tracks share the master length.
- **The `01 1p 5x` slider mirror is never broadcast.** Follow the real parameter address instead.

## Related

- [Glossary](./00_glossary.md)
- [Testing](./02_testing.md)
