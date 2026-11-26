# Revelation Mechanics Lab — Game Design Specification

**Version:** 0.1 (working design baseline)  
**Date:** 2026-11-26  
**Status:** Proposed / subject to playtest and owner review  
**Companion:** `Revelation_Mechanics_Lab_TDD_v0.1.md`  
**Scope:** A browser-based rules and card-design laboratory for *Revelation*, not the canonical Godot runtime.

## 0. Document conventions and authority

- **DECIDED:** Expressly established in design conversation or inherited from an identified Revelation canonical document.
- **PROVISIONAL:** A useful starting assumption for the Mechanics Lab; not a committed Revelation rule.
- **OPEN:** Deliberately unresolved and subject to experimentation.
- **DEFERRED:** Relevant later, but outside the first playable vertical slice.

This document specifies the intended *experimental game experience*. The companion Technical Design Document (TDD) specifies implementation architecture. Neither document silently supersedes the existing Godot repository's canonical documentation. A divergence is a named experiment until deliberately adopted into the game.

### Source alignment

Current GitHub reference: `BrianUrbanek/Revelation`, default branch, reviewed 2026-11-26. Relevant reference documents:

- `documentation/intent_and_vision.md` — small numbers of high-impact decisions; composition/interpretation; PvE roster play; color/Aspect layering.
- `documentation/dice_system_canonical_spec.md` — d10, successes, dice zones, non-transformative vs. transformative operations, Aspect eligibility.
- `documentation/card_schema_v2.md` — cards/effects/thresholds, independent lifecycle, authoring references.
- `documentation/combat_and_world_mechanics.md` — wound/damage and world-card lifecycles.
- `documentation/operation_runtime_spec.md` — tray-resident operations and reroll.
- `documentation/scenario_combat_runtime_reference.md` — Godot combat orchestration boundaries and replay.
- `documentation/campaign_flow_architecture.md` — campaign → roster → build → scenario → encounter → combat separation.

## 1. Product thesis

**The Mechanics Lab exists to make it inexpensive to discover whether Revelation's interconnected card, dice, Aspect, and encounter systems generate compelling tactical decisions.** It should enable an experienced systems designer to author or change an idea, immediately play it, inspect why it worked, compare alternatives, and discard it without wrestling with production presentation or the current Card/Effect Builder workflow.

This is **not** an attempt to finish or replace Revelation in a browser. It is a long-lived *experimental workspace* for evolving rules and producing validated design knowledge, even when particular rules are later rejected.

### Player-facing fantasy

Choose **how** to tackle this turn, accept a biased-but-uncertain set of resources, and find the best actions to take within a world containing multiple competing values and looming consequences. Character identity should arise from how native abilities combine with acquired shared cards, situational opportunities, and manipulated uncertainty.

### Design pillars — DECIDED

1. **Low-cardinality, high-semantic turns.** Few meaningful actions, each with consequences on more than one axis.
2. **Choose intent before rolling.** Approach selection is a commitment, not an after-the-fact optimization of known dice results.
3. **Two kinds of value per die.** Economic successes and Aspect signals are distinct, and can disagree.
4. **Multiple reasons to select a card.** An action's utility, its Tactic contribution, and its relationship to Aspect thresholds can pull in different directions.
5. **Universal stakes, asymmetric exploitation.** Everyone cares about the world; different builds excel at different ways of influencing it.
6. **Situational conversion, not fungibility.** Changing Clues into hostage rescue, for example, must depend on meaningful circumstances and trade-offs; resources must retain their identities.
7. **Specialists without monopoly.** Every important system should eventually support at least two meaningfully distinct exceptional specialists, with different circumstances of superiority.
8. **Cheap iteration.** Disposable cards and rules hypotheses are first-class, with strong diagnostics and minimal authoring ceremony.

### Success questions

- Does selecting an Approach alter the player's subsequent action decisions, rather than merely changing expected success count?
- Do conditional Tactics reward anticipation of the encounter without making the strongest tactic package obvious in all contexts?
- Do low and high native Aspect thresholds create the Spirit Island-like tension between engine reinforcement and broadening the repertoire?
- Are failed dice sometimes worth preserving for Aspect value, and successful dice sometimes tempting to transform?
- Does the encounter make two mechanically simple cards meaningfully different across situations?
- Can two characters be exceptional in the same domain for different reasons?
- Can designers create, modify, compare, and replay experiments rapidly enough to favor exploration over premature implementation?

