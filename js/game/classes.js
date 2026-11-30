// Builds the class tables the game uses from the numbers in balance.js. Edit balance.js, not this file.
// balance.js is written in seconds; WPN.cd and CDM_BASE are game time units (seconds x TS).
const round4=v=>Math.round(v*1e4)/1e4;
// What each weapon is (not balance), same order as CLASES.
const WPN_KIND=[{},{},{bow:1},{druid:1},{claw:1},{shield:1},{fire:1},{alc:1},{},{spear:1},{ice:1},{necro:1},{dagger:1}];
const WPN=CLASES.map((c,i)=>{const[,aps,dm,arc,rng,ms,as,vamp,sm]=c;return{arc,rng,dm,cd:TS/aps,ms,as,vamp,sm,bm:c[19],...WPN_KIND[i]}});
const CLASS_ATTRS=CLASES.map(c=>({str:c[9],agi:c[10],int:c[11]}));
const byClass=fn=>CLASES.map((_,w)=>HABILIDADES.slice(w*3,w*3+3).map(fn));
const CDM_BASE=byClass(h=>round4(h[1]*TS)),MC=byClass(h=>h[2]);
const ARENA_CLS=CLASES.map(c=>c[12]),ARENA_SKL=CLASES.map(c=>c[20]);
const CLASS_BASE=CLASES.map(c=>({hp:c[13],mp:c[14],hpLv:c[15],mpLv:c[16],dmgLv:c[17],dmg:c[18]}));
const {dano:ARENA_DMG,curacion:ARENA_HEAL,controles:ARENA_CC,nivelesExtra:ARENA_LV,puntos:ARENA_PTS,posicionDefensiva:ARENA_STANCE,
 pocionGuerraReduccion:ARENA_WARCUT,frenesiIntervalo:ARENA_POIS_AS,maxTotemsFuego:ARENA_FIRE_MAX}=AJUSTES_ARENA;
const ARENA_POIS_T=round4(AJUSTES_ARENA.frenesiDur*TS);
