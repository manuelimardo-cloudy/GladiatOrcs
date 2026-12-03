# Gladiatorcs

## Regla: la skill es la fuente de verdad, el tooltip la refleja

El comportamiento REAL de una habilidad (lo que hace el código en `js/weapons/*.js`, `js/game/*.js` y los valores de
`balance_orcs.js` / `balance_monsters.js` / `shop.js`) es la única fuente de verdad. Los tooltips jamás se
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

## Regla: textos del jugador (i18n)

Todo texto que ve el jugador (tooltips, UI, mensajes, HTML estático) existe en inglés Y español:
1. Código JS: `tl('clave',[args])` con claves en inglés en `js/i18n/en.js` y `js/i18n/es.js`; ambos archivos deben tener
   las mismas claves. El inglés es el idioma fuente y el fallback. Placeholders posicionales `{0}`, `{1}`.
2. HTML estático: atributos `data-t` (texto), `data-t-ph` (placeholder), `data-t-al` (aria-label), `data-t-ti` (title);
   se aplican en `applyStatic()` (`js/core/i18n.js`).
3. Decimales: `.replace('.',I18N.dec)`, nunca una coma fija.
4. Los números de los tooltips siguen saliendo de las tablas de balance (regla anterior); `tl` solo traduce el texto.
5. Los ids lógicos nunca son texto traducible: los enemigos se identifican con ids estables (`mob_archer`, `mob_goblin`…
   en `TY[].n` y en `ENEMIES`) y el nombre visible sale de `mobName(t)` → `tl('mob.archer')`. Igual para cualquier otra
   entidad: id en inglés para la lógica, `tl()` para mostrarla.
6. Nunca escribas texto de jugador solo en un idioma. Los textos de `shop.js` están en inglés (fuente) y se traducen por
   id: `item.<id>.name|text|active` y `shop_cat.<catId>` (si cambiás un texto en `shop.js`, actualizá esas claves).
7. Lo que el host manda a los invitados (`showMsg`, `pop`) va como `lk('clave',[args])`, no como `tl(...)`: cada cliente lo
   traduce a su idioma al mostrarlo.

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
5. Archivos de código: también snake_case en inglés (`class_gear.js`, `balance_orcs.js`, `shop.js`); nada de camelCase,
   MAYÚSCULAS ni español en nombres de archivo. Los identificadores y comentarios NUEVOS en el código van en inglés
   (los textos que ve el jugador pueden estar en español).
   TODOS los comentarios de código (JS, CSS, HTML, SQL) y todos los README/documentación del repo van SIEMPRE en inglés,
   también los comentarios de los archivos de balance. Al tocar un archivo con comentarios en español, traducilos en el mismo cambio.
6. Identificadores del código (variables, funciones, claves de las tablas de balance y de `shop.js`, ids de ítems, nombres de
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
6. Antes de commitear, verificá todos los `.ogg` de `audio/` con `ffmpeg -i <f> -af volumedetect -f null -`.

### Imágenes
1. Formato: WebP (`.webp`), siempre en su mejor compresión. Prohibido `.png`, `.jpg`/`.jpeg`, `.gif`, `.bmp` en el repo
   (los originales no se commitean). Excepción: `.svg` solo si es vectorial real y ya está minificado.
2. Compresión: `cwebp -q 80 -m 6 -mt` para fotos/arte (probá q más bajo si la calidad visual no cambia);
   `cwebp -lossless -z 9 -m 6` para pixel art, sprites con bordes duros o transparencias que lo requieran.
   Elegí la variante que dé el archivo más chico sin pérdida visible, y no commitees un WebP mayor que su original.
3. Dimensiones: nunca más grandes de lo que se muestra en pantalla (considerá 2x como máximo para pantallas retina).
4. Convertí siempre desde el original, nunca recomprimas un `.webp` ya convertido con pérdida.
5. Si la imagen va embebida (data URI/base64) debe ser WebP también, regenerada desde el archivo final.

