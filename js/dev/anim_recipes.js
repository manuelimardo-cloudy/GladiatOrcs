// Clips the anim lab builds in batch (?animlab=1&recipes=1&save=1) from the Mixamo files in anim_src/ (not in git).
// Change a clip here and build it again; never edit js/anim/clips/ by hand. Loaded only by the lab.
// Recipe fields:
//   name      <family or class id>_<m|f>_<action> (see js/anim/clip_registry.js)
//   src       path inside anim_src/
//   mirror    false: the Mixamo left hand drives the orc weapon hand (default true: the right one)
//   loop, stride, markers {hit|release|impact: seconds}   override the lab's guesses
//   trim      [start, end] seconds of the Mixamo clip (end null = to the end)
//   window    [before, after] seconds kept around the strike of attacks and casts (default [0.45, 0.7] / [0.4, 0.7]),
//             false keeps the whole clip
//   speed     playback speed baked into the clip (1.2 = 20% faster)
//   upright   target torso tilt in degrees (default 0: stands the orc up), false keeps the clip's
//   facing    max degrees the torso's median heading may turn from the front (default 10 for idle / walk / run,
//             false elsewhere: attacks and casts keep their combat stance)
//   offsets   [{bone, x, y, z (degrees), from, to (seconds)}] posture tweaks (bones: ANIM_BONES)
//   guard     {src, at, mirror, bones, weight}: holds bones (default the arms) at one frame of another clip
//   twoHanded both fists on the weapon and the weapon along the Mixamo blade (inverse kinematics on the orc arms;
//             it lets go where the Mixamo hands part). Casts, hit and death also get a female clip (<prefix>_f_<action>);
//             attacks keep the male clip for both.
// Hand-made keys (anim lab Pose mode, js/dev/anim_poses.js) are applied after all of these, by clip name.
const MALE_LOCOMOTION = 'Male Locomotion Pack/';
const FEMALE_LOCOMOTION = 'Female Basic Locomotion Pack/';
const GREAT_SWORD = 'Great Sword Pack (Two handed)/';
const SWORD_SHIELD = 'Sword and Shield Pack (Espada y Escudo)/';
const ONE_HANDED = 'Pro Melee Axe Pack (One Handed Weapon)/';
const LONGBOW = 'Pro Longbow Pack (Rango)/';
const MAGIC_PACK = 'Pro Magic Pack (Casters)/';

// Wider arms, for the bulky melee classes.
const WIDE_ARMS = [
  { bone: 'aL', z: -8 },
  { bone: 'wp', z: 8 },
];
// Arms pulled in, for the compact, precise classes.
const TIGHT_ARMS = [
  { bone: 'aL', z: 5 },
  { bone: 'wp', z: -5 },
];
// Head down and shoulders in: feral or sinister classes (the torso itself stays upright).
// Book casters (warlock, illusion): relaxed stance, the book held open in front; the book arm stays still on the walk.
const BOOK_IDLE = MALE_LOCOMOTION + 'idle.fbx';
const BOOK_WALK_GUARD = { src: BOOK_IDLE, at: 0, bones: ['wp', 'fR'] };
const PROWL = [
  { bone: 'hd', x: 10 },
  { bone: 'aL', x: -6, z: 4 },
  { bone: 'wp', x: -6, z: -4 },
];
// Chin up, proud and calm.
const PROUD = [{ bone: 'hd', x: -6 }];

