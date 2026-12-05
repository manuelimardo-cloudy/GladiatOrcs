// en texts of the priest class (key -> text). {0},{1}... are filled in by T().
Object.assign(I18N.dict.en,{
 "skill.priest_orb_desc": "Hold to charge (up to <b>{0}</b> s, at <b>{1}%</b> speed; dash cancels). Fires an orb (range <b>{2}</b>) that passes walls, bounces <b>{3}</b> times (radius <b>{4}</b>) and consecrates.<br><span class=\"tip-gap\"></span>Damage depends on the charge: hit <b>{5}</b>{6} to <b>{7}</b>{8}, bounces <b>{9}</b> to <b>{10}</b>{11}.<br><span class=\"tip-gap\"></span>Completing all bounces refunds the mana and bursts a nova (radius <b>{12}</b>) that heals <b>{13}</b>{14} and deals <b>{15}</b>{16}.",
 "skill.priest_shield_desc": "Hold to charge (up to <b>{0}</b> s, at <b>{1}%</b> speed; dash cancels). Shields the ally under the cursor (or you) for <b>{2}</b> s: <b>{3}</b>{4} to <b>{5}</b>{6} depending on the charge.<br><span class=\"tip-gap\"></span>If the shield is destroyed, a nova (radius <b>{7}</b>) heals <b>{8}</b>{9} and deals <b>{10}</b>{11}, and you recover <b>{12}%</b> of the cooldown.<br><span class=\"tip-gap\"></span><b>Empowered:</b> +<b>{13}</b>{14} shield, enemies within <b>{15}</b> flee in fear for <b>{16}</b> s ({17}% slower), and the target restores <b>{18}%</b> of missing health and <b>{19}%</b> of missing mana over <b>{20}</b> s.",
 "skill.priest_nova_desc": "Casts three novas in a row (max range <b>{0}</b>, radius <b>{1}</b>, one every <b>{2}</b> s) that follow the ally under the cursor or stay on the ground. All deal <b>{14}</b>{15} damage.<br><span class=\"tip-gap\"></span><b>1)</b> Silences <b>{7}</b> s.<br><b>2)</b> Slows <b>{3}%</b>{4} (max {5}%) for <b>{6}</b> s.<br><b>3)</b> Heals <b>{8}</b>{9}.<br><span class=\"tip-gap\"></span>If the 1st hits no enemy, 2 and 3 become <b>{10}</b> healing novas (radius <b>{11}</b>, <b>{12}</b>{13}).<br><span class=\"tip-gap\"></span><b>Empower:</b> silencing orcs empowers your next Orb or Shield (<b>{17}</b> s). Orb: per orc, +<b class=\"tip-ad\">{18}%</b> damage and <b>{19}</b>{20}, <b>{21}%</b> faster and <b>{22}%</b> bigger.",
 "passive.priest_consecrate_desc": "Holy Orb, novas 1 and 2 and every second basic in a row consecrate enemies for {0} s: they deal <b>{10}%</b> less damage.<br><span class=\"tip-gap\"></span>Consecrating orcs (or any enemy with Holy Orb) gives a charge: +<b>{3}%</b> movement speed each (max <b>{4}</b>) and +<b>{8}%</b> mana regen, for <b>{5}</b> s.<br><span class=\"tip-gap\"></span>Shielding or healing an ally refreshes the duration and shares your charges with them.<br><span class=\"tip-gap\"></span>Current speed: +<b>{9}%</b>.",
 "levelup.priest_staff": "Priest Staff",
 "levelup.priest_basic": "Orb: <b>{0}</b> damage, range {1}. Costs {2}% max mana.<br><span class=\"tip-gap\"></span>The 2nd in a row on one enemy ({3} s) slows <b>{4}%</b> for {5} s and consecrates.",
 "buff.priest_shield": "<b>Power Shield</b><br>Absorbs the next <b>{0}</b> damage.<br>Remaining: {1} s",
 "buff.priest_speed": "<b>Consecrate</b><br>+<b>{0}%</b> movement speed ({1} stacks).<br>Remaining: {2} s",
 "buff.priest_mana": "+<b>{0}%</b> mana regeneration.",
 "buff.priest_empower_name": "Violet Power",
 "buff.priest_empower": "<b>Violet Power</b> (rival orcs silenced: {0})<br>Your next Holy Orb or Power Shield is empowered.<br><b>Holy Orb:</b> +<b class=\"tip-ad\">{1}%</b> damage and <b>{2}</b> per hit, {3}% faster, {4}% bigger.<br><b>Power Shield:</b> +<b>{6}</b> shield, fears enemies within {7} for {8} s, restores {9}% of missing health and {10}% of missing mana over {11} s.<br>Remaining: {5} s",
 "buff.priest_regen_name": "Violet Regeneration",
 "buff.priest_regen": "<b>Violet Regeneration</b><br>+<b>{0}</b> health and +<b>{1}</b> mana per second.<br>Remaining: {2} s",
 "buff.silenced_name": "Silenced",
 "buff.silenced": "<b>Silenced</b><br>You can't cast skills or dash.<br>Remaining: {0} s",
 "debuff.consecrated_name": "Consecrated",
 "debuff.consecrated": "<b>Consecrated</b><br>You deal −<b>{0}%</b> damage.<br>Remaining: {1} s"
});
