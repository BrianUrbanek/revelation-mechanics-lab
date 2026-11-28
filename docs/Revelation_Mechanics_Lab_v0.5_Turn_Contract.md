# Revelation Mechanics Lab v0.5 — Dice, Action Commitments and Spirit Aspects

**Status:** first playable experiment; supersedes all previous Lab timing/Aspect assumptions. Not a claim about the Godot prototype's rules.

## Mechanical decisions
1. Dice (Basic, Red, Blue, Green, Brown, Yellow) are stochastic, nonfungible pseudo-attributes and spendable resources. **Dice never automatically supply Aspects.** Source, color, outcome and Operations still matter for payment.
2. **Only the chosen Approach and paid Actions supply Aspects.** No automatic identity grants, die listeners, execution-generated grants, or spent-die exceptions. Aspects are non-spendable thresholds used to enhance Actions and enable free Spirit powers.
3. Turn flow: **Choose Approach → snapshot Tactics → build/roll dice → Operations + assign payment to multiple Actions → Commit Turn → execute or skip the bought Actions and activate innates in arbitrary order → End Turn**.
4. A paid Action's Aspect contribution appears immediately in the turn-builder preview, becomes locked on Commit Turn, and persists all turn regardless of execution, skip or loss of legal targets. This intentionally supports purchasing a card *only* for its Aspects.
5. **Targets are selected at execution time**, never during payment. Actions may be voluntarily skipped (“fizzled”); their paid dice and Aspect contributions remain committed.
6. Aspect thresholds and bonus selection are evaluated on **execution**, based on the full committed Aspect pool. The card's own contribution counts towards its threshold. No sequencing prerequisite for Aspect generation.
7. **Colored successes:** R2 means two successes from Red dice (Red 10 supplies both). Generic successes are additive requirements. A die with two successes can cover one colored and one generic success, as appropriate.
8. Bonus effects can **replace** base effects (e.g. change single-target attack into AoE) or **append** effects (e.g. extra damage), chosen by authored card data.
9. Range bands are conceptual groupings on enemies (near, middle, far), not spatial positions or movement distances. Mara can move an enemy to Near, then execute a prepared sweep against everyone in that band.
10. Free Spirit tiers enter the same execution sequence as paid Actions. A skipped Action can still enable a Spirit tier; innates still have their own usage limit.

## Mara lab example
- Aggressive Approach: Wrath 1 and a Red-heavy dice pool.
- **Concentrated Fire**: R2, printed Wrath 1. Base 5 damage to a selected enemy. With Wrath 2 and Dread 1, replace single-target damage with **5 to all enemies in the selected enemy's current band**.
- **Grim Forecast**: Any 1, printed Dread 1 + Echo 1. Suppress an enemy, or intentionally fizzle to retain Dread.
- **Raven's Advance**: Any 1, printed Wrath 1. Shift an enemy to Near so multiple targets share a band.
- **Witchfire Interdiction**: Any 2, printed Weave 1 + Dread 1. Base 4 damage, optional append-mode bonus.
- Morrigan's Claim: a free Spirit tier unlocked by Wrath 2 + Dread 1; damage every living enemy in the targeted band.
The user can buy Concentrated Fire, Grim Forecast and Raven's Advance, commit all payments, skip Grim Forecast, move the hound, then sweep both enemies. Aspects are identical regardless of effect order; tactical consequences are not.

## Source and persistence
- Schema v3, ruleset `tabletop-v0.5`, replay v3. Old replay logs are explicitly rejected rather than silently misplayed.
- Importing old v1/v2 *workspaces* migrates definitions, but removes die/identity Aspect grants by design; legacy Actions receive empty printed Aspect lists.
- Browser storage uses a new version key, so the new starter combination is visible immediately; old saved workspaces are not overwritten.
- Content is still experimental; the eight Aspect labels, thresholds, and numerical values are provisional. Character progression, elaborate card effects, civilian/infrastructure stakes and true wound combat remain future work.

## Tests
- Workspace validation; all timing boundaries and illegal commands; atomic color-qualified payments; full commitment and refund; frozen Aspects after skip; range-band replacement and tactical order; Spirit tier activation; Refresh; replay hashing and migration.
- UI and pointer tests cover dragging, staging, purchasing, committing, executing/fizzling and returning to turn-ready.
