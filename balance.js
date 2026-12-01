// =====================================================================
//  BALANCE DEL JUEGO
//  Cambiá los números, guardá el archivo y recargá el juego (F5).
//  Los decimales van con PUNTO (1.5, no 1,5). No borres comas ni corchetes.
// =====================================================================

// ===== ENEMIGOS =====
//  pts   = cuánto cuesta en la oleada (más pts = salen menos y sueltan más oro)
//  peso  = qué tan seguido sale (0 = nunca)
//  tope  = % máximo de los puntos de la oleada que puede ocupar (100 = relleno, sin límite)
//  desde = primera oleada en la que puede salir
//  vida, daño, vel, xp = estadísticas en la oleada 1
const ENEMIGOS = [
// nombre                  pts  peso  tope  desde  vida   daño   vel    xp
  ['Goblin',                4,   10,   100,    1,    76,   7,     6.2,   1.4],
  ['Esqueleto guerrero',    7,    8,   100,    1,   150,   13,    5,   2.4],
  ['Goblin lanzadardos',    5,    6,    40,    1,    60,   1.95,  5.5,   1.4],
  ['Arquero',               8,    5,    40,    1,   130,   3.9,   3.8,   2.4],
  ['Bomba',                8,    5,    20,    1,    90,   38,    4.8,   5],
  ['Slime',                12,    5,    60,    1,   200,   10,    4,     8],
  ['Espectro',             12,    4,    55,    1,   140,   18,    4,     8],
  ['Escorpión',            10,    3,    55,    1,   300,   25,    6.1,  8],
  ['Bruto',                11,    3,    35,    1,   420,   30,    4,    12],
  ['Hechicero sombrío',    7,    4,    50,    1,   180,   11,    3.9,  2.6],
  ['Minotauro',            18,    3,    30,    1,   500,   30,    5,    15],
];

// ===== HABILIDADES DE LOS ENEMIGOS =====
//  - Tiempos en segundos. Distancias y radios en unidades del juego. "vel" usa la misma escala que la tabla ENEMIGOS.
//  - dm = multiplicador del daño del enemigo (columna "daño" de ENEMIGOS, que crece con las oleadas).
//  - carga = tiempo de aviso antes del golpe. recarga = espera hasta volver a usarlo.
//  - distMin / distMax = a qué distancia del objetivo se animan a usarlo.
//  - La recarga se acorta con "habilidadesPorHumanoExtra" (GENERAL).
//  - Si falta una coma o un número, el juego no arranca o la habilidad falla.
const NPC_HAB = {
  // Goblin, Esqueleto guerrero, Bruto y demás cuerpo a cuerpo. carga = demora entre el gesto y el golpe
  cuerpoACuerpo: { carga: 0.35, cada: 1.83333 },

  // alcance = distancia desde la que disparan; vuelo = hasta dónde llega el proyectil
  arquero:      { alcance: 12, cada: 3, vel: 22, vuelo: 66 },
  lanzadardos:  { alcance: 12, cada: 3, vel: 22, vuelo: 66 },

  // Hechicero sombrío. Orbe que explota en área (daño = columna "daño") donde estaba el objetivo o al tocar a alguien
  hechicero:    { alcance: 11, cada: 3.2, vel: 13, radio: 2.2 },

  // Rayo del Hechicero: avisa en el piso y golpea toda la línea tras "carga". Daño = daño x dm (10 x 4.5 = 45 en la oleada 1)
  rayoSombrio: { distMax: 15, carga: 0.63, dm: 4.5, largo: 16, ancho: 1.8, recarga: 10 },

  // Cómo se mueven el arquero, el lanzadardos y el hechicero: se acercan hasta "acercarse" y retroceden si estás a menos de "cerca"
  // (hasta "lejos"). reaccion = demora en retroceder, duracion = máximo retrocediendo, velocidad = x su vel
  retirada: { acercarse: 10, cerca: 5, lejos: 7, reaccion: 1, duracion: 1.16667, descanso: 5, velocidad: 1.2 },

  // Slime. dano = puntos fijos (NO usa la columna "daño" ni crece con las oleadas)
  saltoSlime: { dano: 100, distMin: 2.2, distMax: 8, carga: 1.2, vuelo: 0.83333, radio: 3.2, recarga: 6, recargaInterrumpido: 3 },

  // Bomba. dmEnemigos = daño que su explosión le hace a otros enemigos
  explosionBomba: { distMax: 3, carga: 1, radio: 4, dm: 4.5, dmEnemigos: 0.5 },

  // Espectro. costoVida = fracción de su vida máxima que pierde al teletransportarse (0 = nada)
  teleportEspectro: { distMin: 2.5, distMax: 10, carga: 1.1, radio: 2.4, dm: 3.2, recarga: 4.5, costoVida: 0.35 },

  // Escorpión
  aguijonEscorpion: { distMin: 3, distMax: 15, carga: 1, dm: 3, vel: 70, alcance: 17.6, recarga: 3 },

  // Bruto. vida = se enfurece al bajar de esa fracción; vel = x velocidad; danoRecibido = x daño que recibe
  furiaBruto: { vida: 0.3, vel: 1.5, danoRecibido: 0.7 },

  // Minotauro: Estampida. Embiste hacia donde va caminando el objetivo. dano = puntos fijos (no crece con las oleadas)
  // vel = x su vel al embestir; largo = recorrido; ancho = ancho de la franja que golpea
  estampida: { dano: 85, distMin: 3, distMax: 12, carga: 0.4, vel: 5, largo: 18, ancho: 3.2, recarga: 8 },
};

