# PvP balance simulator

Runs arena matches between bots **with the real game code** (no rendering, virtual clock), about 15-20 matches per second. Saves results and replays and builds a report.

```bash
yarn sim --games 40                        # 1v1 duels: all 12 classes against each other (78 matchups × 40 = 3120 matches, ~3 min)
yarn sim:report sim/out/<folder>           # report in <folder>/report.md
node sim/run.mjs --mode ffa --games 500    # free-for-all, 4 random classes
node sim/run.mjs --mode teams --games 500  # random 2v2
```

`run.mjs` options: `--classes 0,2,6` · `--workers N` · `--replays 2|all|none` (per matchup, default 2) · `--win 3` · `--map 0|1` · `--sk 0.6` (bot skill) · `--hz 60` · `--seed N` · `--tag name` · `--mult 2=0.8,3=1.2`.

## Output (`sim/out/<date>-<mode>/`)
- `results.jsonl`: one line per match (classes, winner, rounds, duration, and the full telemetry of each player, the same as `tmRow`).
- `replays/<matchup>/*.orcrep`: replays that open in the game (history icon → "Abrir archivo", or by dragging them onto the menu). The name says who won. Rounds that stalled (nobody can kill the other) are always saved with `-STALL`.
- `run.json`: configuration, commit and balance fingerprint (`bal`).
- `report.md`: ranking, matchup matrix, worst matchups, damage source, stalls.

## Testing a balance change without touching the code
```bash
node sim/run.mjs --games 40 --replays none --mult 2=0.8     # Bow with 80% of its arena damage
node sim/compare.mjs sim/out/<before> sim/out/<after>
```
When you like the number, move it to the `arena` column of `CLASSES` in `constants/orc_stats.js` (multiplied by the value it already has).

## Things to keep in mind
- **The bots decide a lot.** They all play with the same skill, but a class can look weak because the bot struggles to play it. Watch the replays before touching a class. The real lobby bots only use classes 0-4; for the simulator `js/game/bot.js` has rules for all 12 (`BOT_USE`), and those rules affect the result.
- Fights are almost deterministic: when two classes are evenly matched, processing order breaks the tie (team 0 always wins). That is why matches alternate sides and ~50% in the matrix means "even", not "chance".
- Bot skill and the randomly distributed skill points are the only variation; there are no items in the arena.
- `--mult` multiplies `ARENA_CLS` (outgoing damage). Measured sensitivity: +1% damage ≈ +0.3 to +0.6 points of win%.
- The simulator only runs with `?sim=1` (`js/dev/sim.js`); the normal game does not use it and simulation telemetry is never sent to Supabase.

## All together: `yarn balance:test`
```bash
yarn balance:test                        # duels, 30 matches per matchup, basic + skills (~6 min)
yarn balance:test --games 60 --replays 4 # larger sample and more replays per matchup
yarn balance:test --only basic         # a single variant (basic | skills)
yarn balance:test --mode ffa --games 500 # also accepts the run.mjs options
```
Generates `sim/out/balance-<date>/{basic,skills}/` with results.jsonl, replays/, report.md and run.json, and at the end prints the `compare.mjs` command to see how much the classes change when skills are added. `--skills off` in `run.mjs` does the same as the basic variant.

## Menu background clips
`yarn showcase` generates `showcase/*.orcrep` + `index.json`: short fights between advanced bots (1v1, 2v2, free-for-all and co-op against mobs) that `js/ui/showcase.js` plays in a loop behind the title (no HUD, no sound, no control). They regenerate on their own when running `yarn dev` / `yarn start` when the game code changes (hash in `showcase/.hash`, ~15 s); `yarn showcase` forces regeneration.

## PvP fight log: bots that learn from players
`js/core/fight_log.js` records, in every arena round with humans, what each human does in each situation (10 samples per second, relative to their nearest opponent) and sends the round with its winner to the Supabase table `fight_rounds` (`supabase/schema.sql`).

```bash
yarn bots:learn    # = yarn bots:pull + node sim/bot_learn.mjs
```
1. `yarn bots:pull` (`sim/fight_logs.mjs`) downloads only the new rounds into `sim/out/fight_logs/rounds.jsonl` (`--full` starts over).
2. `sim/bot_learn.mjs` builds one profile per class from the humans' samples, weighted toward the side that won each round, and writes `js/game/bot_profiles.js` (generated: commit it, don't edit it). Options: `--since 2026-12-01` (e.g. only data after a balance change), `--test` (include rows sent from localhost), `--bots` (learn from bots too, only for testing).
3. `js/game/bot.js` uses each learned value in the arena instead of its hand-written rule: distance kept, kiting distance, when to cast each skill (range, health, waiting until the opponent is stunned/rooted/feared or out of dashes), combos (which skill follows which), aim lead for skills and ranged basic attacks, dodge direction, strafing, gap-closing dashes and the skill-point build (`autoSpend`); a class or value without enough samples keeps the rule. Compare with and without in the simulator: `node sim/run.mjs ... --bx noprof=1`.

Pulling needs a secret key (`sb_secret_...`, Supabase > Project Settings > API Keys > Secret keys; better a dedicated one). It is an admin key: put it in `.env.local` at the repo root (git-ignored), never in a committed file or a chat:
```bash
echo 'SUPABASE_SERVICE_KEY=<sb_secret_... key>' > .env.local
```
On Windows PowerShell 5.1 that `>` writes UTF-16, which the script cannot read. Use this instead:
```powershell
Set-Content .env.local 'SUPABASE_SERVICE_KEY=<sb_secret_... key>' -Encoding ascii
```
To test the logger with bots, set `FL.bots=true` in a page opened with `?sim=1&tm=1` (see the column list in `FL_COLS`).
