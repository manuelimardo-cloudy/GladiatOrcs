// Usage: yarn version:bump --patch | --minor | --major
import {readFileSync,writeFileSync} from 'node:fs';
import {nextVersion} from './release_git.mjs';
const file=new URL('../version.json',import.meta.url);
const kind=['major','minor','patch'].find(k=>process.argv.includes('--'+k));
if(!kind){console.error('Usage: yarn version:bump --patch | --minor | --major');process.exit(1)}
const cur=JSON.parse(readFileSync(file,'utf8')).version;
const next=nextVersion(cur,kind);
writeFileSync(file,JSON.stringify({version:next})+'\n');
console.log(`${cur} -> ${next}`);
