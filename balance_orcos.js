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
//  - El daño de ataque (AD) NO se multiplica por clase: es el número de la columna "AD",
//    y los objetos y pociones se le suman directo.
//  - Habilidades: "dano" es el daño REAL de la habilidad; al pegar se suma Poder de habilidad (AP) x "ap". No dependen del AD.
//  - "dm" (solo en golpes básicos, clon y proyectiles devueltos) = multiplicador.
//
//  % DE AP (todo lo que empieza con "ap")
//  - Es la parte del Poder de habilidad que suma cada poder, como fracción: 1 = 100 % del AP, 0.5 = 50 %, 0 = no suma nada.
//  - Va junto al número al que acompaña y cuenta igual que él: si ese número es por golpe, por segundo, por pulso o
//    total, el "ap" también.
//  - ap, apNova, apBurn, apMin, apMax, apImpacto, apDot = daño.
//  - apCura, apEscudo = PUNTOS de vida / escudo que suma cada punto de AP (0.5 = +50 % del AP).
//  - apRobo, apReduccion, apBloqueo = suman al PORCENTAJE de al lado por cada punto de AP
//    (0.001 = +0.1 puntos de % por cada punto de AP, o sea +5 % con 50 de AP).
//  - El golpe básico usa AD, no AP.
//  - "slow" y "frena" = fracción de velocidad que CONSERVA el enemigo (0.2 = ralentiza 80 %).
//  NIVELES DE HABILIDAD (de 1 a 5, PERSONAJE.nivelMaxHabilidad)
//  - Un número suelto vale igual en todos los niveles.  radio: 4
//  - Una lista da un valor por nivel, del 1 al 5.          dano: [18.9, 21.2, 23.8, 26.8, 31.2]
//  - Lo que está escrito es lo que se usa: no hay multiplicadores escondidos.
//  - Cualquier número de una habilidad puede ser una lista (también "ap", recarga y maná). Las listas van de 5 en 5.
//  - Los golpes básicos y las pasivas no suben de nivel: ahí va un número suelto.
//  - Los textos del menú principal y de la sala que describen cada clase NO se actualizan solos.
//  - Si falta una coma o un corchete en este archivo, el juego no arranca.
// #####################################################################

// ===== PERSONAJE (igual para todas las clases) =====
//  La vida, el maná y el AD (iniciales y por nivel) son por clase: están en las últimas columnas de CLASES.
// Fracción del daño que ignora un bloqueo (stat 'bloqueo' de los objetos). Daño y tooltips leen este valor.
const BLOQUEO_REDUCE = 0.8;

