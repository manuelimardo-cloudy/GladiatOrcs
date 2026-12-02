// Attribute points: strength (str), agility (agi) and intelligence (int).
// Each class's starting points and what each point adds are in balance_orcs.js (CLASSES and ATTR_PER).
const ATTR_KEYS=Object.keys(ATTR_PER);
// Returns a copy of m with what its attribute points contribute added to the derived stats.
function withAttrs(m){if(!m)return m;const o={...m};
 for(const a of ATTR_KEYS)if(m[a])for(const k in ATTR_PER[a])o[k]=(o[k]||0)+m[a]*ATTR_PER[a][k];
 return o}
// Adds (k=1) or subtracts (k=-1) the stats of m to a player. Every source of points (class, items, etc.) goes through here.
// Rounding keeps decimal errors from accumulating when buying and selling.
function addMods(pl,m,k=1){if(!m)return;const d=withAttrs(m);
 for(const a of MOD_KEYS)if(d[a])pl[a]=Math.round(((pl[a]||0)+k*d[a])*1e4)/1e4;
 pl.hp=Math.min(pl.max,pl.hp+(k>0&&d.max||0));pl.mp=Math.min(pl.mmp,pl.mp+(k>0&&d.mmp||0))}
