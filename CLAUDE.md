# Gladiatorcs

## Regla: la skill es la fuente de verdad, el tooltip la refleja

El comportamiento REAL de una habilidad (lo que hace el código en `js/weapons/*.js`, `js/game/*.js` y los valores de
`constants/orc_stats.js` / `constants/mob_stats.js` / `constants/shop.js`) es la única fuente de verdad. Los tooltips jamás se
escriben "de memoria": se derivan de eso.

Al tocar CUALQUIER skill, pasiva, golpe básico, ítem o stat, en el mismo cambio:
1. Actualizá su tooltip (`tipS2` y `tipB` en `js/ui/pause.js`/`js/ui/levelup.js`, `PASIVAS` en `js/weapons/skills.js`,
   tooltips de ítems en `js/game/items.js`, stats en `js/ui/stats.js`).
2. Todo número del tooltip sale de las tablas de balance o de la misma función que usa el código (`abilityDmg`, `apAdd`,
   `mcost`, `boneCut`, `circleBlock`, `stanceCut`, etc.). Nunca escribas un número a mano en el texto: si el código
   usa un valor, el tooltip lee ese mismo valor (si hace falta, exponé un helper compartido en vez de duplicar la cuenta).
3. Si cambiás una mecánica (duración, radio, orden de efectos, condiciones, qué cancela qué, a quién afecta), releé
   el tooltip entero y corregí el texto, no solo los números.
4. Antes de dar por terminado: abrí el código de la skill y verificá que cada frase del tooltip sea verdad.

## Regla: estilo de los tooltips (modelo: el arquero, `js/weapons/bow.js` + `js/i18n/*/bow.js`)

Todo tooltip nuevo o modificado (pasiva, skills, golpe básico, buffs que repiten esas descripciones) sigue este estilo en EN y ES:
1. Lo más conciso y simple posible: frases cortas, un dato por frase, sin relleno ni aclaraciones de lo obvio. Se resume la
   redacción, nunca la mecánica (duraciones, condiciones, qué cancela qué, a quién afecta).
2. Párrafos separados con `<br><span class="tip-gap"></span>` (cómo se lanza/qué hace · efecto secundario o condición · bonus o
   sinergia). Nunca un bloque de texto corrido.
3. Colores: todo daño va como `<b>{n}</b>` seguido del ratio coloreado de `apTxt(...)` (AP violeta, AD rojo; `supportTxt`/`apx` para
   curas y escudos). Los porcentajes de stats ofensivos van como `<b class="tip-ad">+{n}%</b>` (`tip-ap` si escalan con AP); los
   demás números relevantes en `<b>`. Solo clases CSS existentes (`tip-ad`, `tip-ap`, `tip-gap`, `tip-now`, `tip-val`).
4. Espaciado: espacios simples, unidad separada del número ("2 s", "3 meters"), nada pegado a los `<b>`, sin espacio antes de
   signos de puntuación.
5. Un helper por cada valor que se muestra: el marcado (`<b>`, `tip-ad`/`tip-ap`, ratio) NUNCA se escribe en los textos de
   `js/i18n/*`; el código de la clase pasa el valor ya formateado con los helpers de `js/ui/pause.js`: `tipDmg(daño, ratio)` (daño + ratio
   coloreado), `tipPct(porcentaje, 'AD'|'AP')` (stat ofensivo coloreado), `tipNum(valor)` (número relevante), más `apTxt`/`supportTxt`.
   Si un valor modificado no encaja en ninguno, creá un helper nuevo ahí mismo en vez de escribir HTML en el texto. Si el mismo valor
   se muestra en varios lugares (pasiva y buff, por ejemplo), una función `<clase>TipArgs()` arma los argumentos una sola vez.

## Regla: todo hechizo nuevo o modificado va en los menús de balance

Al agregar o cambiar un hechizo/skill (en el mismo cambio que el tooltip, siempre):
1. Actualizá su tooltip (regla anterior), sin excepción.
2. Registrá sus valores de balance (cooldown, mana, daños, radios, duraciones) en `constants/class_stats/<id>.js`
   para que aparezca en el panel de balance del dev menu (`js/ui/balance.js`, abierto desde `balance()` en `js/ui/dev.js`).
