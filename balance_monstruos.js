// =====================================================================
//  BALANCE DE LOS MONSTRUOS
//  Enemigos, sus habilidades, las oleadas y los ajustes generales.
//  Los orcos y sus armas están en balance_orcos.js.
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
  ['Goblin',                3,   10,   100,    1,    75,   7,     6.2,   1.4],
  ['Esqueleto guerrero',    6,    8,   100,    1,   145,   13,    5,   2.4],
  ['Goblin lanzadardos',    4,    6,    40,    1,    50,   1.95,  5.5,   1.4],
  ['Arquero',               7,    5,    40,    1,   130,   3.9,   3.8,   2.4],
  ['Bomba',                8,    5,    20,    1,    90,   38,    4.8,   5],
  ['Slime',                12,    5,    60,    1,   200,   10,    4,     8],
  ['Espectro',             12,    4,    55,    1,   140,   18,    4,     8],
  ['Escorpión',            10,    3,    55,    1,   300,   25,    6.1,  8],
  ['Bruto',                9,    3,    35,    1,   420,   30,    4,    12],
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
  aguijonEscorpion: { distMin: 3, distMax: 15, carga: 0.9, dm: 3, vel: 70, alcance: 17.6, recarga: 2.6 },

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
  puntosBase: 180,                 // puntos de la oleada 1
  crecimiento: 0.12,               // 0.12 = +12 % de puntos por oleada
  variacion: 0.1,                 // azar de ±8 % en los puntos
  extraPorJugador: 0.35,            // +60 % de puntos por cada jugador adicional (incluye IA)
  topeADistancia: 30,              // % máximo entre arqueros y lanzadardos juntos

  vidaPorOleada: 0.23,             // +27 % de vida de los enemigos por oleada
  danoPorOleada: 0.135,            // +13.5 % de daño por oleada
  vidaCajaPorOleada: 0.18,

  vidaPorHumanoExtra: 0.22,        // por cada jugador humano adicional
  danoPorHumanoExtra: 0.20,
  habilidadesPorHumanoExtra: 0.10,  // los enemigos usan sus habilidades más seguido

  segundosEntreEnemigos: 0.40,     // cada cuánto entra un enemigo por las puertas
  maxEnemigosVivos: 100,
  ptsPorMoneda: 5,                 // un enemigo suelta pts / 5 monedas (subir = menos oro)
};
