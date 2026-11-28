import {test} from 'node:test';
import assert from 'node:assert/strict';
test('pointer dragging stages an entire linked group, not one success from it',async()=>{
 const hooks={},root={innerHTML:'',addEventListener(name,fn){hooks['root-'+name]=fn},querySelector(){return null}};
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const drop={dataset:{dropAction:'momentum'},classList:{add(){},remove(){}},closest(){return this}};
 globalThis.document={querySelector:k=>k==='#app'?root:null,elementFromPoint:()=>drop};
 globalThis.window={addEventListener(name,fn){hooks['window-'+name]=fn},setTimeout(fn){fn()}};
 await import('../dist/main.js');
 const click=(key,value)=>{
  const attrs={[`data-${key}`]:value??''};
  hooks['root-click']({target:{closest:()=>({hasAttribute:k=>Object.hasOwn(attrs,k),getAttribute:k=>attrs[k]??null})}});
 };
 function drag(id,endpoint){
  drop.dataset=endpoint;
  hooks['root-pointerdown']({button:0,clientX:0,clientY:0,target:{closest:()=>({dataset:{draggableDie:id},disabled:false})}});
  hooks['window-pointermove']({clientX:30,clientY:30,preventDefault(){}});
  hooks['window-pointerup']({clientX:30,clientY:30});
 }
 click('choose','aggressive');
 const m=root.innerHTML.match(/class="linked-dice-token[^"]*" data-die="(d\d+)"/);
 assert.ok(m,'expected at least one linked group from seeded dice');
 const first=m[1];
 drag(first,{dropAction:'momentum'});
 assert.match(root.innerHTML,/ACTION PAYMENT/);
 assert.match(root.innerHTML,/class="action-drawer"/);
 assert.match(root.innerHTML,/staged/);
 assert.match(root.innerHTML,/⛓/);
 click('unstage-die',first);
 click('auto-pay');
 click('allocate');
 assert.match(root.innerHTML,/DRAFT TURN/);
 click('commit-turn');
 assert.match(root.innerHTML,/Execute in any order/);
 click('card','momentum');
 assert.match(root.innerHTML,/ACTION EXECUTION/);
 click('skip');
 click('verify');assert.match(root.innerHTML,/Replay verified/);
});
