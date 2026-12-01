// Usage: yarn version:bump --patch | --minor | --major
import {readFileSync,writeFileSync} from 'node:fs';
const file=new URL('../version.json',import.meta.url);
const kind=['major','minor','patch'].find(k=>process.argv.includes('--'+k));
if(!kind){console.error('Usage: yarn version:bump --patch | --minor | --major');process.exit(1)}
const cur=JSON.parse(readFileSync(file,'utf8')).version;
let [ma,mi,pa]=cur.split('.').map(Number);
if(kind==='major'){ma++;mi=0;pa=0}else if(kind==='minor'){mi++;pa=0}else pa++;
const next=`${ma}.${mi}.${pa}`;
writeFileSync(file,JSON.stringify({version:next})+'\n');
console.log(`${cur} -> ${next}`);
