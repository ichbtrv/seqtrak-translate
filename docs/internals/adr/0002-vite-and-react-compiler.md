# 0002. Replace Next.js with Vite and React 19 with the React Compiler

Status: accepted

## Context

The app was a Next.js static export: one page, no routing, no server rendering, loaded with `ssr: false` because Web MIDI and `localStorage` don't exist at build time. Next contributed only fonts (`next/font`) and that client-only wrapper. Since [ADR 0001](./0001-electron-desktop-shell.md) the page runs inside Electron, where a server-side framework has nothing to do.

## Decision

Build with Vite and render with React 19 from `src/main.tsx`. Compile components with the React Compiler (`babel-plugin-react-compiler` through `@vitejs/plugin-react`'s `reactCompilerPreset`). Self-host the Geist fonts with Fontsource. Lint with typescript-eslint and `eslint-plugin-react-hooks`, which carries the compiler's rules.

## Consequences

- Easier: no framework conventions to track, no prerender step, and the build output is plain files the Electron shell serves.
- The React Compiler memoizes automatically, so code it can't compile is a lint error to fix rather than a silent slowdown.
- Lost: `eslint-config-next`'s accessibility rules (`jsx-a11y`). Add `eslint-plugin-jsx-a11y` back if we want them.
- Ruled out: server rendering and file-based routing. Neither fits a MIDI app that only runs on the user's machine.
