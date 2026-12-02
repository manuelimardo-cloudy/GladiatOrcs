# Gladiatorcs

## Regla: la skill es la fuente de verdad, el tooltip la refleja

El comportamiento REAL de una habilidad (lo que hace el código en `js/weapons/*.js`, `js/game/*.js` y los valores de
`balance_orcos.js` / `balance_monstruos.js` / `tienda.js`) es la única fuente de verdad. Los tooltips jamás se
escriben "de memoria": se derivan de eso.

Al tocar CUALQUIER skill, pasiva, golpe básico, ítem o stat, en el mismo cambio:
1. Actualizá su tooltip (`tipS2` y `tipB` en `js/ui/pause.js`/`js/ui/levelup.js`, `PASIVAS` en `js/weapons/skills.js`,
   tooltips de ítems en `js/game/items.js`, stats en `js/ui/stats.js`).
2. Todo número del tooltip sale de las tablas de balance o de la misma función que usa el código (`habDmg`, `apAdd`,
   `mcost`, `boneCut`, `circleBlock`, `stanceCut`, etc.). Nunca escribas un número a mano en el texto: si el código
   usa un valor, el tooltip lee ese mismo valor (si hace falta, exponé un helper compartido en vez de duplicar la cuenta).
3. Si cambiás una mecánica (duración, radio, orden de efectos, condiciones, qué cancela qué, a quién afecta), releé
   el tooltip entero y corregí el texto, no solo los números.
4. Antes de dar por terminado: abrí el código de la skill y verificá que cada frase del tooltip sea verdad.

## Regla: todos los sonidos siguen el mismo formato y volumen

Todo sonido nuevo o modificado en `audio/` debe cumplir, sin excepción:
1. Formato: Ogg Opus (`.ogg`, `libopus`, 96 kbps VBR). Nada de `.mp3`, `.m4a` ni `.wav` en el repo.
2. Volumen: normalizado por pico a −1,5 dBFS medido sobre el `.ogg` ya codificado (Opus cambia el pico al
   comprimir: codificá, medí con `ffmpeg -af volumedetect`, corregí la ganancia y recodificá desde el original
   hasta quedar en ≈ −1,5 dB; tolerancia ±0,7 dB).
3. Convertí siempre desde el archivo original, nunca desde un `.ogg` ya convertido (evita pérdida generacional).
4. Actualizá las referencias en `js/audio/sfx.js`. Si el sonido va embebido en base64 (como las espinas en
   `js/audio/thorns_data.js`, para que funcione desde `file://`), regeneralo desde el `.ogg` final.
5. Las diferencias de volumen entre sonidos se resuelven con la ganancia en el código (`sfx.js`), no
   cambiando el pico del archivo.
