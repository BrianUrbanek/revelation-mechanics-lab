import {test} from 'node:test';
import assert from 'node:assert/strict';
import {starter} from '../dist/content/starter.js';
import {startGame,dispatch,recommendedPayment} from '../dist/engine/reducer.js';
import {contributions,totals} from '../dist/engine/rules/aspects.js';
import {checkPayment,layoutPayment,wholeGroups,groupMembers,expandSelection,applyDoubling,isSuccessful,availableSuccesses,successValue} from '../dist/engine/rules/dice.js';
import {validateWorkspace} from '../dist/authoring/validate.js';
import {migrateWorkspace} from '../dist/content/migrate.js';
import {exportReplay,replay,checkpoint} from '../dist/diagnostics/replay.js';
const w=()=>structuredClone(starter);
const send=(s,cmd,ws=starter)=>{const r=dispatch(s,cmd,ws);assert.equal(r.ok,true,r.error);return r.state;};
const setup=(approach='aggressive',ws=starter,seed=10851)=>{
 let s=startGame(ws,seed);
 s=send(s,{type:'CHOOSE_APPROACH',cardId:approach},ws);
 s=send(s,{type:'RESOLVE_TACTICS'},ws);
 return send(s,{type:'ROLL_POOL'},ws);
};
const d=(id,color,value,group=id,index=0)=>({id,color,value,zone:'Pool',source:'unit fixture',originTurn:1,lineage:[],linkGroup:group,linkIndex:index});
const assign=(s,...faces)=>{s.dice=faces;s.dieSerial=Math.max(0,...faces.map(x=>Number(x.id.slice(1))||0));return s;};
const allocate=(s,id,ws=starter)=>{
 const payment=recommendedPayment(s,ws,id);assert.notEqual(payment,null,'no payment for '+id);
 return send(s,{type:'ALLOCATE_ACTION',cardId:id,paymentIds:payment},ws);
};
test('v0.6 content validates; invalid slot/doubling/operation authoring is rejected',()=>{
 assert.equal(validateWorkspace(starter).ok,true);
 const a=w();a.cards.find(x=>x.id==='momentum').action.cost={slots:[{color:'purple',accepts:'success'}]};
 assert.match(validateWorkspace(a).errors.join(' '),/invalid slot color/);
 const b=w();b.cards.find(x=>x.id==='momentum').action.cost={successes:2,colors:{red:2}};
 assert.match(validateWorkspace(b).errors.join(' '),/physical payment slots/);
 const c=w();c.cards.find(x=>x.id==='intercept').tactic.doubling={when:'exact',value:12};
 assert.match(validateWorkspace(c).errors.join(' '),/1..10/);
 const e=w();e.cards[0].approach.dice.purple=3;
 assert.match(validateWorkspace(e).errors.join(' '),/unknown dice color/);
});
test('Every body is a die: 10 naturally doubles into TWO linked real 10s; echo is not a ghost success',()=>{
 let s=assign(setup(),d('d1','red',10));
 const echo=applyDoubling(s,s.dice[0]);
 assert.equal(echo?.value,10);
 assert.equal(echo?.color,'red');
 assert.equal(echo?.linkGroup,'d1');
 assert.equal(groupMembers(s,s.dice[0]).length,2);
 assert.equal(groupMembers(s,s.dice[0])[1].linkIndex,1);
 assert.equal(availableSuccesses(s),2);
 assert.equal(successValue(10),1); // Each of the two physical dice is successful
 assert.deepEqual(expandSelection(s,['d2']),['d1','d2']);
 assert.equal(applyDoubling(s,s.dice[0]),null);
 assert.equal(s.dice.length,2);
});
test('Pre-roll Tactics double 9s and ALL failures; no recursive re-doubling',()=>{
 let s=setup();
 assert.equal(s.tactics.find(t=>t.cardId==='momentum').passed,true);
 assert.deepEqual(s.tactics.find(t=>t.cardId==='momentum').doubling,{when:'exact',value:9});
 assert.equal(s.tactics.find(t=>t.cardId==='intercept').passed,true);
 assert.deepEqual(s.tactics.find(t=>t.cardId==='intercept').doubling,{when:'failure'});
 const initial=assign(s,d('d1','red',9),d('d2','blue',4),d('d3','green',10),d('d4','red',7),d('d5','red',8));
 for(const die of [...s.dice])applyDoubling(s,die);
 assert.deepEqual(wholeGroups(s.dice).map(g=>[g[0].value,g.length]),[[9,2],[4,2],[10,2],[7,1],[8,1]]);
 assert.equal(s.dice.length,8);
 for(const die of [...s.dice])applyDoubling(s,die);
 assert.equal(s.dice.length,8);
 assert.equal(groupMembers(s,s.dice.find(x=>x.value===4)).every(d=>!isSuccessful(d)),true);
});
test('ROLL_POOL preserves one original roll per group: 10s, 9s and failed dice double by rules',()=>{
 const s=setup();
 const groups=wholeGroups(s.dice.filter(x=>x.zone==='Pool'));
 assert.ok(groups.length>=7);
 for(const g of groups){
  const rolled=g[0].value;
  const shouldDouble=rolled===10||rolled===9||(rolled!==null&&rolled<=6);
  assert.equal(g.length,shouldDouble?2:1);
  assert.ok(g.every(d=>d.value===rolled&&d.color===g[0].color));
 }
 assert.ok(s.events.some(x=>x.type==='DOUBLE'));
});
test('Standard R2 requires two physical red successful dice; a linked red10 fills both slots',()=>{
 const cost={slots:[{color:'red',accepts:'success'},{color:'red',accepts:'success'}]};
 const red10=[d('d1','red',10,'d1',0),d('d2','red',10,'d1',1)];
 assert.equal(checkPayment(red10,cost,red10),null);
 assert.deepEqual(layoutPayment(red10,cost).assignments.map(x=>x.dieIds.length),[1,1]);
 assert.match(checkPayment([red10[0]],cost,red10),/linked/i);
 assert.match(checkPayment([d('d1','red',7)],cost),/slots/);
 assert.equal(checkPayment([d('d1','red',7),d('d2','red',9)],cost),null);
 assert.match(checkPayment([d('d1','red',3),d('d2','red',3)],cost),/slots/);
 assert.match(checkPayment([d('d1','blue',10),d('d2','blue',10)],cost),/slots/);
});
test('Mixed R1 + Any1 accepts the same red linked 10 in both compatible slots',()=>{
 const cost={slots:[{color:'red',accepts:'success'},{color:'any',accepts:'success'}]};
 const pair=[d('d1','red',10,'d1',0),d('d2','red',10,'d1',1)];
 assert.equal(checkPayment(pair,cost,pair),null);
 assert.equal(layoutPayment(pair,cost).complete,true);
});
test('A FLEX slot consumes one successful die OR TWO failures (including one failed linked pair)',()=>{
 const flex={slots:[{color:'any',accepts:'flexible'}]};
 const pair=[d('d1','brown',3,'d1',0),d('d2','brown',3,'d1',1)];
 assert.equal(checkPayment(pair,flex,pair),null);
 assert.deepEqual(layoutPayment(pair,flex).assignments[0].dieIds,['d1','d2']);
 assert.equal(checkPayment([d('d3','red',7)],flex),null);
 assert.equal(checkPayment([d('d3','red',3),d('d4','green',4)],flex),null);
 assert.match(checkPayment([d('d3','red',3)],flex),/slots/);
 assert.match(checkPayment([d('d1','red',10,'d1',0),d('d2','red',10,'d1',1)],flex),/slots/);
 const partial=layoutPayment([pair[0]],flex,true);
 assert.equal(partial.assignments[0].complete,false);
 assert.deepEqual(partial.assignments[0].dieIds,['d1']);
});
test('OPEN slots accept any failed die, but linked bodies still cannot be split',()=>{
 const open={slots:[{color:'red',accepts:'any'}]};
 assert.equal(checkPayment([d('d1','red',1)],open),null);
 assert.match(checkPayment([d('d1','blue',2)],open),/slots/);
 const linked=[d('d1','red',2,'d1',0),d('d2','red',2,'d1',1)];
 assert.match(checkPayment(linked,open,linked),/slots/);
 assert.equal(checkPayment(linked,{slots:[{color:'red',accepts:'any'},{color:'red',accepts:'any'}]},linked),null);
});
test('A dozen flexible slots with 24 failed dice matches without factorial backtracking',()=>{
 const candidates=Array.from({length:24},(_,i)=>d('d'+(i+1),i%2?'red':'blue',i%3+1));
 const cost={slots:Array.from({length:12},()=>({color:'any',accepts:'flexible'}))};
 const match=layoutPayment(candidates,cost);
 assert.equal(match?.complete,true);
 assert.equal(match?.assignments.length,12);
 assert.ok(match.assignments.every(s=>s.dieIds.length===2));
 assert.equal(checkPayment(candidates,cost),null);
});
test('Auto-pay picks complete linked groups and can use double failed dice for FLEX',()=>{
 let s=assign(setup(),d('d1','red',10,'d1',0),d('d2','red',10,'d1',1),d('d3','brown',4,'d3',0),d('d4','brown',4,'d3',1));
 assert.deepEqual(recommendedPayment(s,starter,'momentum'),['d1','d2']);
 let flex=recommendedPayment(s,starter,'intercept');
 assert.ok(flex);
 assert.equal(checkPayment(flex.map(id=>s.dice.find(d=>d.id===id)),starter.cards.find(c=>c.id==='intercept').action.cost,s.dice),null);
 assert.equal(new Set(flex).size,flex.length);
});
test('The equipped starter hand demonstrates STANDARD, FLEX and OPEN without redefining Aspects',()=>{
 const standard=starter.cards.find(c=>c.id==='momentum').action.cost.slots;
 const flex=starter.cards.find(c=>c.id==='intercept').action.cost.slots;
 const open=starter.cards.find(c=>c.id==='cover').action.cost.slots;
 assert.deepEqual(standard.map(s=>s.accepts),['success','success']);
 assert.deepEqual(flex.map(s=>s.accepts),['flexible','flexible']);
 assert.deepEqual(open.map(s=>s.accepts),['any']);
 assert.equal(checkPayment([d('d1','blue',2)],{slots:open}),null);
 assert.deepEqual(starter.cards.find(c=>c.id==='cover').action.aspectGrants,[{aspectId:'wrath',amount:1}]);
});
test('Action allocation is transactional and physically indivisible; unpay restores both bodies',()=>{
 let s=assign(setup(),d('d1','red',10,'d1',0),d('d2','red',10,'d1',1),d('d3','brown',4,'d3',0),d('d4','brown',4,'d3',1));
 const prior=structuredClone(s);
 let bad=dispatch(s,{type:'ALLOCATE_ACTION',cardId:'momentum',paymentIds:['d1']},starter);
 assert.equal(bad.ok,false);assert.match(bad.error,/linked/i);assert.deepEqual(s,prior);
 s=send(s,{type:'ALLOCATE_ACTION',cardId:'momentum',paymentIds:['d1','d2']});
 assert.equal(s.dice.filter(x=>x.zone==='On Card').length,2);
 assert.deepEqual(totals(contributions(s,starter)),{wrath:2});
 assert.equal(dispatch(s,{type:'USE_OPERATION',cardId:'cautious',dieId:'d1'},starter).ok,false);
 s=send(s,{type:'UNALLOCATE_ACTION',cardId:'momentum'});
 assert.ok(s.dice.every(x=>x.zone==='Pool'));
 assert.deepEqual(totals(contributions(s,starter)),{wrath:1});
});
test('Rerolling or recoloring a linked pair operates on the whole group, with fresh roll/doubling',()=>{
 let s=assign(setup(),d('d1','red',10,'d1',0),d('d2','red',10,'d1',1));
 s=send(s,{type:'USE_OPERATION',cardId:'cautious',dieId:'d2'});
 assert.equal(s.dice.find(x=>x.id==='d1').zone,'Removed');
 assert.equal(s.dice.find(x=>x.id==='d2').zone,'Removed');
 const next=wholeGroups(s.dice.filter(x=>x.zone==='Pool'));
 assert.equal(next.length,1);
 assert.ok(next[0].every(x=>x.value===next[0][0].value));
 assert.ok([1,2].includes(next[0].length));
 assert.equal(dispatch(s,{type:'USE_OPERATION',cardId:'cautious',dieId:next[0][0].id},starter).ok,false);
});
test('Banking a linked pair preserves BOTH bodies and their values into the next turn',()=>{
 let s=assign(setup(),d('d1','red',10,'d1',0),d('d2','red',10,'d1',1));
 s=send(s,{type:'USE_OPERATION',cardId:'guarded',dieId:'d2'});
 assert.deepEqual(groupMembers(s,s.dice.find(x=>x.id==='d1')).map(x=>x.zone),['Stored','Stored']);
 s=send(s,{type:'COMMIT_TURN'});s=send(s,{type:'END_TURN'});
 assert.equal(s.phase,'ready');assert.equal(s.dice.length,2);
 assert.equal(s.dice.every(x=>x.zone==='Stored'),true);
 s=send(s,{type:'CHOOSE_APPROACH',cardId:'aggressive'});
 s=send(s,{type:'RESOLVE_TACTICS'});
 s=send(s,{type:'ROLL_POOL'});
 const stored=groupMembers(s,s.dice.find(x=>x.id==='d1'));
 assert.equal(stored.length,2);
 assert.deepEqual(stored.map(x=>x.value),[10,10]);
 assert.ok(stored.every(x=>x.zone==='Pool'));
 // Banking the same pair next turn is permitted if the Operation is available again.
 s=send(s,{type:'USE_OPERATION',cardId:'guarded',dieId:'d1'});
 assert.equal(stored.every(x=>s.dice.find(d=>d.id===x.id).zone==='Stored'),true);
});
test('Prepared Actions still grant Aspects, execute in any order, and remain after fizzle',()=>{
 let s=assign(setup(),d('d1','red',10,'d1',0),d('d2','red',10,'d1',1),d('d3','blue',7),d('d4','green',7));
 s=allocate(s,'momentum');s=allocate(s,'pattern');s=allocate(s,'cover');
 assert.deepEqual(totals(contributions(s,starter)),{wrath:3,dread:1,echo:1});
 s=send(s,{type:'COMMIT_TURN'});s=send(s,{type:'SKIP_ACTION',cardId:'pattern'});
 assert.deepEqual(totals(contributions(s,starter)),{wrath:3,dread:1,echo:1});
 s=send(s,{type:'EXECUTE_ACTION',cardId:'cover',targetId:'hound'});
 s=send(s,{type:'EXECUTE_ACTION',cardId:'momentum',targetId:'cultist'});
 assert.equal(s.actors.find(x=>x.id==='cultist').hpCurrent,2);
 assert.equal(s.actors.find(x=>x.id==='hound').hpCurrent,2);
 s=send(s,{type:'ACTIVATE_INNATE',tierId:'raven-warning',targetId:null});
 assert.equal(s.player.defense,2);
 s=send(s,{type:'END_TURN'});
 assert.deepEqual(totals(contributions(s,starter)),{});
});
test('Aspect contributions never derive from linked dice, failures, banking or operations',()=>{
 let s=setup(),base=totals(contributions(s,starter));
 assert.deepEqual(base,{wrath:1});
 s=send(s,{type:'USE_OPERATION',cardId:'guarded',dieId:s.dice.find(d=>d.zone==='Pool').id});
 assert.deepEqual(totals(contributions(s,starter)),base);
 assert.ok(contributions(s,starter).every(x=>x.category==='approach'||x.category==='action'));
});
test('Stored dice are excluded from extra doubling, and turn-boundary dice history resets',()=>{
 let s=setup();
 const stored=s.dice.find(d=>d.zone==='Pool');
 s=send(s,{type:'USE_OPERATION',cardId:'guarded',dieId:stored.id});
 const group=groupMembers(s,s.dice.find(d=>d.id===stored.id));
 s=send(s,{type:'COMMIT_TURN'});s=send(s,{type:'END_TURN'});
 assert.equal(s.dice.length,group.length);
 s=send(s,{type:'CHOOSE_APPROACH',cardId:'cautious'});
 s=send(s,{type:'RESOLVE_TACTICS'});s=send(s,{type:'ROLL_POOL'});
 assert.equal(s.dice.filter(d=>d.linkGroup===stored.linkGroup).length,group.length);
});
test('Replay v4, pinned workspace and deterministic linked/operation commands remain verifiable',()=>{
 const ws=w(),commands=[{type:'CHOOSE_APPROACH',cardId:'aggressive'},{type:'RESOLVE_TACTICS'},{type:'ROLL_POOL'}];
 let s=startGame(ws,10851);
 for(const cmd of commands)s=send(s,cmd,ws);
 const bankable=s.dice.find(x=>x.zone==='Pool');
 const bank={type:'USE_OPERATION',cardId:'guarded',dieId:bankable.id};
 s=send(s,bank,ws);commands.push(bank);
 const candidates=['momentum','pattern','cover','intercept'];
 for(const cardId of candidates){const ids=recommendedPayment(s,ws,cardId);if(ids===null)continue;const action={type:'ALLOCATE_ACTION',cardId,paymentIds:ids};s=send(s,action,ws);commands.push(action);}
 for(const cmd of [{type:'COMMIT_TURN'},...s.committedActions.map(x=>({type:'SKIP_ACTION',cardId:x.cardId})),{type:'END_TURN'}]){
  s=send(s,cmd,ws);commands.push(cmd);
 }
 const b=exportReplay(ws,10851,commands),result=replay(b);
 assert.equal(b.schemaVersion,4);assert.equal(b.engineVersion,'tabletop-v0.6');
 assert.equal(result.matched,true);assert.equal(checkpoint(s),checkpoint(result.state));
 const wrong=structuredClone(b);wrong.checkpoints[2]='f00ff00f';assert.equal(replay(wrong).matched,false);
 const legacy=structuredClone(b);legacy.schemaVersion=3;assert.throws(()=>replay(legacy),/Unsupported replay/);
});
test('Legacy workspaces migrate from numeric-success costs to physical slots, preserving Aspects',()=>{
 const old=w();old.schemaVersion=3;old.ruleset='tabletop-v0.5';
 old.cards.find(x=>x.id==='momentum').action.cost={successes:0,colors:{red:2}};
 old.cards.find(x=>x.id==='pattern').action.cost={successes:1};
 old.cards.find(x=>x.id==='intercept').action.cost={successes:2};
 for(const c of old.cards)if(c.tactic)delete c.tactic.doubling;
 const converted=migrateWorkspace(old);
 assert.equal(converted.schemaVersion,4);
 assert.equal(converted.ruleset,'tabletop-v0.6');
 assert.deepEqual(converted.cards.find(x=>x.id==='momentum').action.cost.slots,[{color:'red',accepts:'success'},{color:'red',accepts:'success'}]);
 assert.equal(converted.cards.find(x=>x.id==='pattern').action.cost.slots.length,1);
 assert.equal(validateWorkspace(converted).ok,true);
 assert.deepEqual(converted.cards.find(x=>x.id==='momentum').action.aspectGrants,[{aspectId:'wrath',amount:1}]);
});
