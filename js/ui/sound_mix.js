// Sound mix panel (dev menu): trims every sound in dB while playing and exports the result in the format
// `yarn sounds:import` reads. The mix itself lives in js/audio/sfx.js.
const SOUND_MIX_FORMAT = 'gladiatorcs-sound-mix';
const SOUND_MIX_VERSION = 1;
let soundMixPanel = null;
let soundMixRows = []; // { key, row, slider, number, revert } per sound

// Creates a DOM element with the given properties and children.
function soundMixNode(tag, properties = {}, children = []) {
  const created = Object.assign(document.createElement(tag), properties);
  created.append(...children);
  return created;
}

// Shows the current trim of a sound in its row and marks it when it differs from the committed one.
function soundMixRefresh({ key, slider, number, revert }) {
  const trim = mixDb(key);
  slider.value = trim;
  number.value = trim.toFixed(1);
  const isEdited = Object.hasOwn(mixEdits, key);
  number.classList.toggle('edited', isEdited);
  revert.disabled = !isEdited;
}

// Readable name of a sound: class and skill for `w<class>_<skill>` ids, the translated text for the rest.
function soundMixLabel(key) {
  const skillId = /^w(\d+)_(\d)$/.exec(key);
  if (!skillId) {
    return tl('sound.' + key);
  }
  const classIndex = Number(skillId[1]);
  const skillIndex = Number(skillId[2]);
  const className = CLASSES[classIndex][0];
  const skillName = ABILITIES[classIndex * 3 + skillIndex][0];
  return className + ' · ' + skillName + ' (' + tl('sound_mix.skill_cast', [skillIndex + 1]) + ')';
}

// Sort place of a sound: class sounds by class, slot (passive, basic, skills 1-3) and rank in SOUND_SLOTS; the
// rest go after every class, ordered by label.
function soundMixPlace(key) {
  const skillId = /^w(\d+)_(\d)$/.exec(key);
  if (skillId) {
    return { classIndex: Number(skillId[1]), slot: Number(skillId[2]) + 2, rank: 0 };
  }
  for (const [classId, sounds] of Object.entries(SOUND_SLOTS)) {
    const rank = sounds.findIndex(([soundId]) => soundId === key);
    if (rank >= 0) {
      return { classIndex: CLASS_IDS.indexOf(classId), slot: sounds[rank][1], rank: rank + 1 };
    }
  }
  return { classIndex: CLASS_IDS.length, slot: 0, rank: 0 };
}

// Row order for the panel: compares two rows by their sort place, then by label.
function soundMixCompare(a, b) {
  const placeA = a.place;
  const placeB = b.place;
  if (placeA.classIndex !== placeB.classIndex) {
    return placeA.classIndex - placeB.classIndex;
  }
  if (placeA.slot !== placeB.slot) {
    return placeA.slot - placeB.slot;
  }
  if (placeA.rank !== placeB.rank) {
    return placeA.rank - placeB.rank;
  }
  return a.label.localeCompare(b.label);
}

// One row: preview button, name, slider, typed value and revert.
function soundMixBuildRow(key) {
  const play = soundMixNode('button', { textContent: '▶', title: tl('sound_mix.play'), onclick: () => mixPreview(key) });
  const slider = soundMixNode('input', { type: 'range', min: MIX_MIN_DB, max: MIX_MAX_DB, step: 0.5 });
  const number = soundMixNode('input', { type: 'text', inputMode: 'decimal' });
  const revert = soundMixNode('button', { textContent: '↺', title: tl('sound_mix.revert'), className: 'bal-revert' });
  const entry = { key, slider, number, revert };
  const apply = (decibels) => {
    if (Number.isFinite(decibels)) {
      setMixDb(key, decibels);
    }
    soundMixRefresh(entry);
  };
  slider.addEventListener('input', () => apply(Number(slider.value)));
  slider.addEventListener('change', () => mixPreview(key));
  number.addEventListener('change', () => apply(Number(number.value.replace(',', '.'))));
  revert.addEventListener('click', () => {
    setMixDb(key, SOUND_MIX[key] ?? 0);
    soundMixRefresh(entry);
  });
  entry.label = soundMixLabel(key);
  entry.place = soundMixPlace(key);
  entry.row = soundMixNode('div', { className: 'bal-row' }, [
    play,
    soundMixNode('span', { textContent: entry.label, title: key }),
    slider,
    number,
    revert,
  ]);
  soundMixRefresh(entry);
  return entry;
}

// Mix of every sound that is not 0 dB, as exported.
function soundMixEffective() {
  const mix = {};
  for (const key of mixKeys()) {
    const trim = mixDb(key);
    if (trim !== 0) {
      mix[key] = trim;
    }
  }
  return mix;
}

// Downloads the current mix as JSON.
function soundMixExport() {
  const exported = {
    format: SOUND_MIX_FORMAT,
    version: SOUND_MIX_VERSION,
    exportedAt: new Date().toISOString(),
    mix: soundMixEffective(),
  };
  const blob = new Blob([JSON.stringify(exported, null, 2) + '\n'], { type: 'application/json' });
  const link = soundMixNode('a', { href: URL.createObjectURL(blob), download: 'sound_mix.json' });
  link.click();
  URL.revokeObjectURL(link.href);
}

// Hides the rows that do not match the filter text.
function soundMixFilter(text) {
  const needle = text.trim().toLowerCase();
  for (const { key, label, row } of soundMixRows) {
    row.hidden = !(key + ' ' + label).toLowerCase().includes(needle);
  }
}

// Builds the panel once.
function soundMixBuild() {
  soundMixPanel = soundMixNode('div', { id: 'snd' });
  for (const type of ['pointerdown', 'wheel', 'touchstart', 'touchmove']) {
    soundMixPanel.addEventListener(type, (event) => event.stopPropagation());
  }
  const button = (text, onClick) => soundMixNode('button', { textContent: text, onclick: onClick });
  const filter = soundMixNode('input', { type: 'text', placeholder: tl('sound_mix.filter') });
  filter.addEventListener('input', () => soundMixFilter(filter.value));
  const bar = soundMixNode('div', { className: 'bal-bar' }, [
    filter,
    button(tl('balance.export'), soundMixExport),
    button(tl('balance.reset'), () => {
      resetMix();
      soundMixRows.forEach(soundMixRefresh);
    }),
  ]);
  soundMixRows = mixKeys()
    .map(soundMixBuildRow)
    .sort(soundMixCompare);
  soundMixPanel.append(
    soundMixNode('h4', {}, [devTabsBar('sounds'), button('✕', soundMixClose)]),
    bar,
    soundMixNode('p', { textContent: tl('sound_mix.hint') }),
    ...soundMixRows.map(({ row }) => row)
  );
  document.body.appendChild(soundMixPanel);
}

const soundMixOpen = () => !!soundMixPanel && soundMixPanel.style.display !== 'none';

// Shows the panel (building it the first time). Returns true: it can always open.
function soundMixShow() {
  if (!soundMixPanel) {
    soundMixBuild();
  }
  soundMixPanel.style.display = 'block';
  return true;
}

function soundMixClose() {
  if (soundMixPanel) {
    soundMixPanel.style.display = 'none';
  }
}

// Dev menu button: closes the panel, or opens it as the active dev tab.
function soundMixToggle() {
  if (soundMixOpen()) {
    soundMixClose();
    return;
  }
  devTabOpen('sounds');
}
