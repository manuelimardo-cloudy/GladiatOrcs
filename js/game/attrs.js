// Puntos de atributo: fuerza (str), agilidad (agi) e inteligencia (int).
// Los puntos iniciales de cada clase y lo que suma cada punto están en balance_orcos.js (CLASES y ATTR_PER).
const ATTR_KEYS=Object.keys(ATTR_PER);
// Devuelve una copia de m con lo que aportan sus puntos de atributo sumado a los stats derivados.
function withAttrs(m){if(!m)return m;const o={...m};
 for(const a of ATTR_KEYS)if(m[a])for(const k in ATTR_PER[a])o[k]=(o[k]||0)+m[a]*ATTR_PER[a][k];
 return o}
// Suma (k=1) o resta (k=-1) los stats de m a un jugador. Toda fuente de puntos (clase, objetos, etc.) pasa por acá.
// El redondeo evita que se acumulen errores de decimales al comprar y vender.
function addMods(pl,m,k=1){if(!m)return;const d=withAttrs(m);
 for(const a of MOD_KEYS)if(d[a])pl[a]=Math.round(((pl[a]||0)+k*d[a])*1e4)/1e4;
 pl.hp=Math.min(pl.max,pl.hp+(k>0&&d.max||0));pl.mp=Math.min(pl.mmp,pl.mp+(k>0&&d.mmp||0))}
