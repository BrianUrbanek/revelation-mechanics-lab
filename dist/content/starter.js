const grants = (...a) => a.map(([aspectId, amount]) => ({ aspectId, amount }));
const approach = (id, name, dice, aspects, operation) => ({
    id, name, kind: 'approach_operation', provenance: 'bespoke', approach: { dice, aspectGrants: aspects }, operation
});
const slots = (...data) => data.map(([color, accepts]) => ({ color, accepts }));
const tactic = (id, name, condition, addDice, action, doubling) => ({
    id, name, kind: 'tactic_action', provenance: 'shared', tactic: { condition, addDice, ...(doubling ? { doubling } : {}) }, action
});
export const starter = {
    format: 'revelation-mechanics-lab', schemaVersion: 4, ruleset: 'tabletop-v0.6',
    aspects: [
        { id: 'wrath', name: 'Wrath', note: 'Escalation, decisive violence, breaking through resistance. NOT a red die.' },
        { id: 'insight', name: 'Insight', note: 'Revelation, interpretation, opportunity in knowledge.' },
        { id: 'aegis', name: 'Aegis', note: 'Preservation, protection, holding the line.' },
        { id: 'weave', name: 'Weave', note: 'Transformation, manipulation of relationships and circumstances.' },
        { id: 'oath', name: 'Oath', note: 'Commitment, persistence, the price of promises.' },
        { id: 'spark', name: 'Spark', note: 'Ignition, sudden opportunity, beginnings.' },
        { id: 'dread', name: 'Dread', note: 'Fear, foreboding, unsettling authority and suppression.' },
        { id: 'echo', name: 'Echo', note: 'Timing, memory, recurrence and prophecy.' }
    ],
    identity: { id: 'mara-lab', name: 'Mara · Morrigan (experimental)', description: 'Spirit powers respond ONLY to the selected Approach plus paid Actions; no die-generated Aspects.',
        innateTiers: [
            { id: 'raven-warning', name: "Raven's Warning", threshold: { wrath: 1 }, description: 'Free: gain 2 defense.', effects: [{ op: 'grant_defense', amount: 2 }] },
            { id: 'raven-judgment', name: "Morrigan's Claim", threshold: { wrath: 2, dread: 1 }, description: 'Free: deal 3 damage to every enemy in a selected enemy’s range band.', effects: [{ op: 'damage_range_band', amount: 3 }] },
            { id: 'raven-prophecy', name: "Raven's Prophecy", threshold: { insight: 1, echo: 1 }, description: 'Free: secure 2 available clues.', effects: [{ op: 'collect_clues', worldId: 'evidence', amount: 2 }] }
        ]
    },
    encounter: { id: 'warehouse', name: 'The Silent Warehouse', description: 'Doubled 10s and 9s, chained failures and flexible payments. Move the Hound near the Cultist to sweep both.',
        playerHp: 16,
        enemies: [
            { id: 'cultist', name: 'Cultist', hp: 7, intentDamage: 2, tags: ['human', 'ritualist'], rangeBand: 'near' },
            { id: 'hound', name: 'Ash Hound', hp: 7, intentDamage: 2, tags: ['beast'], rangeBand: 'middle' }
        ],
        worldCards: [
            { id: 'evidence', name: 'Fragile Testimony', owner: 'environment', description: 'Starts with 4 clues. Every aggressive Action that actually executes destroys one.', counters: { clues: 4 }, timer: null, onAttack: { counter: 'clues', delta: -1 } },
            { id: 'ritual', name: 'Cracking Seal', owner: 'scenario', description: 'The seal fractures on turn 3. Delay it, or suffer a surge.', counters: { stability: 2 }, timer: 3, onExpire: [{ op: 'damage_player', amount: 4 }] }
        ]
    },
    cards: [
        approach('aggressive', 'Aggressive', { red: 5, basic: 2 }, grants(['wrath', 1]), { kind: 'reroll', description: 'Blood Rush · Reroll a failed Red die.', usesPerTurn: 1, accepts: { colors: ['red'], outcomes: 'failure' } }),
        approach('cautious', 'Cautious', { blue: 3, yellow: 2, basic: 3 }, grants(['insight', 1]), { kind: 'reroll', description: 'Reassess · Reroll any one die.', usesPerTurn: 1 }),
        approach('guarded', 'Guarded', { green: 3, brown: 2, basic: 2 }, grants(['aegis', 1]), { kind: 'bank', description: 'Hold Fast · Bank any die or linked group intact for next turn.', usesPerTurn: 1 }),
        approach('methodical', 'Methodical', { brown: 2, red: 2, blue: 2, basic: 1 }, grants(['weave', 1]), { kind: 'recolor_reroll', description: 'Transmute · Turn any die Yellow and reroll.', usesPerTurn: 1, toColor: 'yellow' }),
        tactic('momentum', 'Concentrated Fire', { kind: 'enemy_count_at_least', count: 2 }, { red: 1 }, {
            description: 'R2: deal 5 damage to a target; Wrath 2 + Dread 1 sweeps the range band. Tactic doubles rolled 9s.',
            cost: { slots: slots(['red', 'success'], ['red', 'success']) }, aspectGrants: grants(['wrath', 1]), target: 'enemy', tags: ['attack'],
            effects: [{ op: 'damage_enemy', amount: 5 }], bonus: { threshold: { wrath: 2, dread: 1 }, description: 'Morrigan claims the whole range band', mode: 'replace', effects: [{ op: 'damage_range_band', amount: 5 }] }, lifecycle: 'discard_on_use'
        }, { when: 'exact', value: 9 }),
        tactic('pattern', 'Grim Forecast', { kind: 'approach_grants_aspect', aspectId: 'insight', amount: 1 }, { blue: 1 }, {
            description: 'Any 1: suppress a target. Commit for Dread 1 and Echo 1, even if you skip its effect.',
            cost: { slots: slots(['any', 'success']) }, aspectGrants: grants(['dread', 1], ['echo', 1]), target: 'enemy', tags: ['control'],
            effects: [{ op: 'apply_status', status: 'suppressed', target: 'enemy' }], lifecycle: 'discard_on_use'
        }),
        tactic('cover', "Raven's Advance", { kind: 'world_card_present', worldId: 'evidence' }, { green: 1 }, {
            description: 'OPEN Any: move one enemy into Near. Even a failed die can pay, if its linked group fits.',
            cost: { slots: slots(['any', 'any']) }, aspectGrants: grants(['wrath', 1]), target: 'enemy', tags: ['position'],
            effects: [{ op: 'move_enemy_band', to: 'near' }], lifecycle: 'discard_on_use'
        }),
        tactic('intercept', 'Desperate Invocation', { kind: 'enemy_count_at_least', count: 1 }, { brown: 1 }, {
            description: 'Two FLEX slots: each takes one successful die OR two failed dice. Tactic doubles all failed dice.',
            cost: { slots: slots(['any', 'flexible'], ['any', 'flexible']) }, aspectGrants: grants(['weave', 1], ['dread', 1]), target: 'enemy', tags: ['attack'],
            effects: [{ op: 'damage_enemy', amount: 4 }], bonus: { threshold: { weave: 1, dread: 1 }, description: 'The invocation surges', mode: 'append', effects: [{ op: 'damage_enemy', amount: 4 }] }, lifecycle: 'discard_on_use'
        }, { when: 'failure' }),
        tactic('maneuver', 'Seal the Breach', { kind: 'approach_grants_aspect', aspectId: 'aegis', amount: 1 }, { basic: 1 }, {
            description: 'Any 1: delay the Cracking Seal by two turns.',
            cost: { slots: slots(['any', 'success']) }, aspectGrants: grants(['aegis', 1], ['oath', 1]), target: 'world', tags: ['ritual'],
            effects: [{ op: 'delay_world_card', worldId: 'ritual', amount: 2 }], lifecycle: 'discard_on_use'
        }),
        tactic('reckoning', 'Seize the Evidence', { kind: 'world_counter_at_least', worldId: 'evidence', counter: 'clues', amount: 2 }, { yellow: 1 }, {
            description: 'Blue 1: secure three clues, with Insight to power investigation-themed Spirit combinations.',
            cost: { slots: slots(['blue', 'success']) }, aspectGrants: grants(['insight', 1]), target: 'world', tags: ['investigation'],
            effects: [{ op: 'collect_clues', worldId: 'evidence', amount: 3 }], lifecycle: 'discard_on_use'
        })
    ],
    loadout: ['aggressive', 'cautious', 'guarded', 'methodical', 'momentum', 'pattern', 'cover', 'intercept']
};
