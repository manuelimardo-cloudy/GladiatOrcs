// =====================================================================
//  BALANCE DE LOS ORCOS Y SUS ARMAS
//  Los enemigos y las oleadas están en balance_monstruos.js.
//  Cambiá los números, guardá el archivo y recargá el juego (F5).
//  Los decimales van con PUNTO (1.5, no 1,5). No borres comas ni corchetes.
// =====================================================================

// #####################################################################
//  CLASES
//
//  CÓMO LEER LOS NÚMEROS
//  - Tiempos en segundos. Distancias y radios en unidades del juego. Ángulos en grados.
//  - Porcentajes como fracción: 0.25 = 25 %.
//  - dm = multiplicador. El daño de ataque (AD) NO se multiplica por clase: es el número de la columna "AD",
//    y los objetos y pociones se le suman directo.
//  - Habilidades: columna "base hab" x "dm" + Poder de habilidad (AP) x "ap". No dependen del AD.
//
//  % DE AP (todo lo que empieza con "ap")
//  - Es la parte del Poder de habilidad que suma cada poder, como fracción: 1 = 100 % del AP, 0.5 = 50 %, 0 = no suma nada.
//  - Va junto al número al que acompaña y cuenta igual que él: si ese número es por golpe, por segundo, por pulso o
//    total, el "ap" también. Las mejoras por nivel de la habilidad NO lo multiplican: solo suben la parte base.
//  - ap, apNova, apBurn, apMin, apMax, apImpacto, apDot = daño.
//  - apCura, apEscudo = PUNTOS de vida / escudo que suma cada punto de AP (0.5 = +50 % del AP).
//  - apRobo, apReduccion, apBloqueo = suman al PORCENTAJE de al lado por cada punto de AP
//    (0.001 = +0.1 puntos de % por cada punto de AP, o sea +5 % con 50 de AP).
//  - El golpe básico usa AD, no AP.
//  - "slow" y "frena" = fracción de velocidad que CONSERVA el enemigo (0.2 = ralentiza 80 %).
//  - Los números de efecto de abajo son los de NIVEL 1. Cada nivel siguiente suma +15 % a la parte base (no al AP).
//    La recarga y el maná de abajo también son los de NIVEL 1 (ver recargaPorNivel y costoManaPorNivel).
//  - Los textos del menú principal y de la sala que describen cada clase NO se actualizan solos.
//  - Si falta una coma o un corchete en este archivo, el juego no arranca.
// #####################################################################

// ===== PERSONAJE (igual para todas las clases) =====
//  La vida, el maná y el AD (iniciales y por nivel) son por clase: están en las últimas columnas de CLASES.
const PERSONAJE = {
  velocidad: 8.25,           // velocidad de movimiento
  critico: 0.10,             // probabilidad de golpe crítico
  criticoMult: 2,            // multiplicador de daño de un crítico
  manaPorSegundo: 1.6,       // regeneración de maná base
  dashRecarga: 4.5,          // segundos para recuperar una barra de dash
  frenaLeve: 0.75,           // flechas del arco y golpe punzante (contra jugadores)
  frenaMedia: 0.5,           // orbe del druida y gancho del nigromante

  // Al subir de nivel
  curaPorNivel: 0.08,        // vida y maná que se restauran
  xpPrimerNivel: 40,
  xpCrecimiento: 1.4,        // cada nivel pide x1.4 de experiencia

  // Mejoras de habilidades
  mejoraPorNivel: 0.15,      // +15 % de efecto base por cada nivel de habilidad después del 1
  recargaPorNivel: 0.08,     // -8 % de recarga por cada nivel después del 1 (se acumula multiplicando)
  costoManaPorNivel: 0.20,   // +20 % de costo de maná por cada nivel después del 1
};

// ===== ATRIBUTOS: qué suma cada punto =====
//  max = vida, hpR = vida por segundo, def = defensa, as = velocidad de ataque, mmp = maná, mpR = maná por segundo
const ATTR_PER = {
  str: { max: 5, hpR: 0.3 },     // fuerza
  agi: { def: 1, as: 0.03 },     // agilidad
  int: { mmp: 10, mpR: 0.3 },    // inteligencia
};