const PERSONAJE = {
  velocidad: 8.25,           // velocidad de movimiento
  critico: 0.10,             // probabilidad de golpe crítico
  criticoMult: 2,            // multiplicador de daño de un crítico
  dashRecarga: 4.5,          // segundos para recuperar una barra de dash
  velAlAtacar: 0.3,          // multiplicador de velocidad de movimiento mientras atacás o lanzás habilidades (1 = sin penalización)
  velAlAtacarGarrasDagas: 0.6, // igual, pero solo para Garras y Dagas dobles (pierden menos velocidad)
  frenaLeve: 0.75,          // flechas del arco y golpe punzante (contra jugadores)
  frenaMedia: 0.5,           // orbe del druida

  // Al subir de nivel
  curaPorNivel: 0.08,        // vida y maná que se restauran
  xpPrimerNivel: 40,
  xpCrecimiento: 1.4,        // cada nivel pide x1.4 de experiencia

  // Habilidades
  nivelMaxHabilidad: 5,      // nivel máximo de cada habilidad; las listas por nivel tienen esta cantidad de valores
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
//  vida/s, maná/s = regeneración base por segundo de vida y maná a nivel 1 (los objetos y atributos se suman encima)
//  vida/s niv, maná/s niv = cuánto suman a esa regeneración por segundo cada vez que se sube de nivel
//  NO cambies el orden de las filas.
const CLASES = [
// nombre                      golpes   arco  alcance  vMov  vAtq  robo  dashes  fue agi int  arena  vida  maná  vida/niv  maná/niv  AD/niv    AD      arena hab   vida/s  maná/s  vida/s niv  maná/s niv
  ['Hacha guerrera',           1.6018,  130,   2.5,    0,  0,  0,   1,     0,  0,  0,   0.74,  140,  85,    13,       4,      4,       19,       0,   2,     2,    0.25,         0.4 ],
  ['Mazo de chamán',           1.0909,   90,   3.12,   0,    0,    0,      1,     0,  0,  0,   0.89,  100,  110,    11,       10,      6,       30,       0,   2.4,     2.5,    0.35,         0.6 ],
  ['Arco de cazador',          1.387,       0,  16,      0.1,    0.1,    0,      2,     0,  0,  0,   1.05,  90,  100,    10,       7,      3.8,       11,       1.5,   0,     0.2,    0.25,         0.4 ],
  ['Báculo de druida',         1.33333, 100,   2.8,    0,    0,    0,      1,     0,  0,  0,   1,     90,  95,    10,       11,      4,       20,       0,   1.3,     1,    0.15,         0.3 ],
  ['Garras',                   2,       120,   2.6,    0.1,  0.1,  0,      2,     0,  0,  0,   0.80,  120,  110,    12,       5,      4,       16,       0,   2,     1.6,    0.50,         0.6 ],
  ['Escudo de guardián',       3.0036,  140,   2.4,    0,    0,    0,      1,     0,  0,  0,   1.4,   165,  90,    15,       12,      2.8,       4,        0,   2,     1.4,    0.40,         0.35 ],
  ['Báculo de mago de fuego',  0.9509,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.55,  90,  115,    12,       11,      6,       31,       0,   1.5,     2.2,    0.25,         0.8 ],
  ['Pociones de alquimia',     0.927,     0,  13,      0,    0,    0,      1,     0,  0,  0,   1.05,   80,  100,    10,       10,      3,       13,       0,   1.5,     1.4,    0.15,         0.5 ],
  ['Martillo a dos manos',     1.28144, 160,   3,      0,    0,    0,      1,     0,  0,  0,   1,  140,  90,    15,       5,      4,       20,      0,   1.7,     1.6,    0.45,         0.6 ],
  ['Lanza a dos manos',        1.72162,   0,   3,      0,    0,    0,      1,     0,  0,  0,   0.9,   90,  85,    10,       5,      5,       24,       0,   1.8,     1,    0.35,         0.3 ],
  ['Báculo de mago de hielo',  1.2012,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.5,   90,  115,    10,       11,      6,       31,       0,   1.5,     2.0,    0.25,         0.8 ],
  ['Vara de nigromante',       2.44234,   0,  17,      0,    0,    0,      1,     0,  0,  0,   0.5,   70,  105,    8,       6,      2,       12,       0,   1.4,     1.8,    0.5,         0.4 ],
  ['Dagas dobles',             2.1,  80,   2.8,      0,    0,    0,      2,     0,  0,  0,   0.35,   90,  80,    11,       10,      5.5,       23,       0,   1.8,     1.9,    0.5,         0.35 ],
  ['Orbe de ilusiones',        1.36,     0,   8,      0.25,    0,    0.05,      1,     0,  0,  0,   0.75,  90,  70,    9,       15,      2.5,       20,       0,   1.4,     1.8,    0.35,         0.4 ],
  ['Libro del brujo',          1.1,     0,  14,      0,      0,    0,        1,     0,  0,  0,   0.45,  85,  100,    8.5,       8,      2,       1,        0,   2,     1.6,    0.4,         0 ],
  ['Windblade Master',         1.9,     100,   2.8,    0.1,    0,    0,        2,     0,  0,  0,   0.45,  75,  105,    11,       10,      3.2,       20,       0,   1.1,     0.3,    0.25,         0.3 ],
];

// ===== RECARGA Y MANÁ DE LAS HABILIDADES =====
//  Tres filas por clase, en el mismo orden que CLASES. NO cambies el orden.
//  Cada columna puede ser un número (igual en todos los niveles) o una lista [nivel 1, 2, 3, 4, 5].
const HABILIDADES = [
// habilidad                    recarga (niveles 1 a 5)          maná (niveles 1 a 5)
  // Hacha guerrera
  ['Torbellino',                [8, 7, 6, 5, 4],                 [22.5, 26, 29, 33, 37]   ],
  ['Trance de guerra',          [15, 13.8, 12.6, 11.4, 9.8],     [20, 23, 26, 29, 33]     ],
  ['Grito',                     [11, 10.2, 9.5, 8.8, 7.9],       [25, 29, 32, 36, 41]     ],
  // Mazo de chamán
  ['Tótem de fuego',            [5, 4.5, 4, 3.5, 3],             [22.5, 26, 29, 33, 37]   ],
  ['Tótem sanador',             [12, 10, 8, 7, 6],               [25, 29, 32, 36, 41]     ],
  ['Tótem de garra de piedra',  [10, 9.3, 8.6, 8, 7.2],          [25, 29, 32, 36, 41]     ],
  // Arco de cazador
  ['Lluvia de flechas',         [8, 7.4, 6.9, 6.4, 5.8],         [25, 29, 32, 36, 41]     ],
  ['Flecha penetrante',         [3.5, 3.3, 3, 3, 2.8],           [9, 10, 12, 13, 15]      ],
  ['Flechas envenenadas',       [35, 32.2, 29.4, 26.6, 22.8],    [31.25, 36, 41, 45, 52]  ],
  // Báculo de druida
  ['Raíces enredadoras',        [4.16667, 4, 3.8, 3.5, 3.3],     [26, 28, 30, 32, 34]     ],
  ['Rejuvenecer',               [5, 4.5, 4, 3.5, 3],             [14, 16, 18, 20, 22]     ],
  ['Stoneskin',                 [8, 7.5, 7, 6, 5],         [13, 15, 17, 19, 21]     ],
  // Garras
  ['Sed de sangre',             [20, 18.4, 16.8, 15.2, 13],      [31.25, 36, 41, 45, 52]  ],
  ['Rasgar',                    [6, 5.7, 5.4, 5.1, 4.8],         [18.75, 22, 24, 27, 31]  ],
  ['Golpe punzante',            [5, 4, 3.5, 3.2, 3],         [20.5, 24, 25, 26, 28]   ],
  // Escudo de guardián
  ['Golpe de escudo',           [5, 4.8, 4.5, 4.2, 4],           [30, 34, 39, 44, 50]     ],
  ['Círculo defensivo',         [7, 6.5, 6, 5.6, 5],             [25, 29, 32, 36, 41]     ],
  ['Posición defensiva',        [15, 13.8, 12.6, 11.4, 9.8],     [40, 46, 52, 58, 66]     ],
  // Mago de fuego
  ['Esfera de fuego',           [8, 7.4, 6.9, 6.4, 5.8],         [22, 25, 29, 32, 36]     ],
  ['Nova de fuego',             [10, 9.3, 8.6, 8, 7.2],          [28, 32, 36, 41, 46]     ],
  ['Pies en llamas',            1,                               0                        ],   // su recarga y maná se configuran en FIRE.feet
  // Alquimia
  ['Poción de curación',        [9, 8.4, 7.7, 7.2, 6.5],         [20, 23, 26, 29, 33]     ],
  ['Poción de stuneo',          [9, 8.4, 7.7, 7.2, 6.5],         [20, 23, 26, 29, 33]     ],
  ['Poción de guerra',          [9, 8.4, 7.7, 7.2, 6.5],         [20, 23, 26, 29, 33]     ],
  // Martillo
  ['Pisotón eléctrico',         [9, 8.4, 7.7, 7.2, 6.5],         [17, 20, 22, 25, 28]     ],
  ['Golpe de mazo',             [5, 4.8, 4.5, 4.2, 4],           [12, 14, 16, 17, 20]     ],
  ['Ruptura',                   [14, 12.9, 11.8, 10.6, 9.1],     [20, 23, 26, 29, 33]     ],
  // Lanza
  ['Lounge attack',             [6, 5.7, 5.4, 5.1, 4.8],         [18, 21, 23, 26, 30]     ],
  ['Estocada múltiple',         [14, 12.9, 11.8, 10.6, 9.1],     [21, 24, 27, 30, 35]     ],
  ['Embestida lancera',         [19, 17.5, 16, 14.4, 12.3],      [18, 21, 23, 26, 30]     ],
  // Mago de hielo
  ['Ola de frío',               [6, 5.7, 5.4, 5.1, 4.8],         [20, 23, 26, 29, 33]     ],
  ['Ventisca',                  [14, 12.9, 11.8, 10.6, 9.1],     [25, 29, 32, 36, 41]     ],
  ['Cubo de hielo',             [20, 18.4, 16.8, 15.2, 13],      [35, 40, 46, 51, 58]     ],
  // Nigromante
  ['Escudo de hueso',           [10, 9.3, 8.6, 8, 7.2],          [20, 23, 26, 29, 33]     ],
  ['Invocar esqueletos',        [18, 16.6, 15.1, 13.7, 11.7],    [22, 25, 29, 32, 36]     ],
  ['Encierro sombrío',        [20, 18.4, 16.8, 15.2, 13],      [25, 29, 32, 36, 41]     ],
  // Dagas dobles
  ['Cuchilla maligna',          [11, 10.2, 9.5, 8.8, 7.9],       [20, 23, 26, 29, 33]     ],
  ['Stealth',                   [14, 12.9, 11.8, 10.6, 9.1],     [25, 29, 32, 36, 41]     ],
  ['Stab & slash',              [25, 23, 21, 19, 16.2],          [25, 29, 32, 36, 41]     ],
  // Ilusionista (el maná de MOVER el clon se configura en ILUSION.clon.manaMover)
  ['Alma gemela',               [7, 6.5, 6, 5.6, 5],             [40, 43, 45, 47, 49]     ],
  ['Estrella fugaz',            [3.8, 3.5, 3.2, 3.4, 3.2],         [10, 12, 15, 17, 19]     ],
  ['Nova de magia',             [12, 11, 10, 9.9, 8.5],        [25, 27, 29, 31, 33]     ],
  // Brujo
  ['Bola de sangre',            [7.5, 7, 6, 5, 4.5],         [20, 23, 26, 29, 33]     ],
  ['Detonar marcas',            [16, 15, 14, 13, 12.1],          [25, 29, 32, 36, 41]     ],
  ['Salto de miedo',            [11, 10.2, 9.5, 8.8, 7.9],       [35, 40, 46, 51, 58]     ],
  // Windblade Master
  ['Clon de corte',             [14, 10.2, 9.5, 8.8, 7.9],       [20, 25, 28, 29, 33]     ],
  ['Cortes de viento',          [9, 6.5, 6, 5.6, 5],             [20, 23, 25, 26, 30]     ],
  ['Salto de viento',           [16, 14.7, 13.4, 12.2, 10.4],    [30, 34, 40, 44, 50]     ],
];

// ===== HACHA GUERRERA =====
const HACHA = {
  torbellino: { golpes: 5, dur: [0.91667, 0.99, 1.06, 1.14, 1.28], radio: 3.5, dano: [11.9, 13.2, 15.8, 17.8, 19.2], ap: 1 },   // dano y ap = por giro
  grito: { radio: [5, 5.5, 6, 6.5, 7], stun: [2.05, 2.1, 2.15, 2.2, 2.25], empuje: 1.1 },
  // pasiva (Sangre de guerra): cada golpe que le saca vida (no el daño con el tiempo) suma 1 acumulación de "dur" s, hasta "max";
  // infligir o recibir daño reinicia la duración. Cada una da +dano (fracción) de daño; apDano suma a "dano" por cada punto de AP (0.0003 = +0.03 puntos de %).
  // Con "max" acumulaciones, la fracción "diferido" del daño que le sacaría vida se cobra de a partes cada "difCada" s durante "difDur" s. Trance de guerra la borra.
  pasiva: { dur: 4, max: 5, dano: 0.03, apDano: 0.0003, diferido: 0.55, difDur: 4, difCada: 1 },
};
//  apRobo = lo que cada punto de AP suma a "heal"
//  heal = daño recibido que cura, taken = daño extra recibido, dealt = daño extra, ms / as = vel. de mov. / ataque
const TRANCE = { dur: 7, heal: [0.45, 0.50, 0.55, 0.60, 0.65], apRobo: 0, taken: 0.30, dealt: [0.30, 0.35, 0.40, 0.45, 0.50], ms: 0.23, as: 0.1 };

// ===== MAZO DE CHAMÁN =====
const TOTEMS = {
  colocar: { def: 4.5, max: 6 },                                    // distancia a la que se colocan
  // PASIVA (Furia totémica): cada "cada"º tótem invocado (cuenta cualquiera de los tres) sale MEJORADO.
  // Además el chamán gana +vel (fracción) de velocidad de movimiento por cada tótem suyo, hasta "maxAcum"; cuando un
  // tótem desaparece, su acumulación dura "velDur" s más.
  pasiva: { cada: 3, vel: 0.05, maxAcum: 4, velDur: 3 },
  // En los bloques "mejorado" (listas = nivel de la habilidad de ese tótem): vida = multiplicador de la vida del tótem
  // (solo importa en la arena, donde se pueden romper) y novaRadio = radio de la nova al colocarlo.
  // dano y ap = por disparo; cada = segundos entre disparos
  fuego: { dur: 25, cada: [0.9, 0.8, 0.7, 0.6, 0.5], alcance: [13, 14, 15, 16, 17], dano: [13.096, 14, 16, 17.8, 20], ap: 0.4,
    // nova de daño (novaDano + apNova) que ralentiza "lenta" (fracción) durante "lentaDur" s;
    // dano = daño extra de sus disparos (fracción), vel = cuánto más rápido dispara (fracción)
    mejorado: { vida: 2, novaRadio: 6, novaDano: [22, 25, 28, 31, 35], apNova: 0.7,
      lenta: [0.10, 0.15, 0.20, 0.25, 0.30], lentaDur: 3, dano: [0.15, 0.18, 0.20, 0.22, 0.25], vel: [0.05, 0.06, 0.07, 0.08, 0.09] } },
  // cura = vida máx por segundo; apCura = por segundo
  sanador: { dur: [11, 11.8, 12.6, 13.4, 14.2], radio: [6.6, 7.2, 8, 7.4, 7.9], cura: [0.065, 0.070, 0.075, 0.08, 0.085], apCura: 0.3,
    // novaCura + apNova = curación instantánea al colocarlo; aumento = curación extra del tótem mientras dura (fracción)
    mejorado: { vida: 2, novaRadio: [6.6, 7.2, 8, 7.4, 7.9], novaCura: [20, 30, 40, 50, 60], apNova: 0.35, aumento: 0.15 } },
  // escudo y apEscudo = puntos totales durante todo el tótem
  piedra: { dur: [5, 5.5, 6, 7.4, 8.4], radio: [5, 5, 5, 5.7, 6.1], escudo: [65, 73, 80, 85, 99], apEscudo: 0.3,
    // nova al colocarlo: aturde "stun" s y hace dano + ap
    mejorado: { vida: 2, novaRadio: [5, 5, 5, 5.7, 6.1], stun: [1.5, 1.7, 1.9, 2.1, 2.3], dano: [35, 40, 45, 50, 55], ap: 1 } },
};

// ===== ARCO DE CAZADOR =====
const ARCO = {
  flecha: { vel: 29, alcance: 20.3, frenaDur: 5 },                  // golpe básico (no sube de nivel)
  lluvia: { def: 6, max: 12, radio: 4, dur: [3.75, 4.12, 4.5, 4.88, 5.44], dano: [102.06, 114, 129, 145, 168], ap: 6, manaExtra: 2 },   // dano y ap = daño total
  penetrante: { dano: [54.432, 61, 69, 77, 90], ap: 3.2, cast: 0.5, vel: 57, alcance: [25, 26, 27, 28, 30] },
  // danoImpacto = daño extra al impactar; danoDot = veneno total en dotDur s. frenesiIntervalo = tiempo entre flechas (0.45 = 55 % menos)
  veneno: { dur: [30, 32.4, 34.8, 37.2, 42], danoImpacto: [4.725, 5.3, 6, 6.7, 7.8], apImpacto: 0.3375, danoDot: [6.615, 7.4, 8.3, 9.4, 10.9], apDot: 0.4725,
    dotDur: 3, frenesiIntervalo: 0.45, frenesiDur: 11.66667 },
};

// ===== BÁCULO DE DRUIDA =====
const DRUIDA = {
  orbe: { dm: 0.58, vel: 24, alcance: 12.15, radio: 2.2, frenaDur: 0.2 },   // golpe básico: dm = fracción del AD (no sube de nivel)
  // dano y ap = daño total
  raices: { def: 7, max: 14, radio: [3, 3.12, 3.5, 3.36, 3.6], dano: [52, 60, 68, 66, 77], ap: 3, dur: 6, pulsos: 10, inmoviliza: [3, 3.24, 3.48, 3.72, 4.2], cast: 1.2 },
  rejuvenecer: { cura: [36, 42, 48, 54, 60], apCura: 0.4, dur: 10, pulsos: 20 },   // cura y apCura = puntos de vida totales
  // pasiva (Canción de la naturaleza): dos buffs con misma dur y max. Flujo: cada cura o escudo a un aliado suma 1 carga; cada carga regenera mana + AP x ap de maná por segundo.
  // Poder: cada habilidad que daña enemigos suma 1 carga; cada carga da +bonus (fracción) de daño con habilidades y de curación.
  pasiva: { dur: 9, max: 4, mana: 1.3, ap: 0.005, bonus: 0.04 },
};
const STONESKIN = { dur: 3.5, aviso: 1.5, shield: [35, 40, 45, 50, 55], apEscudo: 0, r: 6, dano: [34, 36, 38, 40, 42], ap: 2.5 };   // shield y apEscudo = puntos de escudo; r, dano y ap = explosión

// ===== GARRAS =====
const GARRAS = {
  sed: { dur: [13, 14, 15.1, 16.1, 18.2], robo: [0.25, 0.28, 0.32, 0.35, 0.41], apRobo: 0 },
  rasgar: { golpes: 6, cada: 0.15, dano: [30, 34, 38, 42, 46], ap: 1.7, arco: 110, alcance: 5.5 },   // dano y ap = por zarpazo
  punzante: { carga: 0.9, danoMin: [17.01, 19, 21, 24, 28], apMin: 1, danoMax: [85.05, 95, 107, 121, 140], apMax: 5, largoMin: 5, largoMax: 13, ancho: 0.6, velCargando: 0.5, slowDur: 2 },   // slowDur: en unidades de juego (no se multiplica por TS; el tooltip lo divide por TS)
};

// ===== ESCUDO DE GUARDIÁN =====
// stun / pared = segundos aturdido (pared: si el empuje lo estrella contra un muro, pilar o borde); empuje = distancia del empujón; dash = distancia previa al golpe
// daño = vidaMax (fracción de tu vida máx) + dano + AP x aP
const GOLPE_ESCUDO = { vidaMax: [0.18, 0.23, 0.26, 0.30, 0.34], dano: [4, 4.5, 5, 6, 7], ap: 0.5, arco: 180, stun: 1.5, pared: 4.5, empuje: 3.5, dash: 2.5, dashVel: 22 };
// Devolver proyectiles con un clic durante el Círculo defensivo. ventana = margen (s) entre el clic y la entrada del proyectil al círculo;
// espera = mínimo entre intentos; extra = segundos que gana el círculo por proyectil; margenOnline = margen extra para invitados (lag); dm = multiplicador del daño devuelto
const DEVOLVER = { ventana: 0.19, espera: 0.8, extra: 0.3, margenOnline: 0.15, dm: 1.1 };
const GCIR = { r: [3.5, 3.64, 3.78, 3.92, 4.2], dur: 2, block: [0.45, 0.48, 0.51, 0.55, 0.6], apBloqueo: 0 };      // círculo defensivo
const DSTANCE = { dur: 13, regen: [5, 5.6, 6.3, 7.1, 8.2], apCura: 0, cut: { melee: 0.40, proj: 0.7, skill: 0.3 } };   // posición defensiva; regen y apCura = vida por segundo

// ===== MAGO DE FUEGO =====
const FIRE = {
  ball: { r: 2.5, size: 0.42, sp: 18, rng: 12, dm: 1, mp: 0.025 },   // golpe básico (no sube de nivel); mp = % del maná máx por disparo
  big: { r: 5, size: 0.94, sp: 19, rng: 12, dano: [161, 180, 203, 229, 266], ap: 1, burn: { dur: 3, dano: [64.4, 72, 81, 91, 106], ap: 2, tick: 0.5 }, dot: { pct: 0.1, dur: 5, tick: 0.5 } },  // dot: al impactar, 10% del daño hecho como quemadura durante 5 s
  nova: { r: 10, n: 4, chan: 1.5, dano: [54.74, 61, 69, 78, 90], ap: 1.7 },        // n novas en chan segundos; dano y ap cada una
  // gasta drain del maná máx por segundo, sube ramp hasta max; cd = recarga al apagarse
  feet: { ms: [0.4, 0.43, 0.46, 0.5, 0.56], drain: 0.0375, ramp: 0.01, max: 0.075, dur: [5, 5.4, 5.8, 6.2, 7], cd: [15, 13.8, 12.6, 11.4, 9.8] },
};

// ===== ALQUIMIA =====
const ALC = {
  sp: 14, def: 7, rng: 12, min: 1,
  basic: { r: 2.9 },
  // pasiva: cada pocion basica ralentiza `slow` (multiplicativo, sin tope) durante `dur` s y renueva la duracion; la pocion de stun aplica `stunStacks` cargas
  // al llegar a `dotStacks` cargas el objetivo recibe `dotDano` + `dotAp` x AP del lanzador por segundo (uno cada `dotTick` s) mientras mantenga las cargas
  pasiva: { slow: 0.018, dur: 8, stunStacks: 4, dotStacks: 6, dotDano: 5, dotAp: 0.15, dotTick: 1 },
  heal: { r: 6, dur: 6, tick: 0.5, pct: [0.08, 0.09, 0.101, 0.114, 0.132], apCura: 0 },   // pct = vida máx curada en cada pulso; apCura = puntos por pulso
  stun: { r: 4.5, dur: [2, 2.24, 2.58, 2.72, 3.2], dano: [35, 40, 45, 50, 55], ap: 2.4 },
  // escudo = puntos; escudoAp = parte del Poder de habilidad que suma. ms = vel. de mov. extra (fracción); msAp suma a "ms" por cada punto de AP (0.001 = +0.1 puntos de %).
  // El escudo y la velocidad duran lo mismo que la poción; una nueva reemplaza al escudo anterior.
  war: { r: 6, dur: [7, 8.1, 9.2, 10.4, 12.4], cut: 0.4, as: 0.25, dmg: 0.25,
    escudo: [35, 45, 55, 65, 75], escudoAp: 0.3, ms: [0.10, 0.11, 0.12, 0.13, 0.14], msAp: 0.001 },
};

// ===== MARTILLO A DOS MANOS =====
const HAMMER = {
  stomp: { r: 3.6, stun: 1.9, dano: [30, 35, 40, 45, 50], ap: 2.5 },
  // empuje = unidades de knockback; stunPared = segundos de aturdimiento si el empujado choca contra una pared
  mace: { arc: 180, r: 4, dano: [40, 45, 50, 55, 60], ap: 3, slow: 0.4, dur: 2, empuje: 5.5, stunPared: 2.5 },
  // stun = aturdimiento al impactar; ms / msDur = vel. de mov. extra y su duración al golpear a un orco rival (además recupera 1 barra de stamina)
  rupture: { len: [7, 9, 11, 13, 15], r: 1.5, dano: [16, 20, 26, 32, 40], ap: 2, wall: 3, from: 1.1, thick: 0.45, stun: 0.15, ms: 0.1, msDur: 2 },
};

// ===== LANZA A DOS MANOS =====
const SPEAR = {
  passive: { ms: 0.145, dur: 4.5, max: 5 },                                // pasiva: vel. de mov. por stack al golpear a un orco rival
  basic: { len: 4.5, w: 1.2 },
  lunge: { dash: 5, speed: 80, delay: 0.6, len: 8, w: 0.7, dano: [70.8, 80, 90, 100, 111], ap: 2 },
  multi: { arc: 90, r: 7, dur: 4, n: 16, dano: [198.6, 220, 235, 245, 255], ap: 7, stacks: 2 },                // dano y ap = daño total
  charge: { dur: 10, ms: 0.15, msIn: 0.30, seek: 12, cone: 180, r: 5, stun: 1.8, dano: [35, 40, 45, 55, 60], ap: 2, spin: 0.45 },
};

// ===== MAGO DE HIELO =====
const ICE = {
  passive: 0.15,                                        // daño extra a enemigos enfriados
  chill: { dur: 8, slow: 0.85 },                        // enfriado (lo comparten todos los poderes; no sube de nivel)
  ball: { r: 2.5, size: 0.42, sp: 13, rng: 12, dm: 1, mp: 0.025, slow: 0.05, stacks: 3, slowDur: 4 },   // golpe básico; mp = % del maná máx por disparo
  // Ola de frío: golpes = proyectiles, cada = segundos entre uno y otro, rng = alcance, r = radio del área, dano y ap = daño de CADA uno, root = segundos inmovilizado
  wave: { golpes: 3, cada: 1.1, sp: 27, rng: 18, size: 0.7, r: 2.6, dano: [24, 26, 29, 32, 37], ap: 0.65, root: 1.1 },
  blizzard: { r: 3, def: 6, rng: 12, dur: 7, dano: [58.716, 66, 74, 83, 97], ap: 1.8, tick: 0.5, slow: 0.2, slowDur: 0.2 },   // dano y ap = por segundo
  cube: { dur: [3.5, 3.78, 4.06, 4.34, 4.9], r: 2, mana: 0.4, minimo: 0.5 },   // minimo = segundos dentro antes de poder salir apretando de nuevo la habilidad
};

// ===== NIGROMANTE =====
const NECRO = {
  // pasiva Toque mortal: cada "golpes"-ésimo golpe básico seguido al mismo blanco hace max(minExtra, pct*vida máx del blanco) de daño extra;
  // markDur = segundos sin golpear al blanco antes de que se pierda la cuenta
  passive: { golpes: 3, pct: 0.06, minExtra: 25, markDur: 5 },
  bolt: { sp: 55, rng: 16.5, mp: 0.015 },   // mp = % del maná máx por disparo
  // escudo y apEscudo = puntos de escudo; lanzado con menos de "low" de la vida sale con +lowBonus.
  // Si se rompe (no si se acaba el tiempo): nova de radio r que hace dano + AP x ap e inmoviliza root segundos
  shield: { dur: 14, escudo: [40, 50, 60, 70, 80], apEscudo: 0.6, low: 0.5, lowBonus: 0.5, r: 5, dano: [40, 48, 56, 64, 75], ap: 2, root: 1.5 },
  // cantidad = esqueletos por invocación; hp = vida de cada uno; iv = segundos entre golpes
  skel: { cantidad: [2, 3, 4, 5, 6], hp: 45, dur: 12, dano: 28.086, ap: 1.6, iv: 1.4, seek: 15, spd: 1.4, rad: 0.70, reach: 0.6 },
  hook: { sp: 21, rng: 30, w: 0.7, dano: [70, 80, 90, 100, 105], ap: 3.5, root: 3, boost: 2, boostBy: 0.40, leap: 0.3 },
};

// ===== DAGAS DOBLES =====
const DAGAS = {
  // pasiva: daño extra al golpear por la espalda. arco = grados detrás del objetivo que cuentan como espalda
  espalda: { extra: 0.40, arco: 180 },
  // vuela a la misma velocidad que el tiro del nigromante (NECRO.bolt.sp). ancho = medio ancho del impacto
  // dur = segundos del debuff (y de la velocidad ganada); vel = velocidad que gana el daguero; slow = velocidad que CONSERVA el objetivo
  // vidaMax = fracción de la vida máxima del objetivo que quita, repartida en "pulsos" durante "danoDur" segundos
  // ap = daño extra TOTAL (AP x ap) repartido en los mismos pulsos; se suma al % de vida
  cuchilla: { alcance: 15, ancho: 0.4, dur: 10, vel: 0.2, slow: 0.80, vidaMax: [0.2, 0.225, 0.25, 0.275, 0.3], ap: 0.5, danoDur: 5, pulsos: 10 },
  // sinDano = segundos sin recibir daño para poder usarlo; vel = velocidad que CONSERVA; ataque / poder = multiplicador al salir
  sigilo: { dur: 8, sinDano: 5, vel: 0.64, ataque: [5, 6, 6.5, 7, 7.5], poder: 2 },
  tajo: { arco: 80, alcance: 5, dano: [64, 68, 74, 80, 88], ap: 2 },
};

// ===== ILUSIONISTA (orbe de ilusiones) =====
const ILUSION = {
  // golpe básico: tajo fino en línea recta hacia el cursor que pega "demora" segundos después. ancho = medio ancho.
  // Si el tajo propio y el del clon golpean al mismo enemigo, lo ralentizan (slow = velocidad que CONSERVA)
  corte: { largo: 7, ancho: 0.40, demora: 0.6, dm: 1, slow: 0.5, slowDur: 0.6 },
  // Alma gemela. dm = fracción del daño que imita el clon (ataque básico, Estrella y Nova). def / max = distancia a la que se coloca.
  // manaMover = maná para moverlo
  // Al moverlo (no al invocarlo) viaja hasta el punto nuevo y golpea una vez a cada enemigo que choca en el camino y, al llegar,
  // a los que están donde aterriza (se puede esquivar):
  // golpeVel = unidades por segundo a las que viaja (menos = más fácil de esquivar); golpe = daño; golpeAp = parte del Poder de habilidad que suma; golpeAncho = medio ancho del recorrido;
  // golpeRadio = radio de la zona donde aterriza; manaOrco = % del maná máx que recuperás por cada orco rival golpeado
  // Si ese golpe le saca vida o escudo a un orco rival: vos y los aliados a distancia "radio" de Nova de magia ganan un escudo (una vez por movimiento):
  // escudo = puntos; escudoAp = parte del Poder de habilidad que suma; escudoDur = segundos que dura
  clon: { dm: [0.55, 0.58, 0.62, 0.66, 0.73], def: 6, max: 12, manaMover: [10, 12, 13, 14, 16],
    golpe: [30, 35, 40, 45, 50], golpeAp: 1.8, golpeAncho: 1.5, golpeRadio: 2.8, manaOrco: 0.08, golpeVel: 24,
    escudo: [20, 30, 40, 50, 60], escudoAp: 0.7, escudoDur: 6 },
  // dano = daño; ap = parte del Poder de habilidad que suma. extra = daño recibido de más por cada marca
  estrella: { dano: [45, 50, 57, 64, 74], ap: 1, alcance: 14, vel: 45, radio: 2.5, extra: 0.10, dur: 8, max: 4, mana: 0.15 },   // mana = % del maná máx que recuperás (una vez por lanzamiento) si un enemigo recibe la explosión de las dos estrellas
  // dano = daño por segundo; ap = parte del Poder de habilidad que suma por segundo.
  // apCura = puntos de vida por segundo por cada punto de AP, con la misma condición que "cura".
  // cura = vida máxima por segundo que recupera mientras algún enemigo esté dentro de las DOS auras a la vez
  // mana = maná máximo por segundo que recupera con esa misma condición
  nova: { dano: [30, 40, 50, 60, 70], ap: 1.7, radio: 5.2, dur: 6, tick: 0.3, cura: 0.15, apCura: 0.3, mana: 0.10 },
};

// ===== BRUJO (libro flotante) =====
//  "dano" = daño; "ap" = parte del Poder de habilidad que suma (0.2 = 20 %). El golpe básico usa la columna "AD".
const BRUJO = {
  // golpe básico: bola de sangre pequeña que atraviesa enemigos, paredes y pilares. Cada impacto aplica 1 carga de maldición
  orbe: { vel: 23, alcance: 14, radio: 0.32 },
  // pasiva: cada carga hace "dano" a lo largo de "dur" segundos (en un golpe cada "tick"). Una carga nueva renueva la duración
  maldicion: { dano: 35, ap: 0.2, dur: 6, tick: 0.5, max: 6 },
  // Bola de sangre: atraviesa enemigos (los pilares la detienen). dano = total, repartido en "pulsos" durante "dur" segundos
  bola: { dano: [60, 67, 76, 85, 99], ap: 0, dur: 3, pulsos: 10, vel: 13, alcance: 16, radio: 1.6, cargas: 2 },
  // Detonar marcas: canal = segundos de canalización; vel = velocidad que CONSERVA mientras canaliza; con 1 carga hace "dano" y cada carga extra suma "extra" (0.8 = 80 % de ese daño)
  detonar: { dano: [65, 70, 75, 80, 85], ap: 0.65, extra: 0.8, canal: 1.5, vel: 0.6 },
  // Salto de miedo: dist = recorrido; vel = x velocidad de movimiento; radio = explosión; fear = segundos de miedo;
  // fearVel = velocidad que CONSERVA el atemorizado (0.2 = ralentiza 80 %). rastroSlow = velocidad que CONSERVA quien pisa la sangre
  salto: { dist: 9, vel: 10, radio: 5, dano: [10, 11, 13, 14, 16], ap: 1, cargas: 2, fear: 3, fearVel: 0.3,
    rastroDur: 4, rastroAncho: 1.6, rastroSlow: 0.65, rastroSlowDur: 1, rastroCargas: 1 },
  // El brujo no usa maná: cada habilidad (Bola, Detonar, Salto) cuesta este % de su vida máxima (no puede matarlo; si no le alcanza no se lanza)
  costoVida: [0.10, 0.035, 0.10],
  // Detonar marcas: curaMarca = parte del daño hecho por la explosión que cura al brujo.
  // Cada objetivo detonado deja un coágulo de sangre en el suelo: lo recoge el brujo (radio) y cura vida (% de su vida máxima) a lo largo de curaDur seg.
  // El coágulo dura "dur" segundos y lo destruye el ataque básico de un orco enemigo que lo alcance.
  curaMarca: 0.29,
  coagulo: { vida: 0.16, curaDur: 2.5, dur: 9, radio: 1.4 },
};

// ===== WINDBLADE MASTER (espada de viento) =====
//  "dano" = daño; "ap" = parte del Poder de habilidad que suma (0.15 = 15 %).
//  "orcos" = rivales (arena); "monstruos" = enemigos de las oleadas. Su pasiva y los clones del salto solo actúan contra orcos.
//  vel / velClon = unidades por unidad de tiempo del juego, como en las otras clases.
const VIENTO = {
  // golpe básico en combo. dm = multiplicador del AD de cada golpe (los dos primeros son tajos en arco; el tercero, el corte que vuela).
  // ventana = segundos desde el último tajo, sin atacar, tras los que el combo vuelve a empezar; recarga = segundos sin atacar después del corte
  // aviso = segundos de canalización antes de que salga el corte (quieto, con la dirección ya fijada y marcada en el suelo)
  combo: { dm: [1, 0.7, 1.6], ventana: 1.8, recarga: 0.8, aviso: 0.25 },     // OJO: dm es por golpe del combo, no por nivel
  corte: { alcance: 9, vel: 24, ancho: 0.8 },
  // sangrado del corte (daño TOTAL de cada carga, acumulable). curaOrco / curaMonstruo = parte del daño hecho que cura
  sangrado: { dano: 65, ap: 0.15, dur: 3, cada: 0.5, curaOrco: 0.6, curaMonstruo: 0.15 },
  // pasiva. apVel = velocidad de movimiento por punto de AP (0.001 = +0.1 %); robo = velocidad robada con básicos a orcos (+ apRobo por AP)
  pasiva: { apVel: 0.0005, robo: 0.04, apRobo: 0.001, roboDur: 3 },
  // los dos tajos devuelven UN proyectil. activo: false lo apaga; recarga = segundos hasta poder devolver otro; ventana = segundos que dura; dm = multiplicador del daño devuelto
  devolver: { activo: true, recarga: 8, ventana: 0.18, alcanceExtra: 0.4, dm: 1 },
  // Clon de corte: dist = largo del dash; demora = segundos antes de que el clon salga a buscarte; slow = velocidad que CONSERVA
  clon: { dist: 12, vel: 60, ancho: 1.2, demora: 1, velClon: 40, dano1: [40, 45, 48, 50, 58], ap1: 0.2, dano2: [65, 69, 75, 92, 107], ap2: 0.55, slow: 0.9, slowDur: 2 },
  // Cortes de viento: extra = daño de sangrado de más (+ apExtra por punto de AP: 0.003 = +0.3 %)
  cortes: { dur: 6, ataques: 4, extra: [0.1, 0.14, 0.18, 0.22, 0.25], apExtra: 0.003 },
  // Salto de viento. golpes = ataques de cada clon (+ apGolpes por punto de AP, redondeado hacia abajo);
  // velClon = veces TU velocidad; clonVida = segundos máximos que dura un clon
  salto: { def: 7, max: 10, aire: 1, radio: 3.5, dano: [45, 55, 60, 85, 99], ap: 1, clonDano: [10, 11, 13, 14, 16], clonAp: 0.15, golpes: 3, apGolpes: 0.02, cada: 0.5, velClon: 2, alcanceClon: 1.4, clonVida: 20 },
};

// ===== ARENA (PvP) =====
//  El multiplicador de daño de cada clase está en la columna "arena" de CLASES.
const AJUSTES_ARENA = {
  dano: 0.45,                // multiplicador de todo el daño entre jugadores
  curacion: 0.6,             // multiplicador de curaciones y escudos
  controles: 0.8,            // duración de aturdimientos e inmovilizaciones
  nivelesExtra: 2,           // niveles de estadísticas con los que se empieza
  puntos: 2,                 // puntos de habilidad para repartir
  nivelesPorRonda: 1,        // niveles que sube cada orco al terminar una ronda (0 = no suben; cada nivel da stats + 1 punto de habilidad)
  posicionDefensiva: { melee: 0.3, proj: 0.5, skill: 0.2 },
  pocionGuerraReduccion: 0.25,
  frenesiIntervalo: 0.65,    // arco: tiempo entre flechas durante el frenesí
  frenesiDur: 9,
};
