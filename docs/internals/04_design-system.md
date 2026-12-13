# Design system

The UI is light-only and hardware-like: a faint grid on off-white, numbered sections, silkscreen labels, and lit elements drawn as pixel-dithered gradients. Tokens live in [`globals.css`](../../src/app/globals.css); primitives are shadcn components restyled in [`src/components/ui/`](../../src/components/ui/).

## Key decisions

- **One theme, light.** There is no dark mode to keep in sync. `<html>` never carries `dark`, so shadcn's `dark:` classes are inert; don't rely on them.
- **Two accents with fixed meanings.** `signal` (magenta) is activity and attention: notes, the selected track, Learn, a mapping firing. `data` (blue) is SysEx-derived state: parameters, pattern, track selection in the monitor. Everything else is neutral.
- **Dithered gradients are drawn, not styled.** [`<Dither>`](../../src/components/ui/dither.tsx) renders a gradient on a canvas with 4×4 ordered (Bayer) dithering from [`lib/dither.ts`](../../src/lib/dither.ts), scaled up with `image-rendering: pixelated`. CSS can't threshold a gradient, so this is the only way to get real dithering. Its palette (`INK`) is brighter than the CSS text tokens on purpose: pixels, not type.
- **Dither is for lit things and decoration only.** Pads, indicators, the header band, the selected-track band, the connect panel art. Never behind text: the pixels make labels unreadable. Buttons in the signal state use a flat tint and glow instead.
- **Shadcn's tokens, our values.** Primitives keep shadcn's token names (`border`, `input`, `muted-foreground`…), so restyling happens in tokens first and class edits second. Extra tokens: `panel`, `recess`, `hairline`, `grid`, `signal`, `data`, `unlit`.
- **Sharp geometry.** Radii are 2–4 px; controls are 28 px tall; labels are 10 px mono uppercase (`.label`).

## Constraints & traps

- **Radix Select rejects `""` as an item value.** The mapping editor uses an `any` sentinel for "Any track", "Same channel" and "No output".
- **Equal-height grid columns stretch their rows** unless the column has `content-start`. Track strips need it, or their rows drift out of line.
- **Flashes restart by key.** Note and mapping flashes are elements keyed by the last event time with the `.blink-out` animation; changing the key replays it without timers.
