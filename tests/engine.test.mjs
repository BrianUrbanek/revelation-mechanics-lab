import {test} from 'node:test';
import assert from 'node:assert/strict';
import {starter} from '../dist/content/starter.js';
import {startGame,dispatch,recommendedPayment} from '../dist/engine/reducer.js';
import {contributions,totals,matchesThreshold} from '../dist/engine/rules/aspects.js';
import {makeSnapshot,evaluateCondition} from '../dist/engine/rules/conditions.js';
import {checkPayment,successValue} from '../dist/engine/rules/dice.js';
import {validateWorkspace} from '../dist/authoring/validate.js';
import {migrateWorkspace} from '../dist/content/migrate.js';
import {exportReplay,replay,checkpoint} from '../dist/diagnostics/replay.js';
const w=()=>structuredClone(starter);
const send=(s,cmd,workspace=starter)=>{const r=dispatch(s,cmd,workspace);assert.equal(r.ok,true,r.error);return r.state;};
const setup=(id='aggressive',workspace=starter,seed=10851)=>{
 let s=startGame(workspace,seed);s=send(s,{type:'CHOOSE_APPROACH',cardId:id},workspace);
 s=send(s,{type:'RESOLVE_TACTICS'},workspace);return send(s,{type:'ROLL_POOL'},workspace);
};
const force=(s)=>{ // deterministic payments for rule tests, not a gameplay cheat
 for(const d of s.dice)if(d.zone==='Pool')d.value=7;
 return s;
};
const allocate=(s,id,workspace=starter)=>{
 const payment=recommendedPayment(s,workspace,id);
 assert.notEqual(payment,null,'expected affordable '+id);
 return send(s,{type:'ALLOCATE_ACTION',cardId:id,paymentIds:payment},workspace);
};
test('starter validates and malformed data is rejected with useful errors',()=>{
 assert.equal(validateWorkspace(starter).ok,true);
 const a=w();a.cards[0].approach.dice.purple=2;assert.match(validateWorkspace(a).errors.join(' '),/unknown dice color/);
 const b=w();b.cards[4].tactic.condition={kind:'die_rolled_at_least',count:8};assert.match(validateWorkspace(b).errors.join(' '),/unsupported predicate/);
 const c=w();c.cards[4].action.effects=[{op:'grant_aspect',aspectId:'wrath',amount:1}];
 assert.match(validateWorkspace(c).errors.join(' '),/unknown primitive/);
 const d=w();d.cards[4].action.cost.colors={purple:2};assert.match(validateWorkspace(d).errors.join(' '),/invalid color success/);
 const e=w();e.identity.diceListeners={red:[{aspectId:'wrath',amount:1,when:'any'}]};
 assert.match(validateWorkspace(e).errors.join(' '),/ONLY from Approaches/);
});
test('Approach selection is exclusive, Tactics snapshot before dice roll',()=>{
 let s=startGame(starter,10851);s=send(s,{type:'CHOOSE_APPROACH',cardId:'aggressive'});
 assert.equal(dispatch(s,{type:'CHOOSE_APPROACH',cardId:'guarded'},starter).ok,false);
 s=send(s,{type:'RESOLVE_TACTICS'});
 assert.equal(s.tactics.find(x=>x.cardId==='momentum').passed,true);
 assert.equal(s.tactics.find(x=>x.cardId==='pattern').passed,false);
 const snapshot=makeSnapshot(s,starter);
 assert.equal(evaluateCondition({kind:'approach_grants_aspect',aspectId:'wrath',amount:1},snapshot).passed,true);
 s=send(s,{type:'ROLL_POOL'});
 assert.equal(dispatch(s,{type:'USE_OPERATION',cardId:'aggressive',dieId:s.dice[0].id},starter).ok,false);
 assert.equal(dispatch(s,{type:'EXECUTE_ACTION',cardId:'momentum',targetId:'cultist'},starter).ok,false);
});
test('d10 rules and colored success costs: R2 is TWO red successes, including red 10',()=>{
 assert.deepEqual([1,6,7,9,10].map(successValue),[0,0,1,1,2]);
 const red10={id:'r',color:'red',value:10},red7={id:'r2',color:'red',value:7};
 const basic10={id:'b',color:'basic',value:10};
 assert.equal(checkPayment([red10],{successes:0,colors:{red:2}}),null);
 assert.match(checkPayment([basic10],{successes:0,colors:{red:2}}),/red successes/);
 assert.equal(checkPayment([red7,basic10],{successes:0,colors:{red:2}})?.includes('red'),true);
 assert.equal(checkPayment([red10,basic10],{successes:1,colors:{red:2}}),null);
});
test('No die, reroll or innate identity grants an Aspect; only Approach and bought Actions',()=>{
 let s=setup();const base=totals(contributions(s,starter));
 assert.deepEqual(base,{wrath:1}); // independent of 9+ colored dice
 const die=s.dice.find(x=>x.color==='basic');assert.ok(die);die.value=1;
 s=send(s,{type:'USE_OPERATION',cardId:'cautious',dieId:die.id});
 assert.deepEqual(totals(contributions(s,starter)),base);
 assert.equal(contributions(s,starter).some(x=>x.category==='die'),false);
});
test('Atomic payment validation and no targets selected or effects run when buying',()=>{
 let s=force(setup());const before=structuredClone(s);
 let r=dispatch(s,{type:'ALLOCATE_ACTION',cardId:'momentum',paymentIds:['not-a-die']},starter);
 assert.equal(r.ok,false);assert.deepEqual(s,before);
 r=dispatch(s,{type:'ALLOCATE_ACTION',cardId:'momentum',paymentIds:[s.dice[0].id,s.dice[0].id]},starter);
 assert.equal(r.ok,false);assert.deepEqual(s,before);
 const cultistHP=s.actors[0].hpCurrent;
 s=allocate(s,'momentum');
 assert.equal(s.actors[0].hpCurrent,cultistHP);
 assert.equal(s.committedActions[0].status,'pending');
 assert.ok(s.committedActions[0].paymentIds.every(id=>s.dice.find(d=>d.id===id)?.zone==='On Card'));
 assert.deepEqual(totals(contributions(s,starter)),{wrath:2});
 assert.equal(dispatch(s,{type:'EXECUTE_ACTION',cardId:'momentum',targetId:'cultist'},starter).ok,false);
});
test('Paying multiple Actions assembles Aspect web before effects; unpay refunds Aspects/dice',()=>{
 let s=force(setup());
 s=allocate(s,'momentum');s=allocate(s,'pattern');
 assert.deepEqual(totals(contributions(s,starter)),{wrath:2,dread:1,echo:1});
 const pattern=s.committedActions.find(c=>c.cardId==='pattern');
 assert.ok(pattern.paymentIds.length);
 s=send(s,{type:'UNALLOCATE_ACTION',cardId:'pattern'});
 assert.deepEqual(totals(contributions(s,starter)),{wrath:2});
 assert.ok(pattern.paymentIds.every(id=>s.dice.find(d=>d.id===id)?.zone==='Pool'));
 s=allocate(s,'pattern');
 assert.equal(dispatch(s,{type:'USE_OPERATION',cardId:'cautious',dieId:pattern.paymentIds[0]},starter).ok,false);
});
test('Pay all first, choose targets at execution, skip retains the Dread contribution',()=>{
 let s=force(setup());
 s=allocate(s,'momentum');s=allocate(s,'pattern');
 s=send(s,{type:'COMMIT_TURN'});
 assert.equal(s.phase,'executing');
 assert.equal(s.committedActions.length,2);
 assert.equal(s.dice.filter(d=>d.zone==='On Card').length,0);
 assert.equal(dispatch(s,{type:'ALLOCATE_ACTION',cardId:'cover',paymentIds:[]},starter).ok,false);
 const value=totals(contributions(s,starter));assert.equal(value.dread,1);
 s=send(s,{type:'SKIP_ACTION',cardId:'pattern'});
 assert.deepEqual(totals(contributions(s,starter)),value);
 assert.equal(dispatch(s,{type:'END_TURN'},starter).ok,false);
 s=send(s,{type:'EXECUTE_ACTION',cardId:'momentum',targetId:'cultist'});
 assert.equal(s.actors.find(x=>x.id==='cultist').hpCurrent,2);
 assert.equal(s.actors.find(x=>x.id==='hound').hpCurrent,7);
 s=send(s,{type:'END_TURN'});assert.equal(s.phase,'ready');assert.deepEqual(totals(contributions(s,starter)),{});
});
test('Narrow bonus is SCOPE-changing: reposition into band, then 5 damage to all',()=>{
 let s=force(setup());
 for(const id of ['momentum','pattern','cover'])s=allocate(s,id);
 const value=totals(contributions(s,starter));
 assert.equal(value.wrath,3);assert.equal(value.dread,1);
 s=send(s,{type:'COMMIT_TURN'});
 s=send(s,{type:'EXECUTE_ACTION',cardId:'cover',targetId:'hound'});
 assert.equal(s.actors.find(a=>a.id==='hound').rangeBand,'near');
 s=send(s,{type:'SKIP_ACTION',cardId:'pattern'});
 assert.equal(totals(contributions(s,starter)).dread,1);
 s=send(s,{type:'EXECUTE_ACTION',cardId:'momentum',targetId:'cultist'});
 assert.equal(s.actors.find(a=>a.id==='cultist').hpCurrent,2);
 assert.equal(s.actors.find(a=>a.id==='hound').hpCurrent,2);
 assert.equal(s.world.find(x=>x.id==='evidence').countersCurrent.clues,3);
 assert.ok(s.events.some(e=>e.type==='RANGE_SWEEP'));
 assert.ok(s.events.some(e=>e.type==='BONUS'));
});
test('Execution order matters tactically even though whole-turn Aspect totals are stable',()=>{
 let s=force(setup());
 for(const id of ['momentum','pattern','cover'])s=allocate(s,id);
 s=send(s,{type:'COMMIT_TURN'});
 const before=totals(contributions(s,starter));
 s=send(s,{type:'EXECUTE_ACTION',cardId:'momentum',targetId:'cultist'});
 assert.equal(s.actors.find(a=>a.id==='hound').hpCurrent,7); // Hound not in near yet
 s=send(s,{type:'EXECUTE_ACTION',cardId:'cover',targetId:'hound'});
 assert.equal(s.actors.find(a=>a.id==='hound').rangeBand,'near');
 assert.deepEqual(totals(contributions(s,starter)),before);
});
test('Innate Spirit powers are free, sequenceable and threshold-gated after turn commit',()=>{
 let s=force(setup());
 s=allocate(s,'momentum');s=allocate(s,'pattern');
 s=send(s,{type:'COMMIT_TURN'});s=send(s,{type:'SKIP_ACTION',cardId:'pattern'});
 assert.equal(dispatch(s,{type:'ACTIVATE_INNATE',tierId:'raven-prophecy',targetId:null},starter).ok,false);
 s=send(s,{type:'ACTIVATE_INNATE',tierId:'raven-warning',targetId:null});
 assert.equal(s.player.defense,2);
 s=send(s,{type:'ACTIVATE_INNATE',tierId:'raven-judgment',targetId:'cultist'});
 assert.equal(s.actors.find(a=>a.id==='cultist').hpCurrent,4);
 assert.equal(dispatch(s,{type:'ACTIVATE_INNATE',tierId:'raven-judgment',targetId:'cultist'},starter).ok,false);
 s=send(s,{type:'SKIP_ACTION',cardId:'momentum'});
 s=send(s,{type:'END_TURN'});assert.equal(s.phase,'ready');
});
test('Operation changes die identity and is prohibited after whole-turn commitment',()=>{
 let s=setup('cautious'),die=s.dice.find(d=>d.color==='basic');assert.ok(die);
 s=send(s,{type:'USE_OPERATION',cardId:'guarded',dieId:die.id});
 const out=s.dice.at(-1);assert.equal(out.color,'green');assert.ok(out.lineage.includes(die.id));
 s=send(s,{type:'COMMIT_TURN'});
 assert.equal(dispatch(s,{type:'USE_OPERATION',cardId:'guarded',dieId:out.id},starter).ok,false);
});
test('World timers, refresh and freely repeated Approaches work with commitment',()=>{
 let s=force(setup());s=allocate(s,'cover');
 assert.equal(dispatch(s,{type:'REFRESH'},starter).ok,false);
 s=send(s,{type:'UNALLOCATE_ACTION',cardId:'cover'});
 s=send(s,{type:'REFRESH'});assert.equal(s.phase,'ready');assert.equal(s.turn,2);
 const content=w();let t=startGame(content,222),immutable=JSON.stringify(content);
 for(let i=0;i<3;i++){
  t=send(t,{type:'CHOOSE_APPROACH',cardId:'guarded'},content);
  t=send(t,{type:'RESOLVE_TACTICS'},content);t=send(t,{type:'ROLL_POOL'},content);
  t=send(t,{type:'COMMIT_TURN'},content);t=send(t,{type:'END_TURN'},content);
 }
 assert.equal(t.world.find(x=>x.id==='ritual').expired,true);
 assert.equal(JSON.stringify(content),immutable);
});
test('Versioned replay replays purchases, skips, range movement and innate timing exactly',()=>{
 let content=w(),s=force(setup('aggressive',content,10851));
 // Unlike artificially edited die rolls, replay must record only actual deterministic commands.
 const original=startGame(content,10851),commands=[
  {type:'CHOOSE_APPROACH',cardId:'aggressive'},
  {type:'RESOLVE_TACTICS'},{type:'ROLL_POOL'}
 ];
 let actual=original;
 for(const cmd of commands)actual=send(actual,cmd,content);
 const affordable=['momentum','pattern','cover'].filter(id=>recommendedPayment(actual,content,id)!==null);
 for(const id of affordable){const payment=recommendedPayment(actual,content,id);const cmd={type:'ALLOCATE_ACTION',cardId:id,paymentIds:payment};actual=send(actual,cmd,content);commands.push(cmd);}
 commands.push({type:'COMMIT_TURN'});actual=send(actual,commands.at(-1),content);
 for(const id of affordable){const cmd={type:'SKIP_ACTION',cardId:id};actual=send(actual,cmd,content);commands.push(cmd);}
 const end={type:'END_TURN'};actual=send(actual,end,content);commands.push(end);
 const bundle=exportReplay(content,10851,commands);const result=replay(bundle);
 assert.equal(bundle.schemaVersion,3);assert.equal(bundle.engineVersion,'tabletop-v0.5');
 assert.equal(result.matched,true);assert.equal(checkpoint(actual),checkpoint(result.state));
 const corrupt=structuredClone(bundle);corrupt.checkpoints[2]='00000000';assert.equal(replay(corrupt).divergence,2);
 const old=structuredClone(bundle);old.schemaVersion=2;assert.throws(()=>replay(old),/Unsupported replay/);
});
test('Legacy v0.2 workspace migration removes obsolete automatic Aspect sources',()=>{
 const legacy=w();legacy.schemaVersion=2;legacy.ruleset='tabletop-v0.2';
 legacy.identity.nativeGrants=[{aspectId:'wrath',amount:1}];legacy.identity.diceListeners={red:[{aspectId:'wrath',amount:1,when:'any'}]};
 legacy.cards[4].action.aspectGrants=undefined;legacy.cards[4].action.bonus.mode=undefined;
 for(const enemy of legacy.encounter.enemies)enemy.rangeBand=undefined;
 const migrated=migrateWorkspace(legacy);
 assert.equal(migrated.schemaVersion,3);assert.equal(migrated.identity.nativeGrants,undefined);assert.equal(migrated.identity.diceListeners,undefined);
 assert.deepEqual(migrated.cards[4].action.aspectGrants,[]);
 assert.equal(migrated.cards[4].action.bonus.mode,'append');
 assert.equal(migrated.encounter.enemies[0].rangeBand,'near');
 assert.equal(validateWorkspace(migrated).ok,true);
});
