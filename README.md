# Revelation Mechanics Lab — Linked Dice and Whole-Turn Combos (v0.6)

An intentionally lightweight, playable **Revelation** design lab, published as a static GitHub Pages site. It uses the Godot prototype's interaction grammar (physical dice, tray-resident Operations, targetable world cards) while keeping a **separate modular rules engine** for rapid iteration. It is not the production Godot runtime or a claim that the experimental mechanics are canonical.

> **CURRENT RULES (v0.6, workspace schema 4):** [Dice Design Contract](docs/Revelation_Mechanics_Lab_v0.6_Dice_Contract.md) · [v0.6 Technical Contract](docs/Revelation_Mechanics_Lab_v0.6_Technical_Contract.md) · [v0.5 Turn Design Contract](docs/Revelation_Mechanics_Lab_v0.5_Turn_Contract.md). The v0.5 **whole-turn, Aspect and innate-power decisions remain in force**. All older success-counting costs are superseded by physical dice slots.

## Playable v0.6 turn

**Approach → Tactics/roll/doubling → Operations (including bank) → drag linked dice into payment slots across multiple Actions → Commit Turn → execute/skip freely → End Turn.**

- Every body is a **real die** with color and value. Rolling **10** naturally creates two *linked dice*, each value 10. Other Tactics can double **9s** or **failed dice**. Doubling does not recurse.
- **Three payment slot modes:** STANDARD takes one successful die (7–10); FLEX takes one successful die **or two failed dice** (1–6); OPEN takes any die. A linked group must pay, reroll, recolor, or bank **together**, including when a pair covers two slots of different compatible colors.
- **No abstract success counters:** R2 means two Red STANDARD slots. A Red 10 linked pair fills both. A pair of linked Red 3s can fill a single Red FLEX slot, but not a Red STANDARD slot.
- Drag a doubled result as **one visual object**: first die shows the value, second face stays unnumbered, and a small chain connects them. Both count as dice showing that value in authored effects.
- **Mara test content:** Concentrated Fire remains R2 and keeps its Wrath/Dread range-sweep bonus. Its pre-roll Tactic doubles 9s. Desperate Invocation offers two FLEX slots and a Tactic that doubles failed dice. Raven's Advance uses an OPEN slot. Hold Fast banks a whole die group between turns.
- **Aspects stay independent of dice.** Only the chosen Approach and paid Actions contribute them. All Action payments still happen before target selection and effect execution. Intentionally skipped Actions retain their Aspects.

## Play online

https://brianurbanek.github.io/revelation-mechanics-lab/

## Run locally

Requires Node 20+ and TypeScript. The only developer dependency is TypeScript; no runtime libraries, external APIs, or backend.

```bash
npm install
npm run build
npm test
python3 -m http.server 4173
```

Open http://localhost:4173/ and do not load `index.html` via `file://` (module imports are restricted).

## Historical v0.2 turn controls (superseded; not current gameplay)

1. **Choose one Approach** (e.g. Aggressive or Cautious). Tactics immediately evaluate the frozen pre-roll snapshot and all resulting dice roll. The selected Approach cannot use its reverse face.
2. **Use Operations** from the *other* Approach cards. Drag a physical die from the pool onto an Operation: reroll it or recolor-and-reroll it, subject to the Operation's filters and use count. The old die is Removed; the newly rolled die replaces its Aspect eligibility.
3. **Play Actions** from the Tactic cards. Drag one or more dice from the pool onto the Action to stage them; staged dice appear in the payment bar. Choose a target by clicking an enemy or a world card, then **Resolve**. Only the final Resolve command spends the dice. You can also click an Action then click dice, or use Auto-pay (keyboard-friendly fallback).
4. **Use native powers** when enough Aspects are present. Dice spent on Actions still contribute Aspects through the end of the turn; transformed dice do not.
5. **End Turn** to resolve enemy intent and world timers, or **Refresh** to recover discarded Action cards (costs the turn).
6. **Inspect** Tactic evaluations, dice origins, Aspect sources, and events through the collapsed Lab Inspector. Export, import, or verify deterministic replays through the top bar.
7. **Card authoring** lets you edit Approach and Operation faces separately, Tactic conditions, Action effects, equip cards, and test with immediate validation.

The starter encounter has Mara, two enemies, fragile clues, and a timed ritual; damage uses simplified HP/defense rather than Godot's wound/breach system. The character and world images are **original static SVG placeholders** to demonstrate layout, not final art.

## Architecture

- `src/domain/` — definitions, state, commands, versioned workspace schema.
- `src/engine/reducer.ts` — transactional command gate; no DOM dependencies.
- `src/engine/rules/` — independent dice/Aspects/conditions/Operations/effects.
- `src/content/starter.ts` — independently authored, experimental test content.
- `src/content/migrate.ts` — migrate older workspaces (v1–v3) into v4 slot-based Action costs while preserving Aspect grants.
- `src/authoring/validate.ts` — schema/reference validation for Actions, Operations, conditions, and dice.
- `src/diagnostics/replay.ts` — seeded PRNG, immutable content fingerprints, command checkpoints.
- `src/app/session.ts` — browser persistence, workspace import/export, replay operations.
- `src/ui/render.ts` — static card, dice, battlefield, inspector projections.
- `src/ui/editor.ts` — rapid authoring for both card families.
- `src/main.ts` — UI events and drag/drop interaction intent routed to pure engine commands.
- `assets/portraits/` — editable static SVG placeholder art.
- `dist/` — compiled JavaScript **checked in for GitHub Pages**. It must be committed with its TS source.

