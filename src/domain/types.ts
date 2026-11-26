/** Definitions and game state deliberately separate; no browser/UI dependencies. */
export const COLORS = ['basic','red','blue','green','brown','yellow'] as const;
export type DieColor = typeof COLORS[number];
export type Phase = 'ready'|'pre_roll_committed'|'pool_ready'|'actions'|'resolving_world';
export type CardZone = 'available'|'discard';
export type DieZone = 'Pool'|'On Card'|'Spent'|'Stored'|'Removed';
export type Threshold = Record<string, number>;
export type DicePool = Partial<Record<DieColor, number>>;
export type AspectGrant = { aspectId: string; amount: number };
export type DiceListener = AspectGrant & {when: 'any'|'success'|'failure'|'ten'|'even'|'odd'};
export type Condition =
  | {kind:'always'}
  | {kind:'enemy_count_at_least'; count:number}
  | {kind:'approach_grants_aspect'; aspectId:string; amount:number}
  | {kind:'world_card_present'; worldId:string}
  | {kind:'world_counter_at_least'; worldId:string; counter:string; amount:number}
  | {kind:'all'|'any'; conditions: Condition[]}
  | {kind:'not'; condition:Condition};
export type Effect =
  | {op:'damage_enemy'; amount:number}
  | {op:'damage_player'; amount:number}
  | {op:'grant_defense'; amount:number}
  | {op:'collect_clues'; amount:number; worldId:string}
  | {op:'change_world_counter'; worldId:string; counter:string; delta:number}
  | {op:'delay_world_card'; worldId:string; amount:number}
  | {op:'grant_aspect'; aspectId:string; amount:number}
  | {op:'apply_status'; status:string; target:'enemy'|'player'};
export type Action = {
  description:string;
  cost:{successes:number; color?:DieColor};
  target:'enemy'|'world'|'self';
  tags:string[];
  effects:Effect[];
  bonus?:{threshold:Threshold; description:string; effects:Effect[]};
  lifecycle:'discard_on_use'|'retained_reusable'|'retained_once_per_turn';
};
export type Operation = {
  kind:'reroll'|'recolor_reroll'; description:string; usesPerTurn:number;
  accepts?:{colors?:DieColor[]; outcomes?:'any'|'failure'|'success'};
  toColor?:DieColor;
};
export type CardDefinition = {
  id:string; name:string; provenance:'bespoke'|'shared';
  kind:'approach_operation'|'approach_action'|'tactic_action';
  approach?: {dice:DicePool; aspectGrants:AspectGrant[]};
  tactic?: {condition:Condition; addDice:DicePool};
  operation?:Operation; action?:Action;
};
export type InnateTier = {id:string; name:string; threshold:Threshold; description:string; effects:Effect[]};
export type IdentityDefinition = {id:string; name:string; description:string; nativeGrants:AspectGrant[]; diceListeners: Partial<Record<DieColor,DiceListener[]>>; innateTiers:InnateTier[]};
export type ActorDefinition = {id:string; name:string; hp:number; intentDamage:number; tags:string[]};
export type WorldCardDefinition = {
  id:string; name:string; owner:'environment'|'enemy'|'scenario'; description:string;
  counters:Record<string,number>; timer:number|null;
  onAttack?:{counter:string; delta:number};
  onExpire?: Effect[];
};
export type EncounterDefinition = {id:string; name:string; description:string; playerHp:number; enemies:ActorDefinition[]; worldCards:WorldCardDefinition[]};
export type Workspace = {
  format:'revelation-mechanics-lab'; schemaVersion:2; ruleset:'tabletop-v0.2';
  cards:CardDefinition[]; aspects:{id:string; name:string; note:string}[];
  identity:IdentityDefinition; encounter:EncounterDefinition;
  loadout:string[];
};
export type CardInstance = {id:string; defId:string; zone:CardZone; usedThisTurn:boolean};
export type ActorInstance = ActorDefinition & {hpCurrent:number};
export type WorldCardInstance = WorldCardDefinition & {countersCurrent:Record<string,number>; timerCurrent:number|null; expired:boolean};
export type Die = {
  id:string; color:DieColor; value:number|null; zone:DieZone;
  source:string; originTurn:number; lineage:string[];
};
export type TacticResult = {cardId:string; passed:boolean; explanation:string; addDice:DicePool};
export type Event = {seq:number; turn:number; type:string; message:string; source?:string; details?:Record<string,unknown>};
export type AspectContribution = {aspectId:string; amount:number; source:string; category:'identity'|'approach'|'die'|'effect'};
export type GameState = {
  phase:Phase; turn:number; seed:number; rng:number; drawIndex:number; dieSerial:number;
  selectedApproachId:string|null; cards:CardInstance[]; dice:Die[]; tactics:TacticResult[];
  aspectsFromEffects:AspectContribution[]; actors:ActorInstance[]; world:WorldCardInstance[];
  player:{hp:number;maxHp:number;defense:number;clues:number};
  activatedInnates:string[]; actionsPlayed:number; operationsUsed:Record<string,number>;
  events:Event[];
};
export type Command =
  | {type:'CHOOSE_APPROACH';cardId:string}
  | {type:'RESOLVE_TACTICS'}
  | {type:'ROLL_POOL'}
  | {type:'PLAY_ACTION';cardId:string; targetId:string|null; paymentIds:string[]}
  | {type:'ACTIVATE_INNATE';tierId:string;targetId:string|null}
  | {type:'USE_OPERATION';cardId:string;dieId:string}
  | {type:'END_TURN'}
  | {type:'REFRESH'};
export type Transition = {ok:true;state:GameState}|{ok:false;error:string};
export type ReplayBundle = {format:'revelation-mechanics-lab-replay';schemaVersion:2;engineVersion:'tabletop-v0.2';seed:number; workspace:Workspace;contentFingerprint:string;startingStateHash:string;commands:Command[];checkpoints:string[]};
