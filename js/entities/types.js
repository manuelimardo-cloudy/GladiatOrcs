// Enemy type table and unit collision radii.
const TS=.6; // game time units per real second
const TY=[
 {n:'mob_goblin',hp:76,dmg:7,sp:6.2,s:.62,xp:1.4,c:0x5a9e32,o:{skin:0x5a9e32,cloth:0x3a2820,eye:0xff3010,w:1,ear:1}},
 {n:'mob_archer',rg:1,hp:130,dmg:3.9,sp:3.8,s:1,xp:2.4,c:0xe3dcc8,o:{skin:0xe3dcc8,cloth:0xcfc7b0,eye:0x55e0ff,w:4,skel:1,quiver:1}},
 {n:'mob_brute',brute:1,hp:320,dmg:30,sp:3,s:1.7,xp:12,c:0x7a4a6a,o:{skin:0x7a4a6a,cloth:0x3b2a3f,eye:0xffe040,w:3,horn:1}},
 {n:'mob_slime',slime:1,hp:200,dmg:10,sp:4,s:1.1,xp:8,c:0x5ad66a,o:{}},
 {n:'mob_bomb',bomb:1,hp:90,dmg:35,sp:4.8,s:.9,xp:5,c:0xff6a10,o:{skin:0xc06010,cloth:0x2a1a08,eye:0xffff00,w:1}},
 {n:'mob_spectre',spec:1,hp:140,dmg:18,sp:5,s:1,xp:7,c:0x8060e0,o:{skin:0x9070d0,cloth:0x40308a,eye:0xffffff,w:2}},
 {n:'mob_scorpion',scorp:1,hp:260,dmg:22,sp:6.3,s:1.4,xp:10,c:0xc0a030,o:{skin:0xb09020,cloth:0x706030,eye:0xff4040,w:1}},
 {n:'mob_crate',crate:1,hp:30,dmg:0,sp:0,s:.9,xp:0,c:0x9a6a3a,o:{}},
 {n:'mob_goblin_dart_thrower',rg:1,hp:60,dmg:1.95,sp:5.5,s:.62,xp:1.4,c:0x6aae3a,o:{skin:0x6aae3a,cloth:0x4a2a5a,eye:0xffd030,w:7,ear:1}},
 {n:'mob_skeleton_warrior',hp:160,dmg:13,sp:4.2,s:1,xp:2.4,c:0xe3dcc8,o:{skin:0xe3dcc8,cloth:0x6a6a6a,eye:0x55e0ff,w:8,skel:1}},
 {n:'mob_dark_sorcerer',rg:1,shade:1,hp:150,dmg:10,sp:3.6,s:1.1,xp:8,c:0x7a40d0,o:{}},
 {n:'mob_minotaur',mino:1,hp:500,dmg:30,sp:5,s:1.65,xp:15,c:0x6a3a22,o:{cloth:0x7a1c18,eye:0xff2a10}}];
const CRS=[.6,.7,1.4,1.15,.85,.8,1.35,.75,.6,.7,.75,1.35],MASS=[.8,1,4,2.5,1,.8,3,99,.8,1,1,5],PCR=.75;
// Brute berserk: faster and tougher at low health (numbers in balance_monsters.js, NPC_ABILITIES.bruteFury).
const enraged=e=>!!e.t.brute&&e.hp<=e.max*NPC_ABILITIES.bruteFury.health;
// Display name of an enemy type. t.n is a stable logic id ('mob_archer'); the player-facing name comes from the i18n dictionaries ('mob.archer').
const mobName=t=>tl('mob.'+t.n.slice(4));
