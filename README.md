# Revelation Mechanics Lab — First Playable Slice (v0.1)

Local-first, dependency-free browser experiment based on the two design specs in `docs/` (GDD and TDD). Built in TypeScript with static HTML/CSS. **This is an experimental design laboratory, not a port of the Godot engine or canonical Revelation rules.**

## Run

Requires Node 20+ and TypeScript (`tsc`) in your environment. The project includes a `devDependency` declaration for TypeScript if you need to `npm install` (no other external libraries are needed).

```bash
npm install
npm run build
npm run serve
```

Open **http://localhost:4173** in a browser. On machines with a global TypeScript installation, `npm run build` works without installing dependencies.

**Do not double-click `index.html`**: browsers restrict ES module imports over `file://`. Use a static server. For Windows, use `py -m http.server 4173` after `npm run build`, or `npx http-server .`.

Tests: `npm test` runs the Node built-in test suite after TypeScript compilation.

## What to do

1. Select an Approach card in the upper-left grid.
2. Resolve Tactics. Read both successes and failures in the Tactic Inspector.
3. Roll the assembled dice. Failed colored dice can still contribute Aspects.
4. Choose an Action card, select an enemy or world target, then select dice or **Auto-select** and resolve.
5. Watch evidence diminish from attacks; use investigative actions to bank clues instead. World timers and enemy damage progress at **End Turn**.
6. Activate native Aspect abilities when thresholds are satisfied; use the one free reroll to experiment with Aspect variance.
7. **Verify replay**, export a full replay snapshot, and import the JSON later to reproduce it exactly.
8. Go to **Card authoring** to clone cards, edit both faces, experiment with small recipes, equip up to 8 cards, validate, save, and restart.

## Architecture

- `src/domain/` — schema and state definitions.
- `src/engine/reducer.ts` — only mutation boundary; phase gates and atomic command transactions.
- `src/engine/rules/` — independent dice/Aspects/conditions/effects logic.
- `src/content/starter.ts` — complete experimental encounter and starting card catalog, kept out of core rules.
- `src/authoring/validate.ts` — versioned validation and reference checks.
- `src/diagnostics/replay.ts` — stable snapshots, command logs and reproducible replays.
- `src/app/session.ts` — workspace and session management; localStorage; import/export.
- `src/ui/` — pure projections for workbench and authoring UI; `main.ts` dispatches commands, never mutates the game world.

The UI is intentionally simple and does not use React. This is a permitted deviation from the TDD's **provisional** technology recommendation and keeps the prototype self-contained, with no runtime packages or external API calls. A future UI framework migration requires no engine changes.

## Deliberately not implemented

- Godot wound/breach math (this slice uses explicitly labeled HP/defense simplification).
- Full campaign/meta, multi-character missions, map traversal, world-deck shuffling, saved game migrations, asset pipeline.
- Rich effects/predicate DSL, automated balance optimization, action-printed Aspect contributions, bulk card templating.
- Full dice zone interactions: on-card placement/storing/splitting/gathering are typed future capabilities, while Pool/Spent/Removed and one reroll are playable now.
- Online backend/cloud sync. The site can be **statically hosted via GitHub Pages**; workspaces remain local to each browser origin or in exported JSON bundles. See [GITHUB_PAGES.md](GITHUB_PAGES.md).

## Rules caveats / known V0 decisions

- Unselected Approach cards retain their Action faces; selecting an Approach never discards it. Playing its Action face in a different turn **does** discard it under the provisional lifecycle policy.
- `Refresh` recovers discarded cards and gives up the turn. It is illegal after an Action is played in that turn.
- One free reroll per turn exists solely to exercise transformative dice semantics and is not intended as a character's canonical innate ability.
- Directly repeating an Approach selection incurs no cooldown.
- Eight provisional Aspects are data catalog entries; dice have five colored channels plus Basic.
- Native Aspects are derived per turn. Rerolled dice replace their original die contributions; ordinary spending preserves them.
- A Tactic may only read already-known Approach and encounter state; it cannot inspect rolled values or another Tactic's added dice.
- Editing content restarts the experiment; previous exported replays contain their pinned definitions.

## Ideas for the next slice

- More expressive authoring: in-place effect recipe composition, versioned reusable templates, diffing edits.
- Two character identities with distinct thresholds using the **same shared card**.
- Native Aspect grants in growth tracks vs. printed Action elements as a toggleable experiment.
- Named scenario facts/conditions to test clue↔hostage situational conversions.
- Tactic and Aspect diagnostics that attribute each outcome to changed build/encounter context.

## GitHub Pages

This repository includes precompiled `dist/` assets for static publishing. See [GITHUB_PAGES.md](GITHUB_PAGES.md) for initial setup and the source + build update workflow.