// ===== ESTADÍSTICAS BASE DE CADA CLASE =====
//  golpes  = golpes básicos por segundo
//  arco   = ángulo del golpe cuerpo a cuerpo (0 = no golpea en arco)
//  alcance = alcance cuerpo a cuerpo; en las clases a distancia es solo el que usa la IA
//            (el alcance real del disparo está en el bloque de cada clase)
//  vMov / vAtq = velocidad de movimiento / de ataque extra
//  robo    = robo de vida
//  dashes  = barras de dash
//  fue, agi, int = puntos de atributo iniciales
//  arena   = multiplicador de daño de la clase en la arena (PvP)
//  vida / maná = vida y maná máximos iniciales (los puntos de fue e int se suman encima)
//  vida/niv, maná/niv, AD/niv = vida máx, maná máx y AD que se ganan al subir de nivel
//  AD      = daño de ataque a nivel 1 (lo que pega el golpe básico, antes de objetos)
//  arena hab = multiplicador extra del daño de las HABILIDADES en la arena (se suma a "arena": se multiplican)
//  base hab  = daño base FIJO de las HABILIDADES (no sube con el nivel ni depende del golpe básico).
//             Cada habilidad pega (base hab + Poder de habilidad) x su "dm"
//  NO cambies el orden de las filas.
const CLASES = [
// nombre                      golpes   arco  alcance  vMov  vAtq  robo  dashes  fue agi int  arena  vida  maná  vida/niv  maná/niv  AD/niv    AD      arena hab  base hab
  ['Hacha guerrera',           1.8018,  140,   2.6,    0.1,  0.2,  0,   1,     0,  0,  0,   0.74,  100,  100,    15,       10,      4,       19,       0,       18.9   ],
  ['Mazo de chamán',           1.0909,   90,   3.12,   0,    0,    0,      1,     0,  0,  0,   0.89,  100,  100,    15,       10,      6,       30,       0,       30.24  ],
  ['Arco de cazador',          1.4,       0,  16,      0.1,    0,    0,      2,     0,  0,  0,   1.05,  100,  100,    15,       10,      3.8,       10,       0,      17.01  ],
  ['Báculo de druida',         1.33333, 100,   2.8,    0,    0,    0,      1,     0,  0,  0,   1,     100,  100,    15,       10,      3,       16,       0,       15.54  ],
  ['Garras',                   2,       120,   2.6,    0.1,  0.1,  0,      2,     0,  0,  0,   0.80,  100,  100,    15,       10,      4,       17,       0,       17.01  ],
  ['Escudo de guardián',       3.1036,  140,   2.6,    0,    0,    0,      1,     0,  0,  0,   1.4,   100,  100,    15,       10,      2,       9,        0,       8.505  ],
  ['Báculo de mago de fuego',  0.9009,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.55,  100,  100,    15,       10,      7,       32,       0,      32.2   ],
  ['Pociones de alquimia',     1.087,     0,  13,      0,    0,    0,      1,     0,  0,  0,   1.2,   100,  100,    15,       10,      2.5,       18,       0,       29.82  ],
  ['Martillo a dos manos',     1.34144, 160,   3,      0,    0,    0,      1,     0,  0,  0,   1,  100,  100,    15,       10,      6,       24,      0,       23.66  ],
  ['Lanza a dos manos',        2.12162,   0,   3,      0,    0,    0,      1,     0,  0,  0,   0.9,   100,  100,    15,       10,      6,       27,       0,      26.95  ],
  ['Báculo de mago de hielo',  1.2012,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.5,   100,  100,    15,       10,      7,       33,       0,       32.62  ],
  ['Vara de nigromante',       2.64234,   0,  18,      0,    0,    0,      1,     0,  0,  0,   0.5,   100,  100,    15,       10,      4.5,       21,       0,       21.49  ],
  ['Dagas dobles',             2.1,  80,   2.8,      0,    0,    0,      1,     0,  0,  0,   0.35,   100,  100,    15,       10,      5,       23,       0,         28     ],
  ['Orbe de ilusiones',        1.4,     0,   8,      0.3,    0,    0.1,      2,     0,  0,  0,   0.75,  100,  100,    15,       10,      6,       34,       0,       28     ],
  ['Libro del brujo',          1.1,     0,  14,      0,      0,    0,        1,     0,  0,  0,   0.45,  100,  100,    15,       10,      2,       1,        0,       20     ],
  ['Windblade Master',         2,     100,   2.8,    0.1,    0,    0,        2,     0,  0,  0,   0.45,  100,  100,    15,       10,      4.5,       22,       0,       20     ],
];

