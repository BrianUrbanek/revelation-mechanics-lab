import type {AspectContribution,GameState,Workspace,Threshold} from '../../domain/types.js';
export function contributions(state:GameState,workspace:Workspace):AspectContribution[]{
  if(state.phase==='ready')return [];
  const list:AspectContribution[]=[];
  for(const g of workspace.identity.nativeGrants)list.push({aspectId:g.aspectId,amount:g.amount,source:`${workspace.identity.name} · innate`,category:'identity'});
  const selected=workspace.cards.find(c=>c.id===state.selectedApproachId);
  for(const g of selected?.approach?.aspectGrants??[])list.push({aspectId:g.aspectId,amount:g.amount,source:`${selected?.name} · Approach`,category:'approach'});
  for(const d of state.dice){if(d.value===null||d.zone==='Removed'||d.originTurn!==state.turn)continue;
    for(const g of workspace.identity.diceListeners[d.color]??[]){
      const v=d.value;const yes=g.when==='any'||(g.when==='success'&&v>=7)||(g.when==='failure'&&v<7)||(g.when==='ten'&&v===10)||(g.when==='even'&&v%2===0)||(g.when==='odd'&&v%2===1);
      if(!yes)continue;list.push({aspectId:g.aspectId,amount:g.amount,source:`${d.id} · ${d.color} ${d.value} (${d.zone})`,category:'die'});}
  }
  return [...list,...state.aspectsFromEffects];
}
export function totals(list:AspectContribution[]):Record<string,number>{
  const result:Record<string,number>={};for(const c of list)result[c.aspectId]=(result[c.aspectId]??0)+c.amount;return result;
}
export function matchesThreshold(threshold:Threshold,values:Record<string,number>):boolean{
  return Object.entries(threshold).every(([k,v])=>(values[k]??0)>=v);
}
export function thresholdShortfall(threshold:Threshold,values:Record<string,number>):string[]{
  return Object.entries(threshold).filter(([id,needed])=>(values[id]??0)<needed).map(([id,needed])=>`${id} +${needed-(values[id]??0)}`);
}
