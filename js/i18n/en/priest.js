// en texts of the priest class (key -> text). {0},{1}... are filled in by T().
Object.assign(I18N.dict.en,{
 "skill.priest_orb_desc": "Hold to charge (up to <b>{0}</b> s, at <b>{1}%</b> speed; dash cancels). Orb (range <b>{2}</b>) that passes walls and bounces <b>{3}</b> times (radius <b>{4}</b>). Hit: <b>{5}</b> {6} to <b>{7}</b> {8}; bounces: <b>{9}</b> to <b>{10}</b> {11}. Consecrates. Completing all bounces refunds mana and bursts a nova (radius <b>{12}</b>): heals <b>{13}</b> {14}, deals <b>{15}</b> {16}.",
 "skill.priest_shield_desc": "Hold to charge (up to <b>{0}</b> s, at <b>{1}%</b> speed; dash cancels). <b>{3}</b> {4} to <b>{5}</b> {6} shield for <b>{2}</b> s. If destroyed, nova (radius <b>{7}</b>): heals <b>{8}</b> {9}, deals <b>{10}</b> {11}, and you recover <b>{12}%</b> of the cooldown.<br><b>Empowered:</b> +<b>{13}</b> {14} shield, <b>{16}</b> s fear in radius <b>{15}</b> and restores <b>{18}%</b> missing health and <b>{19}%</b> missing mana over <b>{20}</b> s.",
 "skill.priest_nova_desc": "Novas (max <b>{0}</b>, radius <b>{1}</b>, every <b>{2}</b> s) that follow the targeted ally or stay on the ground. All deal <b>{14}</b> {15}.<br><b>1)</b> Silences <b>{7}</b> s.<br><b>2)</b> Slows <b>{3}%</b> {4} (max {5}%) for <b>{6}</b> s.<br><b>3)</b> Heals <b>{8}</b> {9}.<br>If the 1st hits no enemy, 2 and 3 become <b>{10}</b> healing novas (radius <b>{11}</b>, <b>{12}</b> {13}).<br><b>Empower:</b> silencing orcs empowers your next Orb or Shield (<b>{17}</b> s). Orb: per orc, +<b>{18}%</b> and <b>{19}</b> {20}; also <b>{21}%</b> faster and <b>{22}%</b> bigger.",
 "passive.priest_consecrate_desc": "Holy Orb, novas 1 and 2 and every second basic in a row consecrate ({0} s): the enemy deals <b>{10}%</b> less damage.<br>Consecrating orcs (or Holy Orb) gives charges: +<b>{3}%</b> speed, max <b>{4}</b>, <b>{5}</b> s, and +<b>{8}%</b> mana regen. Shielding or healing resets the duration and shares them with the ally.<br>Current speed: +<b>{9}%</b>.",
 "levelup.priest_staff": "Priest Staff",
 "levelup.priest_basic": "Orb: <b>{0}</b> damage, range {1}. Costs {2}% max mana. The 2nd in a row on one enemy ({3} s) slows <b>{4}%</b> for {5} s and consecrates.",
 "buff.priest_shield": "<b>Power Shield</b><br>Absorbs the next <b>{0}</b> damage.<br>Remaining: {1} s",
 "buff.priest_speed": "<b>Consecrate</b><br>+<b>{0}%</b> movement speed ({1} stacks).<br>Remaining: {2} s",
 "buff.priest_mana": "+<b>{0}%</b> mana regeneration.",
 "buff.priest_empower_name": "Violet Power",
 "buff.priest_empower": "<b>Violet Power</b> (rival orcs silenced: {0})<br>The first of these you cast is empowered:<br><b>Holy Orb:</b> +<b>{1}%</b> damage plus <b>{2}</b> on every hit, flies {3}% faster and is {4}% bigger.<br><b>Power Shield:</b> +<b>{6}</b> points, fears enemies within {7} for {8} s and regenerates {9}% of missing health and {10}% of missing mana over {11} s.<br>Remaining: {5} s",
 "buff.priest_regen_name": "Violet Regeneration",
 "buff.priest_regen": "<b>Violet Regeneration</b><br>+<b>{0}</b> health and +<b>{1}</b> mana per second.<br>Remaining: {2} s",
 "buff.silenced_name": "Silenced",
 "buff.silenced": "<b>Silenced</b><br>You can't cast skills or dash.<br>Remaining: {0} s",
 "debuff.consecrated_name": "Consecrated",
 "debuff.consecrated": "<b>Consecrated</b><br>You deal −<b>{0}%</b> damage.<br>Remaining: {1} s"
});
