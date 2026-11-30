// Puntos de atributo: fuerza (str), agilidad (agi) e inteligencia (int).
// Valores con los que empieza cada clase (mismo orden que el índice de arma, P.w).
const CLASS_ATTRS=[
 {str:0,agi:0,int:0}, // 0 Hacha guerrera
 {str:0,agi:0,int:0}, // 1 Mazo de chamán
 {str:0,agi:0,int:0}, // 2 Arco de cazador
 {str:0,agi:0,int:0}, // 3 Báculo de druida
 {str:0,agi:0,int:0}, // 4 Garras
 {str:0,agi:0,int:0}, // 5 Escudo de guardián
 {str:0,agi:0,int:0}, // 6 Báculo de mago de fuego
 {str:0,agi:0,int:0}, // 7 Pociones de alquimia
 {str:0,agi:0,int:0}, // 8 Martillo a dos manos
 {str:0,agi:0,int:0}, // 9 Lanza a dos manos
 {str:0,agi:0,int:0}, // 10 Báculo de mago de hielo
 {str:0,agi:0,int:0}  // 11 Vara de nigromante
];
// Lo que suma cada punto. max/hpR: vida y vida por segundo; def/as: defensa y velocidad de ataque (.03 = 3%);
// mmp/mpR: maná máximo y maná por segundo.
const ATTR_PER={str:{max:5,hpR:.3},agi:{def:1,as:.03},int:{mmp:10,mpR:.3}};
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
