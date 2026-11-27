# Revelation Mechanics Lab v0.4.2 — Contextual Action Drawer

Scope: presentation and temporary interaction-state adjustment; no rules or card content changes.

## Player contract
- The Prepared Action bar is absent until an Action is selected.
- Clicking an Action or dragging a die to its drop target prepares that Action and opens the right-side nonmodal drawer.
- The drawer contains payment cost/progress, staged dice, Auto-pay, target selection, and Resolve.
- Clearing the Action or pressing Escape dismisses the drawer and returns staged dice to the pool; staging alone never spent them.
- A successful PLAY_ACTION closes the drawer. Failed commands keep it open with validation feedback.
- Operations continue resolving directly on their cards, with no drawer.

## Files
- `src/ui/render.ts` and `dist/ui/render.js`: conditional drawer instead of permanent dock.
- `src/main.ts` and `dist/main.js`: close after PLAY_ACTION and on Escape/Clear.
- `tabletop.css`: compact right-side overlay that preserves the seven-card hand and dice area.
- UI and pointer integration tests verify opening, staging, Escape and closing.

The command reducer, replay format, and card schemas are unchanged.
