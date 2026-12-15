# Local development

## Prerequisites

- A Yamaha SEQTRAK on OS V2.00, and a USB-C data cable.
- At least one MIDI target to translate to (hardware, or a virtual port/soft synth).
- Node.js and pnpm (the version in `packageManager` in `package.json`). Developed on Node 26.
- Chrome or Edge, or the desktop app (Electron, installed with `pnpm install`). Safari has no Web MIDI, and Firefox's support is not tested.

## Install

```sh
pnpm install
```

## Running

```sh
pnpm dev
```

Open the URL Next.js prints, click **Connect MIDI**, and allow MIDI with SysEx in the browser prompt. Web MIDI with SysEx only works in a secure context; `localhost` counts.

To work in the desktop shell instead, run this in place of `pnpm dev`:

```sh
pnpm app:dev
```

It starts the dev server, opens the shell on it, and stops the server when you quit the app. The shell grants MIDI without a prompt. `pnpm app` runs the built export instead, and `pnpm dist` packages a DMG into `dist/`.

### Connecting the SEQTRAK

- **USB, SEQTRAK as device** (`00 00 17` USB Role = To Host) is the lowest-friction setup. The computer sees MIDI in/out endpoints whose name contains `SEQTRAK`.
- Check that the SEQTRAK transmits what you need: SysEx over USB (`00 00 10`) and, if you want sync, MIDI Clock Out (`00 00 2D`). Read the current values. Don't assume the published defaults.
- Over Bluetooth, CC/PC (`00 00 13`) and SysEx (`00 00 14`) transmit must be on, or the translator sees almost nothing.

| Service | URL / port |
| --- | --- |
| Next.js dev server | http://localhost:3000 (`pnpm dev -p <port>` to change) |

## Seeding data

No SEQTRAK at hand? In the browser console, before clicking **Connect MIDI**, replace `navigator.requestMIDIAccess` with a function that resolves to a fake access object. Give it an input named `SEQTRAK` and an output whose `send` records messages. Then call the input's `onmidimessage({ data, timeStamp })` with real SEQTRAK bytes from the protocol reference.

## Environment variables

Names only. Never commit values.

| Name | Purpose | Required |
| --- | --- | --- |
| — | none yet | — |

## Git hooks

After a fresh clone, turn on the repo's git hooks:

```sh
git config core.hooksPath .githooks
```

## Troubleshooting

- **Stuck on "Waiting for permission…"** → the browser's MIDI prompt is still open or was dismissed. To reset it, use the site settings (lock icon → MIDI devices).
- **A change to `src/core/` doesn't show up while connected** → hot reload swaps the module, but the open MIDI handler keeps the old functions. Reload the page and connect again.
- **`next dev` edits `AGENTS.md`** → it re-adds its Next.js agent-rules block. That block is meant to be committed.
- **No SysEx arrives** → transmit SysEx is off for that interface (`00 00 10` USB, `00 00 14` BLE).
- **Everything seems dead while clock is on** → the link is flooded with `F8`. Hold one port open and filter timing bytes.
- **A Parameter Request got no reply** → replies are dropped about 1 time in 10. Retry up to four times. A missing reply is never information.
- **Output is one track off** → part vs. channel confusion. Channel = part + 1.
