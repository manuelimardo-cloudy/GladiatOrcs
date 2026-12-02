// =====================================================================
//  TIENDA: OBJETOS
//  Cambiá los números o textos, guardá el archivo y recargá el juego (F5).
//  Los decimales van con PUNTO (1.5, no 1,5). No borres comas, comillas ni llaves.
//  En multijugador, todos tienen que tener el mismo tienda.js.
// =====================================================================
//
//  CADA OBJETO
//    id         = nombre interno. NO lo cambies en los objetos que ya existen (lo usan el equipo visible y algunos efectos).
//    icono      = emoji
//    nombre     = nombre que se ve en la tienda
//    precio     = oro que cuesta
//    stats      = lo que da mientras lo tenés (ver lista abajo)
//    texto      = descripción de un efecto especial (opcional)
//    activa     = habilidad al usarlo (opcional, ver abajo)
//    consumible = true si se gasta al usarlo y se puede comprar muchas veces
//
//  STATS (los porcentajes van como fracción: 0.25 = 25 %)
//    dano                = daño de ataque (AD): se suma directo, igual para todas las clases
//    poder               = poder de habilidad (AP): mejora el daño de las habilidades
//    fuerza, agilidad, inteligencia = puntos de atributo (lo que suma cada uno: ATTR_PER en balance_orcos.js)
//    defensa             = defensa
//    vida, mana          = vida y maná máximos
//    velMov              = % de velocidad de movimiento
//    velAtaque           = % de velocidad de ataque
//    vidaPorSegundo      = vida regenerada por segundo
//    manaPorSegundo      = maná regenerado por segundo
//    regenMana           = % de regeneración de maná
//    experiencia         = % de experiencia extra
//    bloqueo             = probabilidad de bloquear (un bloqueo ignora el % del daño que dice BLOQUEO_REDUCE en balance_orcos.js; en los textos usá {BLOQUEO_REDUCE%})
//    manaPorGolpe        = maná que recupera cada ataque
//    roboVidaAura        = % del daño que roban como vida los aliados cercanos (y vos)
//    danoAura            = % de daño extra para todos los aliados
//  roboVidaAura y danoAura NO aparecen solos en la descripción: escribilos en "texto".
//
//  ACTIVAS: { tipo, recarga (segundos), ...datos, texto }
//    tipo 'pocion'        datos: vida, mana (se recupera al instante)
//    tipo 'regeneracion'  datos: duracion, vida, mana (por segundo)
//    tipo 'cargas'        datos: manaPorCarga, cargasMax   (solo funciona en el Amuleto de maná)
//    tipo 'curar'         datos: porcentaje (de la vida máxima)
//    tipo 'rodar'         datos: duracion (segundos inapuntable)
//    tipo 'flash'         datos: distancia
//
//  NÚMEROS DENTRO DE LOS TEXTOS
//    {duracion} se reemplaza por el número de "duracion". Con % al final, {porcentaje%}, muestra 0.3 como 30%.
//    Así, al cambiar el número, la descripción se actualiza sola.
//
//  AGREGAR UN OBJETO: copiá una línea, poné un id nuevo (sin espacios) y cambiá lo que quieras.
//  Un objeto nuevo funciona, pero no se ve en el orco. Máximo 31 objetos que no sean consumibles.

const AJUSTES_TIENDA = {
  venta: 0.65,        // al vender se recupera el 65 % del precio
  radioAura: 10,      // alcance de roboVidaAura
};

