// Team scoreboard: hold Tab to see each player's avatar, level, XP, HP, mana, kills, damage, downs, gold and
// items.
const tbEsc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
const tbHex = (c) => '#' + (c || 0xffffff).toString(16).padStart(6, '0');
let tabOn = false;
// Slot whose avatar cell the pointer is on; kept in a variable because renderTab replaces the DOM under the pointer.
let tabHoverSlot = -1;
// [icon, class name key] per class; the name is the lobby's translated class name without its icon.
const TB_WN = [
  ['🪓', 'warrior_axe'],
  ['🔨', 'shaman_mace'],
  ['🏹', 'hunter_s_bow'],
  ['🌿', 'druid_staff'],
  ['🐾', 'claws'],
  ['🛡️', 'guardian_shield'],
  ['🔥', 'fire_staff'],
  ['⚗️', 'alchemy_potions'],
  ['⚒️', 'two_handed_hammer'],
  ['🔱', 'two_handed_spear'],
  ['❄️', 'ice_staff'],
  ['💀', 'necromancer_rod'],
  ['🗡️', 'dual_daggers'],
  ['🔮', 'illusion_orb'],
  ['📕', 'warlock_s_book'],
  ['🌪️', 'windblade_master'],
  ['🥁', 'bard_guitar'],
  ['✨', 'priest_staff'],
  ['🟤', 'mud_cultist'],
].map(([ic, k]) => {
  const t = tl('lobby.' + k),
    i = t.indexOf(' ');
  return [ic, i < 0 ? t : t.slice(i + 1)];
});
function tabBar(k, cls, label) {
  return (
    '<div class="tb-bar ' +
    cls +
    '"><i style="width:' +
    (Math.max(0, Math.min(1, k)) * 100).toFixed(1) +
    '%"></i><span>' +
    label +
    '</span></div>'
  );
}
function tabName(pl, i) {
  if (pl.name) {
    return tbEsc(pl.name);
  }
  if (pl.bot) {
    return tl('score.bot', [i + 1]);
  }
  return pl === LP ? tl('score.you') : tl('score.gladiator', [i + 1]);
}
// Passive entry listed under the skills; empty for classes without a passive.
function tabPassive(pl, playerIndex) {
  const passive = CLASS_API[pl.w] && CLASS_API[pl.w].passive;
  if (!passive) {
    return '';
  }
  return '<span class="tb-ps" data-passive="' + playerIndex + '">✦ ' + tbEsc(passive.n) + '</span>';
}
// Kick-vote button under a guest's or bot's name (online, in a match, with enough voters).
function tabKickButton(pl) {
  const canKick = ONLINE() && voteCan() && !pl.gone && voteKickAllowed(pl.slot);
  if (!canKick) {
    return '';
  }
  const label = tbEsc(tl('score.vote_kick'));
  return (
    '<button class="tb-kick" data-kick="' +
    pl.slot +
    '" title="' +
    label +
    '" aria-label="' +
    label +
    '">' +
    tbEsc(tl('score.kick')) +
    '</button>'
  );
}
// Applies freshly rendered panel HTML in place. Avatar cells that did not change stay untouched in the DOM so their
// hover animation is not restarted (moving or recreating a node cancels CSS transitions); the rest is replaced.
function patchTab(box, html) {
  const fresh = document.createElement('div');
  fresh.innerHTML = html;
  const oldRows = box.querySelectorAll('tbody tr');
  const newRows = fresh.querySelectorAll('tbody tr');
  if (!oldRows.length || oldRows.length != newRows.length) {
    box.innerHTML = html;
    return;
  }
  box.querySelector('.tb-h').replaceChildren(...fresh.querySelector('.tb-h').childNodes);
  newRows.forEach((newRow, rowIndex) => {
    const oldRow = oldRows[rowIndex];
    oldRow.className = newRow.className;
    newRow.querySelectorAll('td').forEach((newCell, cellIndex) => {
      const oldCell = oldRow.querySelectorAll('td')[cellIndex];
      const oldAvatar = oldCell.querySelector('.tb-avc');
      const newAvatar = newCell.querySelector('.tb-avc');
      const isSameAvatar =
        oldAvatar &&
        newAvatar &&
        oldAvatar.dataset.slot == newAvatar.dataset.slot &&
        oldAvatar.innerHTML == newAvatar.innerHTML &&
        oldAvatar.classList.contains('kickable') == newAvatar.classList.contains('kickable');
      if (!isSameAvatar) {
        oldCell.replaceChildren(...newCell.childNodes);
      }
    });
  });
  for (const avatar of box.querySelectorAll('.tb-avc.kickable')) {
    avatar.classList.toggle('hov', +avatar.dataset.slot == tabHoverSlot);
  }
}
function renderTab() {
  if (!tabOn) {
    return;
  }
  const box = $('tab');
  if (!box || !LP) {
    return;
  }
  const rows = (ARENA.on ? PL.slice().sort((a, b) => a.team - b.team) : PL)
    .map((pl) => {
      const i = PL.indexOf(pl),
        col = tbHex(ARENA.on ? teamCol(pl.team) : PCOL[pl.slot != null ? pl.slot : i]),
        [ic, wn] = TB_WN[pl.w] || ['⚔️', ''],
        sh = Math.ceil(pl.sh || 0),
        kickButton = tabKickButton(pl),
        st = pl.gone
          ? '<em class="tb-off">' + tl('score.disconnected') + '</em>'
          : pl.down
            ? '<em class="tb-dn">' + tl('score.down') + '</em>'
            : '<em class="tb-ok">' + tl('score.alive') + '</em>',
        sk = (SN[pl.w] || [])
          .map((n, k) => {
            const u = (pl.up && pl.up[k]) | 0;
            return (
              '<span class="' +
              (u ? '' : 'z') +
              '" data-p="' +
              i +
              '" data-k="' +
              k +
              '">' +
              tbEsc(SS[pl.w][k]) +
              ' <i>' +
              u +
              '</i></span>'
            );
          })
          .join('') + tabPassive(pl, i),
        items =
          inv(pl)
            .map((id) => {
              const it = ITEM_BY_ID[id];
              return it ? '<b data-id="' + tbEsc(id) + '">' + it.ic + '</b>' : '';
            })
            .join('') || '<small>—</small>';
      return (
        '<tr class="' +
        (pl === LP ? 'me' : '') +
        (pl.gone || pl.down ? ' off' : '') +
        '">' +
        '<td><div class="tb-avc' +
        (kickButton ? ' kickable' : '') +
        '" data-slot="' +
        pl.slot +
        '"><div class="tb-av" style="border-color:' +
        col +
        ';box-shadow:0 0 8px ' +
        col +
        '">' +
        ic +
        '<small>' +
        (pl.fem ? '♀' : '♂') +
        '</small></div>' +
        kickButton +
        '</div></td>' +
        '<td class="tb-n"><b style="color:' +
        col +
        '">' +
        tabName(pl, i) +
        (pl === LP && pl.name ? ' <small>' + tl('score.you_tag') + '</small>' : '') +
        (pl.bot ? ' <small>🤖</small>' : '') +
        '</b><small>' +
        wn +
        '</small>' +
        st +
        '</td>' +
        '<td class="tb-sk">' +
        sk +
        '</td>' +
        '<td class="tb-lv">' +
        pl.lvl +
        '</td>' +
        '<td>' +
        tabBar(pl.hp / pl.max, 'hp', Math.ceil(pl.hp) + ' / ' + pl.max + (sh > 0 ? ' 🛡' + sh : '')) +
        tabBar(pl.mp / pl.mmp, classUsesEnergy(pl.w) ? 'mp energy' : 'mp', Math.floor(pl.mp) + ' / ' + pl.mmp) +
        tabBar(pl.xp / pl.nx, 'xp', Math.floor(pl.xp) + ' / ' + pl.nx + ' XP') +
        '</td>' +
        '<td class="tb-k">' +
        (pl.kills || 0) +
        '</td><td>' +
        Math.round(pl.dd || 0) +
        '</td><td>' +
        (pl.downs || 0) +
        '</td><td>🪙 ' +
        (pl.gold || 0) +
        '</td>' +
        '<td class="tb-it">' +
        items +
        '</td></tr>'
      );
    })
    .join('');
  // Room code badge, only while in an online room
  const roomCodeHtml = NET.code ? '<span class="tb-room">' + tl('score.room', [NET.code]) + '</span>' : '';
  const h =
    '<div class="tb-h">' +
    roomCodeHtml +
    (ARENA.on
      ? '<b>⚔️ Arena</b><span>' + arenaHud() + '</span>'
      : '<b>' +
        tl('score.team') +
        '</b><span>' +
        tl('score.wave', [wave, TOTAL_WAVES]) +
        '</span><span>' +
        tl('score.total_kills', [kills]) +
        '</span>') +
    '</div>' +
    '<table><thead><tr><th></th><th>' +
    tl('lobby.gladiator') +
    '</th><th>' +
    tl('score.powers') +
    '</th><th>' +
    tl('score.lvl') +
    '</th><th>' +
    tl('score.hp_mana_xp') +
    '</th><th>' +
    tl('score.kills') +
    '</th><th>' +
    tl('score.damage') +
    '</th><th>' +
    tl('score.downs') +
    '</th><th>' +
    tl('score.gold') +
    '</th><th>' +
    tl('score.items') +
    '</th></tr></thead><tbody>' +
    rows +
    '</tbody></table>';
  if (box._h !== h) {
    patchTab(box, h);
    box._h = h;
  }
}
function setTab(on) {
  on = !!on && !!LP && state != 'menu';
  if (on === tabOn) {
    return;
  }
  tabOn = on;
  tabHoverSlot = -1;
  $('tab').classList.toggle('h', !on);
  if (!on) {
    hideTip();
  }
  if (on) {
    $('tab')._h = '';
    renderTab();
  }
}
addEventListener('keydown', (e) => {
  if (e.key != 'Tab' || e.target.tagName == 'INPUT' || e.target.tagName == 'SELECT') {
    return;
  }
  e.preventDefault();
  setTab(true);
});
addEventListener('keyup', (e) => {
  if (e.key == 'Tab') {
    setTab(false);
  }
});
addEventListener('blur', () => setTab(false));
// Hovering an avatar cell with a kick button reveals it (state survives re-renders, see tabHoverSlot).
$('tab').addEventListener('pointerover', (event) => {
  const cell = event.target.closest('.tb-avc.kickable');
  if (cell) {
    tabHoverSlot = +cell.dataset.slot;
    cell.classList.add('hov');
  }
});
$('tab').addEventListener('pointerout', (event) => {
  const cell = event.target.closest('.tb-avc.kickable');
  if (cell && !cell.contains(event.relatedTarget)) {
    tabHoverSlot = -1;
    cell.classList.remove('hov');
  }
});
// Click "Vote kick" on a player's row (the panel ignores the pointer except on these buttons).
$('tab').addEventListener('pointerdown', (event) => {
  const button = event.target.closest('.tb-kick');
  if (!button) {
    return;
  }
  event.stopPropagation();
  voteRequestKick(+button.dataset.kick);
});
// Hover an item icon to see what it is (the panel ignores the pointer except on these icons).
$('tab').addEventListener('pointerover', (e) => {
  const b = e.target.closest('.tb-it b[data-id]'),
    it = b && ITEM_BY_ID[b.dataset.id];
  if (it) {
    showTipAt(b, '<b>' + it.ic + ' ' + tbEsc(it.n) + '</b><br>' + itemDesc(it));
  }
});
$('tab').addEventListener('pointerout', (e) => {
  if (e.target.closest('.tb-it b[data-id]')) {
    hideTip();
  }
});
// Hover a skill to see what it does, at that player's level.
const tbSk = (e) => {
  const b = e.target.closest('.tb-sk span[data-k]');
  return b && PL[+b.dataset.p] ? b : null;
};
$('tab').addEventListener('pointerover', (e) => {
  const b = tbSk(e);
  if (!b) {
    return;
  }
  const pl = PL[+b.dataset.p],
    k = +b.dataset.k;
  let h = '';
  try {
    h = withP(pl, () => tipS2(k));
  } catch (x) {
    h = '<b>' + tbEsc(SN[pl.w][k]) + '</b>';
  }
  showTipAt(b, h);
});
$('tab').addEventListener('pointerout', (e) => {
  if (tbSk(e)) {
    hideTip();
  }
});
// Hover the passive to read it, with that player's current values.
const tabPassiveEntry = (event) => {
  const entry = event.target.closest('.tb-sk span[data-passive]');
  return entry && PL[+entry.dataset.passive] ? entry : null;
};
$('tab').addEventListener('pointerover', (event) => {
  const entry = tabPassiveEntry(event);
  if (!entry) {
    return;
  }
  const player = PL[+entry.dataset.passive];
  showTipAt(entry, withP(player, tipD));
});
$('tab').addEventListener('pointerout', (event) => {
  if (tabPassiveEntry(event)) {
    hideTip();
  }
});
