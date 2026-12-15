# seqtrak-translate

Use the Yamaha SEQTRAK as the controller for your whole rig. seqtrak-translate listens to everything the SEQTRAK sends (pads, knobs, FX sliders, sound, track and pattern changes, transport) and turns it into plain MIDI that any synth, drum machine, DAW or lighting app understands.

![seqtrak-translate with a SEQTRAK connected](docs/images/app.png)

## What it does

**See every track live.** Notes, volume, pan, sound, pattern and the last parameter you touched, for all eleven tracks.

![Tracks](docs/images/tracks.png)

**Map any gesture to MIDI.** Press **Learn**, touch a control on the SEQTRAK, then choose what to send and where: pass it through, a CC, a program change or a note.

![Mappings](docs/images/mappings.png)

**Get patterns into Ableton.** Read a drum track's steps, export them as a `.mid` file, or keep a Drum Rack clip in step with the SEQTRAK as you edit, through the bundled Max for Live device.

![Pattern](docs/images/pattern.png)

**Watch the traffic.** The monitor decodes every message, including the SysEx-only ones, and shows which mappings fired.

![Monitor](docs/images/monitor.png)

## Install

Download the latest `.dmg` from [Releases](../../releases), open it and drag seqtrak-translate to Applications. The app isn't signed yet, so the first time, right-click it and choose **Open**.

It also runs in Chrome or Edge from a local build; see [Development](docs/operations/00_development.md).

Then follow [Getting started](docs/user/README.md).

## Develop

```sh
pnpm install
pnpm app:dev
```

- [Development setup](docs/operations/00_development.md), [scripts](docs/internals/03_scripts.md) and [releasing](docs/operations/01_release.md)
- [Architecture](docs/internals/01_architecture.md) and [what the project is for](docs/PROJECT.md)
- Contributor and agent rules: [AGENTS.md](AGENTS.md)

The screenshots above are generated from a simulated SEQTRAK with `pnpm screenshots`. Run it after any UI change and commit `docs/images/`.
