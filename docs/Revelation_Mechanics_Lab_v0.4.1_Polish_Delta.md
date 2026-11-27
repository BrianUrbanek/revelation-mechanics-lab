# Revelation Mechanics Lab v0.4.1 — Interaction-layout polish

Status: layout-only release; no rules changes.

- Group the host and two targetable enemies toward the center of their shared battlefield, maintaining the existing right-hand world-card rail and CSS mirrored enemy poses.
- After choosing an Approach, display its name and guaranteed Aspect contributions next to the turn controls without returning its Operation to the seven-card hand.
- When no Action is prepared, reduce the payment dock to a concise line; keep the full payment panel and staged dice controls when an Action is selected.
- Increase die numeric contrast while preserving the original die artwork and pointer-driven drag/drop.
- Simplify pre-roll Tactics to text-first summary strips; retain full ornate faces when they become Actions.
- On short desktop viewports reduce site chrome, battlefield/world rail height and excess margins to approach a full 100% zoom/1080p turn without page scrolling.
- Responsive narrow viewport rules continue to use a stacked world rail and horizontally scrollable cards.

Validation: existing engine and UI tests plus assertions for Approach indicator and idle/active payment dock. No change to the pure simulation, data model, or replay contract.
