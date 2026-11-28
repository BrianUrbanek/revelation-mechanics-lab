# Revelation Mechanics Lab v0.5 — Technical Contract

**Current implementation contract.** Supersedes timing, Aspect, cost and schema semantics in the original TDD and previous UI deltas. Remaining architecture goals still apply (pure reducer, deterministic replay, structured authoring, separate browser interactions).

## Pure data modules
- `src/domain/types.ts`: Schema 3, ruleset `tabletop-v0.5`, new `CommittedAction` records and Action `aspectGrants`, `ActionCost.colors`, `RangeBand`, bonus `mode:'replace'|'append'`, and `executing` phase.
- `src/engine/rules/dice.ts`: D10 success math unchanged (7–9 1, 10 2). The new `checkPayment(dice,cost)` validates minimum per-color successes and an additive generic-success requirement. A colored die's double-success outcome counts both successes. Payment reserves discrete dice.
- `src/engine/rules/aspects.ts`: `contributions()` derives only from the chosen Approach and the entire `state.committedActions` list; committed `pending/resolved/skipped` statuses do not change these contributions. No die listeners, intrinsic identity grants, or execution-generated Aspects.
- `src/engine/rules/effects.ts`: New `damage_range_band` effect looks up target enemy's current band at execution, damages all living enemies currently in that band. `move_enemy_band` can reposition an enemy into Near/Middle/Far; no positional map is implied.

## Commands and authoritative phases

| Phase | Commands | Contract |
| --- | --- | --- |
| `ready` | `CHOOSE_APPROACH` | Pick one native Approach; its reverse Operation is unavailable for the turn. |
| `pre_roll_committed` | `RESOLVE_TACTICS` | Evaluate once against snapshot of known pre-roll facts, and build pool. |
| `pool_ready` | `ROLL_POOL` | Seeded dice roll; enter allocation phase. |
| `actions` (buy) | `USE_OPERATION`, `ALLOCATE_ACTION`, `UNALLOCATE_ACTION`, `COMMIT_TURN` | Reroll/recolor, reserve successful dice for Actions, undo allocations, preview aggregate Aspects, then lock the whole purchase. No Action target or effect evaluation. |
| `executing` | `EXECUTE_ACTION`, `SKIP_ACTION`, `ACTIVATE_INNATE`, `END_TURN` | Resolve paid Actions in any order, choosing targets now; skip/fizzle without losing Aspect; activate innates for free; end only when no paid Actions remain pending. |

A `REFRESH` is legal before selecting an Approach or while in allocation with no Actions purchased. If purchased, Actions must be unallocated first.

## Invariants
1. Reducer is transactional. Invalid command returns an error without mutating prior state or consuming RNG.
2. An Action can be allocated at most once per turn; every assigned die must currently be in `Pool`. Allocation moves the die to `On Card`, excluding Operations and future Action allocation. Unallocation restores it to `Pool`.
3. `COMMIT_TURN` changes all `On Card` dice to `Spent`, locks the paid set, applies discard lifecycle, and enters execution phase. Committing zero Actions is legal for Spirit-only turns.
4. A committed Action has `pending` → `resolved` or `skipped` lifecycle. The action card's contributions remain present in *all three statuses*; no post-commit command can change the paid set.
5. An Action's cost and existence are validated at payment time. A target and its currently legal effects are validated at *execution*. If target vanished, use `SKIP_ACTION` to fizzle voluntarily; its Aspect contributions remain.
6. Aspect bonuses are evaluated when effects resolve, from the full Approach plus paid-Action Aspect pool. Self-contribution counts. Bonus `replace` swaps the authored base effect list; `append` adds to it.
7. Innate powers are usable only in execution, once each per turn, with the same Aspect threshold evaluator; they do not require payment or contribute additional Aspects.
8. On `END_TURN` any still-pending Action must first be resolved or skipped. World/Enemy turns advance; then Approach, dice, Action purchases, and ephemeral Aspects reset. Acquired card discard/Refresh lifecycle persists normally.
9. Replays have **schema 3** and **engineVersion `tabletop-v0.5`**, embed their workspace and command sequence, and verify identical checkpoints. Earlier replay versions are intentionally rejected rather than silently reinterpreted.

## Browser UX
- `src/ui/render.ts`: Pre-roll Approach row + Tactic previews; after roll, a seven-card hand with 3 Operations / 4 Actions. The right drawer in the allocation phase accepts drag-staged dice, offers auto-pay, displays eligible costs and Aspect grants, and buys the Action when validated. A compact draft summary and Aspect ribbon show combined contributions.
- After `COMMIT_TURN`, each paid card offers **Execute / Skip**. The same contextual drawer switches to execution mode, shows whether an Aspect bonus is active, and chooses legal targets (including range-band context). Unpaid cards are not executable; skipped/resolved ones remain visible but disabled.
- The world-card rail, physical dice, static original Revelation actors, and inspector remain. Operations are unavailable after commitment. In-play native powers are enabled only in execution.
- `src/ui/editor.ts`: Numeric generic and color-success requirements, printed Action Aspect grants, optional advanced JSON threshold/bonus editor, existing operation and effect authoring.
- `src/main.ts`: Only interaction state is stored in the browser layer (selected Action, selected dice, target). Rules only change through validated engine commands.

## Content versions and migration
- `src/content/starter.ts` is canonical starter content; CI generates `starter_workspace.json` from its compiled JavaScript.
- `src/content/migrate.ts` converts authored workspace v1/v2 to v3, dropping old identity/die Aspect sources; actions receive empty printed Aspect lists unless upgraded by the author. This is a semantics-breaking migration, not a conservation of old powers.
- The browser starts with a new `revelation-mechanics-lab-v0.5` local storage key; old saved state remains intact and isn't silently used as the new example.

## Build, tests and publishing
Run `npm test`, which runs `tsc` before Node's engine and UI tests. A GitHub Actions feature-branch workflow builds, validates, exports starter JSON and commits `dist/` and `starter_workspace.json` on successful runs so GitHub Pages can serve the exact tested code on merge. Keep source and compiled browser files in sync. GitHub Pages continues to host the static root without a backend.

## Explicitly provisional
- Eight Aspect labels and thresholds; color cost conventions other than R2; cost pricing; enemy HP, range-band assignments, card hand size, card discard model; Spirit tiers.
- Aspect-affecting encounter events and conditional turn-state overrides are not part of this specification.
- Godot wound/breach, campaign progression, full roster, Civilians/Infrastructure stakes, positional combat and animations remain out of scope.