## 2. Core card vocabulary

### 2.1 Approach / Action cards — DECIDED

- Each of the five starting player characters is envisioned with roughly **3–4 mostly bespoke Approach choices**. The exact number is not final.
- Every Approach card has two faces:
  - **Approach face**: a selectable turn-opening stance/plan with a specified count and mix of dice, plus explicit guaranteed Aspect contributions.
  - **Action face**: an action usable when that card is *not* the chosen Approach.
- Choose **exactly one available Approach** at the start of the turn.
- The chosen card supplies the Approach and **cannot be used as an Action that turn**.
- All other available Approach cards become Actions for that turn.
- Approaches are **freely repeatable by choice**: selecting one imposes no automatic cooldown or rotation requirement. Other lifecycle restrictions, such as previously having played its Action face, remain an open/experimental detail.

### 2.2 Tactic / Action cards — DECIDED

- Additional cards, including much of the shared pool, have two faces:
  - **Tactic face**: a *conditional addition to the pre-roll dice pool*.
  - **Action face**: an action that can be paid for and performed after rolling.
- Available Tactics are evaluated once, **after choosing the Approach and before rolling**.
- They may inspect only facts already known at that moment: chosen Approach properties and guaranteed contributions, extant enemies/objects/world cards, stable pre-roll scene facts, etc.
- They cannot inspect die results, rely on action choices not yet made, or trigger from other Tactics' dice additions. No cascading or ordering dependencies among Tactics.
- Multiple eligible Tactics can contribute dice. How many are present is constrained by hand/build limits and the opportunity cost of their Action faces.
- **Design pressure:** an easy-to-trigger, broadly useful Tactic normally pays for that reliability with a less powerful or narrower Action; exceptional Actions may have more conditional Tactics. This is a heuristic, not a compulsory formula.

**Example — invented, not canon:**

| Tactic condition | Pre-roll effect |
|---|---|
| Two or more enemies currently present | Add one Red die |
| Selected Approach explicitly grants a named Aspect | Add one Basic die |
| A threatened civilian is present | Add one Green die |

Tactics only add dice in the first experimental ruleset. Additional Tactic output families are **OPEN**, not silently assumed.

### 2.3 Identity / innate powers — DECIDED direction

- Host/Spirit identity provides a character's native engine and tiered threshold abilities.
- Lower native tiers should be attainable largely from the native kit's dependable contributions.
- High tiers should generally require deliberate expansion via shared cards, complementary Aspects, dice engineering, or fortunate circumstances.
- Higher tiers may change effects qualitatively, not just numerically.
- Characters can pursue reliable thresholds, flexible toolkits, or sporadic exceptional peaks.

### 2.4 The shared pool — DECIDED direction

- A substantial shared card pool must make important mechanics accessible to non-specialists.
- A shared card may be attractive for its action, its Tactic, or the elemental/Aspect opportunities arising from its dice contributions and effects.
- The same shared card may be good for different reasons in different character builds.
- Card choice should invite tension between shoring up weaknesses and reinforcing native powers.

### 2.5 Card availability and cadence — PROVISIONAL

The Godot prototype already has hand/discard and a full-turn `Refresh` mechanic. As the Lab's **initial working experiment**, use these mechanics rather than silently inventing a permanent engine:

- Cards played as Actions enter discard unless a card explicitly says otherwise.
- An Approach selected for resource generation is *not* automatically discarded just for being selected.
- A discarded card cannot furnish a Tactic, Action, or Approach until recovered.
- `Refresh` recovers discarded actions, costs the current turn, and is only legal before an Action has been played that turn.
- Cards not used remain available.

**OPEN:** whether a played Approach-card Action should temporarily remove that Approach from selection next turn, and whether auto-refill is a better test baseline. This is deliberately configurable in the Lab. "Approaches freely repeatable" means *no penalty merely for selecting the Approach*, not necessarily that all card faces ignore discard.