// ===== RECARGA Y MANÁ DE LAS HABILIDADES =====
//  Tres filas por clase, en el mismo orden que CLASES. NO cambies el orden.
const HABILIDADES = [
// habilidad                    recarga  maná
  // Hacha guerrera
  ['Torbellino',                 5.16667, 22.5 ],
  ['Trance de guerra',          15,       20   ],
  ['Grito',                     11,       25   ],
  // Mazo de chamán
  ['Tótem de fuego',             5,       22.5 ],
  ['Tótem sanador',             12,       25   ],
  ['Tótem de garra de piedra',  10,       25   ],
  // Arco de cazador
  ['Lluvia de flechas',          8,       25   ],
  ['Flecha penetrante',          3.5,       9  ],
  ['Flechas envenenadas',       35,       31.25],
  // Báculo de druida
  ['Raíces enredadoras',         4.16667, 25   ],
  ['Rejuvenecer',                4,       20   ],
  ['Stoneskin',                  6,       13   ],
  // Garras
  ['Sed de sangre',             20,       31.25],
  ['Rasgar',                     6,       18.75],
  ['Golpe punzante',             4,       22.5 ],
  // Escudo de guardián
  ['Golpe de escudo',            5,       30   ],
  ['Círculo defensivo',          7,       25   ],
  ['Posición defensiva',        15,       40   ],
  // Mago de fuego
  ['Esfera de fuego',            8,       22   ],
  ['Nova de fuego',             10,       28   ],
  ['Pies en llamas',             1,        0   ],   // su maná se configura en FIRE.feet
  // Alquimia
  ['Poción de curación',         9,       20   ],
  ['Poción de stuneo',           9,       20   ],
  ['Poción de guerra',           9,       20   ],
  // Martillo
  ['Pisotón eléctrico',          9,       17   ],
  ['Golpe de mazo',              5,       12   ],
  ['Ruptura',                   14,       20   ],
  // Lanza
  ['Lounge attack',              6,       18   ],
  ['Estocada múltiple',         14,       21   ],
  ['Embestida lancera',         19,       18   ],
  // Mago de hielo
  ['Ola de frío',                6,       20   ],
  ['Ventisca',                  14,       25   ],
  ['Cubo de hielo',             20,       35   ],
  // Nigromante
  ['Escudo de hueso',           10,       20   ],
  ['Invocar esqueletos',        18,       22   ],
  ['Gancho espectral',          20,       25   ],
  // Dagas dobles
  ['Cuchilla maligna',          11,       20   ],
  ['Stealth',                   14,       25   ],
  ['Stab & slash',              25,       25   ],
  // Ilusionista (el maná de MOVER el clon se configura en ILUSION.clon.manaMover)
  ['Alma gemela',                6, 45 ],
  ['Estrella fugaz',             4, 13   ],
  ['Nova de magia',             13, 24],
  // Brujo
  ['Bola de sangre',             6.5, 20],
  ['Detonar marcas',            25, 25],
  ['Salto de miedo',            11, 35],
  // Windblade Master
  ['Clon de corte',             11, 20],
  ['Cortes de viento',           7, 18],
  ['Salto de viento',           16, 30],
];

// ===== HACHA GUERRERA =====
const HACHA = {
  torbellino: { golpes: 3, dur: 0.91667, radio: 4, dm: 1, ap: 1 },          // dm y ap = por giro
  grito: { radio: 7, stun: 2.2, empuje: 2 },
};
//  apRobo = lo que cada punto de AP suma a "heal"
//  heal = daño recibido que cura, taken = daño extra recibido, dealt = daño extra, ms / as = vel. de mov. / ataque
const TRANCE = { dur: 7, heal: 0.6, apRobo: 0, taken: 0.2, dealt: 0.35, ms: 0.2, as: 0.1 };

