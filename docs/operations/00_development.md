# Local development

## Prerequisites

- A Yamaha SEQTRAK on OS V2.00, and a USB-C data cable.
- At least one MIDI target to translate to (hardware, or a virtual port/soft synth).
- TODO(maintainer): Runtimes and tools, with versions, once the stack is chosen.

## Install

TODO(maintainer): The install command.

## Running

TODO(maintainer): How to start the translator locally.

### Connecting the SEQTRAK

- **USB, SEQTRAK as device** (`00 00 17` USB Role = To Host) is the lowest-friction setup. The computer sees MIDI in/out endpoints whose name contains `SEQTRAK`.
- Check that the SEQTRAK transmits what you need: SysEx over USB (`00 00 10`) and, if you want sync, MIDI Clock Out (`00 00 2D`). Read the current values. Don't assume the published defaults.
- Over Bluetooth, CC/PC (`00 00 13`) and SysEx (`00 00 14`) transmit must be on, or the translator sees almost nothing.

| Service | URL / port |
| --- | --- |
| TODO(maintainer): service | TODO(maintainer): URL or port |

## Seeding data

Use captured MIDI streams from a real session as fixtures (see [Testing](../internals/02_testing.md)). Don't commit captures of a user's own projects unless they agree.

## Environment variables

Names only. Never commit values.

| Name | Purpose | Required |
| --- | --- | --- |
| TODO(maintainer): NAME | TODO(maintainer): purpose | TODO(maintainer): yes/no |

## Git hooks

After a fresh clone, turn on the repo's git hooks:

```sh
git config core.hooksPath .githooks
```

## Troubleshooting

- **No SysEx arrives** → transmit SysEx is off for that interface (`00 00 10` USB, `00 00 14` BLE).
- **Everything seems dead while clock is on** → the link is flooded with `F8`. Hold one port open and filter timing bytes.
- **A Parameter Request got no reply** → replies are dropped about 1 time in 10. Retry up to four times. A missing reply is never information.
- **Output is one track off** → part vs. channel confusion. Channel = part + 1.