// ===== OLEADAS =====
//  Cada fila es una oleada: agregar o borrar filas cambia cuántas oleadas tiene la partida.
//  mult  = multiplicador de puntos (1 = normal, 1.4 = pico, se marca con ⚠)
//  tipos = cuántas clases de enemigo se mezclan
const OLEADAS = [
// oleada  mult  tipos
  [ 1,     1.0,   2],
  [ 2,     1.0,   3],
  [ 3,     1.4,   3],
  [ 4,     1.1,   3],
  [ 5,     1.1,   4],
  [ 6,     1.5,   4],
  [ 7,     1.2,   4],
  [ 8,     1.2,   4],
  [ 9,     1.6,   4],
  [10,     1.3,   4],
  [11,     1.3,   5],
  [12,     1.7,   5],
  [13,     1.4,   5],
  [14,     1.4,   5],
  [15,     1.8,   5],
  [16,     2.0,   5],   // reservada para el boss final
];

// ===== GENERAL =====
const GENERAL = {
  puntosBase: 220,                 // puntos de la oleada 1
  crecimiento: 0.3,               // 0.12 = +12 % de puntos por oleada
  variacion: 0.2,                 // azar de ±8 % en los puntos
  extraPorJugador: 0.7,            // +60 % de puntos por cada jugador adicional (incluye IA)
  topeADistancia: 30,              // % máximo entre arqueros y lanzadardos juntos

  vidaPorOleada: 0.29,             // +27 % de vida de los enemigos por oleada
  danoPorOleada: 0.155,            // +13.5 % de daño por oleada
  vidaCajaPorOleada: 0.18,

  vidaPorHumanoExtra: 0.35,        // por cada jugador humano adicional
  danoPorHumanoExtra: 0.25,
  habilidadesPorHumanoExtra: 0.18,  // los enemigos usan sus habilidades más seguido

  segundosEntreEnemigos: 0.40,     // cada cuánto entra un enemigo por las puertas
  maxEnemigosVivos: 70,
  ptsPorMoneda: 5,                 // un enemigo suelta pts / 5 monedas (subir = menos oro)
};

