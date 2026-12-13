# seqtrak-translate

Use your SEQTRAK to control your other MIDI gear: every pad, knob, slider and track change on the SEQTRAK becomes MIDI your other devices understand.

## Getting started

1. Connect the SEQTRAK to your computer over USB-C.
2. TODO(maintainer): Install and start seqtrak-translate.
3. TODO(maintainer): Choose the devices to send to and set up your mappings.

## Guides

- TODO(maintainer): Add task-focused guides next to this file and link them here.

## FAQ

**Nothing happens when I move an FX slider.**
Your SEQTRAK may have SysEx transmission turned off for the connection you're using. TODO(maintainer): Describe how the app shows or fixes this.

**My mapped notes land on the wrong track.**
SEQTRAK tracks use fixed MIDI channels: KICK is channel 1, and so on up to SAMPLER on channel 11.