// ===== MAZO DE CHAMÁN =====
const TOTEMS = {
  colocar: { def: 4.5, max: 7 },                                    // distancia a la que se colocan
  fuego: { dur: 25, cada: 1, alcance: 5, dm: 0.4, ap: 0.4, novaRadio: 6, novaDm: 0.6, apNova: 0.6 },   // dm y ap = por disparo
  sanador: { dur: 10, radio: 6.6, cura: 0.045, apCura: 0 },          // cura = vida máx por segundo; apCura = por segundo
  piedra: { dur: 6, radio: 5.1, escudo: 60, apEscudo: 0 },          // escudo y apEscudo = puntos totales durante todo el tótem
};

// ===== ARCO DE CAZADOR =====
const ARCO = {
  flecha: { vel: 25, alcance: 20.3, frenaDur: 5 },
  lluvia: { def: 6, max: 12, radio: 4, dur: 3.75, dm: 6, ap: 6, mejora: 0.1, manaExtra: 2 },   // dm y ap = daño total
  penetrante: { dm: 3.2, ap: 3.2, vel: 57, alcance: 25 },
  // daño al impactar = base x impacto + AP x apImpacto; veneno = base x dot + AP x apDot. No usan "base hab" ni el golpe básico. frenesiIntervalo = tiempo entre flechas (0.45 = 55 % menos)
  veneno: { dur: 30, base: 14, impacto: 0.3375, apImpacto: 0.3375, dot: 0.4725, apDot: 0.4725, dotDur: 3, frenesiIntervalo: 0.45, frenesiDur: 11.66667 },
};

// ===== BÁCULO DE DRUIDA =====
const DRUIDA = {
  orbe: { dm: 0.68, vel: 27, alcance: 12.15, radio: 2.2, frenaDur: 0.2 },
  raices: { def: 7, max: 14, radio: 3, dm: 3, ap: 3, dur: 6, pulsos: 10, inmoviliza: 3, cast: 1.7 },      // dm y ap = daño total
  rejuvenecer: { cura: 0.2, apCura: 0, dur: 10, pulsos: 60 },                           // cura = % de vida faltante; apCura = puntos totales
};
const STONESKIN = { dur: 3.5, shield: 40, apEscudo: 0, r: 6, dm: 2.5, ap: 2.5 };   // shield y apEscudo = puntos de escudo; r, dm y ap = explosión

// ===== GARRAS =====
const GARRAS = {
  sed: { dur: 13, robo: 0.25, apRobo: 0 },
  rasgar: { golpes: 3, cada: 0.4, dm: 1.6, ap: 1.6, arco: 110, alcance: 5 },   // dm y ap = por zarpazo
  punzante: { carga: 0.9, dmMin: 1, apMin: 1, dmMax: 5, apMax: 5, largoMin: 5, largoMax: 13, ancho: 0.6, velCargando: 0.5 },
};

// ===== ESCUDO DE GUARDIÁN =====
// stun / pared = segundos aturdido (pared: si el empuje lo estrella contra un muro, pilar o borde); empuje = distancia del empujón; dash = distancia previa al golpe
const GOLPE_ESCUDO = { vidaMax: 0.65, dm: 0.5, ap: 0.5, arco: 180, stun: 1.5, pared: 4.5, empuje: 1.5, dash: 2.5, dashVel: 22 };   // daño = 65 % de la vida máx + base hab x dm + AP x ap
// Devolver proyectiles con un clic durante el Círculo defensivo. ventana = margen (s) entre el clic y la entrada del proyectil al círculo;
// espera = mínimo entre intentos; extra = segundos que gana el círculo por proyectil; margenOnline = margen extra para invitados (lag); dm = multiplicador del daño devuelto
const DEVOLVER = { ventana: 0.19, espera: 0.8, extra: 0.3, margenOnline: 0.15, dm: 1.1 };
const GCIR = { r: 3.5, dur: 2, block: 0.45, apBloqueo: 0 };      // círculo defensivo
const DSTANCE = { dur: 13, regen: 5, apCura: 0, cut: { melee: 0.40, proj: 0.7, skill: 0.3 } };   // posición defensiva; regen y apCura = vida por segundo