// #####################################################################
//  CLASES
//
//  CÓMO LEER LOS NÚMEROS
//  - Tiempos en segundos. Distancias y radios en unidades del juego. Ángulos en grados.
//  - Porcentajes como fracción: 0.25 = 25 %.
//  - dm = multiplicador. El daño de ataque (AD) NO se multiplica por clase: es el número de la columna "AD",
//    y los objetos y pociones se le suman directo.
//  - Habilidades: (columna "base hab" + Poder de habilidad, AP) x "dm". No dependen del AD.
//  - "slow" y "frena" = fracción de velocidad que CONSERVA el enemigo (0.2 = ralentiza 80 %).
//  - Una habilidad en NIVEL 1 ya recibe una mejora: efecto x1.15, recarga x0.9 y maná x1.35
//    (ver mejoraPorNivel, recargaPorNivel y costoManaPorNivel). Los números de abajo son ANTES de eso.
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
  mejoraPorNivel: 0.15,      // +15 % de efecto por nivel de habilidad
  recargaPorNivel: 0.08,     // -10 % de recarga por nivel (se acumula multiplicando)
  costoManaPorNivel: 0.20,   // +35 % de costo de maná por nivel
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
  // Ilusionista. Con la mejora de nivel 1 quedan: recarga 6 / 4 / 13 s y maná 45 / 18 / 22
  // (el maná de MOVER el clon se configura en ILUSION.clon.manaMover)
  ['Alma gemela',                6.52174, 37.5 ],
  ['Estrella fugaz',             4.34783, 11   ],
  ['Nova de magia',             14.13044, 20.33333],
  // Brujo. Con la mejora de nivel 1 quedan: recarga 6.5 / 25 / 11 s y maná 20 / 25 / 35
  ['Bola de sangre',             7.06522, 16.66667],
  ['Detonar marcas',            27.17391, 20.83333],
  ['Salto de miedo',            11.95652, 29.16667],
];

// ===== HACHA GUERRERA =====
const HACHA = {
  torbellino: { golpes: 3, dur: 0.91667, radio: 4, dm: 1 },
  grito: { radio: 7, stun: 2.2, empuje: 2 },
};
//  heal = daño recibido que cura, taken = daño extra recibido, dealt = daño extra, ms / as = vel. de mov. / ataque
const TRANCE = { dur: 7, heal: 0.6, taken: 0.2, dealt: 0.35, ms: 0.2, as: 0.1 };

// ===== MAZO DE CHAMÁN =====
const TOTEMS = {
  colocar: { def: 4.5, max: 7 },                                    // distancia a la que se colocan
  fuego: { dur: 25, cada: 1, alcance: 5, dm: 0.4, novaRadio: 6, novaDm: 0.6 },
  sanador: { dur: 10, radio: 6.6, cura: 0.045 },                     // cura = vida máx por segundo
  piedra: { dur: 6, radio: 5.1, escudo: 60 },                       // escudo = puntos totales durante todo el tótem
};

// ===== ARCO DE CAZADOR =====
const ARCO = {
  flecha: { vel: 25, alcance: 20.3, frenaDur: 5 },
  lluvia: { def: 6, max: 12, radio: 4, dur: 3.75, dm: 6, mejora: 0.1, manaExtra: 2 },   // dm = daño total
  penetrante: { dm: 3.2, vel: 57, alcance: 25 },
  // impacto y dot son x (base + Poder de habilidad); no usan "base hab" ni el golpe básico. frenesiIntervalo = tiempo entre flechas (0.45 = 55 % menos)
  veneno: { dur: 30, base: 14, impacto: 0.3375, dot: 0.4725, dotDur: 3, frenesiIntervalo: 0.45, frenesiDur: 11.66667 },
};

// ===== BÁCULO DE DRUIDA =====
const DRUIDA = {
  orbe: { dm: 0.68, vel: 27, alcance: 12.15, radio: 2.2, frenaDur: 0.6 },
  raices: { def: 7, max: 14, radio: 3, dm: 3, dur: 6, pulsos: 10, inmoviliza: 3, cast: 2 },      // dm = daño total
  rejuvenecer: { cura: 0.2, dur: 10, pulsos: 60 },                                      // cura = % de vida faltante
};
const STONESKIN = { dur: 3.5, shield: 40, r: 6, dm: 2.5 };   // shield = puntos; r y dm = explosión

// ===== GARRAS =====
const GARRAS = {
  sed: { dur: 13, robo: 0.25 },
  rasgar: { golpes: 3, cada: 0.4, dm: 1.6, arco: 110, alcance: 5 },
  punzante: { carga: 0.9, dmMin: 1, dmMax: 5, largoMin: 5, largoMax: 13, ancho: 0.6, velCargando: 0.5 },
};

