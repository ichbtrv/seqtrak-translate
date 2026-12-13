# Scripts

Repo scripts worth knowing: package scripts, Makefile or justfile targets, and anything in a scripts folder.

There are none yet. Add rows when the first ones land.

## Common scripts

| Script | What it does | When to use it |
| --- | --- | --- |
| TODO(maintainer): script | TODO(maintainer): what it does | TODO(maintainer): when to use it |

## Gotchas

- The SEQTRAK reference ships hardware probe scripts (Python + `rtmidi`) in `seqtrak-docs-main/tools/hardware-probe/`. They are read-only by default and handy for checking what the machine sends. Some of them **write** to the device; read one before running it.
