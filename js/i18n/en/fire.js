// en texts of the fire class (key -> text). {0},{1}... are filled in by T().
Object.assign(I18N.dict.en,{
 "skill.large_ball_toward_the_cursor_range": "Large ball that flies to the aimed point (range {0}) and explodes there or on the first enemy it touches, in radius {1}: <b>{2}</b>{3} damage, x<b>{4}</b> in the center (radius {5}). The ground burns for {6} s and adds a Firestarter stack to enemies standing in it every {7} s. The hit adds 1 Firestarter stack, like basic attacks.",
 "skill.instant_click_a_burning_enemy": "Instant, point and click: targets the enemy you burned (Firestarter) closest to the cursor (up to {1} from it, range {0}). It needs at least 1 stack. It finishes the burn: the target immediately takes all the burn damage still pending on your stacks x{2}, plus <b>{3}</b>{4}, and the stacks are consumed. It also reacts to the stacks it had: 1 stack slows its movement <b>{5}%</b>, 2 stacks <b>{6}%</b> (both for {7} s), {9} stacks stun it for <b>{8}</b> s.",
 "skill.toggle_while_active_your_feet_burn": "Toggle: +<b>{0}%</b> speed, removes roots in the arena and slows only affect you at <b>{6}%</b> of their strength. Costs <b>{1}%</b> max mana/s (+<b>{2}%</b> per second, up to <b>{3}%</b>). Max <b>{4}</b> s; <b>{5}</b> s cooldown when off.",
 "levelup.fire_staff": "Fire Staff",
 "levelup.fires_an_orb_toward_the_cursor": "Fires an orb that explodes in an area (radius {0}) on the first enemy or pillar it hits. Costs {1}% of your max mana. Adds a Firestarter stack.",
 "buff.flaming_feet_movement_speed_consumes_of": "<b>Flaming Feet</b><br>+<b>{0}%</b> speed. Drains <b>{1}%</b> max mana/s (+{2}%/s, up to {3}%).<br>Remaining: {6} s",
 "passive.firestarter": "FIRESTARTER",
 "passive.firestarter_desc": "Your fire damage (basic attacks, Fireball and its burning ground) sets your target on fire, burning it for <b>{0}</b>{1} over {2} s, stacking up to {3} times. Every fire hit renews all the stacks; if the target takes no fire damage from you for {2} s, all the stacks are lost.",
 "buff.burning": "Burning",
 "buff.burning_desc": "<b>Burning</b><br>{0}/{1} Firestarter stacks, each lasting {2} s.",
 "float.no_burning_target": "No burning target",
 "float.feet_off": "Feet extinguished",
 "float.feet_on": "Flaming Feet!"
});
