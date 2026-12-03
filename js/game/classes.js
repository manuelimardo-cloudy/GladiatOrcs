// Builds the class tables the game uses from the numbers in balance_orcs.js. Edit that file, not this file.
// balance_orcs.js is written in seconds; WPN.cd and CDM_BASE are game time units (seconds x TS).
const round4=v=>Math.round(v*1e4)/1e4;

// --- Skill levels ---
// In balance_orcs.js any number of a skill can be a list with one value per level. At load the list is moved to block._lv and the
// block keeps the level-1 number, so a plain read is always a number. nv()/lvAt() give the block at a skill level.
const SK_MAX=CHARACTER.levelMaxAbility;
const lvCheck=(v,name)=>{if(v.length!==SK_MAX||v.some(x=>typeof x!='number'||!isFinite(x)))throw Error('balance_orcs.js: '+name+' must be a list of '+SK_MAX+' numbers (one per level)')};
function lvInit(o,name){for(const k of Object.keys(o)){const v=o[k];if(k=='_lv')continue;
 if(Array.isArray(v)){lvCheck(v,name+'.'+k);(o._lv||(o._lv={}))[k]=v;o[k]=v[0]}else if(v&&typeof v=='object')lvInit(v,name+'.'+k)}}
for(const[name,o]of Object.entries({'AXE':AXE,'TRANCE':TRANCE,'TOTEMS':TOTEMS,'BOW':BOW,'DRUID.roots':DRUID.roots,'DRUID.rejuvenate':DRUID.rejuvenate,
 'STONESKIN':STONESKIN,'CLAWS':CLAWS,'SHIELD_BASH':SHIELD_BASH,'DEFLECT':DEFLECT,'GCIR':GCIR,'DSTANCE':DSTANCE,'FIRE.big':FIRE.big,'FIRE.nova':FIRE.nova,'FIRE.feet':FIRE.feet,
 'ALC.heal':ALC.heal,'ALC.stun':ALC.stun,'ALC.war':ALC.war,'HAMMER':HAMMER,'SPEAR.lunge':SPEAR.lunge,'SPEAR.multi':SPEAR.multi,'SPEAR.charge':SPEAR.charge,
 'ICE.wave':ICE.wave,'ICE.blizzard':ICE.blizzard,'ICE.cube':ICE.cube,'NECRO.shield':NECRO.shield,'NECRO.skel':NECRO.skel,'NECRO.hook':NECRO.hook,
 'DAGGERS.blade':DAGGERS.blade,'DAGGERS.stealth':DAGGERS.stealth,'DAGGERS.slash':DAGGERS.slash,'ILLUSION.clone':ILLUSION.clone,'ILLUSION.star':ILLUSION.star,'ILLUSION.nova':ILLUSION.nova,
 'WARLOCK.ball':WARLOCK.ball,'WARLOCK.detonate':WARLOCK.detonate,'WARLOCK.jump':WARLOCK.jump,'WINDBLADE.clone':WINDBLADE.clone,'WINDBLADE.cuts':WINDBLADE.cuts,'WINDBLADE.jump':WINDBLADE.jump,'BARD.war':BARD.war,'BARD.heal':BARD.heal,'BARD.dance':BARD.dance,'BARD.drums':BARD.drums,'BARD.leap':BARD.leap,'PRIEST.orb':PRIEST.orb,'PRIEST.shield':PRIEST.shield,'PRIEST.nova':PRIEST.nova,'MUD.exposure':MUD.exposure,'MUD.charge':MUD.charge,'MUD.tide':MUD.tide,'ARENA_SETTINGS':ARENA_SETTINGS}))lvInit(o,name);
