# Architecture decision records

An ADR records a decision with lasting consequences: the context, what was decided, and what it rules out. Write one when a maintainer would otherwise ask "why is it like this?"

## Writing one

- Name it `NNNN-title.md`, numbered sequentially: `0001-use-sqlite-for-local-state.md`.
- Keep it to one page with these sections:

```md
# NNNN. Title

Status: proposed | accepted | superseded by NNNN

## Context

What forced a decision.

## Decision

What we chose.

## Consequences

What it makes easier, what it makes harder, what it rules out.
```

- When a decision is replaced, mark the old record `superseded by NNNN` and write a new one. Don't rewrite history in the old record.