3. Verificá que también aparezca en ese mismo panel de balance de stats del main menu (`js/ui/menu.js`).
   Ambos menús deben mostrar los mismos hechizos y valores; si uno no lo muestra, corregilo en el mismo cambio.

## Regla: el motor no conoce a las clases (registros)

Cada clase vive en su archivo de `js/weapons/` (o `js/entities/totems.js` para el chamán) y se registra ahí mismo. El motor (`js/game`,
`js/ui`, `js/net`, `js/input`, `js/fx`, `js/core`) recorre listas y nunca nombra una clase ni usa `P.w==N`:

- `defClass(w,{...})` (`class_registry.js`): `skill(i)`, `pose`, `attack`, `attackCost`, `busy`, `guard`, `early`, `payHp`, `tips` (tooltips
  de skills), `basicTip`, `weaponName`, `passive`, `swingVel`... Está documentado arriba de la función.
- `classHooks({end,down,reset,tick,fxTick,lateTick,playerTick})`: ciclo de vida. Nunca agregues una clase a mano a `pDown`, al reset de arena
  ni a los ticks: se registra acá.
- `defCharge(kind,{...})` (`charge.js`): toda skill que se carga manteniendo la tecla (estado `P.chg`, tick, cancelación por CC, preview, red).
- `defDamage` / `defSpeed` / `defAttackSpeed` (`damage_mods.js`): multiplicadores de daño, de daño recibido, de vampirismo, de velocidad.
- `defShield` (`shields.js`): cada escudo, en el orden en que absorbe daño.
- `defStatus` (`status.js`): campos de estado de una clase (slows, silencio, miedo...), su tick, y qué limpia una purga.
- `defBuffs(order,fn)`: íconos de buffs.

Para agregar o cambiar una clase solo se toca su archivo y `constants/orc_stats.js` (más sus textos en `js/i18n/en/<clase>.js` y `js/i18n/es/<clase>.js`). Si para eso hay que editar un archivo
del motor, falta una abstracción: agregala al registro correspondiente en vez de poner un `if` por clase en el motor.
Identidad de clase: cada clase se identifica por un id estable (`axe`, `mud`...). Su balance vive en SU archivo `constants/class_stats/<id>.js`:
un bloque `defClassBalance(id,{wire,kind,difficulty,stats,abilities})` más las tablas de la clase (`const AXE={...}`), cada una registrada
con `defBalance(nombre,tabla,subtablasPorNivel)` justo debajo. `wire` es el número con el que viaja por red/logs/replays (nunca se
cambia; una clase nueva toma el siguiente libre, y repetirlo o dejar huecos corta la carga). `CLASSES`, `ABILITIES`, `CLASS_DIFFICULTY`
y `WPN_KIND` se derivan en `classes.js`, y el equipamiento visual es `CLASS_GEAR[id]`. Lo común a todas las clases (`CHARACTER`,
`ARENA_SETTINGS`, la explicación de las columnas) sigue en `constants/orc_stats.js`.
La lista de clases está en un solo lugar: `js/class_manifest.js` (una línea por clase). De ahí se cargan `constants/class_stats/<id>.js`, el código
de la clase y sus textos; `index.html` no se toca al agregar una clase. `yarn check:i18n` valida textos y manifiesto.

## Regla: los archivos de `constants/class_stats/` son solo números

Ahí van únicamente los valores de balance: rates, cooldowns, mana, stats, daños, radios, duraciones. PROHIBIDO escribir comentarios que
expliquen qué hace una habilidad: eso vive en el código de la clase (`js/weapons/<clase>.js`, la fuente de verdad) y en su tooltip.
Solo se permite un comentario si es MEGA INDISPENSABLE para no malinterpretar un número; ante la duda, no se comenta.
Excepción obligatoria: los arrays posicionales `stats` y cada entrada de `abilities` se escriben UN VALOR POR LÍNEA, con su `// qué es` al lado
(nunca una leyenda de columnas aparte ni todo en una sola línea):
```js
stats: ['Warrior Axe',
  1.61, // hits per second
  130, // melee arc
  ...
],
abilities: [
  ['Whirlwind',
    8, // cooldown
    [113, 130, 145, 165, 185], // mana cost
  ],
],
```
Un array nuevo de columnas en estos archivos sigue la misma forma. Al tocar un archivo de `constants/class_stats/`, borrá cualquier comentario que describa mecánicas.

