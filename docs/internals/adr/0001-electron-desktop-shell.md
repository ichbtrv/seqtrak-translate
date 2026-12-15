# 0001. Ship the desktop app as an Electron shell

Status: accepted

## Context

seqtrak-translate ran only as a web page in Chrome or Edge. We want a standalone desktop app. The page depends on Web MIDI with SysEx; everything in `src/core/` is pure TypeScript.

The options were Electron, Tauri, or a native rewrite (Swift and CoreMIDI). Tauri uses the system webview, which on macOS is WebKit and has no Web MIDI, so MIDI would move to Rust and the core would either be ported or reached over IPC for every message. A native app rewrites core, tests and UI.

## Decision

Wrap the existing static export in Electron. Chromium's Web MIDI works as it does in Chrome, so the core, the wiring hook and the UI don't change. The shell only serves the export and grants MIDI.

## Consequences

- Easier: one codebase for the browser and the desktop; the core and its tests are untouched.
- Harder: the app is large (about 100 MB as a DMG) and unsigned until we set up a Developer ID.
- Still ruled out: virtual MIDI ports of our own, because Web MIDI can't create them. Getting them means moving MIDI into the main process with a native RtMidi binding, which works on macOS and Linux but not Windows. That would be a new ADR.
