import type {Workspace} from '../domain/types.js';
/** Non-destructive V0.1 migration: keep bespoke Approach/Action cards as exceptions.
 * This prevents saved player-authored Actions from disappearing during the v0.2 UI redesign. */
export function migrateWorkspace(value:unknown):unknown{
  if(!value||typeof value!=='object'||Array.isArray(value))return value;
  const v=value as {format?:string;schemaVersion?:number;ruleset?:string};
  if(v.format==='revelation-mechanics-lab'&&v.schemaVersion===1&&v.ruleset==='baseline-v0'){
    const copy=structuredClone(v) as Workspace;
    copy.schemaVersion=2;copy.ruleset='tabletop-v0.2';
    return copy;
  }
  return value;
}
