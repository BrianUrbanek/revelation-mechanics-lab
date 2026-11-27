import {test} from 'node:test';
import assert from 'node:assert/strict';

test('pointer drag stages an Action payment without spending and can transmute a die via Operation',async()=>{
  const hooks={};const root={innerHTML:'',addEventListener(name,handler){hooks['root-'+name]=handler},querySelector(){return null}};
  const store=new Map();globalThis.localStorage={getItem:key=>store.get(key)??null,setItem:(k,v)=>store.set(k,v)};
  const drop={dataset:{dropAction:'momentum'},classList:{add(){},remove(){}},closest(){return this}};
  globalThis.document={querySelector:key=>key==='#app'?root:null,elementFromPoint:()=>drop};
  globalThis.window={addEventListener(name,handler){hooks['window-'+name]=handler},setTimeout(fn){fn()}};
  await import('../dist/main.js');
  const click=(key,value)=>{
    const attrs={[`data-${key}`]:value??''};
    const el={hasAttribute:k=>Object.hasOwn(attrs,k),getAttribute:k=>attrs[k]??null};
    hooks['root-click']({target:{closest:()=>el}});
  };
  const drag=(dieId,endpoint)=>{
    drop.dataset=endpoint;
    hooks['root-pointerdown']({button:0,clientX:0,clientY:0,target:{closest:()=>({dataset:{draggableDie:dieId},disabled:false})}});
    hooks['window-pointermove']({clientX:30,clientY:30,preventDefault(){}});
    hooks['window-pointerup']({clientX:30,clientY:30});
  };
  click('choose','aggressive');
  drag('d1',{dropAction:'momentum'});
  assert.match(root.innerHTML,/d1 · basic 7/); // staged, not committed
  assert.match(root.innerHTML,/1 \/ 1 successes staged/);
  assert.match(root.innerHTML,/class="action-drawer"/);
  assert.doesNotMatch(root.innerHTML,/Spent · Approach: aggressive/);
  click('unstage-die','d1');assert.match(root.innerHTML,/0 \/ 1 successes staged/);
  drag('d1',{dropOperation:'guarded'});
  assert.match(root.innerHTML,/Steady Breath/);
  assert.match(root.innerHTML,/transmuted basic → green from d1/);
  assert.match(root.innerHTML,/1\/1 USED/);
  assert.match(root.innerHTML,/data-die="d9"/);
  click('card','momentum');click('auto-pay');click('target','hound');click('execute');
  assert.match(root.innerHTML,/Ash Hound/);
  assert.match(root.innerHTML,/3\/4 HP/);
  assert.doesNotMatch(root.innerHTML,/class="action-drawer"/);
  click('verify');assert.match(root.innerHTML,/Replay verified/);
});