// ===== ESCUDO DE GUARDIÁN =====
// stun / pared = segundos aturdido (pared: si el empuje lo estrella contra un muro, pilar o borde); empuje = distancia del empujón; dash = distancia previa al golpe
const GOLPE_ESCUDO = { vidaMax: 0.65, dm: 0.5, arco: 180, stun: 1.5, pared: 4.5, empuje: 1.5, dash: 2.5, dashVel: 22 };   // daño = 65 % de la vida máx + 50 % de (base hab + AP)
// Devolver proyectiles con un clic durante el Círculo defensivo. ventana = margen (s) entre el clic y la entrada del proyectil al círculo;
// espera = mínimo entre intentos; extra = segundos que gana el círculo por proyectil; margenOnline = margen extra para invitados (lag); dm = multiplicador del daño devuelto
const DEVOLVER = { ventana: 0.19, espera: 0.8, extra: 0.3, margenOnline: 0.15, dm: 1.1 };
const GCIR = { r: 3.5, dur: 2, block: 0.45 };                    // círculo defensivo
const DSTANCE = { dur: 13, regen: 5, cut: { melee: 0.40, proj: 0.7, skill: 0.3 } };   // posición defensiva

// ===== MAGO DE FUEGO =====
const FIRE = {
  ball: { r: 2.5, size: 0.42, sp: 18, rng: 12, dm: 1, mp: 0.03 },   // golpe básico; mp = % del maná máx por disparo; slow = ralentización por impacto (acumulable hasta stacks), slowDur = segundos
  big: { r: 5, size: 0.94, sp: 18, rng: 12, dm: 5, burn: { dur: 3, dm: 2, tick: 0.5 }, dot: { pct: 0.1, dur: 5, tick: 0.5 } },  // dot: al impactar, 10% del daño hecho como quemadura durante 5 s
  nova: { r: 10, n: 4, chan: 1.5, dm: 1.7 },                              // n novas en chan segundos; dm cada una
  feet: { ms: 0.4, drain: 0.0375, ramp: 0.01, max: 0.075, dur: 5, cd: 15 },            // gasta drain del maná máx por segundo, sube ramp hasta max
};

// ===== ALQUIMIA =====
const ALC = {
  sp: 14, def: 7, rng: 12,
  basic: { r: 2.5 },
  heal: { r: 5, dur: 6, tick: 0.5, pct: 0.08 },        // pct = vida máx curada en cada pulso
  stun: { r: 4, dur: 3.0, dm: 2.4 },
  war: { r: 4, dur: 6, cut: 0.4, as: 0.25, dmg: 0.25 },
};

// ===== MARTILLO A DOS MANOS =====
const HAMMER = {
  stomp: { r: 3, stun: 3, dm: 2 },
  // empuje = unidades de knockback; stunPared = segundos de aturdimiento si el empujado choca contra una pared
  mace: { arc: 180, r: 4, dm: 3, slow: 0.2, dur: 3.5, empuje: 4.5, stunPared: 3.5 },
  // stun = aturdimiento al impactar; ms / msDur = vel. de mov. extra y su duración al golpear a un orco rival (además recupera 1 barra de stamina)
  rupture: { len: 12, r: 2, dm: 4, wall: 4, from: 1.2, thick: 0.45, stun: 0.3, ms: 0.2, msDur: 3 },
};

// ===== LANZA A DOS MANOS =====
const SPEAR = {
  passive: { ms: 0.14, dur: 8, max: 6 },                                // vel. de mov. por stack al golpear a un orco rival
  basic: { len: 4, w: 1.2 },
  lunge: { dash: 5, speed: 80, delay: 0.6, len: 10, w: 0.9, dm: 4 },
  multi: { arc: 90, r: 7, dur: 4, n: 16, dm: 8, stacks: 3 },                       // dm = daño total
  charge: { dur: 15, ms: 0.25, msIn: 0.85, seek: 12, cone: 180, r: 5, stun: 2.9, dm: 2, spin: 0.45 },
};

