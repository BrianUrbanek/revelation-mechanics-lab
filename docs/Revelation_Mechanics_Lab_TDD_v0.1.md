# Revelation Mechanics Lab — Technical Design Document

**Version:** 0.1 (implementation proposal)  
**Date:** 2026-11-26  
**Status:** Proposed / pending implementation review  
**Companion:** `Revelation_Mechanics_Lab_GDD_v0.1.md`  
**Meaning of TDD:** *Technical Design Document*, not a blanket requirement to implement via test-driven development.

## 0. Scope and governing principle

Build an intentionally modular, local-first browser application for experimenting with Revelation's card-driven combat economy. **Optimize for low-cost, safe rule replacement and immediate inspectability.** The browser Lab is a design instrument, not a shadow production engine or a second source of truth for Godot.

Use the companion GDD as the *intended experience and provisional game rules*. This document owns implementation seams, interfaces, persistence, diagnostics, and acceptance checks. Mark data and mechanics as experimental wherever they depart from canonical Revelation contracts.

**Source contracts reviewed** from `BrianUrbanek/Revelation`:

- `documentation/intent_and_vision.md`
- `documentation/dice_system_canonical_spec.md`
- `documentation/card_schema_v2.md`
- `documentation/combat_and_world_mechanics.md`
- `documentation/operation_runtime_spec.md`
- `documentation/scenario_combat_runtime_reference.md`
- `documentation/campaign_flow_architecture.md`

The existing Godot dice semantics and world-card concepts inform the Lab. Do not copy Godot's scripts, field names, or presentation conventions blindly into a second engine. Any eventual export adapter must be explicit, tested, and versioned.

## 1. Nonfunctional requirements

1. **Pure rules, dumb UI:** All legality, state changes, resource spending, timing, and randomness are handled outside UI components.
2. **Explicit phases:** Approach choice, Tactic resolution, rolling, action execution and end-turn world processing must have unambiguous command boundaries.
3. **Definitions separate from instances:** Authored records do not contain temporary runtime state; runtime instances reference immutable definitions by stable IDs.
4. **Determinism by construction:** Seeded RNG, explicit commands, reproducible initial snapshot, ordered effects, and fully inspectable transitions.
5. **Modular but not abstract for its own sake:** Small cohesive services and registries with typed contracts; no speculative generic plugin runtime or visual scripting language in V0.
6. **Validation as an authoring feature:** Invalid cards, references, conditions, colors, phases, effect parameters, and circular behavior fail clearly *before* a game begins.
7. **Experimental compatibility:** Old saved experiments must be either migrated with an explicit versioned adapter or rejected with a clear explanation—never silently reinterpreted.
8. **No server dependency:** The first playable build should run from a static host or localhost, work offline once loaded, and store experiments locally.
9. **Fast iteration:** A rule change should require editing the owning rule module and tests, not UI components, authored content, and a central switch statement simultaneously.
10. **Portability:** Shared rules can later be reimplemented in Godot and tested against portable semantic fixtures, but the Lab does not depend on Godot to run.

### Technology recommendation (PROVISIONAL)

- **TypeScript** for rules/content/compiler/checks.
- **React + Vite** for a quick local/static UI. Components use read-only projections and dispatch commands.
- **Zod or an equivalent runtime schema validator** for import/authoring validation; typed discriminated unions for compiler output. A different library is acceptable if it preserves the contracts.
- **Vitest** (unit + integration) and optionally **Playwright** (small end-to-end interaction checks).
- **Pure browser storage**: localStorage for the most recent small workspace/preferences; downloadable JSON for authoritative experiment snapshots. IndexedDB may replace this if assets/history grow.
- Use a stable, explicitly implemented seeded PRNG. Do **not** call `Math.random()` from rules code.

Create a separate project/repository or an intentionally isolated package; do not insert the Lab into Godot's main scene or current editor plugin. No backend, database, auth, or cloud synchronization required.

## 2. Layered architecture