// ===== MAGO DE FUEGO =====
const FIRE = {
  ball: { r: 2.5, size: 0.42, sp: 18, rng: 12, dm: 1, mp: 0.025 },   // golpe básico; mp = % del maná máx por disparo; slow = ralentización por impacto (acumulable hasta stacks), slowDur = segundos
  big: { r: 5, size: 0.94, sp: 18, rng: 12, dm: 5, ap: 1, burn: { dur: 3, dm: 2, ap: 2, tick: 0.5 }, dot: { pct: 0.1, dur: 5, tick: 0.5 } },  // dot: al impactar, 10% del daño hecho como quemadura durante 5 s
  nova: { r: 10, n: 4, chan: 1.5, dm: 1.7, ap: 1.7 },                     // n novas en chan segundos; dm y ap cada una
  feet: { ms: 0.4, drain: 0.0375, ramp: 0.01, max: 0.075, dur: 5, cd: 15 },            // gasta drain del maná máx por segundo, sube ramp hasta max
};

// ===== ALQUIMIA =====
const ALC = {
  sp: 14, def: 7, rng: 12,
  basic: { r: 2.5 },
  heal: { r: 5, dur: 6, tick: 0.5, pct: 0.08, apCura: 0 },   // pct = vida máx curada en cada pulso; apCura = puntos por pulso
  stun: { r: 4, dur: 3.0, dm: 2.4, ap: 2.4 },
  war: { r: 4, dur: 6, cut: 0.4, as: 0.25, dmg: 0.25 },
};

// ===== MARTILLO A DOS MANOS =====
const HAMMER = {
  stomp: { r: 3, stun: 3, dm: 2, ap: 2 },
  // empuje = unidades de knockback; stunPared = segundos de aturdimiento si el empujado choca contra una pared
  mace: { arc: 180, r: 4, dm: 3, ap: 3, slow: 0.2, dur: 3.5, empuje: 4.5, stunPared: 3.5 },
  // stun = aturdimiento al impactar; ms / msDur = vel. de mov. extra y su duración al golpear a un orco rival (además recupera 1 barra de stamina)
  rupture: { len: 12, r: 2, dm: 4, ap: 4, wall: 4, from: 1.2, thick: 0.45, stun: 0.3, ms: 0.2, msDur: 3 },
};

// ===== LANZA A DOS MANOS =====
const SPEAR = {
  passive: { ms: 0.14, dur: 8, max: 6 },                                // vel. de mov. por stack al golpear a un orco rival
  basic: { len: 4, w: 1.2 },
  lunge: { dash: 5, speed: 80, delay: 0.6, len: 10, w: 0.9, dm: 4, ap: 4 },
  multi: { arc: 90, r: 7, dur: 4, n: 16, dm: 8, ap: 8, stacks: 3 },                // dm y ap = daño total
  charge: { dur: 15, ms: 0.25, msIn: 0.85, seek: 12, cone: 180, r: 5, stun: 2.9, dm: 2, ap: 2, spin: 0.45 },
};

// ===== MAGO DE HIELO =====
const ICE = {
  passive: 0.15,                                        // daño extra a enemigos enfriados
  chill: { dur: 8, slow: 0.85 },
  ball: { r: 2.5, size: 0.42, sp: 9, rng: 12, dm: 1, mp: 0.025, slow: 0.05, stacks: 3, slowDur: 4 },   // golpe básico; mp = % del maná máx por disparo
  // Ola de frío: golpes = proyectiles, cada = segundos entre uno y otro, rng = alcance, r = radio del área, dm y ap = daño de CADA uno, root = segundos inmovilizado
  wave: { golpes: 3, cada: 1, sp: 24, rng: 18, size: 0.6, r: 2.5, dm: 0.65, ap: 0.65, root: 1.1 },
  blizzard: { r: 3, def: 6, rng: 12, dur: 7, dm: 1.8, ap: 1.8, tick: 0.5, slow: 0.2, slowDur: 0.2 },   // dm y ap = por segundo
  cube: { dur: 3.5, r: 2 },
};

// ===== NIGROMANTE =====
const NECRO = {
  passive: 0.1,                                         // robo de vida (solo en la arena)
  bolt: { sp: 50, rng: 15, mp: 0.01 },   // mp = % del maná máx por disparo
  shield: { dur: 10, cut: 0.15, lowCut: 0.4, apReduccion: 0, low: 0.5, chance: 0.3, root: 3.5 },
  skel: { max: 5, hp: 45, dur: 16, dm: 1.4, ap: 1.4, iv: 0.8, seek: 10, spd: 2.5, rad: 0.65, reach: 0.47 },        // hp = vida de cada esqueleto; iv = segundos entre golpes
  hook: { sp: 18, rng: 12, w: 1, dm: 4.5, ap: 4.5, pull: 4, pullTime: 0.2, slow: 0.9, boost: 3, boostBy: 0.35, leap: 0.3 },
};

