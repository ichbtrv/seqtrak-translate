# Design system

The UI is dark-only and hardware-like: a faint grid, numbered sections, silkscreen labels, and lit elements drawn as dot matrices. Tokens live in [`globals.css`](../../src/app/globals.css); primitives are shadcn components restyled in [`src/components/ui/`](../../src/components/ui/).

## Key decisions

- **One theme.** `<html>` always carries `dark`, so shadcn's `dark:` tuning always applies. There is no light mode to keep in sync.
- **Two accents with fixed meanings.** `signal` (magenta) is activity and attention: notes, the selected track, Learn, a mapping firing. `data` (blue) is SysEx-derived state: parameters, pattern, track selection in the monitor. Everything else is neutral.
- **Dither is for lit things only.** `.dither` / `.dither-glow` draw a dot matrix in `currentColor`. Use them on LEDs, pads and indicators — never behind text, where the dots make labels unreadable. Buttons in the signal state use a flat tint and glow instead.
- **Shadcn's tokens, our values.** Primitives keep shadcn's token names (`border`, `input`, `muted-foreground`…), so restyling happens in tokens first and class edits second. Extra tokens: `panel`, `recess`, `hairline`, `grid`, `signal`, `data`, `unlit`.
- **Sharp geometry.** Radii are 2–4 px; controls are 28 px tall; labels are 10 px mono uppercase (`.label`).

## Constraints & traps

- **Radix Select rejects `""` as an item value.** The mapping editor uses an `any` sentinel for "Any track", "Same channel" and "No output".
- **Equal-height grid columns stretch their rows** unless the column has `content-start`. Track strips need it, or their rows drift out of line.
- **Flashes restart by key.** Note and mapping flashes are elements keyed by the last event time with the `.blink-out` animation; changing the key replays it without timers.
