# Revelation Mechanics Lab v0.6 — Dice Design Contract
**Status:** implemented experimental mechanics release; supersedes only the v0.5 *dice* model. v0.5 whole-turn Actions and Approach/Action-only Aspects remain authoritative.

## Principle: a die body is a die
The game has dice with colors, rolled values and optional physical links; there are no virtual, secondary or abstract success counters. A die showing 10 counts as a die showing 10 wherever a die's value matters. Linked dice have the same color and value. The UI may omit the repeated numeral from the secondary die to avoid implying a second roll; mechanically the value is not omitted.

## Roll outcomes and doubling
| Roll | Native result | Payment use |
| --- | --- | --- |
| 1–6 | One failed die | OPEN accepts it; TWO failed dice can fill one FLEX slot |
| 7–9 | One successful die | Fills one STANDARD, FLEX or OPEN slot if color matches |
| 10 | **Two linked successful dice**, both value 10 | Fills two compatible STANDARD/FLEX/OPEN slots |

The original d10 distribution is unchanged: 60% fail, 30% single success, 10% linked double. Expected successful *die bodies* is 0.5 per original rolled die (0.3 + 0.1×2). A Tactic may change which values double, but does not introduce a new die value. A triggered Tactic may double 9s (e.g. Concentrated Fire) or any failed die (Desperate Invocation).

**No recursive doubling:** each *original roll* is checked once. Multiple applicable doubling instructions do not multiply again; the rolled die forms at most one pair by default. A reroll of a linked pair collapses both members and rolls once; the new result then gets one normal doubling check. Natural 10 doubling and Tactic doubling behave identically.

## Indivisible linked groups
A doubled roll creates **two genuine dice**. They are bound as an indivisible manipulation/payment unit: selection, drag, reroll, recolor, bank, allocation and refund act on the entire group. A pair of Red 10s can fill Red + Red or Red + Any slots; it cannot be used on one Red slot with the other die free elsewhere. When inspecting dice, the two members both count as value 10.

A linked pair of failed dice remains failed. It can fill one FLEX slot via its two failed members. If a card offers just one OPEN slot, the pair cannot be assigned because there is nowhere for its second body to go. This is deliberate: a physical constraint, not discarded numerical overflow.

## Three payment slot types
- **STANDARD (success):** accepts exactly one die showing 7, 8, 9 or 10, of the specified color or Any.
- **FLEX (flexible):** accepts exactly one successful die **OR** exactly two failed dice, color-compatible with the slot. The failures need not originate from the same linked group, though all linked groups selected for payment must be complete.
- **OPEN (any):** accepts exactly one die regardless of value, color-compatible with the slot.

An Action prints one or more such slots, not an abstract cost. A payment is legal only when every printed slot is completely filled and every selected die body is assigned to a slot. No partial residual success pools exist. The UI may show one failed die as **half-filled FLEX** while staging payment; it is not a payable complete slot until a second failed die arrives.

## Banking
Hold Fast (reverse Operation on Guarded) banks one entire free die group at most once per turn. Its dice, color, value and link identity survive the end of the turn and reappear alongside newly rolled dice next turn, without rerolling or redoubling. The selected Approach's own reverse Operation remains unavailable.

## Current playable examples
- **Concentrated Fire**: `R2` (two Red STANDARD slots) — one Red 10 pair suffices. Five damage single-target; Wrath 2 + Dread 1 replaces with 5 to everyone in the enemy's current range band.
- **Desperate Invocation**: two Any FLEX slots. Four failures can fill both; two linked failed pairs also fill both. One success fills one FLEX slot. Its Tactic doubles all failed dice on the turn's initial roll and post-roll rerolls while triggered.
- **Raven's Advance**: one Any OPEN slot. Any failed or successful die may pay, provided its entire linked group fits the cost. This deliberately demonstrates unconditional payment.
- The rules engine/editor support OPEN slots, which can be authored for any Action.

## Not changed
Aspects only come from Approaches and purchased Actions. Purchases occur as a package before the commit; their Aspects are available across all committed Actions and free Spirit powers. Targets and enhanced effects resolve afterward in chosen order, and Actions may deliberately fizzle without losing their Aspects.

## Open questions reserved for later playtesting
Dice-color meanings beyond the provisional pseudo-attributes, full balance, Tactic stacking beyond nonrecursive doubling, specialized link/merge/unlink Operations, per-die value triggers, and whether more complex fractional payment models are desirable. None are silently implied by v0.6.