No animations, combat FSM, canvas simulation, or VFX; DOM interactions call the same command engine used by tests and replay. Pointer drag/drop does not mutate game state directly. Payments staged in the UI are ephemeral until `PLAY_ACTION` succeeds.

## Design contracts / migrations

- `docs/Revelation_Mechanics_Lab_GDD_v0.1.md` and `docs/Revelation_Mechanics_Lab_TDD_v0.1.md` are the original baseline specs.
- `docs/Revelation_Mechanics_Lab_v0.2_Design_Delta.md` documents the revised card paradigm and UI interaction goals.
- `docs/Revelation_Mechanics_Lab_v0.2_Technical_Delta.md` records new semantics, module boundaries and acceptance tests.
- `DESIGN_LOG.md` records decisions and test results.

V0.1 workspaces migrate without throwing away authored Approach/Action reverses. V0.1 **replay traces are deliberately not compatible** with the v0.2 engine because the rules changed; the importer reports an unsupported version rather than falsely verifying them. Export a new v0.2 replay for reproducibility.

## Limitations and next experiments

- Four initial Approaches, four equipped Tactic/Action cards, and eight placeholder Aspects; no progression/rewards UI yet.
- Only `reroll` and `recolor_reroll` Operations are implemented. No banking, delayed operations, splitting, or merging.
- Actions are currently staged on one card at a time; deselecting or changing Actions clears staging, and the die returns to the pool.
- The shared-action library, loadout size, and Refresh policy are provisional.
- No multiplayer, cloud saves, external assets pipeline, or campaign layer.

## GitHub Pages

`main` → `/(root)` deploys the already-compiled static site; no build workflow required on GitHub. For source changes: `npm test`, then commit both `src/` and `dist/`. See [GITHUB_PAGES.md](GITHUB_PAGES.md).

## Art provenance (v0.3)

The static Mara, Knife Cultist, and Ash Hound sprites in `assets/revelation/actors/` are copied from the owner's private `BrianUrbanek/Revelation` repository with explicit permission to republish them in this public Lab. Browser presentation-only paths are defined in `src/ui/art.ts`. Game mechanics do not depend on these images. See `docs/Revelation_Mechanics_Lab_v0.3_Art_Integration.md`.

The second art pass adds original Revelation `CardArt/Border.png`, `CardArt/background.jpg`, `Dice/die_alpha.png` and four `Icons/badge_*.png` images. They are presentation-only: dice values, payment validation, target selection and Operation drop targets remain ordinary accessible HTML controls. The warehouse source remains pending due to its size and GitHub connector binary transport limitation.

## v0.4 compact tabletop layout

At desktop widths the battlefield puts Mara and the two mirrored, targetable enemies in a compact shared scene. A side rail holds the clue counter and world cards; no empty combat-space column is reserved. Before the roll, choose among four Approaches with abbreviated Tactic previews. After the roll, the chosen Approach drops out of the hand and the three available Operations plus four Actions share one horizontal row. Dice, Aspects and native powers remain immediately above the hand. Narrow viewports use horizontal hand scrolling and a stacked world-card rail. All simulation rules, commands, validation, and replay semantics remain unchanged.

## v0.4.1 screen-fit polish

At desktop widths the combatants are grouped tightly together instead of being pushed to opposite edges of the battlefield. The selected Approach and its guaranteed Aspects appear beside the turn buttons after the roll. When no Action is prepared, the payment dock shrinks to a concise status line; selecting an Action expands it again. Dice results receive higher-contrast labels. Pre-roll Tactics now display as compact text summaries without the oversized ornate frame, and short-height desktop viewports use tighter site chrome, world cards, and battlefield spacing. Rules and replay remain unchanged.

## v0.4.2 contextual Action drawer

The permanent Prepared Action bar has been removed from the tabletop. Clicking an Action or dragging a die onto an Action opens a compact, non-modal right-side payment drawer with payment progress, staged dice, target selection, Auto-pay and Resolve. Clear or Escape dismisses the drawer and returns staged dice to the pool. Successfully resolving an Action automatically closes the drawer. The drawer temporarily overlays the upper encounter/world area but stays away from the primary dice and card interaction zone. Operations still resolve directly from their cards. Gameplay rules and deterministic replay are unchanged.

## Source of truth

The v0.6 engine, schema v4, [Dice Contract](docs/Revelation_Mechanics_Lab_v0.6_Dice_Contract.md), [v0.6 Technical Contract](docs/Revelation_Mechanics_Lab_v0.6_Technical_Contract.md), and [v0.5 Turn Design Contract](docs/Revelation_Mechanics_Lab_v0.5_Turn_Contract.md) are authoritative for the current Lab. Older docs remain as design history. Prior one-Action-at-a-time resolution, dice-generated Aspects and numeric success-count payments are no longer current behavior.