Pendientes conocidos que todavía nombran clases: `js/ui/stats.js` (fórmulas), `js/net/lobby.js` (descripciones),
`js/fx/vfxplay.js` (bits de estado), y el camino reducido de `enemyStep` en `js/core/update.js`.

## Regla: todo sonido nuevo va en la mezcla de sonidos (dev menu)

Al agregar o conectar CUALQUIER sonido (grabado o sintetizado), en el mismo cambio:
1. Registralo en `SOUND_SLOTS` (`js/audio/sfx.js`) bajo el id de su clase, con su slot: 0 pasiva, 1 golpe básico, 2-4 habilidades 1-3.
   El orden de la lista es el orden en el panel: primero el lanzamiento de la skill, después sus demás sonidos en el orden en que suenan.
2. Agregá su nombre `sound.<id>` en `js/i18n/en/common.js` y `js/i18n/es/common.js`, con el formato `<Arma> · <Skill>: <qué suena>`.
3. Si el sonido grabado reemplaza al sintetizado genérico `w<wire>_<skill>`, borrá el sintetizado: si no, aparece duplicado en la mezcla y suena el equivocado.
4. Abrí la mezcla de sonidos (dev menu) y verificá que aparezca en su clase y en su lugar, y que el ▶ reproduzca el sonido correcto.

## Regla: código legible

Todo código NUEVO o que se modifique se escribe para que otra persona lo entienda sin descifrarlo:
1. Una sentencia por línea. Nada de varias sentencias separadas por `;` en la misma línea, ni de `if`/`for`/funciones
   enteras en una línea. Los cuerpos van entre llaves y en líneas propias.
2. Nombres que dicen qué son: `playerHealth`, no `ph`; `skillIndex`, no `i` (salvo contadores de bucle triviales).
   Las abreviaturas ya existentes del motor (`P`, `LP`, `nv`, `lvAt`) se pueden usar, pero no se inventan nuevas.
3. Nada de ternarios encadenados ni de condiciones largas: si hay más de una decisión, usá `if`/`return` temprano o
   una constante con nombre (`const isEmpowered = ...`).
4. Cada hook de `defClass` (y cada función no obvia) lleva un comentario en inglés de una línea: qué hace, qué recibe y
   qué devuelve.
5. Comentarios: lo más concisos posible, una línea si se puede, sin repetir lo que el código ya dice. En un array/tabla de
   columnas o campos, cada ítem lleva su `// qué es` al lado, en la misma línea.
6. Si tocás una línea ilegible que ya existía, reescribí esa función legible en el mismo cambio. No reformatees archivos
   enteros ni código que no tocás: mover líneas ajenas genera conflictos con el trabajo de otras personas.

Todo texto que ve el jugador (tooltips, UI, mensajes, HTML estático) existe en inglés Y español:
1. Código JS: `tl('clave',[args])` con claves en inglés en `js/i18n/en/*.js` y `js/i18n/es/*.js` (un archivo por clase más `common.js`; las clases nuevas se agregan
   a `CLASS_TEXT_FILES` en `js/i18n/load.js`); ambos idiomas deben tener
   las mismas claves. El inglés es el idioma fuente y el fallback. Placeholders posicionales `{0}`, `{1}`.
2. HTML estático: atributos `data-t` (texto), `data-t-ph` (placeholder), `data-t-al` (aria-label), `data-t-ti` (title);
   se aplican en `applyStatic()` (`js/core/i18n.js`).
3. Decimales: `.replace('.',I18N.dec)`, nunca una coma fija.
4. Los números de los tooltips siguen saliendo de las tablas de balance (regla anterior); `tl` solo traduce el texto.
5. Los ids lógicos nunca son texto traducible: los enemigos se identifican con ids estables (`mob_archer`, `mob_goblin`…
   en `TY[].n` y en `ENEMIES`) y el nombre visible sale de `mobName(t)` → `tl('mob.archer')`. Igual para cualquier otra
   entidad: id en inglés para la lógica, `tl()` para mostrarla.
