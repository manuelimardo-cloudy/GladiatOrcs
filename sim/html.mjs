// Helpers to turn the markdown reports into a self-contained HTML page and open it in the browser.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

export const NAME=['Hacha','Mazo chamán','Arco','Druida','Garras','Guardián','Fuego','Alquimia','Martillo','Lanza','Hielo','Nigromante'];
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const inline=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])_([^_]+)_(?=[\s).,]|$)/g,'$1<i>$2</i>');

// Heat color for a win% (0-100): red = dominates, blue = loses, neutral around 50.
const heat=p=>{const d=Math.max(-1,Math.min(1,(p-50)/35));return d>=0?`rgba(239,68,68,${(d*.7).toFixed(2)})`:`rgba(59,130,246,${(-d*.7).toFixed(2)})`};

// Minimal markdown subset used by analyze.mjs: #/##, tables, bullet lists, paragraphs.
export function mdToHtml(md){
 const lines=md.split('\n'),o=[];let i=0;
 while(i<lines.length){const l=lines[i];
  if(/^# /.test(l)){o.push(`<h1>${inline(l.slice(2))}</h1>`);i++}
  else if(/^## /.test(l)){o.push(`<h2>${inline(l.slice(3))}</h2>`);i++}
  else if(l.startsWith('|')){const t=[];while(i<lines.length&&lines[i].startsWith('|'))t.push(lines[i++]);
   const cells=r=>r.replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
   const head=cells(t[0]),body=t.slice(2).map(cells),matrix=head[0]==='';
   o.push(`<div class="tw"><table${matrix?' class="matrix"':''}><thead><tr>${head.map(c=>`<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>`+
    body.map(r=>'<tr>'+r.map((c,k)=>{
     if(matrix&&k>0){const m=c.match(/^(\d+)[▲▼]?$/);if(m)return`<td style="background:${heat(+m[1])}" title="${esc(r[0].replace(/\*/g,''))} vs ${esc(head[k])}">${inline(c)}</td>`}
     const v=/fuerte/.test(c)?(/algo/.test(c)?' v-sf':' v-f'):/débil/.test(c)?(/algo/.test(c)?' v-sd':' v-d'):/parejo/.test(c)?' v-ok':'';
     return`<td class="${v.trim()}">${inline(c)}</td>`}).join('')+'</tr>').join('')+'</tbody></table></div>')}
  else if(/^- /.test(l)){o.push('<ul>');while(i<lines.length&&/^- /.test(lines[i]))o.push(`<li>${inline(lines[i++].slice(2))}</li>`);o.push('</ul>')}
  else if(l.trim()){o.push(`<p>${inline(l)}</p>`);i++}
  else i++}
 return o.join('\n')}

const CSS=`:root{--bg:#0f1115;--fg:#e6e8ee;--mut:#8b93a7;--card:#171a21;--line:#2a2f3a;--acc:#f5b942}
@media(prefers-color-scheme:light){:root{--bg:#f6f7f9;--fg:#1b1e25;--mut:#5d667a;--card:#fff;--line:#dde1e8}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:1200px;margin:0 auto;padding:24px}h1{font-size:24px;margin:0 0 4px}h2{font-size:17px;margin:32px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--line)}
p,li{color:var(--fg)}p em,i{color:var(--mut)}code{background:var(--card);border:1px solid var(--line);border-radius:4px;padding:0 4px;font-size:12px}
.tw{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:8px;margin:8px 0}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{padding:6px 10px;text-align:left;white-space:nowrap;border-bottom:1px solid var(--line)}
th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);position:sticky;top:0;background:var(--card)}tr:last-child td{border-bottom:0}tbody tr:hover{background:rgba(127,127,127,.08)}
table.matrix td,table.matrix th{text-align:center;padding:8px 6px}table.matrix td:first-child,table.matrix th:first-child{text-align:left}
.v-f{color:#ef4444;font-weight:600}.v-sf{color:#f59e0b}.v-d{color:#3b82f6;font-weight:600}.v-sd{color:#60a5fa}.v-ok{color:#22c55e}
nav{position:sticky;top:0;z-index:5;background:var(--bg);display:flex;gap:6px;padding:10px 24px;border-bottom:1px solid var(--line)}
nav button{background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:6px;padding:6px 14px;cursor:pointer;font:inherit}nav button.on{background:var(--acc);color:#111;border-color:var(--acc);font-weight:600}
section.tab{display:none}section.tab.on{display:block}.pos{color:#22c55e}.neg{color:#ef4444}`;

export const page=(title,body,tabs)=>`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body>${tabs?`<nav>${tabs.map((t,k)=>`<button data-t="${k}"${k?'':' class="on"'}>${esc(t)}</button>`).join('')}</nav>`:''}<main>${body}</main>
<script>const b=[...document.querySelectorAll('nav button')],s=[...document.querySelectorAll('section.tab')];const show=k=>{b.forEach((x,i)=>x.classList.toggle('on',i==k));s.forEach((x,i)=>x.classList.toggle('on',i==k));history.replaceState(null,'','#'+k)};b.forEach((x,i)=>x.onclick=()=>show(i));show(+location.hash.slice(1)||0)</script></body></html>`;

export function writeReportHtml(dir,md){const f=path.join(dir,'report.html');fs.writeFileSync(f,page('Reporte de balance',mdToHtml(md)));return f}

// Win rate per class (duel, no mirrors) of a run folder.
export function winRates(d){const M=fs.readFileSync(path.join(d,'results.jsonl'),'utf8').split('\n').filter(Boolean).map(JSON.parse),w=NAME.map(()=>0),n=NAME.map(()=>0);
 for(const m of M){if(m.mode!=2||m.cls.length!=2||m.cls[0]===m.cls[1])continue;const[a,b]=m.cls,sa=m.winner<0?.5:m.team[0]==m.winner?1:0;n[a]++;n[b]++;w[a]+=sa;w[b]+=1-sa}
 return w.map((x,i)=>n[i]?x/n[i]:null)}

export function compareHtml(da,db,la,lb){const A=winRates(da),B=winRates(db);
 const rows=NAME.map((nm,i)=>({nm,a:A[i],b:B[i]})).filter(r=>r.a!=null&&r.b!=null).sort((x,y)=>y.b-x.b);
 const pc=x=>(x*100).toFixed(1)+'%';
 return`<h1>Comparación</h1><p><i>Win% de cada clase: ${esc(la)} vs ${esc(lb)}</i></p><div class="tw"><table><thead><tr><th>Clase</th><th>${esc(la)}</th><th>${esc(lb)}</th><th>Cambio</th></tr></thead><tbody>`+
 rows.map(r=>{const d=(r.b-r.a)*100;return`<tr><td><b>${r.nm}</b></td><td style="background:${heat(r.a*100)}">${pc(r.a)}</td><td style="background:${heat(r.b*100)}">${pc(r.b)}</td><td class="${d>=0?'pos':'neg'}">${d>=0?'+':''}${d.toFixed(1)} pts</td></tr>`}).join('')+'</tbody></table></div>'}

export function openInBrowser(f){const [c,a]=process.platform=='darwin'?['open',[f]]:process.platform=='win32'?['cmd',['/c','start','',f]]:['xdg-open',[f]];
 try{spawn(c,a,{stdio:'ignore',detached:true}).on('error',()=>{}).unref()}catch{}}
