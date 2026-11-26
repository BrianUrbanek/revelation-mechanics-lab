const grants = (...a) => a.map(([aspectId, amount]) => ({ aspectId, amount }));
const attack = (name, damage, cost) => ({ description: name, cost: { successes: cost }, target: 'enemy', tags: ['attack'], effects: [{ op: 'damage_enemy', amount: damage }], lifecycle: 'discard_on_use' });
const approach = (id, name, dice, aspects, action) => ({ id, name, kind: 'approach_action', provenance: 'bespoke', approach: { dice, aspectGrants: aspects }, action });
const tactic = (id, name, condition, addDice, action) => ({ id, name, kind: 'tactic_action', provenance: 'shared', tactic: { condition, addDice }, action });
export const starter = {
    format: 'revelation-mechanics-lab', schemaVersion: 1, ruleset: 'baseline-v0',
    aspects: [
        { id: 'wrath', name: 'Wrath', note: 'Force, immediacy, conflict' },
        { id: 'insight', name: 'Insight', note: 'Observation, pattern recognition, evidence' },
        { id: 'aegis', name: 'Aegis', note: 'Protection, endurance, resistance' },
        { id: 'weave', name: 'Weave', note: 'Conversion and complex relationships' },
        { id: 'oath', name: 'Oath', note: 'Persistence and maintained commitments' },
        { id: 'spark', name: 'Spark', note: 'Surges, opportunity and momentum' },
        { id: 'dread', name: 'Dread', note: 'Fear and unsettling power' },
        { id: 'echo', name: 'Echo', note: 'Timing, memory, recurrence' }
    ],
    identity: { id: 'mara-lab', name: 'Mara · Experimental Identity', description: 'Illustrative build only. Aspect names, grants and abilities are provisional.',
        nativeGrants: grants(['wrath', 1]),
        diceListeners: {
            red: [{ aspectId: 'wrath', amount: 1, when: 'any' }, { aspectId: 'spark', amount: 1, when: 'success' }],
            blue: [{ aspectId: 'insight', amount: 1, when: 'any' }, { aspectId: 'echo', amount: 1, when: 'even' }],
            green: [{ aspectId: 'aegis', amount: 1, when: 'any' }, { aspectId: 'oath', amount: 1, when: 'success' }],
            brown: [{ aspectId: 'oath', amount: 1, when: 'any' }, { aspectId: 'dread', amount: 1, when: 'ten' }],
            yellow: [{ aspectId: 'weave', amount: 1, when: 'any' }, { aspectId: 'spark', amount: 1, when: 'ten' }]
        },
        innateTiers: [
            { id: 'raven-warning', name: 'Raven’s Warning', threshold: { wrath: 3 }, description: 'Once per turn: gain 1 defense.', effects: [{ op: 'grant_defense', amount: 1 }] },
            { id: 'raven-judgment', name: 'Raven’s Judgment', threshold: { wrath: 4, weave: 1 }, description: 'Once per turn: deal 2 damage to an enemy.', effects: [{ op: 'damage_enemy', amount: 2 }] }
        ]
    },
    encounter: { id: 'warehouse', name: 'The Silent Warehouse', description: 'A cult cell is destroying evidence while a ritual destabilizes. Recover clues or eliminate the threats.', playerHp: 16,
        enemies: [
            { id: 'cultist', name: 'Cultist', hp: 5, intentDamage: 2, tags: ['human', 'ritualist'] },
            { id: 'hound', name: 'Ash Hound', hp: 4, intentDamage: 1, tags: ['beast'] }
        ],
        worldCards: [
            { id: 'evidence', name: 'Fragile Testimony', owner: 'environment', description: 'Starts with 3 clues. Each aggressive player action destroys 1 clue. Investigation can collect what remains.', counters: { clues: 3 }, timer: null, onAttack: { counter: 'clues', delta: -1 } },
            { id: 'ritual', name: 'Cracking Seal', owner: 'scenario', description: 'A dangerous fracture pulses after 3 turns. Delay its resolution to buy time.', counters: { stability: 2 }, timer: 3, onExpire: [{ op: 'damage_player', amount: 4 }] }
        ]
    },
    cards: [
        approach('aggressive', 'Aggressive', { red: 3, basic: 2 }, grants(['wrath', 1]), attack('Suppressing Burst · Deal 2 damage.', 2, 2)),
        approach('cautious', 'Cautious', { blue: 2, yellow: 1, basic: 2 }, grants(['insight', 1]), { description: 'Search the scene. Recover 1 clue from Fragile Testimony.', cost: { successes: 1 }, target: 'world', tags: ['investigation'], effects: [{ op: 'collect_clues', amount: 1, worldId: 'evidence' }], lifecycle: 'discard_on_use' }),
        approach('guarded', 'Guarded', { green: 3, basic: 1 }, grants(['aegis', 1]), { description: 'Prepare. Gain 3 defense.', cost: { successes: 1 }, target: 'self', tags: ['defense'], effects: [{ op: 'grant_defense', amount: 3 }], lifecycle: 'discard_on_use' }),
        approach('methodical', 'Methodical', { brown: 1, red: 1, blue: 1, basic: 2 }, grants(['weave', 1]), { description: 'Disrupt preparations. Delay Cracking Seal by 2 turns.', cost: { successes: 2 }, target: 'world', tags: ['ritual'], effects: [{ op: 'delay_world_card', worldId: 'ritual', amount: 2 }], lifecycle: 'discard_on_use' }),
        tactic('momentum', 'Momentum', { kind: 'enemy_count_at_least', count: 2 }, { red: 1 }, attack('Close Strike · Deal 1 damage.', 1, 1)),
        tactic('pattern', 'Pattern Recognition', { kind: 'approach_grants_aspect', aspectId: 'insight', amount: 1 }, { blue: 1 }, { description: 'Gather testimony. Collect up to 2 clues.', cost: { successes: 2 }, target: 'world', tags: ['investigation'], effects: [{ op: 'collect_clues', amount: 2, worldId: 'evidence' }], lifecycle: 'discard_on_use' }),
        tactic('cover', 'Cover Story', { kind: 'world_card_present', worldId: 'evidence' }, { green: 1 }, { description: 'Take cover. Gain 4 defense.', cost: { successes: 2 }, target: 'self', tags: ['defense'], effects: [{ op: 'grant_defense', amount: 4 }], lifecycle: 'discard_on_use' }),
        tactic('intercept', 'Interception', { kind: 'enemy_count_at_least', count: 1 }, { brown: 1 }, { description: 'Disrupt one foe. Suppress its next attack.', cost: { successes: 2 }, target: 'enemy', tags: ['control'], effects: [{ op: 'apply_status', status: 'suppressed', target: 'enemy' }], lifecycle: 'discard_on_use' }),
        tactic('maneuver', 'Maneuver', { kind: 'approach_grants_aspect', aspectId: 'aegis', amount: 1 }, { basic: 1 }, { description: 'Hold the breach. Delay Cracking Seal by 1 turn.', cost: { successes: 1 }, target: 'world', tags: ['ritual'], effects: [{ op: 'delay_world_card', worldId: 'ritual', amount: 1 }], lifecycle: 'discard_on_use' }),
        tactic('reckoning', 'Reckoning', { kind: 'world_counter_at_least', worldId: 'evidence', counter: 'clues', amount: 2 }, { yellow: 1 }, { description: 'Deal 3 damage. With 4 Wrath and 1 Weave, deal 2 more.', cost: { successes: 2 }, target: 'enemy', tags: ['attack'], effects: [{ op: 'damage_enemy', amount: 3 }], bonus: { threshold: { wrath: 4, weave: 1 }, description: 'A precise strike follows the pattern', effects: [{ op: 'damage_enemy', amount: 2 }] }, lifecycle: 'discard_on_use' })
    ],
    loadout: ['aggressive', 'cautious', 'guarded', 'methodical', 'momentum', 'pattern', 'cover', 'intercept']
};