**PROVISIONAL initial active loadout:** four Approach/Action cards plus four Tactic/Action cards, all immediately visible. Hand size and approach count must be adjustable data, not hard-coded balance law. A separate draw/shuffle mechanic is **DEFERRED**.

## 3. Turn and resource economy

### 3.1 Standard turn sequence — DECIDED

1. **Prepare / inspect:** See current enemies, civilians, clue sources, infrastructure, enemy/world cards, available cards, and deterministic known state.
2. **Choose one Approach:** Commit to its dice mix and guaranteed Aspect contributions.
3. **Evaluate Tactics:** All available Tactics read one immutable pre-roll snapshot; record triggered/failed and why.
4. **Assemble dice pool:** Sum Approach dice, eligible Tactic additions, and explicit pre-roll grants from identities/world state.
5. **Roll dice:** Generate the initial stochastic resources; compute Aspect contributions and visible thresholds.
6. **Reveal Action faces:** Unselected Approach cards and Tactic/Action cards expose their Action faces. The selected Approach is unavailable as an Action.
7. **Take actions:** Spend dice, use allowed operations, play legal actions, interact with entities/world cards, and resolve effects. Recompute derived state when relevant.
8. **End turn:** Clear ephemeral contributions and dice according to canonical identity rules; resolve enemy/world consequences and transition to the next planning state.

Tactics are **not** reevaluated after rolling or after an enemy spawns later in the turn.

### 3.2 Dice — existing Revelation contract to preserve

- d10; 7–9 = one success; 10 = two successes when spent; 1–6 = no spendable success absent an override.
- Dice have color tags; baseline channels are **Red, Blue, Green, Brown, Yellow**, plus uncolored/basic dice.
- Canonical zones: **Pool, On Card, Spent, Stored, Removed**.
- `place_die`, `spend_success_die`, `store_die` do not replace die identity by themselves.
- `reroll_die`, `split_die_set`, `gather_die_set`, `consume_die` are transformative and terminate the source die's original contribution; new eligible dice may contribute.
- A die can retain Aspect relevance after an ordinary spend. Thus a failed colored die may have Aspect value and a spent successful die may still contribute to thresholds.
- Per-turn dice do **not** ordinarily persist between turns. Explicit bank/store/persistence abilities are specialized exceptions.
- Dice are stochastic economic fuel, **not** a hit/miss roll for each performed action.

### 3.3 Aspects — working vocabulary

- **Eight shared Aspect IDs** form a provisional indexing target; their names and exact associations are **OPEN**. Eight is an experiment, not a permanent cap.
- Aspects are distinct from the five dice colors. Colors are mechanical channels; Aspects are symbolic associations drawn from coherent families of gameplay operations.
- Cards can associate with more than one Aspect: e.g., a Clue interaction, a Clue-generation behavior, and a damage behavior may each imply different associations. Exceptions are intentional and meaningful.
- Contributions have identifiable *sources*: permanent identity grants, selected Approach guarantees, eligible dice/listeners, and deliberately authored card/world effects.
- An encounter starts with **no free ambient Aspects**. Totals normally reset per turn. A persistent source can grant the same contribution again each turn without making the *total* itself permanent.
- Growth/identity options may unlock **always-on contributions**, analogous to persistent elemental grants on Spirit Island growth tracks.
- Selected Approaches grant some predictable contributions; dice/listeners provide turn-to-turn variation. Future playtests decide whether Action cards should additionally print direct Aspect grants.
- Aspect thresholds are **checks, not costs**. A source can contribute to multiple appropriate thresholds; no Aspect consumption is implied by meeting one.
- Self-counting when a card grants an Aspect earlier in ordered effect resolution is permitted by the current Godot card-schema contract; the Lab must model ordering explicitly if it tests action-time grants.

**DESIGN RULE:** A card's mechanical function should strongly—but not rigidly—suggest its Aspect associations. The purpose is to let players assemble deliberate webs of synergy without reducing the game to a fixed keyword formula.

### 3.4 Threshold reliability — target, not fixed probabilities

