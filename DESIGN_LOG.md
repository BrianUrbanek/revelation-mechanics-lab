# Mechanics Lab — implementation and experiment log

## 2026-11-26 — v0.1 first playable

**Scope:** Stages 0–2 of the technical design specification, plus an initial Stage 3 authoring surface. This is an intentionally experimental policy set.

### Decided and implemented

- Two double-face card families: Approach/Action and Tactic/Action.
- One freely repeatable Approach selection per turn; chosen Approach's Action is locked.
- Tactics evaluate the same known pre-roll snapshot, with no reliance on other Tactics' dice or upcoming rolls.
- Five colored dice channels plus Basic. d10 success math: 1–6 zero, 7–9 one, 10 two.
- Selected Approach and identity guarantee some Aspects, while roll-conditioned identity listeners grant others.
- Spent successes remain eligible for Aspects; rerolls replace original dice and recalculate contribution.
- Discarded cards return through a full-turn Refresh (working policy).
- Enemy actions, authored Clue loss from aggression, and a timed Environment/Scenario card.
- Every command is transactional and deterministically replayable with source definitions pinned.

### Explicit experimental simplifications

- Combat is HP/defense rather than Godot's wound/breach model.
- The first player identity has one free reroll per turn purely to exercise transformation and source reasoning.
- The initial hand has eight equipped cards, with four bespoke Approaches. No card draw or reward schedule yet.
- The eight Aspect names are placeholders; no claim they are the final shared grammar.
- Innate tier effects are once-per-turn explicit activations, not automatically triggered.
- The world has two enemies and two static world cards; multi-deck draw and spatial movement are deferred.
- The UI is a minimal dependency-free TypeScript DOM application rather than React, preserving the planned engine/UI boundary.

### Evidence

- Automated TypeScript build passes.
- Node built-in rule, integration, replay and simulated UI event tests pass (14/14).
- Static HTTP server responds with compiled HTML, CSS and module files.
- Chrome headless is nonfunctional in this execution environment even on about:blank; **no live pixel-level browser visual verification is claimed**.

### Next experiments

1. Observe whether the initial Approach decision changes actions played, not merely dice count.
2. Add a second native engine that uses the same shared cards differently.
3. Test printed Action Aspect contributions vs. dice/listener-only contributions behind an explicit ruleset toggle.
4. Replace trivial recipes with parameterized multi-step authoring patterns only when playtest demonstrates demand.
5. Add conditional conversions (e.g., Clues into Civilian protection) *after* basic tension is validated.

## 2026-11-26 — v0.2 tabletop interface and Approach/Operation model

- **User correction:** Approach reverse faces are usually **Operations**, not Actions. New default families are Approach/Operation and Tactic/Action. Optional Approach/Action exceptions remain authorable/migratable.
- Four new starter Operations exercise die rerolls and recolor-rerolls; no universal free reroll. Usage limited and validated against available pool dice, filters, and selected Approach.
- Approach selection in the UI immediately assembles, evaluates Tactics, and rolls. The pure command engine still exposes the three separate deterministic commands.
- Cards, individual dice, host/enemy portraits and world cards now appear as a static Revelation-style tabletop. The host and enemies use original provisional SVG assets.
- Pointer drag/drop uses transient UI staging for Action payments; only an accepted `PLAY_ACTION` spends dice. Operations use a unified `USE_OPERATION` command from either drag/drop or fallback selection.
- Native thresholds, Tactic provenance, dice lineage, Aspect sources and events remain accessible through the collapsed inspector.
- Versioned workspace v2 and replay v2; v0.1 saved workspaces migrate without discarding their author-created Approach/Action cards; old replays are correctly rejected as incompatible.
- **Known limitation:** Chromium headless hangs in the current container; do not claim pixel-level visual verification. Static server / module access, TypeScript compile, Node engine tests and simulated UI integration tests are verified independently.