// ===== DAGAS DOBLES =====
const DAGAS = {
  // pasiva: daño extra al golpear por la espalda. arco = grados detrás del objetivo que cuentan como espalda
  espalda: { extra: 0.30, arco: 120 },
  // vuela a la misma velocidad que el tiro del nigromante (NECRO.bolt.sp). ancho = medio ancho del impacto
  // dur = segundos del debuff (y de la velocidad ganada); vel = velocidad que gana el daguero; slow = velocidad que CONSERVA el objetivo
  // vidaMax = fracción de la vida máxima del objetivo que quita, repartida en "pulsos" durante "danoDur" segundos
  // ap = daño extra TOTAL (AP x ap) repartido en los mismos pulsos; se suma al % de vida
  cuchilla: { alcance: 15, ancho: 0.4, dur: 10, vel: 0.2, slow: 0.85, vidaMax: 0.25, ap: 0, danoDur: 5, pulsos: 10 },
  // sinDano = segundos sin recibir daño para poder usarlo; vel = velocidad que CONSERVA; ataque / poder = multiplicador al salir
  sigilo: { dur: 14, sinDano: 3, vel: 0.75, ataque: 4.5, poder: 2 },
  tajo: { arco: 80, alcance: 5, dm: 2, ap: 2 },
};

// ===== ILUSIONISTA (orbe de ilusiones) =====
const ILUSION = {
  // golpe básico: tajo fino en línea recta hacia el cursor que pega "demora" segundos después. ancho = medio ancho.
  // Si el tajo propio y el del clon golpean al mismo enemigo, lo ralentizan (slow = velocidad que CONSERVA)
  corte: { largo: 6, ancho: 0.45, demora: 0.7, dm: 1, slow: 0.5, slowDur: 0.6 },
  // Alma gemela. dm = fracción del daño que imita el clon (ataque básico, Estrella y Nova). def / max = distancia a la que se coloca.
  // manaMover = maná para moverlo en nivel 1
  clon: { dm: 0.55, def: 6, max: 12, manaMover: 10 },
  // dano = daño en NIVEL 1; ap = parte del Poder de habilidad que suma (igual en todos los niveles).
  // extra = daño recibido de más por cada marca
  estrella: { dano: 45, ap: 1, alcance: 14, vel: 45, radio: 2.5, extra: 0.10, dur: 8, max: 4 },
  // dano = daño por segundo en NIVEL 1; ap = parte del Poder de habilidad que suma por segundo.
  // apCura = puntos de vida por segundo por cada punto de AP, con la misma condición que "cura".
  // cura = vida máxima por segundo que recupera mientras algún enemigo esté dentro de las DOS auras a la vez
  nova: { dano: 20, ap: 0.3, radio: 5, dur: 6, tick: 0.5, cura: 0.6, apCura: 0 },
};

// ===== BRUJO (libro flotante) =====
//  "dano" = daño en NIVEL 1; "ap" = parte del Poder de habilidad que suma en todos los niveles (0.2 = 20 %). El golpe básico usa la columna "AD".
const BRUJO = {
  // golpe básico: bola de sangre pequeña que atraviesa enemigos, paredes y pilares. Cada impacto aplica 1 carga de maldición
  orbe: { vel: 22, alcance: 14, radio: 0.3 },
  // pasiva: cada carga hace "dano" a lo largo de "dur" segundos (en un golpe cada "tick"). Una carga nueva renueva la duración
  maldicion: { dano: 40, ap: 0.2, dur: 6, tick: 0.5, max: 6 },
  // Bola de sangre: atraviesa enemigos (los pilares la detienen). dano = total, repartido en "pulsos" durante "dur" segundos
  bola: { dano: 60, ap: 0, dur: 3, pulsos: 10, vel: 13, alcance: 16, radio: 1.6, cargas: 2 },
  // Detonar marcas: canal = segundos de canalización; vel = velocidad que CONSERVA mientras canaliza; con 1 carga hace "dano" y cada carga extra suma "extra" (0.8 = 80 % de ese daño)
  detonar: { dano: 70, ap: 0.65, extra: 0.8, canal: 1.5, vel: 0.6 },
  // Salto de miedo: dist = recorrido; vel = x velocidad de movimiento; radio = explosión; fear = segundos de miedo;
  // fearVel = velocidad que CONSERVA el atemorizado (0.2 = ralentiza 80 %). rastroSlow = velocidad que CONSERVA quien pisa la sangre
  salto: { dist: 9, vel: 10, radio: 5, dano: 10, ap: 1, cargas: 2, fear: 3, fearVel: 0.3,
    rastroDur: 4, rastroAncho: 1.6, rastroSlow: 0.65, rastroSlowDur: 1, rastroCargas: 1 },
};