```text
Browser UI (workbench, cards, editor, inspector, replay)
     | commands / projections
Application controller
     | validation, session orchestration, workspace/save flows
Pure mechanics engine
     | command reducer -> rules modules -> state + event log
     +-- phase/approach pipeline
     +-- Tactic predicates and pool assembly
     +-- dice / costs / operations
     +-- Aspect listener + threshold evaluator
     +-- card lifecycle + hand selection
     +-- entity/combat / world card resolution
     +-- effect dispatch + condition grammar
Data compiler / validation          Diagnostics / replay / metrics
     | authored JSON -> typed defs     | state diffs, seeded logs, reports
     +-------------------+--------------+
                         |
               Versioned workspace bundle
```

**Dependency direction:** UI → application → engine → immutable compiled definitions. The engine may produce events; presentation reacts to those events. The compiler/validator can share schemas but cannot import UI modules. Metrics observe results; they do not mutate them. There should be no circular package dependencies.

### Proposed project layout

```text
src/
  app/                 # session controller, command dispatch, routing
  domain/
    ids.ts             # IDs, stable enums, version tags
    definitions.ts     # immutable typed compiled content
    state.ts           # mutable-by-transition runtime shape
    commands.ts        # legal command contracts
    events.ts          # emitted domain event contracts
  engine/
    reducer.ts         # command validation, atomic state transition
    turn-machine.ts    # explicit phase gates
    rng.ts             # seeded deterministic random stream
    rules/
      approaches.ts
      tactics.ts
      dice.ts
      costs.ts
      aspects.ts
      operations.ts
      cards.ts
      effects.ts
      combat.ts
      world-cards.ts
  authoring/
    source-schemas.ts  # import schemas + source-level checks
    compile.ts         # source definitions -> compiled typed defs
    recipes.ts         # optional designer-friendly generation helpers
    migrations.ts      # explicit version migration
    library.ts         # local workspace/loadout catalog
  diagnostics/
    replay.ts
    explain.ts
    telemetry.ts
    fixtures.ts
  ui/
    components/        # presentational only
    workbench/         # cards, pool, scene, timeline
    authoring/         # forms, JSON draft, validation
    replay/            # seed navigation and diffs
content/
  starter/             # checked-in experiments and cards
  schemas/             # versioned example / specification bundles
tests/
  unit/
  integration/
  replay/
  e2e/
```

Folder names are recommendations. Preserve these ownership boundaries even if the actual build uses a smaller structure.

## 3. Three categories of data

### 3.1 Authored definitions (immutable compiled form)

- `AspectDefinition`: stable ID, display label, symbolic associations, description.
- `CardDefinition`: stable ID, version, provenance (bespoke/shared), *one* supported face pairing (`approach_action` or `tactic_action`), with legal face definitions.
- `ApproachDefinition`: dice pool by color, guaranteed Aspect grants.
- `TacticDefinition`: pre-roll predicate and additive dice output; **no effect scripts** and no roll-dependent conditions in V0.
- `ActionDefinition`: cost requirements, target spec, legal timing, ordered effects, and lifecycle.
- `IdentityDefinition`: persistent grants, Aspect listeners, innate threshold tiers, dice operations.
- `EntityDefinition`: actor or object prototype (including stats, tags, content references).
- `WorldCardDefinition`: owner, triggers, timer/lifecycle, contents/tokens, visibility and ordered effects.
- `EncounterDefinition`: actor setup, world-card setup, scene facts, difficulty-independent objective/outcome rules.
- `RulesetDefinition`: selected experimental policies and validation version.

**Do not assume existing Godot `card_family` can encode new dual-faced card semantics.** The Lab uses its own explicitly versioned card content definitions; any future Godot mapping must be a conscious migration or adapter.

### 3.2 Runtime instances (encounter-local)

- Session, turn and phase state.
- Actor instances, current durability/defense/wounds, status and position/relationship facts.
- Card instance ID, definition ID, owner, availability/zone, temporary overrides.
- World card instance ID, source, owner, current timer, counters, visibility, interruption progress.
- Die instance ID, value, tags/color, origin turn, current zone, generation/transformation lineage.
- Deterministic pre-roll grants and current calculated Aspects.
- RNG internal state/draw index and current command index.

### 3.3 Durable experiment bundles

A self-contained portable artifact containing the **source definitions or a pinned content snapshot**, ruleset ID/version, encounter setup, starting state, RNG seed, ordered commands, optional notes/tags, expected checkpoint hashes, and schema version. A record should be replayable without depending on later edits to the active workspace.

Recommended top-level shape (illustrative):