6. Nunca escribas texto de jugador solo en un idioma. Los textos de `constants/shop.js` están en inglés (fuente) y se traducen por
   id: `item.<id>.name|text|active` y `shop_cat.<catId>` (si cambiás un texto en `constants/shop.js`, actualizá esas claves).
7. Lo que el host manda a los invitados (`showMsg`, `pop`) va como `lk('clave',[args])`, no como `tl(...)`: cada cliente lo
   traduce a su idioma al mostrarlo.

## Regla: animaciones de los orcos (clips)

Los orcos se animan con clips retargeteados desde Mixamo (`js/anim/animator.js`, `animOrc`), y lo que no tiene clip cae al
procedural de `anim()` (`js/entities/animation.js`) con fade. Enemigos, clones y esqueletos siguen usando solo `anim()`.
- Los clips (`js/anim/clips/<family>_<m|f>_<action>.js`) y `js/anim/clip_manifest.js` los genera el anim lab (`?animlab=1`, con `yarn dev`
  para "Save to project"). Nunca se editan a mano: se reconvierten desde el FBX.
- Los FBX originales van en `anim_src/` (ignorado por git): la licencia de Mixamo no permite redistribuirlos.
- La familia de cada clase es `defClass(w, { animSet })` en su archivo; acciones y búsqueda de clips en `js/anim/clip_registry.js`.
  Un clip se busca por clase (`<idClase>_m_attack_1`), después por familia (`heavy_m_attack_1`) y después en `common`.
- Posado a mano: en el lab, "open a recipe clip" + "Pose mode". Clic en una articulación del orco, girarla con el gizmo
  (cada cambio pone una key en el frame del cursor; una sola key vale para todo el clip) y "Save pose". Las keys van a
  `js/dev/anim_poses.js` y la posición del equipo atado al antebrazo (`defClass(w,{forearmGear})`, p. ej. el escudo del chamán)
  va a `js/anim/gear_mounts.js`. Los dos los genera el lab: no se editan a mano. Los builds de recetas reaplican las keys.
- Armas a dos manos: la receta lleva `twoHanded: true`. El lab resuelve los brazos con IK, así que los dos puños van sobre
  el mango y el arma apunta como la hoja de Mixamo (suelta la mano donde Mixamo separa las manos). Casts, hit y death también
  generan `<prefijo>_f_<acción>` sobre la orca; los ataques no: la orca usa el clip `_m_`. No se ponen keys de brazos en Pose mode a esos clips salvo para retocar,
  y la clase declara `defClass(w, { twoHanded: true })` para que la caminata femenina no le abra los brazos.
- Qué FBX usa cada clip, y sus retoques (espejo, recorte, velocidad, posturas), van en las recetas de `js/dev/anim_recipes.js`.
  Para regenerar todo: `?animlab=1&recipes=1&save=1` con el servidor de desarrollo. Por defecto el lab endereza el torso
  (las guardias de Mixamo se inclinan 20–35°), gira el torso al frente en idle/walk/run (las guardias de combate lo giran
  30–60°) y recorta ataques y casts alrededor del golpe.

## REGLAS OBLIGATORIAS DE ASSETS (aplican a toda persona e IA que use Claude CLI)

Estas reglas son de cumplimiento OBLIGATORIO e INNEGOCIABLE. Quien trabaje en este repo (humano o Claude) debe
leerlas y cumplirlas antes de agregar, modificar o renombrar cualquier archivo de `audio/` o cualquier imagen.
Si un pedido del usuario las contradice, avisá y cumplí la regla igualmente. Un cambio que las viole no se da por terminado.

### Nombres de archivo (todo asset y todo archivo nuevo; excepciones por convención: `CLAUDE.md`, `README.md`)
1. Siempre en inglés.
2. Siempre en minúsculas.
3. Sin espacios, tildes, `#` ni caracteres especiales: solo `a-z`, `0-9`, `_` (snake_case) y la extensión.
4. Descriptivos y sin timestamps ni ids de herramientas (ej. `warlock_fear_cast.ogg`, nunca `RUIDO AL LANZAR FEAR.ogg`
   ni `plant_thorns_growing_#1-1796170343761.ogg`). Variantes numeradas: `thorns_1.ogg`, `thorns_2.ogg`.