// ===== WINDBLADE MASTER (espada de viento) =====
//  "dano" = daño en NIVEL 1; "ap" = parte del Poder de habilidad que suma en todos los niveles (0.15 = 15 %).
//  "orcos" = rivales (arena); "monstruos" = enemigos de las oleadas. Su pasiva y los clones del salto solo actúan contra orcos.
//  vel / velClon = unidades por unidad de tiempo del juego, como en las otras clases.
const VIENTO = {
  // golpe básico en combo. dm = multiplicador del AD de cada golpe (los dos primeros son tajos en arco; el tercero, el corte que vuela).
  // ventana = segundos desde el último tajo, sin atacar, tras los que el combo vuelve a empezar; recarga = segundos sin atacar después del corte
  combo: { dm: [1, 0.7, 1.6], ventana: 1.8, recarga: 0.8 },
  corte: { alcance: 8, vel: 28, ancho: 1.1 },
  // sangrado del corte (daño TOTAL de cada carga, acumulable). curaOrco / curaMonstruo = parte del daño hecho que cura
  sangrado: { dano: 95, ap: 0.15, dur: 3, cada: 0.5, curaOrco: 0.8, curaMonstruo: 0.15 },
  // pasiva. apVel = velocidad de movimiento por punto de AP (0.001 = +0.1 %); robo = velocidad robada con básicos a orcos (+ apRobo por AP)
  pasiva: { apVel: 0.001, robo: 0.05, apRobo: 0.001, roboDur: 3 },
  // los dos tajos devuelven UN proyectil. activo: false lo apaga; recarga = segundos hasta poder devolver otro; ventana = segundos que dura; dm = multiplicador del daño devuelto
  devolver: { activo: true, recarga: 4, ventana: 0.16, alcanceExtra: 0.4, dm: 1 },
  // Clon de corte: dist = largo del dash; demora = segundos antes de que el clon salga a buscarte; slow = velocidad que CONSERVA
  clon: { dist: 12, vel: 60, ancho: 1.2, demora: 1, velClon: 40, dano1: 60, ap1: 0.2, dano2: 65, ap2: 0.45, slow: 0.8, slowDur: 2 },
  // Cortes de viento: extra = daño de sangrado de más (+ apExtra por punto de AP: 0.003 = +0.3 %)
  cortes: { dur: 6, ataques: 4, extra: 0.2, apExtra: 0.003 },
  // Salto de viento. golpes = ataques de cada clon (+ apGolpes por punto de AP, redondeado hacia abajo);
  // velClon = veces TU velocidad; clonVida = segundos máximos que dura un clon
  salto: { def: 7, max: 10, aire: 1, radio: 3.5, dano: 60, ap: 1, clonDano: 10, clonAp: 0.15, golpes: 3, apGolpes: 0.02, cada: 0.5, velClon: 2, alcanceClon: 1.4, clonVida: 8 },
};

// ===== ARENA (PvP) =====
//  El multiplicador de daño de cada clase está en la columna "arena" de CLASES.
const AJUSTES_ARENA = {
  dano: 0.45,                // multiplicador de todo el daño entre jugadores
  curacion: 0.6,             // multiplicador de curaciones y escudos
  controles: 0.8,            // duración de aturdimientos e inmovilizaciones
  nivelesExtra: 3,           // niveles de estadísticas con los que se empieza
  puntos: 2,                 // puntos de habilidad para repartir
  posicionDefensiva: { melee: 0.3, proj: 0.5, skill: 0.2 },
  pocionGuerraReduccion: 0.25,
  frenesiIntervalo: 0.85,    // arco: tiempo entre flechas durante el frenesí
  frenesiDur: 9,
  maxTotemsFuego: 5,
};