```json
{
  "format": "revelation-mechanics-lab",
  "schema_version": 1,
  "ruleset_id": "baseline-v0",
  "content": {"cards": [], "identities": [], "aspects": [], "encounters": []},
  "experiment": {
    "encounter_id": "training-room",
    "seed": 10851,
    "commands": [],
    "notes": ""
  }
}
```

The omitted arrays/fields are expanded by separate authored schemas. They are **not** a suggested untyped free-for-all. Stable IDs are separate from display labels.

## 4. Card and turn-state contracts

### 4.1 Discriminated card shapes

The types below communicate the intended schema; actual code should use validated readonly types and forbid fields not legal for a selected kind.

```ts
type DieColor = 'basic' | 'red' | 'blue' | 'green' | 'brown' | 'yellow';
type AspectId = string; // Validated against the ruleset's Aspect catalog.

type CardDefinition =
  | { id: string; kind: 'approach_action'; approach: ApproachFace; action: ActionFace }
  | { id: string; kind: 'tactic_action'; tactic: TacticFace; action: ActionFace };

type ApproachFace = {
  dice: Partial<Record<DieColor, number>>;
  aspectGrants: ReadonlyArray<{ aspectId: AspectId; amount: number }>;
};

type TacticFace = {
  condition: KnownBeforeRollPredicate;
  addDice: Partial<Record<DieColor, number>>;
};

type ActionFace = {
  cost: CostSpec;
  target: TargetSpec;
  effects: ReadonlyArray<EffectSpec>;
  lifecycle: 'discard_on_use' | 'retained_reusable' | 'retained_once_per_turn';
};
```

The game has **five dice color channels plus basic**, and a **provisional eight-Aspect catalog**. Do not hardcode `AspectId` as a fixed eight-member enum, since names and count are experimental. Validate references against the active catalog. Upgrades can be represented as data patches to the compiled loadout once progression exists.

### 4.2 Turn phases (strict transitions)

```text
READY
  CHOOSE_APPROACH(cardInstanceId)
PRE_ROLL_COMMITTED
  RESOLVE_TACTICS()  [synchronous, deterministic, based on snapshot]
POOL_READY
  ROLL_POOL()        [deterministic random barrier]
ACTIONS
  PLAY_ACTION(...), USE_DICE_OPERATION(...), END_TURN(), REFRESH() if legal
RESOLVING_WORLD
  advance world/environment/enemy cadence and effects
READY (next turn)
```

The user-facing UI may combine `RESOLVE_TACTICS` + `ROLL_POOL` into one visible confirmation, but the rules engine must retain separate logged stages. The simulator may disable `REFRESH` once the first action is played, matching the working baseline.

**State-machine invariants:**

- Exactly one Approach is selected per turn; never change it after rolling without starting a new experiment/undo chain.
- Selected Approach-card instance cannot be used as an Action in that turn.
- Only *available* cards contribute Tactics or supply Actions.
- All nonselected available Approach cards become Action-eligible during `ACTIONS`.
- Tactic/Action cards contribute their Tactics only in pre-roll resolution and their Actions only in the action phase.
- Card faces are **UI projections of one card instance**, not duplicated runtime cards.
- A Tactic cannot use dice rolls or downstream Tactic results as inputs.
- A selected Approach has no per-selection cooldown; recovery/cycle policies are separate ruleset choices.

### 4.3 Pre-roll Tactic evaluation (immutable snapshot)

```text
1. Validate chosen Approach and mark selection.
2. Freeze PreRollSnapshot:
   - selected Approach ID and printed grants
   - allowed persistent identity grants
   - encounter actor counts, statuses and other already-visible facts
   - available Tactic-card instances and their authored conditions
   - pre-existing revealed world-card state
3. Evaluate each Tactic against exactly that snapshot.
4. Emit TACTIC_EVALUATED for each card (true/false; reasons; dice delta).
5. Sum only approved additive dice deltas with base Approach and explicit
   pre-roll grant sources. No intermediate additions modify snapshot.
6. Emit POOL_ASSEMBLED with a per-die source manifest.
7. Transition to POOL_READY; roll only on ROLL_POOL.
```

