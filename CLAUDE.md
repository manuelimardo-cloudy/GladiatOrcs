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