const lvClamp=n=>Math.min(SK_MAX,Math.max(1,n|0));
// Block o (and its nested blocks) with the values of level n.
const LV_CACHE=new Map();
function lvAt(o,n){n=lvClamp(n);if(n==1||!o||typeof o!='object')return o;let c=LV_CACHE.get(o);if(!c)LV_CACHE.set(o,c=[]);
 if(!c[n]){const r=c[n]={...o};for(const k in r)if(k!='_lv'&&r[k]&&typeof r[k]=='object')r[k]=lvAt(r[k],n);if(o._lv)for(const k in o._lv)r[k]=o._lv[k][n-1]}
 return c[n]}
// Level of pl's skill i (a skill not learned yet reads as level 1, for previews and tooltips).
const skLv=(i,pl=P)=>lvClamp(pl&&pl.up?pl.up[i]:1);
const nv=(o,i,pl=P)=>lvAt(o,skLv(i,pl));

// What each weapon is (not balance), same order as CLASSES.
const WPN_KIND=[{},{},{bow:1},{druid:1},{claw:1},{shield:1},{fire:1},{alc:1},{},{spear:1},{ice:1},{necro:1},{dagger:1},{illu:1},{lock:1},{wind:1},{bard:1},{priest:1},{mud:1}];
const WPN=CLASSES.map((c,i)=>{const[,aps,arc,rng,ms,as,vamp,sm]=c;return{arc,rng,cd:TS/aps,ms,as,vamp,sm,...WPN_KIND[i]}});
const DIFFICULTY_IDS=['easy','normal','hard','expert'];
if(CLASS_DIFFICULTY.length!==CLASSES.length||CLASS_DIFFICULTY.some(d=>!DIFFICULTY_IDS.includes(d)))throw Error('balance_orcs.js: CLASS_DIFFICULTY must have one of '+DIFFICULTY_IDS.join(', ')+' for each of the '+CLASSES.length+' classes');
const CLASS_ATTRS=CLASSES.map(c=>({str:c[8],agi:c[9],int:c[10]}));
const byClass=fn=>CLASSES.map((_,w)=>ABILITIES.slice(w*3,w*3+3).map(fn));
// Cooldown and mana per level: CD_LV[class][skill][level-1].
const lvList=(v,name)=>{if(!Array.isArray(v))return Array(SK_MAX).fill(v);lvCheck(v,name);return v};
const CD_LV=byClass(h=>lvList(h[1],h[0]+' (cooldown)')),MC_LV=byClass(h=>lvList(h[2],h[0]+' (mana)'));
const CDM_BASE=CD_LV.map(c=>c.map(l=>round4(l[0]*TS)));
const ARENA_CLS=CLASSES.map(c=>c[11]),ARENA_SKL=CLASSES.map(c=>c[18]);
const CLASS_BASE=CLASSES.map(c=>({hp:c[12],mp:c[13],hpLv:c[14],mpLv:c[15],dmgLv:c[16],dmg:c[17],hpR:c[19],mpR:c[20],hpRLv:c[21],mpRLv:c[22]}));
// Raises base regeneration by one level (HP/s and mana/s per class level).
const regenLv=pl=>{const b=CLASS_BASE[pl.w];pl.hpR=Math.round(((pl.hpR||0)+b.hpRLv)*1e4)/1e4;pl.mpBase=Math.round(((pl.mpBase||0)+b.mpRLv)*1e4)/1e4};
const {damage:ARENA_DMG,healing:ARENA_HEAL,controls:ARENA_CC,levelsExtra:ARENA_LV,points:ARENA_PTS,levelsPerRound:ARENA_LV_ROUND,positionDefensive:ARENA_STANCE,
 potionWarReduction:ARENA_WARCUT,frenzyInterval:ARENA_POIS_AS}=ARENA_SETTINGS;
// Ring radius for a match with n players (bots included).
const arenaRadius=n=>n>=ARENA_SETTINGS.bigPlayers?ARENA_SETTINGS.bigRadius:ARENA_SETTINGS.radius;
const ARENA_POIS_T=round4(ARENA_SETTINGS.frenzyDur*TS);