`KnownBeforeRollPredicate` must be a restricted, validated expression grammar. First-pass atoms might be `actor_count_at_least`, `entity_has_tag`, `world_card_present`, `world_card_counter_at_least`, `approach_guarantees_aspect`, combined with `and/or/not`. Conditions must state their exact observation domain and cannot execute arbitrary TypeScript/JavaScript.

**Example:** `actor_count_at_least(enemy, 2)` is eligible if two enemies exist in the frozen scene. `approach_guarantees_aspect(AspectX, 1)` examines the selected Approach's specified grant; dice-derived Aspects do not exist yet. A Tactic-generated Blue die cannot cause another Tactic to pass in the same evaluation phase.

## 5. Dice, costs and Aspects

### 5.1 Dice module

Use Revelation's canonical behavior unless an explicitly named ruleset experiment overrides it:

- d10: success if value ≥ 7; 10 pays two successes.
- Dice identity is stable until a transformative operation removes/replaces it.
- Zones: `Pool`, `On Card`, `Spent`, `Stored`, `Removed`.
- Payments spend successes and move appropriate dice without inherently destroying Aspect contribution.
- Re-/split-/gather-/consume operations terminate original dice contribution, then create/transform replacement dice according to authored rules.
- Newly rolled dice receive appropriate turn/origin metadata and become Aspect-eligible if their listeners match.
- Turn-end cleans up ephemeral dice; persistence is explicit capability, not the default.

Payment planning is separate from action effects. A `PLAY_ACTION` transaction must check legality, choose/validate payment, mark costs paid, resolve ordered effects, commit card lifecycle and log all changes atomically, or leave state unchanged with a typed rejection.

**Potential policy experiment:** automatic payment vs player-selected dice. Preserve explicit die IDs in the command whenever which die is spent can affect future transforms/Aspects.

### 5.2 Aspect module

Current Aspects are **derived projections**, not mutable counters whose totals can drift. Model each contribution by source and duration:

```ts
type AspectContribution = {
  aspectId: string;
  amount: number;
  source: { kind: 'identity' | 'approach' | 'die' | 'effect' | 'world-card'; id: string };
  expiry: 'end_turn' | 'while_source_active' | 'explicit';
};
```

The contribution list can be derived from persistent instances, dice identity/lineage and ordered events. The aggregate `AspectTotals` is recomputed on relevant changes. `while_source_active` means a persistent source supplies a fresh/current contribution; it **does not** imply accumulated totals roll over between turns.

V0 needs:

- Identity/growth **guaranteed** sources (a small starter implementation).
- Chosen Approach **guaranteed** grants.
- Dice listeners **stochastic**, interpreting eligible colored dice.
- Multi-Aspect threshold checks and their explanations.

Ordered Action-time grants and special world-card listeners are extension points. If enabled, they must honor action-effect order and the present Godot rule that a card may count an earlier Aspect grant in its later threshold block. Their exact authoring format is not part of first-slice acceptance.

### 5.3 Source-layer provenance

Display each total as e.g. `2 Insight = 1 Approach + 1 Red die listener`. On spending a die, explain whether it continues to contribute. On reroll, explain why the old listener contribution vanished and what the new die contributes. Distinguish `has resource to spend` from `has Aspect to meet a threshold` everywhere in the UI and command validator.

## 6. Effects, combat, and world cards

### 6.1 Effect interpreter

Use a typed registry of effect primitives, each implementing a narrow rule:

```ts
type EffectHandler = (
  state: GameState,
  effect: ValidatedEffect,
  context: ResolutionContext
) => RuleTransition;
```

Initial primitive families:

- `deal_damage`, `grant_defense`, `apply_status`, `clear_status`;
- `change_world_card_counter`, `reveal_world_card`, `delay_world_card`, `interrupt_world_card`;
- `gain_clue`, `remove_clue` **only as convenience authoring forms over counters/capabilities**, not a mandatory global clue subsystem;
- `grant_aspect`, `reroll_die` as appropriately gated/typed actions.

Prefer `change_world_card_counter(counterId: 'clues', amount: -1)` to hardcoding "Clues" inside the engine. If a semantic `gain_clue` convenience helper is used, it should compile into the same canonical primitive. Primitive effects may emit typed domain events that world cards observe in an explicitly ordered pipeline. Prevent unconstrained recursive triggering with a maximum resolution depth and a clear failure diagnostic (not silent truncation).

### 6.2 Enemy/actor semantics