| Tier | Intended experience |
|---|---|
| Native / foundational | Reasonably reliable with native kit and appropriate Approach |
| Developed | Requires favorable dice, synergy, manipulation, or investment |
| Exceptional | Requires substantial complementary development and/or a notable favorable state |

No universal target activation percentages are yet committed. Reliability is a *build property*: specialize for consistency, flexibility, or peaks. Test after optimized conditions, not only at starting level.

## 4. Encounter stakes and mechanics surfaces

### 4.1 Four provisional strategic stakes — DECIDED direction

These represent kinds of value with **high, obvious baseline relevance to everybody**. They are not four mandatory win conditions on every mission.

| Stake | Baseline value | Typical pressure | Specialist possibilities |
|---|---|---|---|
| **Enemies** | Stay alive; remove active threats | Immediate damage, intent, escalation | Eliminate, capture, delay, suppress, redirect |
| **Clues** | Inform future missions / expand narrative opportunities | Noise, violence, removal, concealment, elapsed time | Gather, interpret, preserve, invest, convert conditionally |
| **Civilians** | Preserve lives and downstream relationships/outcomes | Injury, panic, capture, corruption, casualties | Protect in place, evacuate, coordinate, recruit |
| **Magical infrastructure** | Preserve the world's supernatural integrity and future stability | Corruption, degradation, destruction, unstable use | Ward, repair, relocate, exploit, transform |

**Clue example:** An Environment/world card enters with three Clues. Authored triggers remove one or more after specific aggression/noise/aggro conditions; the card may also have a catastrophic loss condition. Clues ordinarily inform post-mission investigative opportunities, with conditional character-specific tactical uses. These are *card-defined rules*, not an unconditional global damage-to-clue conversion.

**Design standard:** Specialists have distinct situational superiority. Narrower but genuinely difficult conditions can justify extraordinary conversion efficiency. General-purpose resource fungibility should be resisted.

### 4.2 Mechanical surfaces and supporting tools — DECIDED direction

The world stakes must not be confused with general mechanical objects:

- **Dice:** variance, resource spending, colored signals, manipulation.
- **Aspects:** derived/guaranteed symbolic contributions that enable thresholds; source-driven rather than free global currency.
- **Cards:** first-class, potentially persistent interaction surfaces carrying arbitrary authored encounter rules.
- **Actors/entities:** enemies, allies, summons, civilians and other targetable agents/objects.
- **Environment/world cards:** persistent conditions, hazards, surprises, and **unplanned opportunities**—often a challenge and a reward in the same card.
- **Enemy cards:** intents, active actions, telegraphs, and manipulable deck/state operations, not just HP bars.
- **Cover/space:** exposure, stealth, positioning, protection, access, not automatically a fifth strategic stake.
- **Summons:** additional agents/assets that may operate across several stakes.
- **Timers/clocks:** cross-cutting processes, not a fifth objective category.

The earlier proposal to add **Territory** as a fifth strategic stake is **not adopted**. Battlefield influence may emerge through cards, positioning, and Aspects without inventing a new mandatory stakes category. The five base characters do not imply five stakes.

### 4.3 Character identity — DECIDED philosophy; assignments OPEN

Five base character concepts: **Mara, Elena, Daniel, Adrian, Izzy**. Their bespoke Approaches, native thresholds and contextual specialties are to be designed separately; no one-to-one ownership of domains is assumed.

Examples to preserve as design tests, **not locked abilities**:

- **Daniel:** receives free but externally assigned case-file objectives tied to specific map elements.
- **Elena:** generates/spends Clues to select and attach investigative objectives flexibly, paying for that agency.
- Other characters can acquire shared Clue tools, and potentially outperform specialists in narrow, meaningful circumstances.
- A Clue specialist might spend Clues to rescue a hostage **only** where the scenario supplies an appropriate affordance, rather than at a universal exchange rate.
- At least two eventual specialists for every major stake or mechanics domain should excel by meaningfully different processes (analogous to Sharp Fangs vs. Many Minds interacting differently with Beasts).

## 5. The first playable experiment

### 5.1 Minimum meaningful content (PROVISIONAL)

