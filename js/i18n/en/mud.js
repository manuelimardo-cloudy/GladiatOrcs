// en texts of the mud class (key -> text). {0},{1}... are filled in by T().
Object.assign(I18N.dict.en,{
 "levelup.mud_cultist": "Mud Cultist",
 "levelup.mud_basic": "Mud punch: <b>{0}</b> damage to every enemy within {1} around you. Each enemy hit gives <b>+{2}</b> permanent max health. Costs no mana.",
 "skill.mud_exposure_desc": "Costs <b>{0}%</b> max health and <b>{14}</b> stack. Channel up to <b>{1}</b> s at {2}% speed (press again to release). The shield grows up to <b>×{3}</b> and you steal <b>{5}%</b> of rival shields in radius <b>{4}</b>–<b>{12}</b>. Releasing explodes: <b>{6}</b> {7} and an {8} s puddle slowing <b>{9}</b>–<b>{10}%</b>. The shield lasts up to ×{16}. Per enemy: <b>+{11}</b> max health; on hit, regain <b>{15}</b>.",
 "skill.mud_charge_desc": "Roll up to <b>{0}</b> (speed {1}). Hitting an enemy explodes in radius <b>{2}</b>: <b>{3}</b> damage (+{4} per stack, you have {5}) {6} and a {13} s puddle slowing <b>{14}%</b>. Against a wall: radius <b>{7}</b>, <b>{8}</b> (+{9} per stack) {10} and −<b>{11}%</b> cooldown. Per enemy: <b>+{12}</b> max health. Dash redirects it up to <b>{15}</b> times (<b>{16}</b> of a bar).",
 "skill.mud_tide_desc": "Channel <b>{0}</b> s at {1}% speed and release <b>{2}</b> waves in a cone (length <b>{3}</b>, {4}°), one every {5} s: <b>{6}</b> (+{7} per stack, you have {8}) {9}; repeats <b>{10}</b> ({11}%). They slow <b>{12}%</b> for {13} s. The last leaves a wall for {14} s. Per enemy: <b>+{15}</b> max health. Fear or silence set it off early.",
 "passive.living_mud": "Living Mud",
 "passive.living_mud_desc": "Each enemy hit by your basic gives <b>+{0}</b> permanent max health (1 stack). No mana; your dash recharges ×{3} (<b>{4}</b> s).<br>Stacks: <b>{2}</b><br>{5}",
 "passive.mud_shield_desc": "<b>Living Shield</b> (on every power): absorbs {0} + {1} per stack (now <b>{2}</b>) for <b>{5}</b> s; each expires on its own. While up, slows <b>{7}%</b> within <b>{6}</b> and heals <b>{8}%</b> max health/s per enemy.",
 "buff.mud_shield_name": "Living Shield",
 "buff.mud_shield": "<b>Living Shield</b><br>Absorbs the next <b>{0}</b> damage.<br>Each cast expires on its own; the last one ends in: {1} s<br>Enemies within {2}: slowed {3}%, and you heal {4}% of max health per second for each."
});
