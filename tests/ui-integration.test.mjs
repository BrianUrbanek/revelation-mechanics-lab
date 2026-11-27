import {test} from 'node:test';
import assert from 'node:assert/strict';

test('tabletop UI picks an Approach and rolls immediately, stages dice, plays an Action, and verifies replay',async()=>{
  const handlers={};const root={innerHTML:'',addEventListener(type,fn){handlers[type]=fn},querySelector(){return null}};
  const store=new Map();
  globalThis.localStorage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
  globalThis.document={querySelector:selector=>selector==='#app'?root:null};
  await import('../dist/main.js');
  const click=(key,value)=>{
    const attrs={[`data-${key}`]:value??''};
    const el={hasAttribute:k=>Object.hasOwn(attrs,k),getAttribute:k=>attrs[k]??null};
    handlers.click({target:{closest:()=>el}});
  };
  assert.match(root.innerHTML,/Choose your approach/);
  assert.match(root.innerHTML,/Tactics waiting to trigger/);
  assert.match(root.innerHTML,/assets\/revelation\/actors\/mara-idle.png/);
  assert.match(root.innerHTML,/Fragile Testimony/);
  assert.match(root.innerHTML,/class="world-summary"/);
  assert.doesNotMatch(root.innerHTML,/class="battle-center"/);
  assert.match(root.innerHTML,/class="tabletop-hand pre-roll"/);
  assert.match(root.innerHTML,/class="tabletop-dock is-idle"/);
  assert.doesNotMatch(root.innerHTML,/class="current-approach"/);
  assert.match(root.innerHTML,/assets\/revelation\/actors\/knife-cultist-idle.png/);
  assert.match(root.innerHTML,/assets\/revelation\/actors\/ash-hound-idle.png/);
  assert.match(root.innerHTML,/assets\/revelation\/icons\/aggressive.png/);
  click('choose','aggressive');
  assert.match(root.innerHTML,/Unselected Approaches → Operations/);
  assert.match(root.innerHTML,/class="tabletop-hand action-phase"/);
  assert.match(root.innerHTML,/class="current-approach"/);
  assert.match(root.innerHTML,/APPROACH<\/span><strong>Aggressive<\/strong>/);
  assert.match(root.innerHTML,/class="tabletop-dock is-idle"/);
  assert.equal((root.innerHTML.match(/class="hand-card /g)||[]).length,7,'three Operations and four Actions are the only playable cards');
  assert.match(root.innerHTML,/Reassess/);
  assert.match(root.innerHTML,/data-drop-operation="cautious"/);
  assert.match(root.innerHTML,/data-die="d1"/);
  assert.match(root.innerHTML,/Tactics → Actions/);
  click('card','momentum');assert.match(root.innerHTML,/Close Strike/);
  assert.doesNotMatch(root.innerHTML,/class="tabletop-dock is-idle"/);
  click('auto-pay');assert.match(root.innerHTML,/successes staged/);
  assert.match(root.innerHTML,/Resolve Momentum/);
  click('execute');assert.match(root.innerHTML,/attack destroys 1 clues/);
  click('verify');assert.match(root.innerHTML,/Replay verified/);
  click('end-turn');assert.match(root.innerHTML,/Choose your approach/);
  click('view','editor');assert.match(root.innerHTML,/Author freely/);
  assert.match(root.innerHTML,/Validate, save and restart experiment/);
  click('edit','guarded');assert.match(root.innerHTML,/Steady Breath/); // operation authoring content
  click('view','about');assert.match(root.innerHTML,/Turn contract/);
});