Build **one character**, **four Approach/Action cards**, **four to six Tactic/Action cards**, **one simple innate with 2–3 tiers**, and **one encounter** with two enemies and at least one world card. This first encounter need not demonstrate every stake. Include at least one clue-like or timer-like world-card interaction to test consequences beyond direct damage.

Recommended starter actions exercise different verbs: direct damage, delay/interrupt enemy intent, gain/preserve Clues, defend/mitigate; include one dice operation (reroll) and one threshold-conditioned bonus. Specific names, colors, ratios, damage amounts and rewards are placeholder balance data.

### 5.2 Example micro-encounter (PROVISIONAL)

- Two hostile actors; one has a telegraphed attack card that resolves after the player ends a turn.
- A fragile investigation world card begins with a small number of Clues and loses them when defined aggression/noise triggers occur.
- The player's currently equipped cards offer at least two credible routes: combat-first and evidence-preserving intervention.
- A timed environment/world event changes the relative value of at least one action midway through the encounter.
- Distinct Approaches bias expected successes, colors, and native thresholds. At least two Tactics respond to distinct pre-roll circumstances.

**Not required for first vertical slice:** a full campaign consequence implementation, spatial navigation, finished AI, multi-character simultaneous control, arbitrary user-programmable rules, production art, all eight Aspects being fully meaningful, or all four stakes in one scene.

## 6. Progression, balance, and analytics

### 6.1 Progression vectors

- **Approach growth:** new or improved dice mixes; guaranteed Aspect contributions; trade-offs in action availability. Whether an Approach itself changes with levels is OPEN.
- **Tactic growth:** better dice counts, conditional efficiencies, greater hand/build options.
- **Action breadth:** shared cards open additional domains and encounter verbs.
- **Native engine development:** new or higher threshold payoffs and persistent sources of guaranteed Aspects.
- **Dice manipulation:** improve probabilities, preserve lucky values, trade expected value for higher ceiling, or reinterpret color signals.
- **Specialist conversions:** conditionally move value between stakes, preserving real context constraints.

### 6.2 Balance heuristics

1. Evaluate **Tactic reliability against Action value** within a finite hand/build, not in isolation.
2. Evaluate narrow conditions under *optimized build play*, including how easily they can be manufactured.
3. Preserve strong native specialists without allowing one character permanent supremacy over a domain.
4. Avoid pure upgrades unless explicitly appropriate to progression; an older simple card can retain advantages in reliability, cost, timing or Aspect fit.
5. Different approaches should lead to genuinely different play patterns, not simply one maximal expected-success option.
6. Context must matter: encounter state should frequently overturn static card rankings.

### 6.3 Instrumentation questions

For every turn log the chosen Approach, available alternatives, triggered Tactics and failed conditions, input dice counts, roll values, spendable successes, guaranteed vs dice-derived Aspects, attained innate tiers, actions played, unspent successes, and stakes changed. Collect at least:

- Tactic trigger frequency and marginal additional successes.
- Approach selection distribution by encounter condition / build.
- Distribution of unspent and oversupplied successes.
- Threshold activation rates and sources of contribution.
- Share of turns where the highest-tier threshold is attainable only via manipulation.
- Action opportunity costs: cards selected as Approach rather than used as Action; cards retained for reliable Tactics rather than strong Actions.
- Outcome trade-offs: enemies defeated versus Clues preserved, civilians saved, and infrastructure protected as these enter testing.

Numerical efficiency cannot substitute for qualitative playtest questions such as **"Was there a meaningful alternative?"**, **"Why did this card matter here?"**, and **"What changed your mind about the best Approach?"**

## 7. UX principles for the Lab

