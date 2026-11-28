import {writeFileSync} from 'node:fs';
import {starter} from '../dist/content/starter.js';
writeFileSync(new URL('../starter_workspace.json',import.meta.url),JSON.stringify(starter,null,2)+'\n');
