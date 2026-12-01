# Simulador de balance PvP

Corre partidas de arena entre bots **con el código real del juego** (sin renderizar y con reloj virtual), unas 15–20 partidas por segundo. Guarda resultados, replays y arma un reporte.

```bash
yarn sim --games 40                        # duelos 1v1: las 12 clases contra todas (78 cruces × 40 = 3120 partidas, ~3 min)
yarn sim:report sim/out/<carpeta>          # reporte en <carpeta>/report.md
node sim/run.mjs --mode ffa --games 500    # todos contra todos, 4 clases al azar
node sim/run.mjs --mode teams --games 500  # 2v2 al azar
```

Opciones de `run.mjs`: `--classes 0,2,6` · `--workers N` · `--replays 2|all|none` (por cruce, default 2) · `--win 3` · `--map 0|1` · `--sk 0.6` (habilidad de los bots) · `--hz 60` · `--seed N` · `--tag nombre` · `--mult 2=0.8,3=1.2`.

## Salida (`sim/out/<fecha>-<modo>/`)
- `results.jsonl`: una línea por partida (clases, ganador, rondas, duración, y la telemetría completa de cada jugador, la misma de `tmRow`).
- `replays/<cruce>/*.orcrep`: replays que se abren en el juego (ícono de historial → "Abrir archivo", o arrastrándolas al menú). El nombre dice quién ganó. Las rondas que se estancaron (nadie puede matar al otro) se guardan siempre con `-STALL`.
- `run.json`: configuración, commit y huella del balance (`bal`).
- `report.md`: ranking, matriz de cruces, peores cruces, fuente del daño, estancamientos.

## Probar un cambio de balance sin tocar el código
```bash
node sim/run.mjs --games 40 --replays none --mult 2=0.8     # Arco con 80% del daño en arena
node sim/compare.mjs sim/out/<antes> sim/out/<después>
```
Cuando el número te guste, pasalo a la columna `arena` de `CLASES` en `balance_orcos.js` (multiplicado por el valor que ya tiene).

## Cosas a tener en cuenta
- **Los bots deciden mucho.** Todos juegan con la misma habilidad, pero una clase puede salir floja porque al bot le cuesta jugarla. Mirá las replays antes de tocar una clase. Los bots reales de la sala solo usan las clases 0–4; para el simulador `js/game/bot.js` tiene reglas para las 12 (`BOT_USE`), y esas reglas influyen en el resultado.
- Las peleas son casi deterministas: cuando dos clases están parejas, desempata el orden de proceso (gana siempre el equipo 0). Por eso las partidas alternan el lado y un ~50% en la matriz significa "parejo", no "azar".
- La habilidad de los bots y los puntos de skill repartidos al azar son la única variación; no hay items en la arena.
- `--mult` multiplica `ARENA_CLS` (daño de salida). Sensibilidad medida: +1% de daño ≈ +0,3 a +0,6 puntos de win%.
- El simulador solo vive con `?sim=1` (`js/dev/sim.js`); el juego normal no lo usa y la telemetría de simulación nunca se manda a Supabase.

## Todo junto: `yarn balance:test`
```bash
yarn balance:test                        # duelos, 30 partidas por cruce, básicos + poderes (~6 min)
yarn balance:test --games 60 --replays 4 # más muestra y más replays por cruce
yarn balance:test --only basicos         # una sola variante (basicos | poderes)
yarn balance:test --mode ffa --games 500 # también acepta las opciones de run.mjs
```
Genera `sim/out/balance-<fecha>/{basicos,poderes}/` con results.jsonl, replays/, report.md y run.json, y al final imprime el comando de `compare.mjs` para ver cuánto cambian las clases al sumar habilidades. `--skills off` en `run.mjs` hace lo mismo que la variante básicos.

## Clips del fondo del menú
`yarn showcase` genera `showcase/*.orcrep` + `index.json`: peleas cortas de bots avanzados (1v1, 2v2, todos contra todos y cooperativo contra mobs) que `js/ui/showcase.js` reproduce en bucle detrás del título (sin HUD, sin sonido, sin control). Se regeneran solos al correr `yarn dev` / `yarn start` cuando cambia el código del juego (hash en `showcase/.hash`, ~15 s); `yarn showcase` fuerza la regeneración.
