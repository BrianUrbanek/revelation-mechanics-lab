# Revelation Mechanics Lab — Game Design Delta v0.2

**Status:** Implemented experimental direction, not canonical Godot design. **Base:** `Revelation_Mechanics_Lab_GDD_v0.1.md`. **Date:** 2026-11-26.

## 1. Intent and change rationale

The Lab is meant to be played with the *interaction grammar* of Revelation: discrete dice objects, tray-resident dice Operations, cards that flip functional faces, targetable enemies and world cards. It deliberately omits animation, FSM complexity, VFX, and production-grade combat presentation. The game should feel like a small static tactical tabletop, not a spreadsheet dashboard.

## 2. Default two-face card families

**Approach / Operation (primarily bespoke).** One selected Approach determines this turn's starting colored dice, generic dice, and guaranteed Aspects. That card remains committed; its reverse-side Operation is **unavailable**. All **unselected** Approach cards expose Operations for the rest of the turn. Example Operations are reroll one failed red die, reroll any die, or transform a basic die into a green die and roll the replacement. Exceptions with an Approach / Action pairing remain possible, but they are not the default.

**Tactic / Action (primarily shared).** At Approach selection, all equipped Tactics examine the same immutable pre-roll known-state snapshot. Each adds its conditional dice to the pool. After the dice roll, every available Tactic card exposes its Action, **regardless of whether its Tactic triggered**. Its Action is paid using successful dice, resolves against the encounter, and follows the card's authored lifecycle.

This split yields three strategic axes: **generation** (Approach), **manipulation** (unselected Approaches' Operations), and **expenditure** (Action cards). The more reliably a Tactic triggers, the weaker its Action may need to be; limited hand slots create the opportunity cost. Reliable conditional dice bonuses are also a legitimate **RPG progression/stat-growth vector**.

## 3. Turn contract

1. Choose exactly one Approach; freely repeat the same Approach on subsequent turns.
2. Freeze the encounter and selected Approach's granted Aspects; simultaneously evaluate all available Tactics. Tactics cannot read future rolls or each other's contributions.
3. Assemble and roll the colored/basic d10 pool. Values 1–6 fail, 7–9 provide one success, and 10 provides two successes. A colored die may grant Aspects even on failure.
4. Manipulate dice with unselected Approach Operations. A reroll or recolor-and-reroll removes the source die and generates a fresh die. Source Aspect eligibility follows Revelation's canonical identity/roll rules.
5. Stage payment by dragging dice to an Action, select a target, and resolve. Until resolution, staged dice remain in the simulation's Pool. Spending moves dice to Spent but does **not** destroy their current-turn Aspect contributions.
6. Activate available native thresholds, then End Turn (world card tick and enemy actions), or Refresh under its currently experimental restrictions.

## 4. Physical interaction and visual surface

- **Battlefield:** static images for the host, enemy actors, and two world cards; enemy/world target selection is a click, no movement or spatial gameplay.
- **Hand:** Approach cards visible first; after selection, the chosen card stays committed and unselected cards show Operations. Tactic cards show conditions first and Actions after approach selection.
- **Dice tray:** individual, colored, numbered dice; direct pointer dragging to card drop targets, plus click-to-select fallback.
- **Staged payment:** assigned dice visibly displayed; released or changed Action returns them to the unspent pool before committed resolution.
- **Aspects/native thresholds:** visible during action selection; detailed source attribution remains inspectable.
- **Diagnostics:** collapsed instead of dominating the page; all Tactic, dice, Aspect and event provenance retained.

## 5. Provisional content and questions

Starter content uses four Approaches, four equipped Tactic/Actions, eight provisional Aspects, one character, two enemies, and two world cards. Reroll/recolor-and-reroll are representative Operations; more will follow actual playtesting. The full Godot wound and world-card design is not imported.

Open investigations: ergonomic handling of staged payments; number of Operation uses and conditional filters; whether to add Operation costs and more complex dice transformations; whether the selected Approach should influence more than dice/Aspects; degree of character specificity in native vs shared mechanics; whether Refresh remains worthwhile. None are considered settled by this implementation.