- **All legal actions and reasons for illegality visible.** Never require guessing a hidden condition.
- **Approach selection is an explicit moment.** Show cards' Approach faces and their effect on a projected pool before commitment.
- **Tactic evaluation is inspectable.** Show each condition, its evaluated state, and whether it added dice; do not imply that the resulting roll itself affected Tactic evaluation.
- **After choosing, flip the right cards.** Selected Approach locks; other Approaches become Actions; Tactic cards become Actions.
- **Every die has provenance.** Show source card/Tactic, color, value, success contribution, zone, Aspect interpretation and transformation history.
- **Every Aspect has provenance.** Clearly separate guaranteed and stochastic sources and show thresholds reached/short by amount.
- **World cards remain inspectable.** Timers, contents, triggers, and pending outcomes should be visible when revealed.
- **Authoring must be fast.** Start with sensible data-driven forms, cloning, small recipes, and raw structured editing as a fallback. Do not require a giant graph editor for the first experiment.
- **Save experiments.** Keep seed, current state, definitions, and command history portable for future comparison.

## 8. What success looks like / what would falsify the thesis

The first milestone passes if a person can alter a card, immediately run a complete turn, explain the dice/Aspect/Tactic causes, resolve an action against a changed world state, and replay the identical seed. It is *design-successful* only if several Approaches and cards produce credible situational alternatives.

Red flags:

- One Approach wins across most distinct situations despite comparable progression investment.
- Tactics are solved entirely by easy condition stacking and their Action faces almost never matter.
- Aspect thresholds are either automatic without investment or inaccessible enough that the player stops planning for them.
- Failure dice are universally worthless or die color never affects choices.
- Most encounter effects are just differently colored ways to reduce HP.
- Conversions erase the characteristic pressures of the source and target stakes.

## 9. Decisions register

| Topic | Status | Working answer / explicit question |
|---|---|---|
| Four stakes: Enemies, Clues, Civilians, Infrastructure | DECIDED direction | Universal baseline stakes, not always four victory requirements |
| Fifth primary stake | OPEN | Not required by five characters; Territory is not automatically added |
| Double-face Approach/Action | DECIDED | One chosen; unavailable as Action; others flip to Actions |
| Double-face Tactic/Action | DECIDED | Conditional pre-roll die additions; Action after roll |
| Tactic information and order | DECIDED | Only pre-roll known facts; simultaneous snapshot; no cascades |
| Freely repeatable Approaches | DECIDED | No cooldown imposed just for choosing one |
| Hand/build limit | DECIDED direction | Finite; exact number provisional |
| Tactic → Action quality trade-off | DECIDED heuristic | Broad/easy Tactic tends to weaker Action, not hard equivalence law |
| Dice roll and success behavior | INHERITED | d10, 7+ success, 10 worth two; no per-action to-hit |
| Five dice colors | INHERITED | Red, Blue, Green, Brown, Yellow + basic |
| Eight Aspects | PROVISIONAL | Shared symbolic grammar; names/associations still open |
| Native Aspect grants | DECIDED direction | Some always-on growth grants; reset turn totals, persistent sources regrant |
| Dice Aspects | DECIDED direction | Stochastic listeners; preserved by non-transformative spends |
| Action-printed Aspect grants | OPEN | Possible, not assumed for first test |
| Card discard and Refresh | PROVISIONAL | Use Godot-style explicit recovery to start; compare alternatives |
| Approach face of a discarded card | OPEN | Working default unavailable until recovered |
| Content progression / acquisition timing | DEFERRED | Core evaluation needs initial loadout, not a full reward economy |
| Character-specific assignments | OPEN | Five named characters; archetype details not yet locked |
| Environment opportunities | DECIDED direction | Emerge through persistent/unplanned world cards |
| Multi-owner world-card cadence | DEFERRED | Minimal authored turn-end behavior in V0 |
| Multiplayer, full campaign, navigation map | DEFERRED | Not Lab V0 responsibilities |

## 10. Iteration protocol

1. Write the rule hypothesis and the specific trade-off it should create.
2. Author the smallest card/encounter variation that could falsify it.
3. Play manually, record interpretation and surprise, then use batch simulations for numeric context.
4. Compare against a fixed seed and a changed encounter state.
5. Either adopt the mechanic into this document as a new proposed baseline, retain it as a selectable experiment, or delete it.
6. When intentionally porting to Godot, reconcile differences against the relevant canonical game contracts; never silently sync in either direction.

---

**Design north star:** *Every resource and card should present several plausible, situationally competing interpretations. Character identity should determine which interpretations are unusually powerful, without making the rest of the world irrelevant.*
