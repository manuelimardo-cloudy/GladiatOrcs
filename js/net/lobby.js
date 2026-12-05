// Online menu (host/join) and waiting room. Player-provided text is always set via textContent.
(() => {
  function loadName() {
    try {
      return String(localStorage.getItem('gcsName') || '').slice(0, 16);
    } catch (_) {
      return '';
    }
  }
  // class names, indexed by class
  const WN = [
      tl('lobby.warrior_axe'),
      tl('lobby.shaman_mace'),
      tl('lobby.hunter_s_bow'),
      tl('lobby.druid_staff'),
      tl('lobby.claws'),
      tl('lobby.guardian_shield'),
      tl('lobby.fire_staff'),
      tl('lobby.alchemy_potions'),
      tl('lobby.two_handed_hammer'),
      tl('lobby.two_handed_spear'),
      tl('lobby.ice_staff'),
      tl('lobby.necromancer_rod'),
      tl('lobby.dual_daggers'),
      tl('lobby.illusion_orb'),
      tl('lobby.warlock_s_book'),
      tl('lobby.windblade_master'),
      tl('lobby.bard_guitar'),
      tl('lobby.priest_staff'),
      tl('lobby.mud_cultist'),
    ],
    // player colors by slot
    COL = [
      '#40ff60',
      '#40a0ff',
      '#ffc040',
      '#ff60e0',
      '#ff8030',
      '#40e8e0',
      '#a070ff',
      '#e8e8e8',
      '#ff5050',
      '#c8e840',
      '#8090ff',
      '#c89060',
    ];
  // join failure reason -> message
  const WHY = {
    notfound: tl('lobby.no_room_exists_with_that_code'),
    full: tl('lobby.the_room_is_full'),
    started: tl('lobby.the_match_has_already_started'),
    version: tl('lobby.your_game_version_differs_from_the'),
    offline: tl('lobby.couldn_t_connect_check_your_connection'),
    error: tl('lobby.a_connection_error_occurred'),
    host: tl('lobby.the_host_closed_the_room'),
    timeout: tl('lobby.lost_connection_to_the_host'),
    name: tl('lobby.name_already_in_use_in_the'),
    kicked: tl('lobby.you_were_kicked'),
  };
  const me = { name: loadName(), fem: 0, w: 0, ready: false, team: 0, spec: 0 };
  let live = false,
    priv = false,
    players = [],
    mode = 0,
    win = 3,
    map = 0,
    root,
    scr,
    sendT = 0,
    chat = [],
    chatLog = null,
    chatIn = null;
  const chatT = {};
  root = document.createElement('div');
  root.id = 'lobby';
  document.body.appendChild(root);
  try {
    const w = +localStorage.getItem('gcsClass');
    if (Number.isInteger(w) && w >= 0 && w < WN.length) {
      me.w = w;
    }
    me.fem = localStorage.getItem('gcsFem') == '1' ? 1 : 0;
  } catch (_) {}
  const el = (t, txt, cls, ch) => {
    const e = document.createElement(t);
    if (txt != null) {
      e.textContent = txt;
    }
    if (cls) {
      e.className = cls;
    }
    if (ch) {
      for (const c of ch) {
        e.appendChild(c);
      }
    }
    return e;
  };
  // Expands/collapses an element with a slide + fade. Size and fade run on offset curves (in: fade after the
  // box opens; out: fade before it closes) so squashed text never shows. `delay` staggers a group. The first
  // call only sets the state; display:contents/hidden elements and reduced-motion users switch instantly. The
  // parent's gap collapses too.
  // box properties animated by reveal()
  const RV_PROPS = [
    'height',
    'marginTop',
    'marginBottom',
    'paddingTop',
    'paddingBottom',
    'borderTopWidth',
    'borderBottomWidth',
  ];
  function reveal(e, on, delay = 0) {
    const was = e._rv;
    if (was === on) {
      return;
    }
    e._rv = on;
    if (e._an) {
      e._an.forEach((a) => a.cancel());
      e._an = null;
      e.style.overflow = '';
    }
    const instant = () => {
      e.style.display = on ? '' : 'none';
    };
    if (was === undefined || was === on || matchMedia('(prefers-reduced-motion:reduce)').matches) {
      return instant();
    }
    if (on) {
      e.style.display = '';
    }
    const cs = getComputedStyle(e);
    if ((!e.offsetParent && cs.position != 'fixed') || cs.display == 'contents') {
      return instant();
    }
    const gap = parseFloat(getComputedStyle(e.parentNode).rowGap) || 0,
      full = {},
      off = {};
    for (const k of RV_PROPS) {
      full[k] = cs[k];
      off[k] = k == 'marginBottom' ? -gap + 'px' : '0px';
    }
    e.style.overflow = 'hidden';
    const D = on ? 600 : 420,
      o = on ? { delay, fill: 'both' } : { fill: 'forwards' },
      ease = 'cubic-bezier(.32,.72,0,1)',
      size = e.animate(on ? [off, full] : [full, off], { ...o, duration: D, easing: ease }),
      fade = e.animate(
        on
          ? [
              { opacity: 0, transform: 'translateY(-14px)' },
              { opacity: 1, transform: 'none' },
            ]
          : [
              { opacity: 1, transform: 'none' },
              { opacity: 0, transform: 'translateY(-10px)' },
            ],
        { ...o, delay: on ? delay + D * 0.15 : 0, duration: on ? D * 0.75 : D * 0.55, easing: on ? ease : 'ease-in' }
      ),
      an = (e._an = [size, fade]);
    Promise.all(an.map((a) => a.finished)).then(
      () => {
        if (e._an !== an) {
          return;
        }
        e._an = null;
        an.forEach((a) => a.cancel());
        e.style.overflow = '';
        instant();
      },
      () => {}
    );
  }
  const btn = (txt, fn, cls) => {
    const b = el('button', txt, cls);
    let touch = false;
    // Mouse/pen act on press; touch acts on release (click), so a scroll drag starting on a button never
    // selects it.
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      touch = e.pointerType == 'touch';
      if (!touch && !b.disabled) {
        fn();
      }
    });
    b.addEventListener('click', () => {
      if (touch && !b.disabled) {
        fn();
      }
      touch = false;
    });
    return b;
  };

  // Hover card for the class buttons: a short hero blurb plus its three skills. SOURCE OF TRUTH: numbers come
  // from the balance tables (CLASSES/WPN), never hand-written here; if a mechanic changes, rewrite the
  // sentence. Built on hover (clsInfo()), not on load. Level-scaled values show as a range (level 1 - level
  // 5).
  const clsInfo = () => {
    const f = (x) => String(+(+x).toFixed(1)).replace('.', I18N.dec),
      pc = (x) => f(x * 100) + '%',
      L = (o) => lvAt(o, 1),
      ar = (w) => WPN[w].arc + '°',
      // Bold variants: every number the card shows goes through the shared tooltip helpers.
      nb = (x) => tipNum(f(x)),
      pb = (x) => tipNum(pc(x)),
      ab = (w) => tipNum(ar(w)),
      R = (o, k, g = f) => {
        const a = o._lv && o._lv[k];
        return a ? (a[0] == a[a.length - 1] ? g(a[0]) : g(a[0]) + '–' + g(a[a.length - 1])) : g(o[k]);
      };
    return [
      [
        tl('lobby.fast_melee_warrior_arc_strike_ideal', [ab(0)]),
        [
          [tl('skill.whirlwind'), tl('lobby.you_spin_hitting_everyone_around_you', [R(AXE.whirlwind, 'spins', nb)])],
          [tl('skill.war_trance'), tl('lobby.more_damage_movement_speed_and_attack')],
          [tl('skill.shout'), tl('lobby.stuns_and_pushes_nearby_enemies')],
        ],
      ],
      [
        tl('lobby.slow_heavy_shaman_strike_with_more', [ab(1), tipNum(TOTEMS.passive.every)]),
        [
          [tl('skill.fire_totem'), tl('lobby.shoots_the_nearest_enemy')],
          [tl('skill.healing_totem'), tl('lobby.heals_you_and_allies_within_its')],
          [tl('skill.stone_claw_totem'), tl('lobby.gives_a_shield_to_you_and')],
        ],
      ],
      [
        tl('lobby.ranged_shooter_projectile_that_slows_for', [pb(1 - CHARACTER.slowLight), nb(BOW.arrow.slowDur)]),
        [
          [tl('skill.arrow_rain'), tl('lobby.zone_at_the_cursor_that_deals')],
          [tl('skill.piercing_arrow'), tl('lobby.pierces_every_enemy_in_its_path')],
          [tl('skill.bear_trap'), tl('lobby.drops_a_trap_that_roots')],
        ],
      ],
      [
        tl('lobby.hybrid_support_strike_with_a_slowing', [ab(3)]),
        [
          [tl('skill.entangling_roots'), tl('lobby.marks_a_zone_on_the_ground', [nb(L(DRUID.roots.cast))])],
          [tl('skill.rejuvenate'), tl('lobby.gradually_heals_an_ally_or_you')],
          [tl('skill.stoneskin'), tl('lobby.stone_armor_that_absorbs_damage_and')],
        ],
      ],
      [
        tl('lobby.very_fast_assassin_claw_swipe_with', [ab(4)]),
        [
          [tl('skill.bloodthirst'), tl('lobby.you_heal_from_part_of_the')],
          [tl('skill.rip'), tl('lobby.quick_claw_swipes_toward_the_cursor', [tipNum(CLAWS.rip.strikes)])],
          [tl('skill.piercing_strike'), tl('lobby.hold_to_charge_and_release_for')],
        ],
      ],
      [
        tl('lobby.very_fast_strike_tank_protects_the', [ab(5)]),
        [
          [tl('lobby.shield_bash'), tl('lobby.small_dash_and_strike_that_stuns', [tipNum(SHIELD_BASH.arc)])],
          [tl('skill.defensive_circle'), tl('lobby.a_circle_that_follows_you_and')],
          [tl('skill.defensive_stance'), tl('lobby.you_take_much_less_damage_and')],
        ],
      ],
      [
        tl('lobby.fire_mage_slow_powerful_fireball_that'),
        [
          [tl('skill.fireball'), tl('lobby.large_fireball_toward_the_cursor_that')],
          [tl('skill.conflagrate'), tl('lobby.instant_click_on_a_burning_enemy')],
          [tl('skill.flaming_feet'), tl('lobby.toggles_on_and_off_you_gain')],
        ],
      ],
      [
        tl('lobby.alchemist_throws_potions_that_explode_in'),
        [
          [tl('skill.healing_potion'), tl('lobby.healing_smoke_for_allies')],
          [tl('skill.stun_potion'), tl('lobby.stuns_enemies_in_the_area')],
          [tl('skill.war_potion'), tl('lobby.you_and_allies_in_the_area')],
        ],
      ],
      [
        tl('lobby.heavy_hammer_slow_strike_that_controls', [ab(8)]),
        [
          [tl('skill.electric_stomp'), tl('lobby.stuns_and_damages_enemies_around_you')],
          [tl('skill.mace_strike'), tl('lobby.wide_strike_toward_the_cursor_that')],
          [tl('skill.rupture'), tl('lobby.line_strike_pillars_and_low_walls')],
        ],
      ],
      [
        tl('lobby.spearman_long_range_straight_thrust_passive'),
        [
          [tl('skill.lunge_attack'), tl('lobby.short_dash_toward_the_cursor_followed')],
          [tl('skill.multi_thrust'), tl('lobby.many_thrusts_in_a_cone_toward')],
          [tl('skill.lancer_charge'), tl('lobby.you_gain_speed_when_you_collide')],
        ],
      ],
      [
        tl('lobby.ice_mage_slow_ball_that_explodes', [tipPct(ICE.passive * 100, 'AP')]),
        [
          [tl('skill.cold_wave'), tl('lobby.fires_projectiles_in_a_row_toward', [tipNum(ICE.wave.strikes)])],
          [tl('skill.blizzard'), tl('lobby.ice_storm_at_the_cursor_that')],
          [tl('skill.ice_cube'), tl('lobby.you_encase_yourself_in_ice_invulnerable', [pb(ICE.cube.mana)])],
        ],
      ],
      [
        tl('lobby.necromancer_fast_bone_spikes_and_summons', [
          tipNum(NECRO.passive.strikes),
          pb(NECRO.passive.pct),
          tipNum(NECRO.passive.minExtra),
        ]),
        [
          [tl('skill.bone_shield'), tl('lobby.a_damage_absorbing_bone_shield')],
          [
            tl('skill.summon_skeletons'),
            tl('lobby.of_fast_skeletons_that_attack_for', [R(NECRO.skel, 'amount', tipNum)]),
          ],
          [tl('skill.shadow_hook'), tl('lobby.roots_an_enemy_and_your_skeletons')],
        ],
      ],
      [
        tl('lobby.fast_assassin_slashes_in_a_arc', [ab(12), tipPct(DAGGERS.back.extra * 100, 'AD')]),
        [
          [tl('skill.evil_blade'), tl('lobby.throwing_blade_you_gain_speed_it')],
          [tl('skill.stealth'), tl('lobby.you_become_invisible_attacking_or_using')],
          [tl('skill.stab_slash'), tl('lobby.delayed_line_cut_in_pvp_press', [nb(DAGGERS.slash.markDur)])],
        ],
      ],
      [
        tl('lobby.illusionist_thin_ranged_slash_that_takes', [nb(ILLUSION.cut.delay)]),
        [
          [
            tl('skill.soulmate'),
            tl('lobby.summon_an_immobile_indestructible_clone_that', [
              R(ILLUSION.clone, 'dm', pb),
              pb(ILLUSION.clone.manaOrc),
            ]),
          ],
          [
            tl('skill.shooting_star'),
            tl('lobby.star_that_explodes_in_an_area', [
              pb(ILLUSION.star.extra),
              tipNum(ILLUSION.star.max),
              pb(ILLUSION.star.mana),
            ]),
          ],
          [tl('skill.magic_nova'), tl('lobby.damage_aura_around_you_and_the')],
        ],
      ],
      [
        tl('lobby.warlock_fast_blood_balls_that_stop', [tipNum(WARLOCK.curse.max)]),
        [
          [tl('skill.blood_ball'), tl('lobby.thick_ball_that_pierces_all_enemies', [tipNum(WARLOCK.ball.charges)])],
          [tl('skill.detonate_marks'), tl('lobby.channel_and_detonate_the_curses_the')],
          [tl('skill.fear_leap'), tl('lobby.charge_that_explodes_on_impact_curses')],
        ],
      ],
      [
        tl('lobby.fast_swordsman_with_the_wind_blade'),
        [
          [tl('skill.cut_clone'), tl('lobby.cutting_dash_a_wind_clone_follows', [nb(WINDBLADE.clone.delay)])],
          [tl('skill.wind_cuts'), tl('lobby.up_to_consecutive_wind_cuts_with', [tipNum(WINDBLADE.cuts.attacks)])],
          [tl('skill.wind_leap'), tl('lobby.untouchable_leap_that_strikes_on_landing')],
        ],
      ],
      [
        tl('lobby.war_musician_support_song_combo'),
        [
          [tl('skill.magic_song'), tl('lobby.turns_your_skills_into_three_songs')],
          [tl('skill.war_drums'), tl('lobby.drums_that_cleanse_and_empower_allies')],
          [tl('skill.musical_leap'), tl('lobby.leap_to_an_ally_to_protect')],
        ],
      ],
      [
        tl('lobby.holy_support_with_orbs_shields_and'),
        [
          [tl('skill.holy_orb'), tl('lobby.charged_orb_that_bounces_between_enemies')],
          [tl('skill.power_shield'), tl('lobby.charged_shield_for_an_ally_or')],
          [tl('skill.holy_novas'), tl('lobby.novas_that_slow_silence_and_heal')],
        ],
      ],
      [
        tl('lobby.mud_cultist_tanky_melee_that_grows_with'),
        [
          [tl('skill.mud_exposure'), tl('lobby.mud_exposure_channel_to_grow_your_shield')],
          [tl('skill.dirt_charge'), tl('lobby.dirt_charge_roll_toward_the_cursor_and')],
          [tl('skill.mud_tide'), tl('lobby.mud_tide_channel_then_release_cone_of')],
        ],
      ],
    ];
  };
  // "Play difficulty" line of class i (CLASS_DIFFICULTY): the level is always written out, not only
  // color-coded.
  const diffLine = (i) => {
    const d = CLASS_DIFFICULTY[i];
    return el('div', null, 'cls-diff', [
      el('span', tl('class_diff.title')),
      el('b', tl('class_diff.' + d), 'diff-' + d),
    ]);
  };
  let clsTip = null;
  function hideClassTip() {
    if (clsTip) {
      clsTip.remove();
      clsTip = null;
    }
  }
  // Element whose content is tooltip markup (tl text plus the tip helpers), never user input.
  function htmlEl(tag, markup) {
    const element = document.createElement(tag);
    element.innerHTML = markup;
    return element;
  }
  function classTip(b, i) {
    hideClassTip();
    const [d, sk] = clsInfo()[i];
    const t = el('div', null, 'cls-tip', [
      el('b', WN[i]),
      diffLine(i),
      htmlEl('p', d),
      ...sk.map(([n, x], k) => el('div', null, 'cls-sk', [el('b', k + 1 + '. ' + n), htmlEl('span', x)])),
    ]);
    document.body.appendChild(t);
    clsTip = t;
    const r = b.getBoundingClientRect(),
      w = t.offsetWidth,
      h = t.offsetHeight;
    t.style.left = Math.max(8, r.left - w - 12) + 'px';
    t.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2)) + 'px';
  }
  const show = (...c) => {
    hideClassTip();
    scr = el('div', null, 'lb', c);
    root.replaceChildren(scr);
    root.classList.add('on');
    document.getElementById('main').classList.add('h');
  };
  window.lobbyClose = () => {
    hideClassTip();
    roomScreen.draw = null;
    root.classList.remove('on');
    root.replaceChildren();
  };
  function hide() {
    hideClassTip();
    roomScreen.draw = null;
    root.classList.remove('on');
    root.replaceChildren();
    document.getElementById('main').classList.remove('h');
  }
  const clean = (o) => {
    const n = String((o && o.name) || '')
      .replace(/[\u0000-\u001f<>]/g, '')
      .trim()
      .slice(0, 16);
    return {
      name: n,
      fem: o && o.fem ? 1 : 0,
      w: Number.isInteger(o && o.w) && o.w >= 0 && o.w < WN.length ? o.w : 0,
      ready: !!(o && o.ready),
      team: o && o.team ? 1 : 0,
      spec: o && o.spec ? 1 : 0,
    };
  };
  // Game mode chosen by the host: 0 co-op waves, 1 arena free-for-all, 2 arena red vs blue teams. Entries:
  // [name, blurb].
  const MODES = [
      [tl('lobby.co_op'), tl('lobby.monster_waves')],
      [tl('lobby.arena'), tl('lobby.gladiator_combat')],
    ],
    FMTS = [
      [tl('lobby.free_for_all'), tl('lobby.every_orc_for_itself')],
      [tl('lobby.teams'), tl('lobby.two_teams')],
    ],
    TCOL = ['#ff5040', '#40a0ff'], // team colors (red, blue)
    WINS = [1, 3, 5, 7], // rounds-to-win options
    MAPS = [
      [tl('lobby.classic'), tl('lobby.open_ring')],
      [tl('lobby.fortress'), tl('lobby.central_fortress_with_4_exits')],
    ];
  // Room members that take a player seat (everyone but voluntary spectators).
  const activePlayers = () => players.filter((p) => !p.spec),
    spectators = () => players.filter((p) => p.spec);
  const teamN = (t) => activePlayers().filter((p) => p.team === t).length,
    lessTeam = () => (teamN(1) < teamN(0) ? 1 : 0);
  // Why the match can't start yet ('' when it can).
  function startErr() {
    if (!mode) {
      return activePlayers().length ? '' : tl('lobby.at_least_1_player_is_needed');
    }
    if (activePlayers().length < 2) {
      return tl('lobby.at_least_2_players_are_needed');
    }
    if (mode == 2 && (!teamN(0) || !teamN(1))) {
      return tl('lobby.each_team_needs_at_least_1');
    }
    return '';
  }
  // Host: switching mode deals players into alternating teams by slot.
  function setMode(m) {
    if (NET.role != 'host' || NET.started) {
      return;
    }
    mode = m;
    activePlayers()
      .sort((a, b) => a.slot - b.slot)
      .forEach((p, i) => (p.team = i % 2));
    const h = players.find((p) => p.slot == 0);
    if (h) {
      me.team = h.team;
    }
    pubLobby();
  }
  // Host only: random split into two teams, sizes differ by at most one.
  function shuffleTeams() {
    if (NET.role != 'host' || NET.started || mode != 2) {
      return;
    }
    const o = activePlayers();
    for (let i = o.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [o[i], o[j]] = [o[j], o[i]];
    }
    const f = Math.random() < 0.5 ? 1 : 0;
    o.forEach((p, i) => (p.team = (i + f) % 2));
    const h = players.find((p) => p.slot == 0);
    if (h) {
      me.team = h.team;
    }
    pubLobby();
  }
  function setTeam(slot, t) {
    if (NET.role == 'host') {
      const p = players.find((q) => q.slot == slot);
      if (!p) {
        return;
      }
      p.team = t;
      if (slot == 0) {
        me.team = t;
      }
      pubLobby();
    } else if (slot == NET.slot) {
      me.team = t;
      sendPick();
      if (roomScreen.draw) {
        roomScreen.draw();
      }
    }
  }
  function setBotLevel(slot, lv) {
    const p = players.find((q) => q.slot == slot && q.bot);
    if (NET.role != 'host' || NET.started || !p || !BOT_LV[lv]) {
      return;
    }
    p.lv = lv;
    pubLobby();
  }
  function setBotClass(slot, w) {
    const p = players.find((q) => q.slot == slot && q.bot);
    if (NET.role != 'host' || NET.started || !p) {
      return;
    }
    p.w = w;
    pubLobby();
  }
  const myName = () => me.name.trim() || tl('lobby.gladiator');
  // The name is chosen on the main menu and kept in localStorage; every name field writes back to it.
  // The field lives in the profile modal (top-left button): created once, moved into the modal each time.
  const mIn = Object.assign(document.createElement('input'), {
    id: 'm-name',
    maxLength: 16,
    placeholder: tl('ui.your_name'),
    autocomplete: 'off',
    spellcheck: false,
    value: me.name,
  });
  function setName(v) {
    me.name = String(v || '').slice(0, 16);
    if (mIn.value !== me.name) {
      mIn.value = me.name;
    }
    try {
      localStorage.setItem('gcsName', me.name);
    } catch (_) {}
    profileUpdate();
  }
  mIn.addEventListener('input', () => setName(mIn.value));
  mIn.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key == 'Enter' || e.key == 'Escape') {
      mIn.blur();
    }
  });
  mIn.addEventListener('pointerdown', (e) => e.stopPropagation());
  // Play/Join need a name: if it's empty, shake the field and focus it instead.
  function needName() {
    if (me.name.trim()) {
      return false;
    }
    profileModal();
    mIn.focus();
    mIn.classList.remove('bad');
    void mIn.offsetWidth;
    mIn.classList.add('bad');
    setTimeout(() => mIn.classList.remove('bad'), 600);
    return true;
  }
  // Class + gender: one modal shared by the main menu and the room; the choice lives in localStorage (also
  // used by solo).
  const mCls = document.getElementById('m-class');
  function savePick() {
    try {
      localStorage.setItem('gcsClass', me.w);
      localStorage.setItem('gcsFem', me.fem);
    } catch (_) {}
    GENDER = me.fem ? 'f' : 'm';
    profileUpdate();
    if (roomScreen.draw) {
      sendPick();
      roomScreen.draw();
    }
  }
  // The picker (gender + class grid) is built once: the room embeds it inline, the main menu shows it in a
  // modal.
  function classPicker(after) {
    const gs = [tl('lobby.orc_male'), tl('lobby.orc_female')].map((t, i) =>
      btn(
        t,
        () => {
          me.fem = i;
          savePick();
          draw();
        },
        'no-orn'
      )
    );
    const ws = WN.map((t, i) => {
      const k = t.indexOf(' '),
        b = btn(null, () => {
          me.w = i;
          savePick();
          draw();
          if (after) {
            after();
          }
        });
      b.append(
        el('span', null, 'cls-in', [el('span', t.slice(0, k), 'cls-ico'), el('span', t.slice(k + 1), 'cls-nm')])
      );
      b.addEventListener('pointerenter', (e) => {
        if (e.pointerType == 'mouse') {
          classTip(b, i);
        }
      });
      b.addEventListener('pointerleave', hideClassTip);
      return b;
    });
    // The selected class slides its icon + name to the button's centre (pure CSS, see .cls-in).
    const grid = el('div', null, 'cls-grid', ws);
    // Random class: always a different one from the current pick.
    const rnd = btn(
      tl('lobby.random_class'),
      () => {
        const i = (me.w + 1 + ((Math.random() * (WN.length - 1)) | 0)) % WN.length;
        me.w = i;
        savePick();
        draw();
        if (after) {
          after();
        }
      },
      'cls-rand no-orn'
    );
    // Difficulty of the selected class: touch screens have no hover card, so it is also shown under the grid.
    const diff = el('div');
    const draw = () => {
      gs.forEach((b, k) => b.classList.toggle('on', me.fem == k));
      ws.forEach((b, k) => b.classList.toggle('on', me.w == k));
      diff.replaceChildren(diffLine(me.w));
    };
    draw();
    const heading = el('h2', tl('lobby.choose_your_orc'));
    const genderRow = el('div', null, 'gpick', gs);
    // heading/genderRow/grid/diff let the profile modal lay the pieces out itself; els is the default stack.
    return { draw, heading, genderRow, grid, diff, els: [heading, genderRow, grid, diff, rnd] };
  }
  function classModal() {
    const bg = el('div', null, 'cls-modal'),
      close = () => {
        hideClassTip();
        bg.remove();
        removeEventListener('keydown', key, true);
      },
      key = (e) => {
        if (e.key == 'Escape') {
          e.stopPropagation();
          close();
        }
      };
    const box = el('div', null, 'cls-box', [...classPicker(close).els, btn(tl('lobby.close'), close, 'cls-close')]);
    bg.appendChild(box);
    bg.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === bg) {
        close();
      }
    });
    addEventListener('keydown', key, true);
    document.body.appendChild(bg);
  }
  // Profile modal (top-left button "CLASS - NAME"): name field + gender/class picker.
  const mProf = document.getElementById('m-prof'),
    mTop = document.getElementById('m-top');
  function profileUpdate() {
    mProf.textContent =
      WN[me.w].slice(0, WN[me.w].indexOf(' ')) + '\u2002·\u2002' + (me.name.trim() || tl('ui.your_name'));
  }
  function profileModal() {
    if (document.querySelector('.cls-modal')) {
      return;
    }
    const bg = el('div', null, 'cls-modal'),
      close = () => {
        hideClassTip();
        bg.remove();
        removeEventListener('keydown', key, true);
      },
      key = (e) => {
        if (e.key == 'Escape') {
          e.stopPropagation();
          close();
        }
      };
    const picker = classPicker();
    // Name field with the gender toggle beside it, then the class grid (no random button).
    const nameRow = el('div', null, 'name-row', [mIn, picker.genderRow]);
    const box = el('div', null, 'cls-box', [
      el('h2', tl('lobby.your_name')),
      nameRow,
      picker.heading,
      picker.grid,
      picker.diff,
      btn(tl('lobby.close'), close, 'cls-close'),
    ]);
    bg.appendChild(box);
    bg.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === bg) {
        close();
      }
    });
    addEventListener('keydown', key, true);
    document.body.appendChild(bg);
  }
  profileUpdate();
  mTop.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    profileModal();
  });
  // Settings: gear button (top right) opens a modal with language, music and volume.
  // Music/volume reuse the pause overlay's elements (listeners intact): moved into the modal and back on close.
  {
    const gb = document.getElementById('m-lang');
    if (gb) {
      gb.innerHTML =
        '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
      const mus = document.getElementById('musbtn'),
        vol = document.getElementById('volbox'),
        pm = document.getElementById('pm');
      const settingsModal = () => {
        if (document.querySelector('.cls-modal')) {
          return;
        }
        const bg = el('div', null, 'cls-modal'),
          close = () => {
            if (mus) {
              pm.appendChild(mus);
            }
            if (vol) {
              pm.appendChild(vol);
            }
            bg.remove();
            removeEventListener('keydown', key, true);
          },
          key = (e) => {
            if (e.key == 'Escape') {
              e.stopPropagation();
              close();
            }
          };
        const ls = I18N.langs.map((l) =>
          btn(
            I18N.names[l],
            () => {
              close();
              setLang(l);
            },
            l === I18N.lang ? 'on' : ''
          )
        );
        const audio = el('div', null, 'set-audio', [mus, vol].filter(Boolean));
        // Opened on click, not through btn(): a touch pointerdown can't open a new tab.
        const classStats = el('button', tl('ui.class_stats'));
        classStats.addEventListener('click', () => {
          window.open('class_stats.html', '_blank', 'noopener');
        });
        const box = el('div', null, 'cls-box lang-box', [
          el('h2', tl('ui.settings')),
          el('h3', tl('ui.language')),
          el('div', null, 'lang-list', ls),
          el('h3', tl('ui.music') + ' / ' + tl('ui.volume')),
          audio,
          classStats,
          btn(tl('lobby.close'), close, 'cls-close'),
        ]);
        bg.appendChild(box);
        bg.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          if (e.target === bg) {
            close();
          }
        });
        addEventListener('keydown', key, true);
        document.body.appendChild(bg);
      };
      gb.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        settingsModal();
      });
    }
  }
  // Share link: ?room=CODE&mode=coop|ffa|teams. The mode lets a link preview (Open Graph) describe the room
  // unconnected.
  const MODE_KEYS = ['coop', 'ffa', 'teams'];
  // SHARE_URL: the Cloudflare Worker in share/ (room link previews); empty = direct game link.
  const SHARE_URL = '';
  const link = () =>
    (SHARE_URL || location.href.split(/[?#]/)[0]) + '?room=' + NET.code + '&mode=' + MODE_KEYS[mode | 0];
  // The address bar mirrors the room: ?room=CODE while in one; netClose() puts the plain URL back.
  function setUrl(code) {
    try {
      const u = location.pathname + (code ? '?room=' + code + '&mode=' + MODE_KEYS[mode | 0] : '');
      if (location.pathname + location.search !== u) {
        history.replaceState(null, '', u);
      }
      shareMeta();
    } catch (_) {}
  }

  function msgScreen(txt, back) {
    show(el('h2', tl('lobby.orc_gladiators')), el('p', txt, 'err'), btn(tl('lobby.back'), back || toMain));
  }
  function toMain() {
    netClose();
    players = [];
    chat = [];
    mode = 0;
    me.ready = false;
    hide();
  }
  // Room chat: guests send {t:'chat',x} to the host, who stamps slot+name and relays to everyone.
  const CHAT_MAX = 200,
    cleanChat = (x) =>
      String(x || '')
        .replace(/[\u0000-\u001f]/g, ' ')
        .trim()
        .slice(0, CHAT_MAX);
  // The sender's name is looked up live by slot, so renames update past messages (falls back to the sent name
  // if they left).
  const chatName = (c) => {
    const p = !c.gone && players.find((q) => q.slot == c.s);
    return ((p && p.name) || c.n) + ': ';
  };
  function chatLine(c) {
    if (c.kf) {
      return killLine(c.kf);
    }
    const nm = el('b', chatName(c));
    nm.style.color = COL[c.s] || '#f5d58a';
    nm._c = c;
    return el('div', null, 'chat-l', [nm, el('span', c.x)]);
  }
  function killLine(kf) {
    const [a, v] = kf.map(([n, col]) => {
      const b = el('b', n);
      b.style.color = col;
      return b;
    });
    return el('div', null, 'chat-l kill', [el('span', '⚔ '), a, el('span', tl('lobby.killed')), v]);
  }
  // When a slot is vacated, freeze the name on its old messages so a newcomer in that slot doesn't inherit
  // them.
  function chatLeft(p) {
    if (p) {
      for (const c of chat) {
        if (c.s == p.slot && !c.gone) {
          if (p.name) {
            c.n = p.name;
          }
          c.gone = 1;
        }
      }
    }
  }
  function chatNames() {
    if (chatLog && chatLog.isConnected) {
      for (const b of chatLog.querySelectorAll('b')) {
        if (b._c) {
          b.textContent = chatName(b._c);
        }
      }
    }
  }
  // Last message per slot, shown as a bubble over that player's head in game (see nameTags).
  // Exposed on window: this file is an IIFE and update.js reads it from outside.
  const chatHead = (window.chatHead = {});
  function chatAdd(c) {
    chatHead[c.s] = { x: c.x, t: performance.now() };
    if (typeof SFX != 'undefined') {
      SFX.chat();
    }
    chatPush(c);
  }
  // Arena kill line (see killShow in arena.js): no sound or bubble; names and team colors are frozen at kill
  // time.
  function chatPush(c) {
    chat.push(c);
    if (chat.length > 100) {
      chat.shift();
    }
    gchatAdd(c);
    if (chatLog && chatLog.isConnected) {
      const atEnd = chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight < 30;
      {
        const l = chatLine(c);
        l.classList.add('in');
        chatLog.appendChild(l);
      }
      while (chatLog.children.length > 101) {
        chatLog.children[1].remove();
      }
      if (atEnd) {
        chatLog.scrollTop = chatLog.scrollHeight;
      }
    }
  }
  window.chatKill = (a, v) => chatPush({ kf: [a, v].map((p) => [plName(p), teamCss(p)]) });
  function chatHost(slot, x) {
    x = cleanChat(x);
    if (!x) {
      return;
    }
    const now = performance.now();
    if (now - (chatT[slot] || 0) < 250) {
      return;
    }
    chatT[slot] = now;
    const p = players.find((q) => q.slot == slot);
    const c = { t: 'chat', s: slot, n: (p && p.name) || tl('lobby.gladiator'), x };
    netBroadcast(c);
    chatAdd(c);
  }
  function chatSend(x) {
    x = cleanChat(x);
    if (!x) {
      return;
    }
    if (NET.role == 'host') {
      chatHost(0, x);
    } else if (NET.role == 'guest') {
      netSend(NET.conn, { t: 'chat', x });
    }
  }
  // First line of the chat while a match runs and we're waiting to get in; shown/hidden by the room's draw().
  let chatWarn = null;
  function chatPanel() {
    chatWarn = el('div', tl('lobby.wait_for_the_fight_to_end'), 'chat-l warn');
    chatLog = el('div', null, 'chat-log', [chatWarn, ...chat.map(chatLine)]);
    chatIn = el('input');
    chatIn.maxLength = CHAT_MAX;
    chatIn.placeholder = tl('lobby.type_a_message_and_press_enter');
    chatIn.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key == 'Enter') {
        chatSend(chatIn.value);
        chatIn.value = '';
      } else if (e.key == 'Escape') {
        chatIn.blur();
      }
    });
    chatIn.addEventListener('pointerdown', (e) => e.stopPropagation());
    chatLog.addEventListener('pointerdown', (e) => e.stopPropagation());
    setTimeout(() => {
      chatLog.scrollTop = chatLog.scrollHeight;
    });
    return el('div', null, 'chat', [chatLog, chatIn]);
  }
  // Enter anywhere in the waiting room focuses the chat box.
  addEventListener('keydown', (e) => {
    if (e.key != 'Enter' || !roomScreen.draw || !chatIn || !chatIn.isConnected || document.activeElement === chatIn) {
      return;
    }
    const t = e.target.tagName;
    if (t == 'INPUT' || t == 'SELECT' || t == 'TEXTAREA' || root.querySelector('.modal-bg')) {
      return;
    }
    e.preventDefault();
    chatIn.focus();
  });
  // In-game chat overlay (bottom-left): same history as the room chat. Faint by default, bright while typing
  // or just after a message.
  const gch = el('div', null, null),
    gLog = el('div', null, 'gc-log'),
    gIn = el('input');
  gch.id = 'gchat';
  gIn.maxLength = CHAT_MAX;
  gIn.placeholder = tl('lobby.type_and_press_enter_esc_to');
  gch.append(gLog, gIn);
  document.body.appendChild(gch);
  let gHot = 0;
  const gOn = () => NET.role != 'solo' && NET.started && state != 'menu' && !root.classList.contains('on');
  // Pin to the newest line; run again next frame so it holds after the box resizes (open/close changes
  // max-height).
  function gScroll() {
    gLog.scrollTop = gLog.scrollHeight;
    requestAnimationFrame(() => {
      gLog.scrollTop = gLog.scrollHeight;
    });
  }
  function gchatAdd(c) {
    {
      const l = chatLine(c);
      l.classList.add('in');
      gLog.appendChild(l);
    }
    while (gLog.children.length > 50) {
      gLog.firstChild.remove();
    }
    gScroll();
    gch.classList.add('hot');
    clearTimeout(gHot);
    gHot = setTimeout(() => gch.classList.remove('hot'), 5000);
  }
  function gOpen() {
    gch.classList.add('act');
    for (const b of gLog.querySelectorAll('b')) {
      if (b._c) {
        b.textContent = chatName(b._c);
      }
    }
    gScroll();
    gIn.focus();
  }
  function gClose() {
    gIn.value = '';
    gch.classList.remove('act');
    if (document.activeElement === gIn) {
      gIn.blur();
    }
    gScroll();
  }
  gIn.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key == 'Enter') {
      chatSend(gIn.value);
      gClose();
    } else if (e.key == 'Escape') {
      gClose();
    }
  });
  gIn.addEventListener('blur', () => {
    gch.classList.remove('act');
    gScroll();
  });
  gch.addEventListener('pointerdown', (e) => e.stopPropagation());
  addEventListener('keydown', (e) => {
    if (e.key != 'Enter' || !gOn() || document.activeElement === gIn) {
      return;
    }
    const t = e.target.tagName;
    if (t == 'INPUT' || t == 'SELECT' || t == 'TEXTAREA') {
      return;
    }
    e.preventDefault();
    gOpen();
  });
  // Visibility follows the match state (start, back to room, disconnect); the history is rebuilt when the
  // overlay appears.
  setInterval(() => {
    const on = gOn();
    if (on == gch.classList.contains('on')) {
      return;
    }
    gch.classList.toggle('on', on);
    if (on) {
      gLog.replaceChildren(...chat.slice(-50).map(chatLine));
      gScroll();
    } else {
      gClose();
    }
  }, 250);
  function nameField() {
    const i = el('input');
    i.maxLength = 16;
    i.placeholder = tl('lobby.your_name');
    i.value = me.name;
    i.addEventListener('input', () => {
      setName(i.value);
      if (NET.role != 'solo') {
        clearTimeout(sendT);
        sendT = setTimeout(sendPick, 300);
      }
    });
    return i;
  }
  // Joining from a shared link: the code is fixed (read only); only the name is asked, with an arrow to go
  // in. Join by code from anywhere (list, code prompt, main-menu field); onOk runs after a successful join,
  // before the room.
  function joinCode(code, onOk) {
    if (!me.name.trim()) {
      return joinScreen(code);
    }
    msgScreen(tl('lobby.connecting'));
    netJoin(code, myName(), (er) => {
      if (er == 'name') {
        joinScreen(code, WHY.name);
      } else if (er) {
        msgScreen(WHY[er] || WHY.error);
      } else {
        if (onOk) {
          onOk();
        }
        openJoinedRoom();
      }
    });
  }
  // Guest: shows the room after joining, unless the match in progress already took over the screen.
  function openJoinedRoom() {
    if (!NET.started) {
      roomScreen();
    }
  }
  function joinScreen(code, err) {
    const n = nameField(),
      e = el('p', err || '', 'err'),
      b = el('button', '➜'),
      box = el('div', null, 'nmjoin', [n, b]);
    b.setAttribute('aria-label', tl('lobby.join'));
    let busy = false;
    const go = () => {
      if (busy) {
        return;
      }
      setName(n.value);
      if (!me.name.trim()) {
        e.textContent = tl('lobby.enter_your_name');
        n.focus();
        box.classList.remove('bad');
        void box.offsetWidth;
        box.classList.add('bad');
        setTimeout(() => box.classList.remove('bad'), 600);
        return;
      }
      busy = true;
      e.textContent = tl('lobby.connecting');
      netJoin(code, myName(), (er) => {
        busy = false;
        if (er) {
          e.textContent = WHY[er] || WHY.error;
          return;
        }
        openJoinedRoom();
      });
    };
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      go();
    });
    n.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key == 'Enter') {
        ev.preventDefault();
        go();
      }
    });
    show(
      el('h2', tl('lobby.join_room')),
      el('div', null, 'code', [el('span', code, 'code-r')]),
      el('h3', tl('lobby.your_name')),
      box,
      e,
      btn(tl('lobby.main_menu'), toMain)
    );
    n.focus();
  }
  function hostScreen() {
    msgScreen(tl('lobby.creating_room'));
    netHost((er, code) => {
      if (er) {
        return msgScreen(WHY[er] || WHY.error);
      }
      mode = 1; // new rooms default to arena free-for-all
      priv = false;
      me.team = 0;
      me.spec = 0;
      players = [{ slot: 0, ...clean({ ...me, name: myName() }), ready: true }];
      regSync();
      roomScreen();
    });
  }
  // All rooms are listed in "Browse games" (directory in net.js); private ones show a padlock, hide their
  // code, join by typing it.
  function regSync() {
    if (NET.role == 'host') {
      regSet({
        code: priv ? '' : NET.code,
        p: priv ? 1 : 0,
        host: myName(),
        mode,
        map,
        n: activePlayers().length,
        c: NET.cap,
        s: spectators().length,
        live: NET.started,
        v: NET_VER,
      });
    }
  }
  // Last list seen: "Browse games" opens with it right away and refreshes behind it; a background fetch fills
  // it after load.
  let cache = null;
  function preload() {
    if (typeof Peer == 'undefined' || NET.role != 'solo' || REG.want) {
      return;
    }
    const cb = (rs) => {
      cache = rs;
      if (REG.cb === cb) {
        regStop();
      }
    };
    regList(cb);
    setTimeout(() => {
      if (REG.cb === cb) {
        regStop();
      }
    }, 8000);
  }
  const ROOMS_PER_PAGE = 10; // rooms per page in "Browse games"
  // Signal bars from the estimated ping to the host (ms; -1 = unknown shows empty bars). SIGNAL: ms thresholds.
  const SIGNAL = [60, 120, 200];
  function signal(ms) {
    const lv = ms < 0 ? 0 : SIGNAL.reduce((l, t) => (ms > t ? l - 1 : l), 4),
      s = el(
        'span',
        null,
        'sig l' + lv,
        [1, 2, 3, 4].map(() => el('i'))
      );
    s.title = ms < 0 ? tl('lobby.unknown_ping') : tl('lobby.estimated_ping') + ms + ' ms';
    return s;
  }
  // Locked (private) rooms from the list: their code is never published, so the player types it.
  function codeScreen(err) {
    const i = el('input', null, 'code-in'),
      e = el('p', err || '', 'err');
    i.maxLength = NET_CODE_LEN;
    i.placeholder = tl('lobby.code');
    const go = () => {
      const c = netCleanCode(i.value);
      if (c.length != NET_CODE_LEN) {
        e.textContent = tl('lobby.the_code_has_n_characters', [NET_CODE_LEN]);
        i.focus();
        return;
      }
      joinCode(c);
    };
    i.addEventListener('input', () => {
      const c = netCleanCode(i.value);
      if (i.value !== c) {
        i.value = c;
      }
    });
    i.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key == 'Enter') {
        ev.preventDefault();
        go();
      } else if (ev.key == 'Escape') {
        listScreen();
      }
    });
    i.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    show(
      el('h2', tl('lobby.private_room')),
      el('p', tl('lobby.ask_the_host_for_the_code'), 'mut'),
      i,
      e,
      btn(tl('lobby.join'), go),
      btn(tl('lobby.back'), listScreen)
    );
    i.focus();
  }
  function listScreen() {
    const box = el('div', null, 'rooms', [el('p', tl('lobby.searching_for_matches'), 'mut')]);
    let alive = true,
      t = 0;
    const stop = () => {
      alive = false;
      clearInterval(t);
      regStop();
    };
    const join = (code) => {
        stop();
        joinCode(code);
      },
      lockJoin = () => {
        stop();
        codeScreen();
      };
    let page = 0,
      last = [];
    const seen = new Set();
    // Same code twice = a room listed by an older directory holder that doesn't dedupe: keep the latest entry.
    const draw = (rs) => {
      load(false);
      cache = rs;
      last = [...new Map(rs.filter((r) => r.v == NET_VER).map((r, i) => [r.code || i, r])).values()];
      const pages = Math.max(1, Math.ceil(last.length / ROOMS_PER_PAGE));
      page = Math.min(page, pages - 1);
      let fresh = 0;
      const rows = last.slice(page * ROOMS_PER_PAGE, (page + 1) * ROOMS_PER_PAGE).map((r) => {
        const cp = r.c || 4,
          seatsFull = r.n >= cp,
          full = seatsFull && r.s >= NET_MAX_SPECTATORS,
          openLabel = seatsFull ? tl('lobby.watch') : tl('lobby.join'),
          b = btn(
            full ? tl('lobby.full') : openLabel,
            () => {
              if (!full) {
                r.p ? lockJoin() : join(r.code);
              }
            },
            'room-j'
          );
        b.disabled = full;
        const k = r.code || 'p' + r.host,
          rw = el('div', null, 'room', [
            signal(regPing(r)),
            el('b', r.host || tl('lobby.gladiator')),
            ...(r.p ? [el('span', '🔒', 'lock')] : []),
            el('span', MODES[r.mode ? 1 : 0][0] + ' · ' + r.n + '/' + cp + (r.live ? tl('lobby.in_match') : '')),
            b,
          ]);
        // Only rooms not seen before slide in (the list is redrawn every few seconds).
        if (!seen.has(k)) {
          seen.add(k);
          rw.classList.add('in');
          rw.style.animationDelay = fresh++ * 50 + 'ms';
        }
        return rw;
      });
      const go = (d) => {
        page += d;
        draw(last);
      };
      box.replaceChildren(
        ...(rows.length
          ? rows
          : [el('p', tl('lobby.no_matches_right_now') + ' ', 'mut', [btn(tl('lobby.try_again'), refresh, 'lnk')])]),
        ...(pages > 1
          ? [
              el('div', null, 'pager', [
                Object.assign(
                  btn('◀', () => go(-1), 'pg'),
                  { disabled: !page }
                ),
                el('span', tl('lobby.page', [page + 1, pages])),
                Object.assign(
                  btn('▶', () => go(1), 'pg'),
                  { disabled: page >= pages - 1 }
                ),
              ]),
            ]
          : [])
      );
    };
    let hold = 0;
    const poll = () =>
      regList((rs) => {
        const d = hold - Date.now();
        if (d > 0) {
          setTimeout(() => alive && draw(rs), d);
        } else if (alive) {
          draw(rs);
        }
      });
    let lt = 0;
    const load = (on) => {
      clearTimeout(lt);
      rb.disabled = on;
      rb.classList.toggle('ld', on);
      {
        const t = on ? tl('lobby.refreshing') : tl('lobby.refresh');
        rb.title = t;
        rb.setAttribute('aria-label', t);
      }
      if (on) {
        lt = setTimeout(() => load(false), 8000);
      }
    };
    const refresh = () => {
      seen.clear();
      box.replaceChildren(el('p', tl('lobby.searching_for_matches'), 'mut'));
      hold = Date.now() + 500;
      load(true);
      poll();
    };
    const rb = btn('', refresh, 'rfs');
    rb.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/></svg>';
    rb.title = rb.title || tl('lobby.refresh');
    // Join with a room code (NET_CODE_LEN chars): Enter or the arrow joins (links are opened in the browser).
    const ci = el('input', null, 'jc-in');
    ci.maxLength = NET_CODE_LEN;
    ci.placeholder = tl('ui.join_code');
    ci.autocomplete = 'off';
    ci.spellcheck = false;
    const cj = () => {
      const c = netCleanCode(ci.value);
      if (c.length != NET_CODE_LEN) {
        ci.focus();
        ci.classList.add('bad');
        setTimeout(() => ci.classList.remove('bad'), 600);
        return;
      }
      if (typeof Peer == 'undefined') {
        return msgScreen(WHY.offline);
      }
      ci.blur();
      stop();
      joinCode(c);
    };
    ci.addEventListener('input', () => {
      const c = netCleanCode(ci.value);
      if (ci.value !== c) {
        ci.value = c;
      }
    });
    ci.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key == 'Enter') {
        ev.preventDefault();
        cj();
      } else if (ev.key == 'Escape') {
        ci.blur();
      }
    });
    ci.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    const jc = el('div', null, 'jc', [ci, btn('➜', cj, 'jc-go')]);
    jc.lastChild.setAttribute('aria-label', tl('lobby.join'));
    show(
      el('div', null, 'ttl', [el('h2', tl('lobby.matches')), rb]),
      box,
      jc,
      btn(
        tl('lobby.main_menu'),
        () => {
          stop();
          toMain();
        },
        'mm-low'
      )
    );
    if (cache) {
      draw(cache);
      load(true);
      poll();
    } else {
      refresh();
    }
    t = setInterval(poll, 4000);
  }

  const notReady = (n) => (n == 1 ? tl('lobby.1_player_is_not_ready') : tl('lobby.players_are_not_ready', [n]));
  // Host confirmation before starting with players who are not ready.
  function forceModal(nr, ok) {
    const bg = el('div', null, 'modal-bg'),
      close = () => {
        bg.remove();
        removeEventListener('keydown', key, true);
      },
      key = (e) => {
        if (e.key == 'Escape') {
          e.stopPropagation();
          close();
        }
      };
    const box = el('div', null, 'modal', [
      el('h2', tl('lobby.force_start')),
      el('p', notReady(nr.length) + ':'),
      el(
        'ul',
        null,
        null,
        nr.map((p) => el('li', p.name || tl('lobby.gladiator')))
      ),
      el('p', tl('lobby.the_match_will_start_anyway_and'), 'mut'),
      el('div', null, 'row', [
        btn(tl('lobby.cancel'), close),
        btn(
          tl('lobby.force_start_2'),
          () => {
            close();
            ok();
          },
          'force'
        ),
      ]),
    ]);
    bg.appendChild(box);
    bg.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === bg) {
        close();
      }
    });
    addEventListener('keydown', key, true);
    root.appendChild(bg);
  }

  // Map picker modal (host); calls ok(index) with the chosen map.
  function mapModal(ok) {
    const bg = el('div', null, 'modal-bg'),
      close = () => {
        bg.remove();
        removeEventListener('keydown', key, true);
      },
      key = (e) => {
        if (e.key == 'Escape') {
          e.stopPropagation();
          close();
        }
      };
    const bs = MAPS.map(([t, d], i) => {
      const b = btn(
        t,
        () => {
          close();
          ok(i);
        },
        map == i ? 'on' : ''
      );
      b.appendChild(el('small', d));
      return b;
    });
    const box = el('div', null, 'modal gold', [
      el('h2', tl('lobby.map_2')),
      el('div', null, 'modes', bs),
      el('div', null, 'row', [btn(tl('lobby.cancel'), close)]),
    ]);
    bg.appendChild(box);
    bg.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === bg) {
        close();
      }
    });
    addEventListener('keydown', key, true);
    root.appendChild(bg);
  }

  function winsModal(ok) {
    const bg = el('div', null, 'modal-bg'),
      close = () => {
        bg.remove();
        removeEventListener('keydown', key, true);
      },
      key = (e) => {
        if (e.key == 'Escape') {
          e.stopPropagation();
          close();
        }
      };
    const bs = WINS.map((n) =>
      btn(
        winsTxt(n),
        () => {
          close();
          ok(n);
        },
        win == n ? 'on no-orn' : ''
      )
    );
    const box = el('div', null, 'modal gold', [
      el('h2', tl('lobby.rounds_to_win')),
      el('div', null, 'modes', bs),
      el('div', null, 'row', [btn(tl('lobby.cancel'), close)]),
    ]);
    bg.appendChild(box);
    bg.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === bg) {
        close();
      }
    });
    addEventListener('keydown', key, true);
    root.appendChild(bg);
  }
  // Arena format picker (same pattern as the map one); the header button shows the chosen format name.
  function formatModal(ok) {
    const bg = el('div', null, 'modal-bg'),
      close = () => {
        bg.remove();
        removeEventListener('keydown', key, true);
      },
      key = (e) => {
        if (e.key == 'Escape') {
          e.stopPropagation();
          close();
        }
      };
    const bs = FMTS.map(([t, d], i) => {
      const b = btn(
        t,
        () => {
          close();
          ok(i + 1);
        },
        mode == i + 1 ? 'on no-orn' : ''
      );
      b.appendChild(el('small', d));
      return b;
    });
    const box = el('div', null, 'modal gold', [
      el('h2', tl('lobby.arena_format')),
      el('div', null, 'modes', bs),
      el('div', null, 'row', [btn(tl('lobby.cancel'), close)]),
    ]);
    bg.appendChild(box);
    bg.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === bg) {
        close();
      }
    });
    addEventListener('keydown', key, true);
    root.appendChild(bg);
  }
  const fmtTxt = (m) => FMTS[m - 1][0];
  const winsTxt = (n) => (n > 1 ? tl('lobby.n_rounds', [n]) : tl('lobby.1_round'));

  // Small bottom-right notice; one at a time, replaced if called again.
  function toast(msg) {
    let t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('on'), 1600);
  }

  function roomScreen() {
    setUrl(NET.code);
    const picker = classPicker();
    const copyLink = () => {
      const done = () => toast(tl('lobby.link_copied'));
      try {
        navigator.clipboard.writeText(link()).then(done, () => {});
      } catch (e) {}
    };
    const list = el('div', null, 'pls'),
      isH = NET.role == 'host';
    let editing = false,
      drawn = false;
    const specList = el('div', null, 'pls'),
      specTitle = el('h3'),
      specB = btn('', () => setSpec(NET.slot, !me.spec));
    let occupied = new Set();
    const togRd = () => {
        me.ready = !me.ready;
        sendPick();
        draw();
      },
      start = () => {
        if (NET.started || startErr()) {
          return;
        }
        NET.started = true;
        launchMatch();
      },
      go = btn(
        tl('lobby.start_match'),
        () => {
          const nr = players.filter((p) => !p.ready);
          if (nr.length) {
            forceModal(nr, start);
          } else {
            start();
          }
        },
        'startbtn'
      );
    // Own name is edited in place: click it, type, Enter or click away to save.
    const editName = () => {
      editing = true;
      draw();
      const n = nameField();
      n.className = 'pl-name';
      const done = () => {
        if (!editing) {
          return;
        }
        editing = false;
        setName(n.value);
        sendPick();
        draw();
      };
      n.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key == 'Enter' || e.key == 'Escape') {
          n.blur();
        }
      });
      n.addEventListener('blur', done);
      n.addEventListener('pointerdown', (e) => e.stopPropagation());
      const b = list.querySelector('.pl.me b') || specList.querySelector('.pl.me b');
      if (b) {
        b.replaceWith(n);
        setTimeout(() => {
          n.focus();
          n.select();
        });
      }
    };
    const row = (p) => {
      if (!p) {
        return el('div', tl('lobby.open'), 'pl free');
      }
      const s = p.slot,
        mine = s == NET.slot;
      const nm = el('b', (p.bot ? '🤖 ' : '') + (p.name || tl('lobby.gladiator')) + (mine ? tl('lobby.you') : ''));
      // The host is always ready (shows a crown). Others show a green "ready" / red "not ready" label; click
      // your own to toggle.
      const rd = (on, e) => {
        e.classList.add('rd', on ? 'on' : 'off');
        e.textContent = on ? tl('lobby.ready') : tl('lobby.not_ready');
        return e;
      };
      let st = p.bot
        ? el('span', tl('lobby.ai_level_tag', [BOT_LV[p.lv | 0][1]]), 'pl-st')
        : s == 0
          ? el('span', '👑', 'pl-host')
          : mine
            ? rd(me.ready, btn('', togRd, 'rdy'))
            : rd(p.ready, el('span', null, 'pl-st'));
      if (p.spec) {
        st = el('span', s == 0 ? '👑 👁' : '👁', 'pl-host');
      }
      const cls = el('span', null, 'pl-cls', [el('span', WN[p.w].split(' ')[0] + ' ' + (p.fem ? '♀️' : '♂️'), 'cl-a')]);
      // Host picks each bot's class from a dropdown on its row.
      if (isH && p.bot) {
        const sel = el(
          'select',
          null,
          'pl-sel',
          WN.map((t, i) => {
            const o = el('option', t);
            o.value = i;
            return o;
          })
        );
        sel.value = p.w;
        sel.title = tl('lobby.ai_class');
        sel.addEventListener('pointerdown', (e) => e.stopPropagation());
        sel.addEventListener('keydown', (e) => e.stopPropagation());
        sel.addEventListener('change', () => {
          sel.blur();
          setBotClass(s, +sel.value);
        });
        cls.replaceChildren(sel, el('span', ' ' + (p.fem ? '♀️' : '♂️')));
      }
      // ...and its level (beginner / intermediate / advanced) from another one.
      if (isH && p.bot) {
        const lv = el(
          'select',
          null,
          'pl-sel',
          BOT_LV.map((t, i) => {
            const o = el('option', t[1]);
            o.value = i;
            return o;
          })
        );
        lv.value = p.lv | 0;
        lv.title = tl('lobby.ai_level');
        lv.addEventListener('pointerdown', (e) => e.stopPropagation());
        lv.addEventListener('keydown', (e) => e.stopPropagation());
        lv.addEventListener('change', () => {
          lv.blur();
          setBotLevel(s, +lv.value);
        });
        st.replaceChildren(lv);
      }
      if (mine) {
        cls.classList.add('mine');
        cls.append(el('span', tl('lobby.change_class'), 'cl-h'));
        cls.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          classes.scrollIntoView({ behavior: 'smooth', block: 'start' });
          classes.classList.remove('flash');
          void classes.offsetWidth;
          classes.classList.add('flash');
        });
      }
      const canT = mine || (isH && p.bot),
        tch =
          mode != 2 || p.spec
            ? []
            : [
                canT
                  ? btn(TEAMI[p.team] + ' ' + TEAMN[p.team], () => setTeam(s, p.team ? 0 : 1), 'pl-team t' + p.team)
                  : el('span', TEAMI[p.team] + ' ' + TEAMN[p.team], 'pl-team t' + p.team),
              ];
      if (tch.length && canT) {
        tch[0].title = tl('lobby.click_to_switch_teams');
      }
      const r = el('div', null, 'pl', [
        el('i'),
        cls,
        nm,
        ...tch,
        st,
        ...(isH && p.bot ? [btn('✕', () => lobbyBot(false, s), 'pl-x')] : []),
      ]);
      r.firstChild.style.background = mode == 2 && !p.spec ? TCOL[p.team] : COL[s];
      if (mine) {
        r.classList.add('me');
        nm.title = tl('lobby.click_to_change_your_name');
        nm.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          e.preventDefault();
          if (!editing) {
            editName();
          }
        });
        r.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          if (!isH && !p.spec) {
            togRd();
          }
        });
      }
      return r;
    };
    // Replaces rows one by one so the name being edited keeps its focus; an undefined entry is an open seat.
    const drawRows = (box, entries) => {
      while (box.children.length < entries.length) {
        box.appendChild(el('div'));
      }
      while (box.children.length > entries.length) {
        box.lastChild.remove();
      }
      entries.forEach((p, i) => {
        const isEdited = editing && p && p.slot == NET.slot && box.children[i].querySelector('input');
        if (isEdited) {
          return;
        }
        box.children[i].replaceWith(row(p));
        if (drawn && p && !occupied.has(p.slot)) {
          box.children[i].classList.add('in');
        }
      });
    };
    const draw = () => {
      picker.draw();
      if (isH) {
        pv.textContent = priv ? '🔒 ' + tl('lobby.room_private') : '🌐 ' + tl('lobby.room_public');
        pv.title = priv ? tl('lobby.private_room_tip') : tl('lobby.public_room_tip');
      }
      const seated = activePlayers().sort((a, b) => a.slot - b.slot);
      const watching = spectators().sort((a, b) => a.slot - b.slot);
      const seats = Array.from({ length: Math.max(NET.cap, seated.length) }, (_, i) => seated[i]);
      drawRows(list, seats);
      drawRows(specList, watching);
      occupied = new Set(players.map((p) => p.slot));
      specTitle.textContent = tl('lobby.spectators', [watching.length, NET_MAX_SPECTATORS]);
      const isWatching = watching.some((p) => p.slot == NET.slot);
      const isTargetFull = isWatching ? seated.length >= NET.cap : watching.length >= NET_MAX_SPECTATORS;
      specB.textContent = isWatching ? tl('lobby.play_again') : tl('lobby.become_spectator');
      specB.disabled = NET.started || live || isTargetFull;
      capV.textContent = NET.cap;
      capM.disabled = !isH || NET.started || NET.cap <= capMin();
      capP.disabled = !isH || NET.started || NET.cap >= NET_MAXP;
      chatNames();
      chatWarn.style.display = !isH && live && !NET.started ? '' : 'none';
      ms.forEach((b, i) => {
        b.classList.toggle('on', (mode ? 1 : 0) == i);
        only(b, (mode ? 1 : 0) == i);
      });
      if (mode) {
        fmtLbl.textContent = fmtTxt(mode);
      }
      fmtLbl.style.opacity = mode ? '' : '0';
      fmtLbl.style.pointerEvents = mode ? '' : 'none';
      fmtLbl.disabled = !isH || NET.started;
      mapLbl.textContent = tl('lobby.map') + MAPS[map][0];
      mapLbl.style.opacity = mode ? '' : '0';
      mapLbl.style.pointerEvents = mode ? '' : 'none';
      mapLbl.disabled = !isH || NET.started;
      winLbl.textContent = tl('lobby.rounds') + win;
      winLbl.style.opacity = mode ? '' : '0';
      winLbl.style.pointerEvents = mode ? '' : 'none';
      winLbl.disabled = !isH || NET.started;
      reveal(addB, !!(isH && mode && seated.length < NET.cap), mode ? 280 : 0);
      reveal(shufB, !!(isH && mode == 2 && !NET.started && seated.length > 1), mode == 2 ? 280 : 0);
      if (isH) {
        const n = players.filter((p) => !p.ready).length,
          ae = startErr();
        go.disabled = !!ae;
        go.textContent = ae ? '⚠ ' + ae : n ? tl('lobby.force_start_3') + notReady(n) : tl('lobby.start_game');
        go.classList.toggle('force', n > 0 && !ae);
      }
      drawn = true;
    };
    roomScreen.draw = draw;
    // Guests only see the option the host picked; the host sees them all.
    const only = (b, sel) => {
      b.disabled = !isH && !sel;
      b.style.display = !isH && !sel ? 'none' : '';
    };
    const ms = MODES.map(([t, d], i) => {
        const b = btn(t, () => {
          if (i != (mode ? 1 : 0)) {
            setMode(i);
          }
        });
        b.appendChild(el('small', d));
        return b;
      }),
      addB = btn(tl('lobby.add_ai'), () => toast(lobbyBot(true)));
    const shufB = btn(tl('lobby.shuffle_teams'), () => {
      shuffleTeams();
      toast(tl('lobby.teams_shuffled'));
    });
    shufB.title = tl('lobby.shuffle_teams_tip');
    const pickWins = () => {
        if (isH && !NET.started && mode) {
          winsModal((n) => {
            win = n;
            pubLobby();
          });
        }
      },
      winLbl = btn('', pickWins, 'map-pick lpri no-orn');
    const pickMap = () => {
      if (isH && !NET.started && mode) {
        mapModal((i) => {
          map = i;
          pubLobby();
        });
      }
    };
    const cv = el('span', NET.code, 'code-v');
    cv.title = tl('lobby.click_to_copy_the_code');
    cv.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const done = () => toast(tl('lobby.code_copied'));
      try {
        navigator.clipboard.writeText(NET.code).then(done, () => {});
      } catch (e) {}
    });
    const code = el('div', null, 'code', [el('span', tl('lobby.room_code'), 'code-l'), cv]);
    const pv = btn(
      '',
      () => {
        priv = !priv;
        regSync();
        draw();
      },
      'privbtn'
    );
    const cl = btn(tl('lobby.copy_link_to_room'), copyLink, 'copylink');
    const head = el('div', null, 'head', [el('div', null, 'code-row', [...(isH ? [pv] : []), cl]), code]);
    const capMin = () =>
        Math.max(
          2,
          activePlayers().length
        ),
      setCap = (d) => {
        if (NET.role != 'host' || NET.started) {
          return;
        }
        NET.cap = Math.max(capMin(), Math.min(NET_MAXP, NET.cap + d));
        pubLobby();
      },
      capM = btn('−', () => setCap(-1), 'cap-b'),
      capP = btn('+', () => setCap(1), 'cap-b'),
      capV = el('b', '4', 'cap-v'),
      caprow = el('div', null, 'caps', [capM, el('span', tl('lobby.max_players'), 'cap-t', [capV]), capP]);
    // Groups are transparent for the host (vertical list); guests get them side by side (css .gl), without
    // the map button.
    const gm = (...c) => el('div', null, 'gm-g', c),
      pickFmt = () => {
        if (isH && !NET.started && mode) {
          formatModal((m) => {
            if (m != mode) {
              setMode(m);
            }
          });
        }
      },
      fmtLbl = btn('', pickFmt, 'map-pick lpri no-orn'),
      mapLbl = btn('', pickMap, 'map-pick lpri no-orn');
    const top = el('div', null, 'gmode', [gm(el('h2', tl('lobby.game_mode')), el('div', null, 'modes', ms))]);
    const plhead = el('div', null, 'plhead', [
        el('h2', tl('lobby.players')),
        el('div', null, 'phb', [fmtLbl, winLbl, mapLbl]),
        el('span'),
      ]),
      left = el('div', null, 'col', [list, caprow, addB, shufB, specTitle, specList, specB, ...(isH ? [go] : [])]);
    const right = el('div', null, 'col', [chatPanel()]);
    const classes = el('div', null, 'classes', picker.els);
    show(
      btn(tl('lobby.leave_room'), toMain, 'exitbtn'),
      ...(isH ? [btn(tl('lobby.dev_tools'), devToggle, 'devbtn')] : []),
      head,
      top,
      el('div', null, 'rbox', [plhead, el('div', null, 'cols room', [left, right])]),
      classes
    );
    scr.classList.add('wide');
    draw();
  }

  // A host that refreshes the page gets its room back (same code, mode, map, bots...) within 30 s; see
  // resumeHost.
  function saveHost() {
    if (NET.role != 'host') {
      return;
    }
    try {
      sessionStorage.setItem(
        NET_HOSTKEY,
        JSON.stringify({
          code: NET.code,
          gen: NET.gen,
          p: priv ? 1 : 0,
          mode,
          win,
          map,
          cap: NET.cap,
          bots: players.filter((p) => p.bot),
          sp: me.spec,
          t: Date.now(),
        })
      );
    } catch (e) {}
  }
  addEventListener('pagehide', saveHost);
  function pubLobby() {
    saveHost();
    netBroadcast({ t: 'lobby', players, mode, win, map, cap: NET.cap, live: NET.started, p: priv ? 1 : 0 });
    regSync();
    if (roomScreen.draw) {
      roomScreen.draw();
    }
  }
  function sendPick() {
    const q = clean({ ...me, name: myName() });
    // The seat only changes through setSpec.
    delete q.spec;
    if (NET.role == 'host') {
      q.ready = true;
      const p = players.find((x) => x.slot == 0);
      if (p) {
        Object.assign(p, q);
      }
      pubLobby();
    } else if (NET.role == 'guest') {
      netSend(NET.conn, { t: 'pick', ...q });
    }
  }
  // Host side: a newcomer can't take a name already in the room (case-insensitive); they're sent back to pick
  // another.
  NET.nameTaken = (n) => {
    const k = clean({ name: n }).name.toLowerCase();
    return (
      !!k &&
      players.some(
        (p) =>
          String(p.name || '')
            .trim()
            .toLowerCase() == k
      )
    );
  };
  // Host: seat for a newcomer as {slot, spec}, or null when player seats and spectator places are all taken.
  NET.admit = () => {
    const isTaken = (slot) =>
      NET.conns.has(slot) || players.some((p) => p.slot == slot) || (NET.started && PL.some((p) => p.slot == slot));
    let slot = 1;
    while (slot < NET_SLOTS && isTaken(slot)) {
      slot++;
    }
    if (slot >= NET_SLOTS) {
      return null;
    }
    // Players who left the running match keep their seat until it ends.
    const reserved = NET.started ? PL.filter((p) => p.gone && !players.some((q) => q.slot == p.slot)).length : 0;
    if (activePlayers().length + reserved < NET.cap) {
      return { slot, spec: 0 };
    }
    if (spectators().length < NET_MAX_SPECTATORS) {
      return { slot, spec: 1 };
    }
    return null;
  };
  NET.isSpec = (slot) => players.some((p) => p.slot == slot && p.spec);
  NET.on.join = (slot, m, spec) => {
    const q = clean(m);
    if (!q.name) {
      q.name = tl('lobby.gladiator_2') + (slot + 1);
    }
    q.team = lessTeam();
    q.spec = spec;
    q.ready = !!spec;
    players.push({ slot, ...q, wait: NET.started ? 1 : 0 });
    pubLobby();
    const conn = NET.conns.get(slot);
    balanceSyncTo(conn);
    if (NET.started && state != 'menu') {
      sendRunningMatch(conn);
      showMsg(tl('lobby.is_watching_the_match', [q.name.replace(/[<>&"']/g, '')]), 2500);
    }
  };
  // Moves a member between player seats and spectator places while no match runs; guests ask the host.
  function setSpec(slot, on) {
    if (NET.role == 'guest') {
      netSend(NET.conn, { t: 'spec', on: on ? 1 : 0 });
      return;
    }
    const p = players.find((q) => q.slot == slot);
    if (NET.role != 'host' || NET.started || !p || !!p.spec == !!on) {
      return;
    }
    const isFull = on ? spectators().length >= NET_MAX_SPECTATORS : activePlayers().length >= NET.cap;
    if (isFull) {
      return;
    }
    if (!on) {
      p.team = lessTeam();
    }
    p.spec = on ? 1 : 0;
    p.ready = !!on || slot == 0;
    if (slot == 0) {
      me.spec = p.spec;
      me.team = p.team;
    }
    pubLobby();
  }
  NET.on.leave = (slot) => {
    if (NET.started) {
      dropPlayer(slot);
    }
    chatLeft(players.find((p) => p.slot == slot));
    players = players.filter((p) => p.slot != slot);
    pubLobby();
  };
  NET.on.msg = (slot, m) => {
    if (NET.role == 'host' && (m.t == 'in' || m.t == 'cmd')) {
      hostRecv(slot, m);
    } else if (NET.role == 'host' && m.t == 'dev') {
      devRecv(slot, m);
    } else if (NET.role == 'host' && m.t == 'vote') {
      voteHostRecv(slot, m);
    } else if (NET.role == 'guest' && m.t == 'vote') {
      voteGuestRecv(m);
    } else if (NET.role == 'host' && m.t == 'chat') {
      chatHost(slot, m.x);
    } else if (NET.role == 'guest' && m.t == 'chat' && Number.isInteger(m.s) && m.s >= 0 && m.s < NET_SLOTS) {
      const x = cleanChat(m.x);
      if (x) {
        chatAdd({
          s: m.s,
          n: String(m.n || tl('lobby.gladiator'))
            .replace(/[\u0000-\u001f<>]/g, '')
            .slice(0, 16),
          x,
        });
      }
    } else if (NET.role == 'host' && m.t == 'spec') {
      setSpec(slot, !!m.on);
    } else if (NET.role == 'host' && m.t == 'pick') {
      const p = players.find((x) => x.slot == slot);
      if (p) {
        const q = clean(m);
        if (!q.name) {
          q.name = p.name;
        }
        delete q.spec;
        // Spectators have no ready toggle.
        if (p.spec) {
          q.ready = true;
        }
        Object.assign(p, q);
        pubLobby();
      }
    } else if (NET.role == 'guest' && m.t == 'lobby' && Array.isArray(m.players)) {
      const old = players;
      players = m.players
        .slice(0, NET_SLOTS)
        .filter((p) => p && Number.isInteger(p.slot) && p.slot >= 0 && p.slot < NET_SLOTS)
        .map((p) => ({ slot: p.slot, ...clean(p), bot: p.bot ? 1 : 0, lv: p.lv | 0 }));
      live = !!m.live;
      NET.cap = Number.isInteger(m.cap) && m.cap >= 2 && m.cap <= NET_MAXP ? m.cap : 4;
      mode = [0, 1, 2].includes(m.mode) ? m.mode : 0;
      win = WINS.includes(m.win) ? m.win : 3;
      map = m.map == 1 ? 1 : 0;
      priv = !!m.p;
      const mine = players.find((p) => p.slot == NET.slot);
      if (mine) {
        me.team = mine.team;
        me.spec = mine.spec;
      }
      for (const o of old) {
        if (!players.some((p) => p.slot == o.slot)) {
          chatLeft(o);
        }
      }
      if (roomScreen.draw) {
        roomScreen.draw();
      }
    } else if (NET.role == 'guest' && m.t == 'start' && Array.isArray(m.roster)) {
      const ro = m.roster
        .slice(0, NET_MAXP)
        .map((p) => ({
          slot: p.slot,
          ...clean(p),
          bot: p.bot ? 1 : 0,
          team: Number.isInteger(p.team) && p.team >= 0 && p.team < NET_SLOTS ? p.team : 0,
        }))
        .filter((p) => Number.isInteger(p.slot) && p.slot >= 0 && p.slot < NET_SLOTS);
      // A member left out of the roster watches the match.
      beginOnline(ro, [0, 1, 2].includes(m.mode) ? m.mode : 0, WINS.includes(m.win) ? m.win : 3, m.map == 1 ? 1 : 0);
    } else if (NET.role == 'guest' && m.t == 'snap') {
      if (NET.started) {
        applySnap(m);
        recSnap(m);
      }
    } else if (NET.role == 'guest' && m.t == 'bal') {
      balanceReceive(m);
    } else if (NET.role == 'guest' && m.t == 'dvn') {
      if (NET.started) {
        devAnnRecv(m);
      }
    } else if (NET.role == 'guest' && m.t == 'pause') {
      if (NET.started) {
        onHostPause(m.on | 0);
      }
    } else if (NET.role == 'guest' && m.t == 'lobbyback') {
      toRoom();
    } else if (m.t == 'bye' && NET.role == 'guest') {
      NET.on.closed('host', true);
    } else if (m.t == 'kick' && NET.role == 'guest') {
      kickedOut();
    }
  };
  // Host lost: if a successor order is known, the room moves on (see netMigrate in net.js) instead of closing.
  // Guest: the room voted us out; leave without trying to migrate to another host.
  function kickedOut() {
    live = false;
    netClose();
    players = [];
    chat = [];
    me.ready = false;
    showMenu(true);
    if (typeof onHostPause == 'function') {
      onHostPause(0);
    }
    msgScreen(WHY.kicked);
  }
  let migrating = false;
  function migrateRoom(left) {
    migrating = true;
    const was = NET.started,
      wasSpectator = me.spec,
      bots = players.filter((p) => p.bot),
      name = myName();
    live = false;
    me.ready = false;
    if (was || state != 'menu') {
      showMenu(true);
    }
    if (typeof onHostPause == 'function') {
      onHostPause(0);
    }
    msgScreen(tl('lobby.connection_to_the_host_lost_reconnecting'));
    netMigrate(
      name,
      (er, role) => {
        migrating = false;
        if (er) {
          players = [];
          chat = [];
          return msgScreen(WHY[er] || WHY.host);
        }
        if (role == 'host') {
          me.team = 0;
          players = [{ slot: 0, ...clean({ ...me, name }), ready: true }, ...bots];
          regSync();
          roomScreen();
          pubLobby();
          toast(tl('lobby.you_are_now_the_room_host'));
        } else {
          players = [];
          sendPick();
          if (wasSpectator) {
            setSpec(NET.slot, true);
          }
          openJoinedRoom();
          toast(
            role == 'back'
              ? was
                ? tl('lobby.the_host_is_back_the_match')
                : tl('lobby.reconnected_to_the_room')
              : was
                ? tl('lobby.new_host_the_match_was_canceled')
                : tl('lobby.new_host')
          );
        }
      },
      left
    );
  }
  NET.on.closed = (why, left) => {
    if (migrating) {
      return;
    }
    if (NET.role == 'guest') {
      return migrateRoom(left);
    }
    const was = NET.started;
    live = false;
    netClose();
    players = [];
    chat = [];
    me.ready = false;
    if (was || state != 'menu') {
      showMenu(true);
    }
    if (typeof onHostPause == 'function') {
      onHostPause(0);
    }
    msgScreen(WHY[why] || WHY.error);
  };

  function toRoom() {
    live = false;
    NET.started = false;
    me.ready = false;
    players.forEach((p) => {
      p.wait = 0;
      p.ready = !!p.bot || !!p.spec || p.slot == 0;
    });
    if (typeof onHostPause == 'function') {
      onHostPause(false);
    }
    showMenu(true);
    roomScreen();
  }
  // Roster entry of a lobby member or of a player already in the match.
  const rosterEntry = (p, team) => ({
    slot: p.slot,
    name: p.name,
    fem: p.fem ? 1 : 0,
    w: p.w,
    bot: p.bot ? 1 : 0,
    lv: p.lv | 0,
    team,
  });
  // Host: starts (or restarts) the match with every seated member; spectators are left out.
  function launchMatch() {
    players.forEach((p) => (p.wait = 0));
    const roster = activePlayers()
      .sort((a, b) => a.slot - b.slot)
      .map((p) => rosterEntry(p, mode == 1 ? p.slot : p.team | 0));
    netBroadcast({ t: 'start', roster, mode, win, map });
    beginOnline(roster, mode, win, map);
  }
  // Host: brings a newcomer into the running match as a viewer (roster in PL order, so player ids match).
  function sendRunningMatch(conn) {
    netSend(conn, {
      t: 'start',
      roster: PL.map((p) => rosterEntry(p, p.team | 0)),
      mode: ARENA.on ? ARENA.mode : 0,
      win: ARENA.WIN,
      map: ARENA.map | 0,
    });
    syncWelcome(conn);
    if (paused) {
      netSend(conn, { t: 'pause', on: 1 });
    }
  }
  // Dev: add/remove AI bots in the host's waiting room. Bots take a free slot, are always ready and never
  // connect.
  NET.isBot = (s) => players.some((p) => p.slot == s && p.bot);
  window.lobbyBot = (add, slot) => {
    if (NET.role != 'host' || NET.started || !roomScreen.draw) {
      return tl('lobby.open_a_room_as_host');
    }
    if (add) {
      let s = 1;
      while (s < NET_SLOTS && players.some((p) => p.slot == s)) {
        s++;
      }
      if (s >= NET_SLOTS || activePlayers().length >= NET.cap) {
        return tl('lobby.the_room_is_full_2');
      }
      players.push({
        slot: s,
        name: tl('lobby.ai_name', [s + 1]),
        fem: Math.random() < 0.5 ? 1 : 0,
        w: (Math.random() * 5) | 0,
        ready: true,
        bot: 1,
        lv: 1,
        team: lessTeam(),
      });
      pubLobby();
      return tl('lobby.ai_added') + BOT_LV[1][1] + ')';
    }
    const b = slot != null ? players.find((p) => p.slot == slot && p.bot) : players.filter((p) => p.bot).pop();
    if (!b) {
      return tl('lobby.there_are_no_ai_in_the');
    }
    players = players.filter((p) => p !== b);
    pubLobby();
    return b.name + ' quitada';
  };
  // Host: removes a bot from the room's player list (used by the kick vote, also mid-match).
  window.lobbyDropBot = (slot) => {
    players = players.filter((p) => !(p.bot && p.slot == slot));
    pubLobby();
  };
  window.remakeNow = () => {
    if (NET.role != 'host' || !NET.started) {
      return;
    }
    launchMatch();
  };
  // Host: a guest surrenders in a running FFA. They leave the match, wait in the room and the others keep playing.
  window.surrenderToRoom = (slot) => {
    const conn = NET.conns.get(slot);
    const member = players.find((p) => p.slot == slot);
    if (NET.role != 'host' || !NET.started || !conn || !member) {
      return;
    }
    dropPlayer(slot);
    member.wait = 1;
    member.ready = false;
    netSend(conn, { t: 'lobbyback' });
    pubLobby();
  };
  window.backToRoom = () => {
    if (NET.role != 'host') {
      return;
    }
    netBroadcast({ t: 'lobbyback' });
    toRoom();
    pubLobby();
  };
  $('m-host').addEventListener('pointerdown', (e) => {
    if (needName()) {
      return e.preventDefault();
    }
    if (typeof Peer == 'undefined') {
      return soloMenu();
    }
    hostScreen();
  });
  $('m-list').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (typeof Peer == 'undefined') {
      return msgScreen(WHY.offline);
    }
    listScreen();
  });
  function resumeHost(o) {
    msgScreen(tl('lobby.reopening_the_room'));
    netHost((er) => {
      if (er) {
        netForget();
        return msgScreen(WHY[er] || WHY.error);
      }
      NET.gen = Number.isInteger(o.gen) ? o.gen : 0;
      NET.cap = Number.isInteger(o.cap) && o.cap >= 2 && o.cap <= NET_MAXP ? o.cap : 4;
      priv = !!o.p;
      mode = [0, 1, 2].includes(o.mode) ? o.mode : 0;
      win = WINS.includes(o.win) ? o.win : 3;
      map = o.map == 1 ? 1 : 0;
      me.team = 0;
      me.spec = o.sp ? 1 : 0;
      const bots = (Array.isArray(o.bots) ? o.bots : [])
        .filter((b) => b && Number.isInteger(b.slot) && b.slot > 0 && b.slot < NET_SLOTS)
        .map((b) => ({ slot: b.slot, ...clean(b), bot: 1, lv: b.lv | 0, ready: true }));
      players = [{ slot: 0, ...clean({ ...me, name: myName() }), ready: true }, ...bots];
      regSync();
      roomScreen();
      pubLobby();
      toast(tl('lobby.room_reopened'));
    }, o.code);
  }
  const lazy = () => setTimeout(preload, 800);
  document.readyState == 'complete' ? lazy() : addEventListener('load', lazy);
  const q = netCleanCode(new URLSearchParams(location.search).get('room'));
  const hs = (() => {
    try {
      const o = JSON.parse(sessionStorage.getItem(NET_HOSTKEY) || 'null');
      return o && netCleanCode(o.code).length == NET_CODE_LEN && Date.now() - o.t < 30000 && me.name.trim() ? o : null;
    } catch (e) {
      return null;
    }
  })();
  if (hs && typeof Peer != 'undefined') {
    resumeHost(hs);
  } else if (q.length == NET_CODE_LEN && typeof Peer != 'undefined') {
    // Opened from a shared link: join straight into the lobby; the form only shows up if it fails.
    // Without a saved name, ask for it first (the code comes prefilled).
    if (!me.name.trim()) {
      joinScreen(q);
    } else {
      msgScreen(tl('lobby.connecting'));
      netJoin(q, myName(), (er) => {
        if (er) {
          joinScreen(q, WHY[er] || WHY.error);
        } else {
          roomScreen();
        }
      });
    }
  }
})();
