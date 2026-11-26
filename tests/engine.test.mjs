import {test} from 'node:test';
import assert from 'node:assert/strict';
import {starter} from '../dist/content/starter.js';
import {startGame,dispatch,recommendedPayment} from '../dist/engine/reducer.js';
import {contributions,totals,matchesThreshold} from '../dist/engine/rules/aspects.js';
import {evaluateCondition,makeSnapshot} from '../dist/engine/rules/conditions.js';
import {successValue} from '../dist/engine/rules/dice.js';
import {validateWorkspace} from '../dist/authoring/validate.js';
import {exportReplay,replay,checkpoint} from '../dist/diagnostics/replay.js';
const w=()=>structuredClone(starter);
const start=()=>startGame(w(),10851);
const send=(s,cmd,wspace=starter)=>{const r=dispatch(s,cmd,wspace);assert.equal(r.ok,true,r.error);return r.state};
const setup=(id='aggressive',workspace=starter)=>{
  let s=startGame(workspace,10851);
  s=send(s,{type:'CHOOSE_APPROACH',cardId:id},workspace);
  s=send(s,{type:'RESOLVE_TACTICS'},workspace);
  s=send(s,{type:'ROLL_POOL'},workspace);return s;
};
test('starter validates; invalid data fails with precise errors',()=>{
  assert.equal(validateWorkspace(starter).ok,true);
  const broken=w();broken.cards[0].approach.dice.purple=2;
  assert.match(validateWorkspace(broken).errors.join(' '),/unknown dice color/);
  const bad=w();bad.cards[4].tactic.condition={kind:'die_rolled_at_least',count:8};
  assert.match(validateWorkspace(bad).errors.join(' '),/unsupported predicate/);
  const unknown=w();unknown.cards[4].action.effects=[{op:'freeform_eval',code:'bad'}];
  assert.match(validateWorkspace(unknown).errors.join(' '),/unknown primitive/);
  const wrong=w();wrong.loadout.push('no-such-card');assert.match(validateWorkspace(wrong).errors.join(' '),/unknown card/);
});
test('exactly one Approach and chosen Operation face unavailable',()=>{
  let s=start();s=send(s,{type:'CHOOSE_APPROACH',cardId:'aggressive'});
  assert.equal(s.phase,'pre_roll_committed');
  assert.equal(dispatch(s,{type:'CHOOSE_APPROACH',cardId:'guarded'},starter).ok,false);
  s=send(s,{type:'RESOLVE_TACTICS'});s=send(s,{type:'ROLL_POOL'});
  assert.equal(dispatch(s,{type:'USE_OPERATION',cardId:'aggressive',dieId:s.dice[0].id},starter).ok,false);
  assert.equal(dispatch(s,{type:'PLAY_ACTION',cardId:'aggressive',targetId:'cultist',paymentIds:[]},starter).ok,false);
  assert.equal(s.cards.find(c=>c.id==='cautious').zone,'available');
});
test('Tactics read frozen pre-roll known state and explain success/failure',()=>{
  let s=start();s=send(s,{type:'CHOOSE_APPROACH',cardId:'cautious'});
  s=send(s,{type:'RESOLVE_TACTICS'});
  assert.equal(s.tactics.find(x=>x.cardId==='pattern').passed,true);
  assert.equal(s.tactics.find(x=>x.cardId==='momentum').passed,true);
  assert.match(s.tactics.find(x=>x.cardId==='pattern').explanation,/Approach guarantees 1 insight/);
  const scope=makeSnapshot(s,starter);
  assert.equal(evaluateCondition({kind:'approach_grants_aspect',aspectId:'insight',amount:2},scope).passed,false);
  const oneEnemy=start();oneEnemy.actors[1].hpCurrent=0;
  assert.equal(evaluateCondition({kind:'enemy_count_at_least',count:2},makeSnapshot(oneEnemy,starter)).passed,false);
  const noClue=start();noClue.world[0].countersCurrent.clues=0;
  assert.equal(evaluateCondition({kind:'world_counter_at_least',worldId:'evidence',counter:'clues',amount:2},makeSnapshot(noClue,starter)).passed,false);
});
test('success math: 1–6 fail, 7–9 one success, 10 two',()=>{
  assert.deepEqual([1,6,7,9,10].map(successValue),[0,0,1,1,2]);
});
test('Aspects are not successes: failed colored die matters, basic successful die does not',()=>{
  let s=setup();
  const r=s.dice.find(d=>d.color==='red');const b=s.dice.find(d=>d.color==='basic');
  assert.ok(r&&b);r.value=3;b.value=10;
  const all=contributions(s,starter);
  assert.ok(all.some(x=>x.category==='die'&&x.source.includes(r.id)&&x.aspectId==='wrath'));
  assert.ok(!all.some(x=>x.category==='die'&&x.source.includes(b.id)));
  assert.equal(successValue(r.value),0);assert.equal(successValue(b.value),2);
});
test('payment has atomic rejection; spending preserves Aspect contribution',()=>{
  let s=setup();const before=structuredClone(s);
  let r=dispatch(s,{type:'PLAY_ACTION',cardId:'momentum',targetId:'cultist',paymentIds:['no-die']},starter);
  assert.equal(r.ok,false);assert.deepEqual(s,before);
  r=dispatch(s,{type:'PLAY_ACTION',cardId:'momentum',targetId:'ghost',paymentIds:[]},starter);
  assert.equal(r.ok,false);assert.deepEqual(s,before);
  let payment=recommendedPayment(s,starter,'momentum');
  if(!payment){s.dice.find(d=>d.color==='basic').value=10;payment=recommendedPayment(s,starter,'momentum')}
  assert.ok(payment&&payment.length);
  const originalContributions=totals(contributions(s,starter));
  s=send(s,{type:'PLAY_ACTION',cardId:'momentum',targetId:'cultist',paymentIds:payment});
  assert.equal(s.cards.find(c=>c.id==='momentum').zone,'discard');
  assert.equal(s.actors.find(a=>a.id==='cultist').hpCurrent,4);
  const now=totals(contributions(s,starter));assert.deepEqual(now,originalContributions);
  assert.equal(s.world.find(w=>w.id==='evidence').countersCurrent.clues,2);
  assert.ok(s.events.some(e=>e.type==='WORLD_TRIGGER'));
});
test('non-aggressive clue collection does not destroy clues on top of collection',()=>{
  let s=setup('cautious');let payment=recommendedPayment(s,starter,'pattern');
  if(!payment){s.dice.find(d=>d.color==='basic').value=10;payment=recommendedPayment(s,starter,'pattern')}
  s=send(s,{type:'PLAY_ACTION',cardId:'pattern',targetId:'evidence',paymentIds:payment});
  assert.equal(s.player.clues,2);assert.equal(s.world.find(w=>w.id==='evidence').countersCurrent.clues,1);
  assert.equal(s.events.some(e=>e.type==='WORLD_TRIGGER'),false);
});
test('failed die reroll replaces identity; transformations only affect old contribution',()=>{
  let s=setup();const d=s.dice.find(x=>x.color==='red');d.value=1;
  const before=contributions(s,starter).filter(c=>c.source.includes(d.id));assert.ok(before.length);
  s=send(s,{type:'USE_OPERATION',cardId:'cautious',dieId:d.id});
  assert.equal(s.dice.find(x=>x.id===d.id).zone,'Removed');
  assert.equal(contributions(s,starter).some(c=>c.source===before[0].source),false);
  assert.ok(s.dice.some(x=>x.source===`reroll of ${d.id}`&&x.value!==null));
  assert.equal(dispatch(s,{type:'USE_OPERATION',cardId:'cautious',dieId:s.dice.at(-1).id},starter).ok,false);
});
test('Operation restrictions, per-turn use limits, and nonselected Approach requirement',()=>{
  let s=setup('cautious');
  const red=s.dice.find(d=>d.color==='blue');
  const before=structuredClone(s);
  const invalid=dispatch(s,{type:'USE_OPERATION',cardId:'aggressive',dieId:red.id},starter);
  assert.equal(invalid.ok,false);assert.deepEqual(s,before);
  const basic=s.dice.find(d=>d.color==='basic');
  const converted=send(s,{type:'USE_OPERATION',cardId:'guarded',dieId:basic.id});
  assert.equal(converted.dice.find(d=>d.id===basic.id).zone,'Removed');
  const out=converted.dice.at(-1);assert.equal(out.color,'green');assert.ok(out.value>=1&&out.value<=10);
  assert.ok(out.lineage.includes(basic.id));
  assert.equal(converted.operationsUsed.guarded,1);
  assert.equal(dispatch(converted,{type:'USE_OPERATION',cardId:'guarded',dieId:out.id},starter).ok,false);
  assert.equal(dispatch(converted,{type:'USE_OPERATION',cardId:'cautious',dieId:out.id},starter).ok,false);
  s=send(converted,{type:'END_TURN'});assert.deepEqual(s.operationsUsed,{});
});
test('reroll Operation changes source eligibility without removing other dice Aspects',()=>{
  let s=setup('guarded');const blue=s.dice.find(d=>d.color==='green');
  blue.value=2;
  const before=contributions(s,starter).filter(c=>c.source.includes(blue.id));assert.ok(before.length);
  s=send(s,{type:'USE_OPERATION',cardId:'cautious',dieId:blue.id});
  assert.equal(s.dice.find(d=>d.id===blue.id).zone,'Removed');
  assert.ok(s.dice.at(-1).source.includes(blue.id));
  assert.equal(contributions(s,starter).some(c=>c.source===before[0].source),false);
});
test('threshold ability and end-turn Aspect reset / active persistent identity grant',()=>{
  let s=setup('aggressive');
  assert.ok(matchesThreshold({wrath:3},totals(contributions(s,starter))));
  const before=s.player.defense;
  s=send(s,{type:'ACTIVATE_INNATE',tierId:'raven-warning',targetId:null});
  assert.equal(s.player.defense,before+1);
  assert.equal(dispatch(s,{type:'ACTIVATE_INNATE',tierId:'raven-warning',targetId:null},starter).ok,false);
  s=send(s,{type:'END_TURN'});assert.equal(s.phase,'ready');
  assert.equal(contributions(s,starter).length,0);
  s=send(s,{type:'CHOOSE_APPROACH',cardId:'aggressive'});
  assert.ok(contributions(s,starter).some(c=>c.category==='identity'));
});
test('Refresh recovers discarded cards but costs a turn; repeat Approach is freely chosen',()=>{
  let s=setup();let payment=recommendedPayment(s,starter,'momentum');
  if(!payment){s.dice.find(d=>d.color==='basic').value=10;payment=recommendedPayment(s,starter,'momentum')}
  s=send(s,{type:'PLAY_ACTION',cardId:'momentum',targetId:'cultist',paymentIds:payment});
  assert.equal(dispatch(s,{type:'REFRESH'},starter).ok,false);
  s=send(s,{type:'END_TURN'});
  assert.equal(s.cards.find(c=>c.id==='momentum').zone,'discard');
  s=send(s,{type:'REFRESH'});
  assert.equal(s.cards.find(c=>c.id==='momentum').zone,'available');
  assert.equal(s.turn,3);
  s=send(s,{type:'CHOOSE_APPROACH',cardId:'aggressive'});
  assert.equal(s.selectedApproachId,'aggressive');
});
test('world timer advances and resolves once; source definitions remain immutable',()=>{
  const content=w();let s=startGame(content,222);
  const original=JSON.stringify(content);
  for(let i=0;i<3;i++){
    s=send(s,{type:'CHOOSE_APPROACH',cardId:'guarded'},content);
    s=send(s,{type:'RESOLVE_TACTICS'},content);
    s=send(s,{type:'ROLL_POOL'},content);
    s=send(s,{type:'END_TURN'},content);
  }
  const r=s.world.find(w=>w.id==='ritual');assert.equal(r.expired,true);
  assert.equal(s.events.filter(e=>e.type==='WORLD_EXPIRED').length,1);
  assert.equal(JSON.stringify(content),original);
});
test('seed + content + commands replay exactly including check-point hashes',()=>{
  const content=w();let s=startGame(content,111);const commands=[
    {type:'CHOOSE_APPROACH',cardId:'cautious'},
    {type:'RESOLVE_TACTICS'},
    {type:'ROLL_POOL'},
    {type:'END_TURN'},
    {type:'CHOOSE_APPROACH',cardId:'guarded'},
    {type:'RESOLVE_TACTICS'},
    {type:'ROLL_POOL'}
  ];
  for(const cmd of commands)s=send(s,cmd,content);
  const snapshot=exportReplay(content,111,commands);
  const x=replay(snapshot);assert.equal(x.matched,true);assert.deepEqual(s,x.state);assert.equal(checkpoint(s),x.hashes.at(-1));
  const modified=structuredClone(snapshot);modified.checkpoints[2]='00000000';
  const y=replay(modified);assert.equal(y.matched,false);assert.equal(y.divergence,2);
  assert.equal(replay(JSON.parse(JSON.stringify(snapshot))).matched,true);
});
test('shared card stays valid under different identities and produces different threshold evaluations',()=>{
  const a=w(),b=w();b.identity.nativeGrants=[{aspectId:'aegis',amount:2}];
  let sa=setup('aggressive',a),sb=setup('aggressive',b);
  assert.ok(sa.cards.some(c=>c.id==='momentum'));assert.ok(sb.cards.some(c=>c.id==='momentum'));
  assert.notDeepEqual(totals(contributions(sa,a)),totals(contributions(sb,b)));
  assert.equal(matchesThreshold({wrath:3},totals(contributions(sa,a))),true);
});
