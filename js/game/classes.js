// Builds the class tables the game uses from the numbers in balance_orcos.js. Edit that file, not this file.
// balance_orcos.js is written in seconds; WPN.cd and CDM_BASE are game time units (seconds x TS).
const round4=v=>Math.round(v*1e4)/1e4;
// What each weapon is (not balance), same order as CLASES.
const WPN_KIND=[{},{},{bow:1},{druid:1},{claw:1},{shield:1},{fire:1},{alc:1},{},{spear:1},{ice:1},{necro:1},{dagger:1},{illu:1},{lock:1},{wind:1}];
const WPN=CLASES.map((c,i)=>{const[,aps,arc,rng,ms,as,vamp,sm]=c;return{arc,rng,cd:TS/aps,ms,as,vamp,sm,hab:c[19],...WPN_KIND[i]}});
const CLASS_ATTRS=CLASES.map(c=>({str:c[8],agi:c[9],int:c[10]}));
const byClass=fn=>CLASES.map((_,w)=>HABILIDADES.slice(w*3,w*3+3).map(fn));
const CDM_BASE=byClass(h=>round4(h[1]*TS)),MC=byClass(h=>h[2]);
const ARENA_CLS=CLASES.map(c=>c[11]),ARENA_SKL=CLASES.map(c=>c[18]);
const CLASS_BASE=CLASES.map(c=>({hp:c[12],mp:c[13],hpLv:c[14],mpLv:c[15],dmgLv:c[16],dmg:c[17]}));
const {dano:ARENA_DMG,curacion:ARENA_HEAL,controles:ARENA_CC,nivelesExtra:ARENA_LV,puntos:ARENA_PTS,posicionDefensiva:ARENA_STANCE,
 pocionGuerraReduccion:ARENA_WARCUT,frenesiIntervalo:ARENA_POIS_AS,maxTotemsFuego:ARENA_FIRE_MAX}=AJUSTES_ARENA;
const ARENA_POIS_T=round4(AJUSTES_ARENA.frenesiDur*TS);
