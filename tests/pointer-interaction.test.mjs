import {test} from 'node:test';
import assert from 'node:assert/strict';
test('drag/drop stages a die for Action allocation, then execution stays separate',async()=>{
 const hooks={},root={innerHTML:'',addEventListener(name,fn){hooks['root-'+name]=fn},querySelector(){return null}};
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const drop={dataset:{dropAction:'cover'},classList:{add(){},remove(){}},closest(){return this}};
 globalThis.document={querySelector:k=>k==='#app'?root:null,elementFromPoint:()=>drop};
 globalThis.window={addEventListener(name,fn){hooks['window-'+name]=fn},setTimeout(fn){fn()}};
 await import('../dist/main.js');
 const click=(key,value)=>{
  const attrs={[`data-${key}`]:value??''};
  hooks['root-click']({target:{closest:()=>({hasAttribute:k=>Object.hasOwn(attrs,k),getAttribute:k=>attrs[k]??null})}});
 };
 function drag(dieId,endpoint){
  drop.dataset=endpoint;
  hooks['root-pointerdown']({button:0,clientX:0,clientY:0,target:{closest:()=>({dataset:{draggableDie:dieId},disabled:false})}});
  hooks['window-pointermove']({clientX:30,clientY:30,preventDefault(){}});
  hooks['window-pointerup']({clientX:30,clientY:30});
 }
 click('choose','aggressive');
 drag('d1',{dropAction:'cover'});
 assert.match(root.innerHTML,/ACTION PAYMENT/);
 assert.match(root.innerHTML,/class="action-drawer"/);
 // The staged die remains in Pool until it is purchased.
 assert.match(root.innerHTML,/data-unstage-die="d1"/);
 click('unstage-die','d1');
 click('auto-pay');
 click('allocate');
 assert.match(root.innerHTML,/DRAFT TURN/);
 assert.match(root.innerHTML,/ALLOCATED/);
 click('commit-turn');
 assert.match(root.innerHTML,/Execute in any order/);
 click('card','cover');
 assert.match(root.innerHTML,/ACTION EXECUTION/);
 click('target','hound');click('execute');
 assert.match(root.innerHTML,/COMMITTED TURN/);
 assert.doesNotMatch(root.innerHTML,/class="action-drawer"/);
 click('verify');assert.match(root.innerHTML,/Replay verified/);
});