First pass: one active player, two simple enemies, visible intent, a deterministic world-advance step. Defeat and damage should be meaningful but need not implement every production damage modifier. If using the current Godot wound math, use its complete `incoming → armor → defense → breach → toughness reset` contract, rather than a half-compatible imitation. A deliberately simpler Lab combat policy is allowed **only if explicitly labeled as an experimental simplification**.

### 6.3 World-card semantics

A world card has owner/source, instance identity, counters, optional timer, visibility, triggers and effects. It can emerge from enemies, Environment or Scenario decks and remain on the table. Its triggers should interact with observed player action events and owner cadence. V0 requires at least one mutable, inspectable card (e.g. 3 Clues, loses one per authored aggression event) and one enemy intent. Full multi-deck draw cadence is DEFERRED.

The Environment deck's special design role is to introduce unexpected *threat/opportunity combinations*, not simply random damage.

## 7. Commands, transactions, events and deterministic replay

### 7.1 Public command interface

Commands are the **only** mutation entry point from UI, tests and replay. Illustrative:

```ts
type GameCommand =
  | { type: 'CHOOSE_APPROACH'; cardInstanceId: string }
  | { type: 'RESOLVE_TACTICS' }
  | { type: 'ROLL_POOL' }
  | { type: 'PLAY_ACTION'; cardInstanceId: string; targetIds: string[]; paymentDieIds: string[] }
  | { type: 'USE_DICE_OPERATION'; operationId: string; dieIds: string[] }
  | { type: 'REFRESH' }
  | { type: 'END_TURN' };
```

The application may provide a `START_EXPERIMENT` factory command for creating the initial state from an authored bundle. All commands have phase-specific validation; illegal commands return structured errors and produce **no partial state mutation**.

### 7.2 RNG, logs and checkpoints

- Save a numeric/string seed normalized to a known deterministic algorithm, its algorithm version, and a draw index.
- Advance the RNG state only within commands that are expected to draw; explicitly record each draw in the event timeline.
- Store `startingStateHash`, ordered commands, `contentFingerprint`, ruleset version, and periodic normalized state hashes. Hashing excludes UI-only/transient fields.
- Replay must reproduce the same state/event checkpoints from the exact pinned content and seed, or identify the first divergence.
- Source definitions changed during authoring should require **restart experiment** or explicit fork; never mutate definitions under a running replay without versioning.
- No dependency on browser clock, network timing, React render order, or unseeded randomness in simulation.

Do not build a full event-sourced database in V0. **Command log + deterministic reducer + checkpoint snapshots** provides the needed affordances. An undo stack for deterministic pre-commit steps is optional later; random rolls and `EndTurn` are barriers, consistent with the current Revelation design-for-Undo contract.

## 8. UI and authoring system

### 8.1 Workbench (first playable)

- **Encounter panel:** actors, HP/defense/intent, one or more world cards/counters/timers and mission stakes.
- **Card rail:** preparatory Approach and Tactic faces; selected/locked card; post-roll Action faces; card inspection and legality states.
- **Dice tray:** actual rolled dice, color, successes, zone, selection and provenance.
- **Aspect/innate panel:** totals, contribution breakdown, attained/locked thresholds, shortfall.
- **Timeline:** human-readable command history and structured source/target events.
- **Experiment toolbar:** seed control, restart, replay, export/import, open editor.

Every transition must be explainable without opening developer tools. The display derives from the authoritative state plus explanatory event data, not from independent UI counters.

### 8.2 Authoring workbench

V0 authoring priority is a **fast turnaround for real mechanical variants**, not production-quality card art or a full node graph:

1. Select an existing card/Approach/identity/world-card record; duplicate with new stable ID.
2. Edit both card faces and their fields in compact forms; optionally use structured JSON/YAML-like recipe input that compiles to validated data.
3. Select predicates and primitives from small discoverable registries with defaults and plain-language explanations.
4. Validate immediately and display exactly which record/field is invalid.
5. Preview expected Tactic activation given the current frozen encounter before rolling.
6. Run or restart the experiment on the edited content; pin/fork previous versions for comparison.
7. Export/import the complete experiment and definitions as JSON.

Do not require manually building an entire Effect graph for trivial actions. A designer-oriented recipe or compact field model is a **front-end compiler**, not a new, competing runtime language.