const ANIM_RECIPES = [
  // --- common: every class falls back to these ---
  { name: 'common_m_idle', src: MALE_LOCOMOTION + 'idle.fbx' },
  { name: 'common_m_walk', src: MALE_LOCOMOTION + 'walking.fbx' },
  { name: 'common_f_idle', src: FEMALE_LOCOMOTION + 'idle.fbx' },
  { name: 'common_f_walk', src: FEMALE_LOCOMOTION + 'walking.fbx' },
  { name: 'common_m_hit', src: MAGIC_PACK + 'Standing React Small From Front.fbx' },
  { name: 'common_m_death', src: MAGIC_PACK + 'Standing React Death Backward.fbx' },
  { name: 'common_m_get_up', src: MAGIC_PACK + 'Crouch To Standing Idle.fbx' },
  { name: 'common_m_dash', src: LONGBOW + 'standing dodge forward.fbx' },
  { name: 'common_m_victory', src: ONE_HANDED + 'standing taunt battlecry.fbx' },
  { name: 'common_m_taunt', src: ONE_HANDED + 'standing taunt chest thump.fbx' },
  { name: 'common_m_cast_raise', src: MAGIC_PACK + 'standing 1H cast spell 01.fbx' },
  { name: 'common_m_cast_shout', src: ONE_HANDED + 'standing taunt battlecry.fbx' },

  // --- heavy (two-handed): axe, hammer, windblade ---
  { name: 'heavy_m_idle', src: GREAT_SWORD + 'great sword idle.fbx', twoHanded: true },
  { name: 'heavy_m_walk', src: GREAT_SWORD + 'great sword walk.fbx', twoHanded: true },
  { name: 'heavy_m_hit', src: GREAT_SWORD + 'great sword impact.fbx', twoHanded: true },
  { name: 'heavy_m_death', src: GREAT_SWORD + 'two handed sword death.fbx', twoHanded: true },
  { name: 'heavy_m_attack_1', src: GREAT_SWORD + 'great sword slash.fbx', twoHanded: true },
  { name: 'heavy_m_attack_2', src: GREAT_SWORD + 'great sword attack.fbx', twoHanded: true },
  { name: 'heavy_m_attack_3', src: GREAT_SWORD + 'great sword slash (5).fbx', twoHanded: true },
  { name: 'heavy_m_cast_raise', src: GREAT_SWORD + 'great sword casting.fbx', twoHanded: true },
  { name: 'heavy_m_cast_shout', src: GREAT_SWORD + 'great sword power up.fbx', twoHanded: true },
  // Axe: overhead chops forward, then a spin.
  { name: 'axe_m_idle', src: GREAT_SWORD + 'great sword idle (2).fbx', twoHanded: true },
  {
    name: 'axe_m_attack_1',
    src: GREAT_SWORD + 'great sword slash (2).fbx',
    markers: { hit: 3.4 },
    window: [0.8, 0.2],
    twoHanded: true,
  },
  { name: 'axe_m_attack_2', src: GREAT_SWORD + 'great sword slash.fbx', markers: { hit: 0.6 }, twoHanded: true },
  { name: 'axe_m_attack_3', src: GREAT_SWORD + 'great sword high spin attack.fbx', twoHanded: true },
  // Hammer: slow and heavy, blows from above.
  { name: 'hammer_m_idle', src: GREAT_SWORD + 'great sword idle (4).fbx', twoHanded: true },
  { name: 'hammer_m_attack_1', src: 'Heavy Weapon Swing.fbx', speed: 0.9, twoHanded: true },
  { name: 'hammer_m_attack_2', src: GREAT_SWORD + 'great sword jump attack.fbx', speed: 0.9, twoHanded: true },
  // Windblade: light guard and quick cuts, alternating sides.
  { name: 'windblade_m_idle', src: GREAT_SWORD + 'great sword idle (3).fbx', twoHanded: true },
  { name: 'windblade_m_attack_1', src: GREAT_SWORD + 'great sword slash (5).fbx', speed: 1.25, twoHanded: true },
  {
    name: 'windblade_m_attack_2',
    src: GREAT_SWORD + 'great sword slash (5).fbx',
    speed: 1.25,
    mirror: false,
    twoHanded: true,
  },
  { name: 'windblade_m_attack_3', src: GREAT_SWORD + 'great sword slash.fbx', speed: 1.2, twoHanded: true },

  // --- shield (one hand + shield): guardian, shaman ---
  { name: 'shield_m_idle', src: SWORD_SHIELD + 'sword and shield idle.fbx' },
  { name: 'shield_m_walk', src: SWORD_SHIELD + 'sword and shield walk.fbx' },
  { name: 'shield_m_hit', src: SWORD_SHIELD + 'sword and shield impact.fbx' },
  { name: 'shield_m_death', src: SWORD_SHIELD + 'sword and shield death.fbx', trim: [0, 2.27] },
  { name: 'shield_m_attack_1', src: SWORD_SHIELD + 'sword and shield slash.fbx' },
  { name: 'shield_m_attack_2', src: SWORD_SHIELD + 'sword and shield attack.fbx' },
  { name: 'shield_m_attack_3', src: SWORD_SHIELD + 'sword and shield slash (3).fbx' },
  { name: 'shield_m_cast_raise', src: SWORD_SHIELD + 'sword and shield casting.fbx' },
  { name: 'shield_m_cast_shout', src: SWORD_SHIELD + 'sword and shield power up.fbx' },
  // Guardian: the shield is in the weapon hand, so the Mixamo shield arm drives it; a wall that bashes forward.
  { name: 'guardian_m_idle', src: SWORD_SHIELD + 'sword and shield block idle.fbx', mirror: false },
  { name: 'guardian_m_walk', src: SWORD_SHIELD + 'sword and shield walk.fbx', mirror: false, offsets: WIDE_ARMS },
  { name: 'guardian_m_attack_1', src: SWORD_SHIELD + 'sword and shield attack (2).fbx', speed: 0.9 },
  { name: 'guardian_m_attack_2', src: SWORD_SHIELD + 'sword and shield attack (4).fbx', speed: 0.9 },
  // Shaman: upright and calm, raises the maul to call the totems.
  { name: 'shaman_m_idle', src: SWORD_SHIELD + 'sword and shield idle (2).fbx', offsets: PROUD },
  // The shield arm across the chest comes from the hand-made keys (js/dev/anim_poses.js, anim lab Pose mode).
  { name: 'shaman_m_walk', src: SWORD_SHIELD + 'sword and shield walk.fbx' },
  { name: 'shaman_m_cast_raise', src: SWORD_SHIELD + 'sword and shield casting (2).fbx' },
  // Shaman combo: two blows, the shield family's first and third.
  { name: 'shaman_m_attack_1', src: SWORD_SHIELD + 'sword and shield slash.fbx' },
  { name: 'shaman_m_attack_2', src: SWORD_SHIELD + 'sword and shield slash (3).fbx' },

  // --- dual (a weapon per hand), from the one-handed pack, alternating hands: claws, daggers ---
  { name: 'dual_m_idle', src: ONE_HANDED + 'standing idle.fbx' },
  {
    name: 'dual_m_walk',
    src: MALE_LOCOMOTION + 'walking.fbx',
    guard: { src: ONE_HANDED + 'standing idle.fbx', at: 0 },
  },
  { name: 'dual_m_hit', src: ONE_HANDED + 'standing react large gut.fbx' },
  { name: 'dual_m_attack_1', src: ONE_HANDED + 'standing melee attack horizontal.fbx' },
  { name: 'dual_m_attack_2', src: ONE_HANDED + 'standing melee attack horizontal.fbx', mirror: false },
  { name: 'dual_m_attack_3', src: ONE_HANDED + 'standing melee attack downward.fbx' },
  { name: 'dual_m_cast_shout', src: ONE_HANDED + 'standing taunt battlecry.fbx' },
  // Claws: feral, short ripping swipes from both sides.
  { name: 'claws_m_idle', src: ONE_HANDED + 'standing idle looking ver. 2.fbx', offsets: PROWL },
  {
    name: 'claws_m_walk',
    src: MALE_LOCOMOTION + 'walking.fbx',
    guard: { src: ONE_HANDED + 'standing idle looking ver. 2.fbx', at: 0 },
    offsets: PROWL,
  },
  { name: 'claws_m_attack_1', src: ONE_HANDED + 'standing melee attack backhand.fbx', speed: 1.3, offsets: PROWL },
  {
    name: 'claws_m_attack_2',
    src: ONE_HANDED + 'standing melee attack backhand.fbx',
    speed: 1.3,
    mirror: false,
    offsets: PROWL,
  },
  { name: 'claws_m_attack_3', src: ONE_HANDED + 'standing melee attack downward.fbx', speed: 1.2, offsets: PROWL },
  // Daggers: quick, precise stabs from alternating hands.
  { name: 'daggers_m_idle', src: ONE_HANDED + 'standing idle looking ver. 1.fbx', offsets: TIGHT_ARMS },
  { name: 'daggers_m_attack_1', src: ONE_HANDED + 'standing melee attack downward.fbx', speed: 1.35 },
  { name: 'daggers_m_attack_2', src: ONE_HANDED + 'standing melee attack downward.fbx', speed: 1.35, mirror: false },
  { name: 'daggers_m_attack_3', src: ONE_HANDED + 'standing melee attack horizontal.fbx', speed: 1.3 },

  // --- bow: the Mixamo bow is in the left hand, the orc's in the weapon hand ---
  { name: 'bow_m_idle', src: LONGBOW + 'standing idle 01.fbx', mirror: false },
  { name: 'bow_m_walk', src: LONGBOW + 'standing walk forward.fbx', mirror: false },
  { name: 'bow_m_hit', src: LONGBOW + 'standing react small from front.fbx', mirror: false },
  { name: 'bow_m_death', src: LONGBOW + 'standing death backward 01.fbx', mirror: false, trim: [0, 3] },
  { name: 'bow_m_dash', src: LONGBOW + 'standing dodge forward.fbx', mirror: false },
  { name: 'bow_m_attack_1', src: LONGBOW + 'standing aim recoil.fbx', mirror: false },
  { name: 'bow_m_cast_raise', src: LONGBOW + 'standing aim overdraw.fbx', mirror: false },
  { name: 'bow_m_cast_shout', src: LONGBOW + 'standing draw arrow.fbx', mirror: false },

  // --- spear: the lance arms come from spearPose, so these give legs, torso and head ---
  {
    name: 'spear_m_idle',
    src: MALE_LOCOMOTION + 'idle.fbx',
    guard: { src: 'Bayonet Stab.fbx', at: 0 },
    offsets: [{ bone: 'lL', x: -8 }],
  },
  { name: 'spear_m_walk', src: MALE_LOCOMOTION + 'walking.fbx', guard: { src: 'Bayonet Stab.fbx', at: 0 } },
  { name: 'spear_m_attack_1', src: 'Bayonet Stab.fbx' },
  { name: 'spear_m_attack_2', src: 'Slash Advance.fbx' },
  { name: 'spear_m_attack_3', src: 'Bayonet Stab.fbx', speed: 1.4 },

  // --- caster: fire, alchemy, ice, necro, illusion, warlock, bard, priest, druid, mud ---
  { name: 'caster_m_idle', src: MAGIC_PACK + 'standing idle.fbx' },
  { name: 'caster_m_walk', src: MAGIC_PACK + 'Standing Walk Forward.fbx' },
  { name: 'caster_m_hit', src: MAGIC_PACK + 'Standing React Small From Front.fbx' },
  { name: 'caster_m_death', src: MAGIC_PACK + 'Standing React Death Backward.fbx' },
  { name: 'caster_m_attack_1', src: MAGIC_PACK + 'Standing 1H Magic Attack 01.fbx' },
  { name: 'caster_m_attack_2', src: MAGIC_PACK + 'Standing 1H Magic Attack 02.fbx' },
  { name: 'caster_m_attack_3', src: MAGIC_PACK + 'Standing 1H Magic Attack 03.fbx' },
  { name: 'caster_m_cast_raise', src: MAGIC_PACK + 'Standing 2H Cast Spell 01.fbx' },
  { name: 'caster_m_cast_shout', src: MAGIC_PACK + 'Standing 2H Magic Area Attack 01.fbx' },
  // Fire: aggressive two-handed blasts.
  { name: 'fire_m_attack_1', src: MAGIC_PACK + 'Standing 2H Magic Attack 01.fbx', speed: 1.1 },
  { name: 'fire_m_attack_2', src: MAGIC_PACK + 'Standing 2H Magic Attack 02.fbx', speed: 1.1 },
  { name: 'fire_m_cast_shout', src: MAGIC_PACK + 'Standing 2H Magic Area Attack 02.fbx' },
  // Ice: still and controlled.
  { name: 'ice_m_idle', src: MAGIC_PACK + 'standing idle 02.fbx', offsets: PROUD },
  { name: 'ice_m_attack_1', src: MAGIC_PACK + 'Standing 1H Magic Attack 01.fbx' },
  { name: 'ice_m_attack_2', src: MAGIC_PACK + 'Standing 1H Magic Attack 03.fbx' },
  // Alchemy: checks the flask, throws it.
  { name: 'alchemy_m_idle', src: LONGBOW + 'standing idle 03 examine.fbx' },
  { name: 'alchemy_m_attack_1', src: MAGIC_PACK + 'Standing 1H Magic Attack 03.fbx', speed: 1.15 },
  { name: 'alchemy_m_attack_2', src: MAGIC_PACK + 'Standing 1H Magic Attack 02.fbx', speed: 1.15 },
  // Necro: sinister, hunched head, heavy dark casts.
  { name: 'necro_m_idle', src: MAGIC_PACK + 'Standing Idle 04.fbx', offsets: PROWL },
  { name: 'necro_m_walk', src: MAGIC_PACK + 'Standing Walk Forward.fbx', offsets: PROWL },
  { name: 'necro_m_attack_1', src: MAGIC_PACK + 'Standing 2H Magic Attack 04.fbx' },
  { name: 'necro_m_attack_2', src: MAGIC_PACK + 'Standing 1H Magic Attack 01.fbx', offsets: PROWL },
  // Illusion: watchful, light one-handed tricks.
  { name: 'illusion_m_idle', src: BOOK_IDLE },
  { name: 'illusion_m_walk', src: MALE_LOCOMOTION + 'walking.fbx', guard: BOOK_WALK_GUARD },
  { name: 'illusion_m_attack_1', src: MAGIC_PACK + 'Standing 1H Magic Attack 02.fbx', speed: 1.1 },
  { name: 'illusion_m_attack_2', src: MAGIC_PACK + 'Standing 1H Magic Attack 02.fbx', speed: 1.1, mirror: false },
  // Warlock: big, theatrical two-handed curses.
  { name: 'warlock_m_idle', src: BOOK_IDLE },
  { name: 'warlock_m_walk', src: MALE_LOCOMOTION + 'walking.fbx', guard: BOOK_WALK_GUARD },
  { name: 'warlock_m_attack_1', src: MAGIC_PACK + 'Standing 2H Magic Attack 05.fbx' },
  { name: 'warlock_m_attack_2', src: MAGIC_PACK + 'Standing 2H Magic Attack 03.fbx' },
  { name: 'warlock_m_cast_shout', src: MAGIC_PACK + 'Standing 2H Magic Area Attack 01.fbx' },
  // Priest: upright and solemn, casts with both hands.
  {
    name: 'priest_m_idle',
    src: MAGIC_PACK + 'Standing Idle 03.fbx',
    offsets: [...PROUD, { bone: 'lL', y: -58 }, { bone: 'lR', y: -58 }],
  },
  { name: 'priest_m_walk', src: MAGIC_PACK + 'Standing Walk Forward.fbx', offsets: PROUD },
  { name: 'priest_m_attack_1', src: MAGIC_PACK + 'Standing 2H Cast Spell 01.fbx', speed: 1.2 },
  { name: 'priest_m_cast_shout', src: MAGIC_PACK + 'Standing 2H Magic Area Attack 02.fbx' },
  // Bard: the guitar poses torso and arms; clips give only legs and hips (Mixamo has no guitar).
  { name: 'bard_m_idle', src: ONE_HANDED + 'unarmed idle looking ver. 2.fbx' },
  { name: 'bard_m_walk', src: MALE_LOCOMOTION + 'walking.fbx' },
  { name: 'bard_m_attack_1', src: ONE_HANDED + 'standing melee attack downward.fbx' },
  { name: 'bard_m_attack_2', src: ONE_HANDED + 'standing melee attack downward.fbx', mirror: false },
  { name: 'bard_m_death', src: MAGIC_PACK + 'Standing React Death Backward.fbx', upright: false },
  // Druid: a caster that sweeps with the staff in both hands.
  { name: 'druid_m_attack_1', src: GREAT_SWORD + 'great sword slash.fbx', twoHanded: true },
  // Mud cultist: heavy brawler, punches and kicks.
  { name: 'mud_m_idle', src: ONE_HANDED + 'unarmed idle.fbx', offsets: WIDE_ARMS },
  { name: 'mud_m_attack_1', src: LONGBOW + 'standing melee punch.fbx' },
  { name: 'mud_m_attack_2', src: LONGBOW + 'standing melee punch.fbx', mirror: false },
  { name: 'mud_m_attack_3', src: ONE_HANDED + 'standing melee attack kick ver. 2.fbx' },
];
