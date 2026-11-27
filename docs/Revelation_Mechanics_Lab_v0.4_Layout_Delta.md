# Mechanics Lab v0.4 — Compact Tabletop Layout

Status: implemented presentation design. Date: 2026-11-26.

## Decisions

- No empty battle-space column: this prototype has no positional-combat rules.
- Mara faces right, the original Cultist and Ash Hound idle sprites are mirrored by CSS to face Mara; original art is unchanged.
- Clues and world cards live on a dedicated side rail, with a responsive stacked version at narrower widths.
- Pre-roll: four native Approach choices plus abbreviated previews of all Tactics.
- Post-roll: show three unchosen Approach/Operation cards followed by four Tactic/Action cards in one playable hand. The selected Approach is still stored in the canonical turn state, not represented as an interactive card.
- Keep dice, Aspects, native thresholds, payment dock, the world rail, and the hand visible together at practical desktop sizes; smaller screens allow horizontal hand scrolling.
- Preserve native HTML dice dragging and all existing command semantics. No Godot FSM/animation/VFX.

## Files

- `src/ui/render.ts` and compiled `dist/ui/render.js`: remove blank center, place clues into world rail, add phase-dependent card visibility and hand class.
- `tabletop.css`: compact grid, world rail, enemy facing, new phase layouts and responsive rules.
- `src/main.ts` and `dist/main.js`: v0.4 presentation banner.
- `tests/ui-integration.test.mjs`: render assertions for world rail, absent center, and exactly seven post-roll hand cards.

## Open questions

- Actual vertical fit depends on browser chrome, device scaling, and selected card text; target is a typical 1080p desktop at 100% zoom.
- Art orientation is CSS presentation only; if a different canonical sprite faces left/right in future, make direction explicit per asset.
- No mechanical tuning was included in v0.4.
