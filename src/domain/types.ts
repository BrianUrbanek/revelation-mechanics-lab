/** Definitions remain independent from authoritative runtime state. */
export const COLORS=['basic','red','blue','green','brown','yellow'] as const;
export type DieColor=typeof COLORS[number];
export type RangeBand='near'|'middle'|'far';
export type Phase='ready'|'pre_roll_committed'|'pool_ready'|'actions'|'executing'|'resolving_world';
export type CardZone='available'|'discard';
export type DieZone='Pool'|'On Card'|'Spent'|'Stored'|'Removed';
export type Threshold=Record<string,number>;
export type DicePool=Partial<Record<DieColor,number>>;
export type AspectGrant={aspectId:string;amount:number};
/** Every payment slot consumes real dice. Flexible: one successful die OR two failed dice.
 * Linked dice always travel as an indivisible group. */
export type PaymentSlot={color:DieColor|'any';accepts:'success'|'flexible'|'any'};
export type ActionCost={slots:PaymentSlot[]};
export type DoublingRule={when:'failure'|'success'|'exact'|'any';value?:number;colors?:DieColor[]};
export type Condition=
 |{kind:'always'}
 |{kind:'enemy_count_at_least';count:number}
 |{kind:'approach_grants_aspect';aspectId:string;amount:number}
 |{kind:'world_card_present';worldId:string}
 |{kind:'world_counter_at_least';worldId:string;counter:string;amount:number}
 |{kind:'all'|'any';conditions:Condition[]}
 |{kind:'not';condition:Condition};
export type Effect=
 |{op:'damage_enemy';amount:number}
 |{op:'damage_range_band';amount:number}
 |{op:'move_enemy_band';to:RangeBand}
 |{op:'damage_player';amount:number}
 |{op:'grant_defense';amount:number}
 |{op:'collect_clues';amount:number;worldId:string}
 |{op:'change_world_counter';worldId:string;counter:string;delta:number}
 |{op:'delay_world_card';worldId:string;amount:number}
 |{op:'apply_status';status:string;target:'enemy'|'player'};
export type Action={
 description:string;cost:ActionCost;aspectGrants:AspectGrant[];
 target:'enemy'|'world'|'self';tags:string[];effects:Effect[];
 bonus?:{threshold:Threshold;description:string;mode:'replace'|'append';effects:Effect[]};
 lifecycle:'discard_on_use'|'retained_reusable'|'retained_once_per_turn';
};
export type Operation={
 kind:'reroll'|'recolor_reroll'|'bank';description:string;usesPerTurn:number;
 accepts?:{colors?:DieColor[];outcomes?:'any'|'failure'|'success'};toColor?:DieColor;
};
export type CardDefinition={
 id:string;name:string;provenance:'bespoke'|'shared';
 kind:'approach_operation'|'approach_action'|'tactic_action';
 approach?:{dice:DicePool;aspectGrants:AspectGrant[]};
 tactic?:{condition:Condition;addDice:DicePool;doubling?:DoublingRule};
 operation?:Operation;action?:Action;
};
export type InnateTier={id:string;name:string;threshold:Threshold;description:string;effects:Effect[]};
export type IdentityDefinition={id:string;name:string;description:string;innateTiers:InnateTier[]};
export type ActorDefinition={id:string;name:string;hp:number;intentDamage:number;tags:string[];rangeBand:RangeBand};
export type WorldCardDefinition={
 id:string;name:string;owner:'environment'|'enemy'|'scenario';description:string;
 counters:Record<string,number>;timer:number|null;
 onAttack?:{counter:string;delta:number};onExpire?:Effect[];
};
export type EncounterDefinition={id:string;name:string;description:string;playerHp:number;enemies:ActorDefinition[];worldCards:WorldCardDefinition[]};
export type Workspace={
 format:'revelation-mechanics-lab';schemaVersion:4;ruleset:'tabletop-v0.6';
 cards:CardDefinition[];aspects:{id:string;name:string;note:string}[];
 identity:IdentityDefinition;encounter:EncounterDefinition;loadout:string[];
};
export type CardInstance={id:string;defId:string;zone:CardZone;usedThisTurn:boolean};
export type ActorInstance=ActorDefinition&{hpCurrent:number};
export type WorldCardInstance=WorldCardDefinition&{countersCurrent:Record<string,number>;timerCurrent:number|null;expired:boolean};
/** Each linked body is a REAL die and carries the full value of its original roll.
 * linkGroup identifies the atomically movable group; linkIndex=0 shows the number.
 * Linked copies have the same color, value, and zone. */
export type Die={id:string;color:DieColor;value:number|null;zone:DieZone;source:string;originTurn:number;lineage:string[];linkGroup:string;linkIndex:number};
export type TacticResult={cardId:string;passed:boolean;explanation:string;addDice:DicePool;doubling?:DoublingRule};
export type Event={seq:number;turn:number;type:string;message:string;source?:string;details?:Record<string,unknown>};
export type AspectContribution={aspectId:string;amount:number;source:string;category:'approach'|'action'};
export type CommittedAction={cardId:string;paymentIds:string[];status:'pending'|'resolved'|'skipped'};
export type GameState={
 phase:Phase;turn:number;seed:number;rng:number;drawIndex:number;dieSerial:number;
 selectedApproachId:string|null;cards:CardInstance[];dice:Die[];tactics:TacticResult[];
 committedActions:CommittedAction[];
 actors:ActorInstance[];world:WorldCardInstance[];
 player:{hp:number;maxHp:number;defense:number;clues:number};
 activatedInnates:string[];actionsPlayed:number;operationsUsed:Record<string,number>;events:Event[];
};
export type Command=
 |{type:'CHOOSE_APPROACH';cardId:string}
 |{type:'RESOLVE_TACTICS'}
 |{type:'ROLL_POOL'}
 |{type:'ALLOCATE_ACTION';cardId:string;paymentIds:string[]}
 |{type:'UNALLOCATE_ACTION';cardId:string}
 |{type:'COMMIT_TURN'}
 |{type:'EXECUTE_ACTION';cardId:string;targetId:string|null}
 |{type:'SKIP_ACTION';cardId:string}
 |{type:'ACTIVATE_INNATE';tierId:string;targetId:string|null}
 |{type:'USE_OPERATION';cardId:string;dieId:string}
 |{type:'END_TURN'}
 |{type:'REFRESH'};
export type Transition={ok:true;state:GameState}|{ok:false;error:string};
export type ReplayBundle={
 format:'revelation-mechanics-lab-replay';schemaVersion:4;engineVersion:'tabletop-v0.6';
 seed:number;workspace:Workspace;contentFingerprint:string;startingStateHash:string;commands:Command[];checkpoints:string[];
};