### 8.3 Diagnostics

Three inspect views are mandatory before broad content growth:

- **"Why these dice?"** Sources, Tactic checks and evaluated numbers.
- **"Why these Aspects?"** Guaranteed grants, dice listeners, eligibility and thresholds.
- **"Why did this happen?"** Command→effect→event chain for each state mutation, especially world-card triggers.

Optional later: comparative runs, distributions, histogram of successes, activation-rate reports, build head-to-head comparisons, bulk randomized encounter seeds.

## 9. Testing strategy and executable acceptance criteria

Use test fixtures with fully specified authored definitions and deterministic seeds. Automated tests must validate rules and causality; the UI only needs enough E2E coverage to prove the integration.

### 9.1 Unit/contract tests

1. **Approach selection:** choose exactly one; cannot play its Action face that turn; unselected Approach cards are eligible Actions.
2. **Tactic snapshot:** `enemies >= 2` triggers at 2 but not 1; Approach Aspect grant condition triggers using pre-roll guaranteed grant; extra dice added by another Tactic cannot trigger it.
3. **Tactic explainability:** evaluate every available Tactic, logging passes and failures with sources; cannot read dice outcomes or post-roll variables.
4. **Dice math:** d10 1–6 yields 0 successes, 7–9 yields 1, 10 yields 2; costs reject unaffordable actions without mutation.
5. **Distinct dice value:** a failed colored die may contribute an Aspect while yielding no successes; a successful basic die can pay costs without supplying a matching colored listener.
6. **Zone semantics:** spending/placing/storing preserves eligible die identity contribution; transformative reroll removes old contribution and the new eligible die is reevaluated.
7. **Aspect threshold:** guaranteed + dice contributions aggregate by source and activate the correct multi-Aspect tier; no aggregate totals carry over absent explicit persistent source contribution.
8. **Card lifecycle:** playing an Action transitions to discard; selected Approach remains available under the initial policy; `REFRESH` recovers and ends turn, rejecting when already committed to another Action.
9. **World card:** a specifically authored aggression event decreases the Clue counter and logs the cause; nonaggressive actions do not silently decrease it.
10. **Effect atomicity:** invalid targets, unknown primitive IDs, invalid payments, or illegal phases leave state unchanged with detailed diagnostics.
11. **Stable content:** unknown IDs, malformed predicates, wrong colors, illegal face combinations, invalid Aspect references and circular/recursive Tactic dependencies fail validation.
12. **Definition/instance split:** temporary world-card counters and die zones never mutate the compiled definitions.

### 9.2 Integration/golden tests

- Full sequence: choose Approach → evaluate two Tactics → roll → spend dice on Action → resolve world-card consequence → end turn → next turn.
- Same seed + same content + same commands produces identical state hashes and events across independent runs.
- Altering exactly one card property changes only the expected derived behavior; compare the first divergent checkpoint.
- Export/import roundtrip restores content version, seed, ruleset, command history and resulting state.
- Playing an Approach-card Action in one turn respects the chosen card-recovery experiment the next turn.
- A valid shared card works unchanged in two different character identities but produces different value due to threshold and colored dice choices.

### 9.3 UI acceptance

- Designer can create a card by cloning and editing its two faces, with validation, *without hand-authoring primitive scripts*.
- UI never offers an illegal Action as legal, never loses the selected Approach lock, and shows failed Tactic reasons.
- Every rolled die shows its origin/source and success value; every Aspect threshold explains its inputs.
- A full encounter turn is playable with mouse input. Keyboard shortcuts and rich presentation can follow.
- Reload restores the most recent workspace (with explicit warning if its version no longer matches the current engine).

## 10. Implementation roadmap and stop gates

### Stage 0 — Foundations

- Repository/app scaffolding, TypeScript compile, test runner, immutable schema validation, seeded RNG, command reducer skeleton.
- One starter workspace fixture plus JSON import/export.
- **Gate:** versioned definitions validate, seed reproducible, illegal command atomic.

### Stage 1 — Core economic loop (minimum executable experiment)

- Approach/Action and Tactic/Action cards; single pre-roll snapshot; pool assembly; roll; pay Action costs; one Aspect threshold; end turn.
- Minimal debugging UI with card faces, dice values and reasons.
- **Gate:** a complete seeded turn and deterministic replay, including selected-Approach unavailable-as-Action rule.