// ===== MAGO DE HIELO =====
const ICE = {
  passive: 0.15,                                        // daño extra a enemigos enfriados
  chill: { dur: 8, slow: 0.85 },
  ball: { r: 2.5, size: 0.42, sp: 9, rng: 12, dm: 1, mp: 0.03, slow: 0.05, stacks: 3, slowDur: 4 },   // golpe básico; mp = % del maná máx por disparo
  // Ola de frío: golpes = proyectiles, cada = segundos entre uno y otro, rng = alcance, r = radio del área, dm = daño de CADA uno, root = segundos inmovilizado
  wave: { golpes: 3, cada: 1, sp: 24, rng: 18, size: 0.6, r: 2.5, dm: 0.65, root: 1.1 },
  blizzard: { r: 3, def: 6, rng: 12, dur: 7, dm: 1.8, tick: 0.5, slow: 0.2, slowDur: 0.2 },   // dm = por segundo
  cube: { dur: 3.5, r: 2 },
};

// ===== NIGROMANTE =====
const NECRO = {
  passive: 0.1,                                         // robo de vida (solo en la arena)
  bolt: { sp: 50, rng: 15, mp: 0.03 },   // mp = % del maná máx por disparo
  shield: { dur: 10, cut: 0.15, lowCut: 0.4, low: 0.5, chance: 0.3, root: 3.5 },
  skel: { max: 5, hp: 45, dur: 16, dm: 1.4, iv: 0.8, seek: 10, spd: 2.5, rad: 0.65, reach: 0.47 },        // hp = vida de cada esqueleto; iv = segundos entre golpes
  hook: { sp: 18, rng: 12, w: 1, dm: 4.5, pull: 4, pullTime: 0.2, slow: 0.9, boost: 3, boostBy: 0.35, leap: 0.3 },
};

// ===== DAGAS DOBLES =====
const DAGAS = {
  // pasiva: daño extra al golpear por la espalda. arco = grados detrás del objetivo que cuentan como espalda
  espalda: { extra: 0.30, arco: 120 },
  // vuela a la misma velocidad que el tiro del nigromante (NECRO.bolt.sp). ancho = medio ancho del impacto
  // dur = segundos del debuff (y de la velocidad ganada); vel = velocidad que gana el daguero; slow = velocidad que CONSERVA el objetivo
  // vidaMax = fracción de la vida máxima del objetivo que quita, repartida en "pulsos" durante "danoDur" segundos
  cuchilla: { alcance: 15, ancho: 0.4, dur: 10, vel: 0.2, slow: 0.85, vidaMax: 0.25, danoDur: 5, pulsos: 10 },
  // sinDano = segundos sin recibir daño para poder usarlo; vel = velocidad que CONSERVA; ataque / poder = multiplicador al salir
  sigilo: { dur: 14, sinDano: 3, vel: 0.75, ataque: 4.5, poder: 2 },
  tajo: { arco: 80, alcance: 5, dm: 2 },
};

// ===== ILUSIONISTA (orbe de ilusiones) =====
const ILUSION = {
  // golpe básico: tajo fino en línea recta hacia el cursor que pega "demora" segundos después. ancho = medio ancho.
  // Si el tajo propio y el del clon golpean al mismo enemigo, lo ralentizan (slow = velocidad que CONSERVA)
  corte: { largo: 6, ancho: 0.45, demora: 0.7, dm: 1, slow: 0.5, slowDur: 0.6 },
  // Alma gemela. dm = fracción del daño que imita el clon (ataque básico, Estrella y Nova). def / max = distancia a la que se coloca.
  // manaMover = maná para moverlo, antes de la mejora de nivel (8.33 = 10 en nivel 1)
  clon: { dm: 0.55, def: 6, max: 12, manaMover: 8.33333 },
  // dano = daño en NIVEL 1 (suma además el Poder de habilidad). extra = daño recibido de más por cada marca
  estrella: { dano: 45, alcance: 14, vel: 45, radio: 2.5, extra: 0.10, dur: 8, max: 4 },
  // dano = daño por segundo en NIVEL 1; ap = parte del Poder de habilidad que suma por segundo.
  // cura = vida máxima por segundo que recupera mientras algún enemigo esté dentro de las DOS auras a la vez
  nova: { dano: 20, ap: 0.3, radio: 5, dur: 6, tick: 0.5, cura: 0.6 },
};

// ===== BRUJO (libro flotante) =====
//  "dano" = daño en NIVEL 1; "ap" = parte del Poder de habilidad que suma (0.2 = 20 %). El golpe básico usa la columna "AD".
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
