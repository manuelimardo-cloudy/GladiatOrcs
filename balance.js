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
  ['Esqueleto guerrero',    7,    8,   100,    1,   160,   13,    4.2,   2.4],
  ['Goblin lanzadardos',    5,    6,    30,    1,    60,   1.95,  5.5,   1.4],
  ['Arquero',               8,    5,    30,    1,   130,   3.9,   3.8,   2.4],
  ['Bomba',                10,    5,    30,    1,    90,   35,    4.8,   5],
  ['Slime',                12,    5,    40,    1,   200,   10,    4,     8],
  ['Espectro',             12,    4,    35,    1,   140,   18,    5,     7],
  ['Escorpión',            16,    3,    35,    1,   260,   22,    6.3,  10],
  ['Bruto',                20,    3,    35,    1,   320,   30,    3,    12],
];

// ===== OLEADAS =====
//  Cada fila es una oleada: agregar o borrar filas cambia cuántas oleadas tiene la partida.
//  mult  = multiplicador de puntos (1 = normal, 1.4 = pico, se marca con ⚠)
//  tipos = cuántas clases de enemigo se mezclan
const OLEADAS = [
// oleada  mult  tipos
  [ 1,     1.0,   3],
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
  puntosBase: 240,                 // puntos de la oleada 1
  crecimiento: 0.3,               // 0.12 = +12 % de puntos por oleada
  variacion: 0.2,                 // azar de ±8 % en los puntos
  extraPorJugador: 0.7,            // +60 % de puntos por cada jugador adicional (incluye IA)
  topeADistancia: 30,              // % máximo entre arqueros y lanzadardos juntos

  vidaPorOleada: 0.29,             // +27 % de vida de los enemigos por oleada
  danoPorOleada: 0.155,            // +13.5 % de daño por oleada
  vidaCajaPorOleada: 0.18,
  danoSaltoSlime: 100,

  vidaPorHumanoExtra: 0.35,        // por cada jugador humano adicional
  danoPorHumanoExtra: 0.25,
  habilidadesPorHumanoExtra: 0.18,  // los enemigos usan sus habilidades más seguido

  segundosEntreEnemigos: 0.40,     // cada cuánto entra un enemigo por las puertas
  maxEnemigosVivos: 70,
  ptsPorMoneda: 5,                 // un enemigo suelta pts / 5 monedas (subir = menos oro)
};