// Son 5 categorías, una por vendedor, en este orden. No agregues ni borres categorías.
const TIENDA = [
  // ===== VENDEDOR 1: ARMAS =====
  { id: 'wpn', nombre: '⚔️ Armas', objetos: [
    { id: 'guante_orco', icono: '🥊', nombre: 'Guantelete orco', precio: 40,
      stats: { dano: 11, fuerza: 5 } },
    { id: 'brazalete_fuerza', icono: '💪', nombre: 'Brazalete de fuerza', precio: 100,
      stats: { fuerza: 8, dano: 16 } },
    { id: 'pechera_luchador', icono: '🦾', nombre: 'Pechera del luchador', precio: 250,
      stats: { defensa: 25, dano: 18 } },
    { id: 'cinturon_escaramuza', icono: '🎗️', nombre: 'Cinturón del escaramuzador', precio: 150,
      stats: { defensa: 12, dano: 6, fuerza: 6, agilidad: 12 } },
    { id: 'cabeza_vudu', icono: '🪆', nombre: 'Cabeza de muñeco vudú', precio: 150,
      stats: { roboVidaAura: 0.08 },
      texto: 'Aura: los aliados cercanos (y vos) roban {roboVidaAura%} del daño infligido como vida' },
    { id: 'banner_victoria', icono: '🚩', nombre: 'Banner de la victoria', precio: 300,
      stats: { danoAura: 0.18 },
      texto: 'Aura: todos los aliados hacen +{danoAura%} de daño' },
  ]},

  // ===== VENDEDOR 2: ARMADURAS =====
  { id: 'arm', nombre: '🛡️ Armaduras', objetos: [
    { id: 'escudo_tosco', icono: '🛡️', nombre: 'Escudo tosco', precio: 30,
      stats: { defensa: 8, bloqueo: 0.09 },
      texto: '{bloqueo%} de probabilidad de ignorar el {BLOQUEO_REDUCE%} del daño de un ataque' },
    { id: 'cuero_liviano', icono: '🦺', nombre: 'Armadura de cuero liviano', precio: 150,
      stats: { defensa: 18 },
      activa: { tipo: 'rodar', recarga: 14, duracion: 1.5, texto: 'rodás hacia el cursor y quedás inapuntable {duracion} s' } },
    { id: 'piedra_salud', icono: '🪨', nombre: 'Piedra de salud', precio: 200,
      stats: { vida: 100, vidaPorSegundo: 2 } },
    { id: 'malla_pesada', icono: '⛓️', nombre: 'Armadura de malla pesada', precio: 300,
      stats: { defensa: 55 } },
    { id: 'gema_vida', icono: '❤️', nombre: 'Gema de vida', precio: 325,
      stats: { vidaPorSegundo: 7 } },
  ]},

  // ===== VENDEDOR 3: OBJETOS MÁGICOS =====
  { id: 'mag', nombre: '✨ Objetos mágicos', objetos: [
    { id: 'anillo_regen', icono: '💍', nombre: 'Anillo de regeneración', precio: 25,
      stats: { manaPorSegundo: 1.2 } },
    { id: 'gema_sustain', icono: '💠', nombre: 'Gema del sustain', precio: 125,
      stats: { vidaPorSegundo: 2, manaPorSegundo: 3 } },
    { id: 'amuleto_mana', icono: '📿', nombre: 'Amuleto de maná', precio: 125,
      texto: 'Gana una carga cada vez que lanzás un hechizo (máx. {cargasMax})',
      activa: { tipo: 'cargas', recarga: 5, manaPorCarga: 12, cargasMax: 10, texto: 'consume las cargas y recupera {manaPorCarga} de maná por cada una' } },
    { id: 'guante_caster', icono: '🧤', nombre: 'Guantelete del caster', precio: 150,
      stats: { velAtaque: 0.15, manaPorGolpe: 2.8 } },
    { id: 'tiara', icono: '👑', nombre: 'Tiara del mantenimiento', precio: 500,
      stats: { vidaPorSegundo: 4, manaPorSegundo: 3 },
      activa: { tipo: 'regeneracion', recarga: 45, duracion: 6, vida: 15, mana: 10, texto: 'regenera {vida} de vida y {mana} de maná por segundo durante {duracion} s' } },
    { id: 'cetro_curacion', icono: '🪄', nombre: 'Cetro de curación', precio: 500,
      stats: { regenMana: 0.5 },
      activa: { tipo: 'curar', recarga: 30, porcentaje: 0.3, texto: 'cura al aliado bajo el cursor (o a vos) el {porcentaje%} de su vida máxima' } },
  ]},

  // ===== VENDEDOR 4: CONSUMIBLES =====
  { id: 'con', nombre: '🧪 Consumibles', objetos: [
    { id: 'pocion_carcel', icono: '🧃', nombre: 'Poción de cárcel', precio: 10, consumible: true,
      activa: { tipo: 'pocion', recarga: 1, vida: 40, texto: 'regenera {vida} de vida' } },
    { id: 'pocion_tank', icono: '🍷', nombre: 'Poción del tank', precio: 75, consumible: true,
      activa: { tipo: 'pocion', recarga: 1, vida: 200, texto: 'regenera {vida} de vida' } },
    { id: 'pocion_mago', icono: '🧪', nombre: 'Poción del mago', precio: 75, consumible: true,
      activa: { tipo: 'pocion', recarga: 1, mana: 100, texto: 'regenera {mana} de maná' } },
  ]},

  // ===== VENDEDOR 5: ZAPATERÍA =====
  { id: 'bot', nombre: '👢 Zapatería', objetos: [
    { id: 'botas_desgarradas', icono: '🩴', nombre: 'Botas desgarradas', precio: 10,
      stats: { velMov: 0.04 } },
    { id: 'botas_usadas', icono: '🥾', nombre: 'Botas usadas', precio: 50,
      stats: { velMov: 0.07, defensa: 8 } },
    { id: 'botas_aprendizaje', icono: '🎓', nombre: 'Botas del aprendizaje', precio: 50,
      stats: { velMov: 0.07, experiencia: 0.10 } },
    { id: 'botas_regen', icono: '💧', nombre: 'Botas de regeneración', precio: 100,
      stats: { velMov: 0.10 },
      activa: { tipo: 'regeneracion', recarga: 30, duracion: 5, mana: 12, texto: 'regenera {mana} de maná por segundo durante {duracion} s' } },
    { id: 'botas_escapista', icono: '⚡', nombre: 'Botas del escapista', precio: 100,
      stats: { velMov: 0.10 },
      activa: { tipo: 'flash', recarga: 25, distancia: 8, texto: 'flash de hasta {distancia} de distancia hacia el cursor' } },
    { id: 'botas_defensor', icono: '👢', nombre: 'Botas del defensor', precio: 100,
      stats: { velMov: 0.10, defensa: 20 } },
    { id: 'botas_tirador', icono: '👟', nombre: 'Botas del tirador', precio: 100,
      stats: { velMov: 0.10, velAtaque: 0.15 } },
  ]},
];
