// Shared by run.mjs: starts the game's dev server and drives headless Chromium pages that run js/dev/sim.js.
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const SLUG=['axe','shaman','bow','druid','claws','guardian','fire','alchemy','hammer','spear','ice','necro','daggers','illusion','warlock','windblade','bard','priest','mud'];

// three.js and peerjs come from CDNs; keep a local copy so the simulation runs offline and doesn't hit the network once per page.
const CDN=[[/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js/,'three.min.js'],[/cdn\.jsdelivr\.net\/npm\/peerjs@1\.5\.5\/dist\/peerjs\.min\.js/,'peerjs.min.js']];
async function cdnCache(url,name){const f=path.join(ROOT,'sim','.cache',name);
 if(!fs.existsSync(f)){fs.mkdirSync(path.dirname(f),{recursive:true});const r=await fetch(url);if(!r.ok)throw Error('no se pudo bajar '+url);fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()))}
 return fs.readFileSync(f)}

export function findChromium(){
 if(process.env.CHROMIUM)return process.env.CHROMIUM;
 const base=path.join(os.homedir(),'Library/Caches/ms-playwright'),alt=path.join(os.homedir(),'.cache/ms-playwright');
 for(const b of[base,alt]){if(!fs.existsSync(b))continue;
  for(const d of fs.readdirSync(b).filter(x=>/^chromium-\d+$/.test(x)).sort().reverse()){
   for(const rel of['chrome-mac/Chromium.app/Contents/MacOS/Chromium','chrome-linux/chrome','chrome-win/chrome.exe']){const f=path.join(b,d,rel);if(fs.existsSync(f))return f}}}
 return undefined}

export async function startServer(){
 const server=await createServer({root:ROOT,logLevel:'silent',server:{port:0,host:'127.0.0.1',open:false},clearScreen:false});
 await server.listen();const a=server.httpServer.address();
 return{server,url:'http://127.0.0.1:'+a.port+'/'}}

export async function launch(){
 const exe=findChromium();
 return chromium.launch({executablePath:exe,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio']})}

export async function openPage(browser,url,log=()=>{},extra=''){
 const ctx=await browser.newContext({viewport:{width:640,height:360}}),page=await ctx.newPage();
 for(const[re,name]of CDN){const body=await cdnCache(re==CDN[0][0]?'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js':'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',name);
  await page.route(re,r=>r.fulfill({body,contentType:'application/javascript'}))}
 await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
 page.on('pageerror',e=>log('[pageerror] '+e.message));
 await page.goto(url+'?sim=1'+extra,{waitUntil:'load'});
 await page.waitForFunction(()=>window.SIM&&window.SIM.ready,null,{timeout:60000});
 await page.waitForTimeout(800); // the game bakes its models 200 ms after loading; starting before that would change the random stream
 page.ctx=ctx;return page}