### Stage 2 — Meaningful encounter consequences

- Two enemies with visible intents, world cards with counters/timers, a second outcome axis such as Clues, one threshold ability, one dice operation.
- **Gate:** two tactical routes differ for context-specific reasons, all changes traceable to events.

### Stage 3 — Fast authoring and experiments

- Compact forms and recipes, duplicate/edit/validate, hot fork/restart, import/export versioned bundles.
- **Gate:** author a new Tactic/Action pair and test it end-to-end without editing engine code.

### Stage 4 — Quality and measurement

- Seed comparison, basic telemetry, fixed experiments, ruleset toggle for major unresolved choices, content-migration tests.
- **Gate:** can compare multiple approaches and builds against pinned encounters without losing prior experiments.

### Stage 5 — Godot transfer seam (only when ready)

- Small normative semantics crosswalk and portable golden test fixtures; optional read-only exporter for a deliberately selected subset of card content.
- **Gate:** no false claim of 1:1 compatibility; every unsupported field/effect reports a clear error.

**Avoid Stage 5 implementation before the Lab has found something worth porting.**

## 11. Intentional limits / non-goals

- No full Godot parity, graphics/audio pipeline, animated characters, map traversal, deckbuilding reward UI, or deployment backend in the initial project.
- No online multiplayer or account system.
- No generic scripting with `eval`, arbitrary JS execution, or user-installed executable plugins in V0.
- No unrestricted listener/trigger DSL prior to concrete requirements; implement only the compositional predicates/ops needed for authored tests.
- No attempt to simulate campaign narrative progression beyond inspectable stub outcome data.
- No insistence that all five characters and eight Aspects be populated before Stage 1 is usable.

## 12. Open technical decisions (record before implementation)

| ID | Topic | V0 working choice | Reason to revisit |
|---|---|---|---|
| T-01 | Card lifecycle | Discard-on-Action, Godot-style Refresh | Compare with turn-by-turn refill after first tests |
| T-02 | Approach Action in discard | Cannot be selected as Approach until recovery | Distinguish from free repeat of *selected* Approach |
| T-03 | Hand/build limit | Visible fixed starter set; 4 Approach + 4 Tactic/Action | Adjust for action economy and Tactic stacking |
| T-04 | Card draw/random hand | None initially | Needed once basic economy validated |
| T-05 | Tactic output | Add dice only | Other output families might make better growth vectors |
| T-06 | Pre-roll snapshot visibility | Known/revealed state + deterministic grants | Hidden state, scouting, and information rules later |
| T-07 | Extra Action-printed Aspects | Not enabled by default | Test Spirit Island-style printed contribution separately |
| T-08 | Aspect catalog | Eight data-defined Aspect IDs | Change if mechanical grammar demands it |
| T-09 | Aspect listener grammar | Small registry and declarative predicates | Richer listeners and pattern recognition experiments |
| T-10 | Enemy damage | Use one clearly tagged simplified/faithful policy | Expand only when wound interactions matter |
| T-11 | World-card cadence | Minimal known end-turn step | Full enemy/environment/scenario owners later |
| T-12 | Undo | Command restart/fork/replay first | Deterministic undo later, honor barriers |
| T-13 | Content authoring format | JSON definitions plus compact form/recipes | Human-readable DSL only if it lowers authoring effort |
| T-14 | Godot export | No automatic sync | Explicit mapping and semantic test coverage required |

## 13. Build discipline and change policy

Every new rule should arrive with:

1. A short player-facing hypothesis and example situation.
2. A stable, versioned schema or declared migration.
3. An owning rules module with no UI dependency.
4. Validation for illegal definitions/commands.
5. A deterministic fixture plus an integration test when state crosses domains.
6. Human-readable diagnostics showing **why** the behavior occurred.
7. An entry in a small experiment/decision log: adopted, deferred, replaced, or rejected.

Use narrow slices. Refactor from demonstrated coupling, not because an imagined future ability might require a new framework. Prefer the smallest generalization that supports two real examples. Reject a mechanic that requires accidental global mutable state or a hidden UI callback to work.

---

**Technical north star:** *Rules changes should be local, experiments reproducible, authored content disposable, and every outcome explainable.*
