# Revelation Mechanics Lab v0.6 — Technical Contract
**Current engine schema:** 4 / `tabletop-v0.6`; **replay:** schema 4 / `tabletop-v0.6`. Earlier replay logs intentionally reject rather than reinterpret changed dice.

## Dice representation
`src/domain/types.ts` exposes `Die {id,color,value,zone,source,originTurn,lineage,linkGroup,linkIndex}`. Each record is a die body; doubled bodies have distinct `id`, identical `linkGroup`, identical `value` and `color`, and `linkIndex` 0/1. Index 0 displays the numeral, index 1 renders with a blank numerical face. Group identity is not a different resource type. Stored, allocated and spent statuses apply consistently to the entire group.

## Generation
- `appendDice()` creates one unrolled die per requested pool member.
- `rollDice()` draws one d10 result for each unrolled original die, then `applyDoubling()` appends one linked die when value=10 or when an eligible triggered Tactic's `doubling` predicate matches the original die. Doubling is capped at 2 bodies per original roll. `TacticResult` carries the evaluated modifier from pre-roll conditions.
- `rerollDie()` operates on the entire group, marking all old bodies Removed and drawing one new result; the new result may double again under natural or active Tactic rules. Operations are disabled after turn commitment.
- `bank` marks a whole free group Stored; `resetTurn` preserves only Stored records; at next `ROLL_POOL` these become Pool, retain original values and group and are not rolled/doubled again.

## Slot matching
`ActionCost = {slots: PaymentSlot[]}`; each `PaymentSlot = {color: DieColor|'any', accepts:'success'|'flexible'|'any'}`.
- STANDARD consumes one die with value >=7.
- FLEX consumes either one successful die or two failed dice.
- OPEN consumes exactly one die regardless of rolled value.
- Color constraints apply to **every die** assigned to the slot. The matching solver supports placing linked members in distinct compatible slots or both failed members together in a FLEX slot.
- No die is assigned twice; payments must consume all selected dice and fill all slots. A partial selection from any linked group is rejected transactionally by the reducer (and also by `checkPayment` with the full dice pool).
- `layoutPayment(dice,cost,true)` supplies incomplete preview matching for slot visualization. `planPaymentCost` chooses a valid selection of complete groups for Auto-pay.

## UI
`src/ui/render.ts` renders one focusable, draggable `linked-dice-token` per group, a numbered primary face, unnumbered echo face and SVG chain, plus labeled slot wells in the Action drawer. Staging highlights a group as a whole; the slot preview shows the planned placement, including a half-filled FLEX slot when one failed die is staged. The group expands into all member IDs before authoritative allocation. Accessible labels expose group size, value and color, including the otherwise unnumbered face.

`src/main.ts` handles click/drag grouping and character/card editing. `src/ui/editor.ts` exposes comma-separated slot definitions, e.g. `red:success, any:flexible, any:any`, plus Tactic doubling predicates and Operation banking.

## Validator, migration and replay
`src/authoring/validate.ts` rejects malformed slot definitions, unknown colors, invalid doubling predicates/values, incompatible version, legacy numeric cost properties, and malformed effects. `src/content/migrate.ts` converts workspaces v1–3 into v4 Action slots. The browser's new `v0.6` local storage key preserves earlier authored workspaces rather than silently starting with obsolete saved content. `src/diagnostics/replay.ts` fingerprints v0.6 workspace+seed+commands; tests confirm linked allocation, banking and deterministic replay.

## Scope
This is a static experimental UI. The actual Godot prototype, more complex world mechanics, finalized Aspect taxonomy and final balance remain separate. v0.6 does not make new statements about what the Aspects should be.
