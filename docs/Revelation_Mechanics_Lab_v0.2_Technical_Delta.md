# Revelation Mechanics Lab — Technical Design Delta v0.2

**Status:** Implemented experiment, subordinate to `Revelation_Mechanics_Lab_TDD_v0.1.md`. **Date:** 2026-11-26.

## 1. Model / schema

Workspace v2 uses `schemaVersion: 2` and `ruleset: 'tabletop-v0.2'`. The canonical default `CardDefinition.kind` is now `approach_operation` or `tactic_action`, with `approach_action` retained as an explicit exception/migration state. `approach_operation` requires an Approach front and Operation reverse and **must not** have an Action face. A Tactic/Action requires a Tactic and an Action and must not carry an Operation.

`Operation`: `{kind:'reroll'|'recolor_reroll', description:string, usesPerTurn:number, accepts?:{colors?:DieColor[], outcomes?:'any'|'failure'|'success'}, toColor?:DieColor}`. `toColor` is required for `recolor_reroll`. Operation authoring has explicit validation (not arbitrary executable card code).

`GameState.operationsUsed` is a map keyed by card ID, reset each turn. There is **no free universal reroll**. Commands now include `USE_OPERATION({cardId,dieId})` instead of `REROLL_DIE({dieId})`.

## 2. Simulation semantics

`src/engine/rules/operations.ts` is the rules boundary for Operation eligibility and application. `dispatch` transactionally validates the card is unselected, available, unexhausted, die is in Pool and rolled, and all restrictions pass. A rejected operation must not mutate state or draw RNG. A successful reroll/recolor transformation moves the original die to Removed and creates a distinct, rolled die with new lineage; Aspects derive from the new eligible source. All operations are deterministic under the seeded PRNG.

`CHOOSE_APPROACH`, `RESOLVE_TACTICS`, and `ROLL_POOL` remain **three distinct logged engine commands** for deterministic inspection and replay, but the user-facing click invokes them immediately in sequence. This is a UI composition convenience, not a hidden engine side effect. Tactic snapshot resolution does not cascade.

`PLAY_ACTION` continues to receive an explicit list of die IDs and target ID. The UI's staging set is **ephemeral** until this command validates cost, target and effects. It must not call `DIE_SPENT` or move dice between zones while they are dragged/staged. All accepted commands append events for diagnosis.

## 3. Presentation / interaction

`src/ui/render.ts` is pure DOM-string projection; `src/ui/editor.ts` exposes the authoring UI. `src/main.ts` holds transient selected target, prepared Action and staged dice, and is the **only drag/drop intent controller**. `pointerdown/move/up` tracks a physical die, shows a noninteractive ghost, and resolves the underlying drop target. Operation drop → `USE_OPERATION` immediately; Action drop → select Action and stage die IDs. Keyboard/mouse fallback: prepare Action then click dice, or click die then Operation. No direct mutation of `GameState` from UI.

The presentation is static HTML, CSS and local SVG assets. No animation framework, game scene graph, FSM, canvas game engine or VFX subsystem. Target selection is clicking an actor/world card. Diagnostics are collapsed with `<details>` and show preserved event provenance.

## 4. Versioning and migration

V0.1 saved workspaces are migrated to v2 without deleting or converting user-authored reverse Actions; `approach_action` cards remain exceptions. Replays are explicitly pinned to `schemaVersion: 2`, `engineVersion: 'tabletop-v0.2'`; v0.1 replays are rejected rather than reinterpreted under different mechanics. Future ruleset changes must preserve this honesty about comparability.

## 5. Acceptance tests

- Choosing an Approach makes it exclusive and locks its reverse Operation/Action.
- All Tactics evaluate from the pre-roll snapshot, whether or not their Actions will be played.
- Unselected Approach Operations validate die color/value, per-turn limits, availability, and phase; reject without state mutation.
- Reroll/recolor reroll yields a new identity and fresh Aspect contribution; spending preserves Aspect contributions.
- Operator use count resets each turn; repeat approaches remain unrestricted.
- Action staging alone does not mutate simulation state; committed payment resolves through `PLAY_ACTION`.
- The static UI contains targetable character/world images, clickable fallback controls and drag/drop targets.
- Full seeded replay exports and verifies including Operation commands; original content stays immutable.
- Compile/Node tests pass, static Pages assets load via relative URLs. Browser pixel-level testing is desirable but must be reported honestly if unavailable in a given runtime.

## 6. Deliberate exclusions

The lab does not implement Godot's wound model, general die placement/banking, split/gather, action pipeline FSM, animations/VFX, spatial battlefield movement, progression/equipment, large party management, or campaign navigation.