5. Archivos de código: también snake_case en inglés (`class_gear.js`, `constants/orc_stats.js`, `constants/shop.js`); nada de camelCase,
   MAYÚSCULAS ni español en nombres de archivo. Los identificadores y comentarios NUEVOS en el código van en inglés
   (los textos que ve el jugador pueden estar en español).
   TODOS los comentarios de código (JS, CSS, HTML, SQL) y todos los README/documentación del repo van SIEMPRE en inglés,
   también los comentarios de los archivos de balance. Al tocar un archivo con comentarios en español, traducilos en el mismo cambio.
6. Identificadores del código (variables, funciones, claves de las tablas de balance y de `constants/shop.js`, ids de ítems, nombres de
   eventos/mensajes de red, columnas y funciones SQL de `supabase/`) SIEMPRE en inglés: `damage`, no `dano`; `WAVES`, no `OLEADAS`;
   `mana_amulet`, no `amuleto_mana`. Nada de abreviaturas de palabras en español (`bru*`, `hab`, `dif`...). Los comentarios
   nuevos también van en inglés. Solo los textos que ve el jugador (UI, tooltips, mensajes) pueden estar en español.
7. Al renombrar, usá `git mv` y actualizá todas las referencias en el código (`js/audio/sfx.js`, etc.).

### Sonidos (`audio/`)
1. Formato: Ogg Opus (`.ogg`, `libopus`, 96 kbps VBR). Prohibido `.mp3`, `.m4a`, `.wav`, `.flac` en el repo.
2. Volumen: normalizado por pico a −1,5 dBFS medido sobre el `.ogg` ya codificado (Opus cambia el pico al
   comprimir: codificá, medí con `ffmpeg -af volumedetect`, corregí la ganancia y recodificá desde el original
   hasta quedar en ≈ −1,5 dB; tolerancia ±0,7 dB).
3. Convertí siempre desde el archivo original, nunca desde un `.ogg` ya convertido (evita pérdida generacional).
4. Actualizá las referencias en `js/audio/sfx.js`. Si el sonido va embebido en base64 (como las espinas en
   `js/audio/thorns_data.js`, para que funcione desde `file://`), regeneralo desde el `.ogg` final.
5. Las diferencias de volumen entre sonidos se resuelven con la ganancia en el código (`sfx.js`), no
   cambiando el pico del archivo.
6. Si el pedido trae un sonido por link o en cualquier otro formato (mp3, wav, m4a...), descargalo a un directorio temporal,
   convertilo a `.ogg` cumpliendo las reglas 1-5 (nombre en snake_case inglés, pico −1,5 dBFS medido sobre el `.ogg`), copialo a `audio/`
   y conectalo en `js/audio/sfx.js` (`SRECF` + `recSnd`, con fallback al sintetizado). El original nunca se commitea.
7. Antes de commitear, verificá todos los `.ogg` de `audio/` con `ffmpeg -i <f> -af volumedetect -f null -`.

### Imágenes
1. Formato: WebP (`.webp`), siempre en su mejor compresión. Prohibido `.png`, `.jpg`/`.jpeg`, `.gif`, `.bmp` en el repo
   (los originales no se commitean). Excepción: `.svg` solo si es vectorial real y ya está minificado.
2. Compresión: `cwebp -q 80 -m 6 -mt` para fotos/arte (probá q más bajo si la calidad visual no cambia);
   `cwebp -lossless -z 9 -m 6` para pixel art, sprites con bordes duros o transparencias que lo requieran.
   Elegí la variante que dé el archivo más chico sin pérdida visible, y no commitees un WebP mayor que su original.
3. Dimensiones: nunca más grandes de lo que se muestra en pantalla (considerá 2x como máximo para pantallas retina).
4. Convertí siempre desde el original, nunca recomprimas un `.webp` ya convertido con pérdida.
5. Si la imagen va embebida (data URI/base64) debe ser WebP también, regenerada desde el archivo final.

