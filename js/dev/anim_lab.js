// Anim lab (dev tool, open the game with ?animlab=1). Loads Mixamo animations (FBX "Without Skin", or GLB), retargets
// them onto the orc bones (js/anim/clip_registry.js ANIM_BONES) and plays them on a male and a female orc of any class.
// "Save to project" writes js/anim/clips/<name>.js and refreshes js/anim/clip_manifest.js (needs `yarn dev`);
// "Download" saves the same file by hand. Clips also register in the open page, so closing the lab lets you play with them.
// Pose mode: pick a joint of the orc (or the gear it carries), turn it with the gizmo and key it at the cursor frame;
// the keys go to js/dev/anim_poses.js (re-applied by every recipe build) and gear mounts to js/anim/gear_mounts.js.
// Clip names: <family>_<m|f>_<action>, see clip_registry.js. Developer-only, so its UI is English only (like perf.js).
const ANIM_LAB_ON = new URLSearchParams(location.search).get('animlab') == '1';
const ANIM_LAB_LIBS = [
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/fflate.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/FBXLoader.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/TransformControls.js',
];
const ANIM_LAB_FPS = 30; // frames per second of the exported clips
const ANIM_LAB_FAMILIES = ['common', 'heavy', 'shield', 'dual', 'bow', 'spear', 'caster'];
const ANIM_LAB_MARKERS = ['hit', 'release', 'impact'];
const ANIM_LAB_LEG = 0.64; // hip-to-ankle length of the orc leg at rest (fig() units), to scale the hip offset
// Mixamo bones read by the retarget (names without the mixamorig prefix).
const ANIM_LAB_SOURCE_BONES = [
  'Hips',
  'Spine2',
  'Head',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightArm',
  'RightForeArm',
  'RightHand',
];
const LAB = {
  renderer: null,
  scene: null,
  camera: null,
  root: null, // overlay element
  sources: [], // loaded animations, see animLabAddSource()
  current: null, // selected source
  previewClip: null, // name of a project clip shown instead of the selected source (&clip=)
  previewAction: null, // action shown with the clips the game picks for the class (action menu, &action=)
  time: 0, // preview time, seconds
  playing: true,
  speed: 1,
  classW: 0, // class shown in the preview
  figures: [], // [male, female]
  classSelect: null, // class menu of the bottom bar
  actionSelect: null, // action menu of the bottom bar
  sourceView: null, // group holding the Mixamo skeleton
  orbit: 0.5, // camera angle around the figures, radians
  distance: 13, // camera distance from the figures
  lastFrame: 0,
  models: {}, // parsed anim_src/ FBX by path, shared by the recipes opened in the lab
  poseMode: false, // Pose mode: the gizmo edits the selected bone or gear mount
  poseBone: 'fL', // selected orc bone, or 'mount:<gear mount id>'
  poseMove: false, // gear mounts: the gizmo moves instead of turning
  gizmo: null, // THREE.TransformControls of Pose mode
  poseFields: null, // number inputs of the selection, refreshed when the cursor or the pose changes
  armLayouts: {}, // orc shoulders and arm scale by gender, for the two-handed grip (animLabArmLayout)
  recipes: [], // ANIM_RECIPES plus their female two-handed variants (animLabRecipeList)
};

if (ANIM_LAB_ON) {
  addEventListener('load', animLabStart);
}

// Opens the lab over the running page (dev menu button); a lab closed before comes back as it was left.
function animLabOpen() {
  if (!LAB.root) {
    animLabStart();
    return;
  }
  if (!LAB.closed) {
    return;
  }
  document.body.appendChild(LAB.root);
  LAB.closed = false;
  LAB.lastFrame = performance.now();
  requestAnimationFrame(animLabFrame);
}

// Loads the three.js loaders, builds the overlay and starts its render loop.
async function animLabStart() {
  for (const url of ANIM_LAB_LIBS) {
    await animLabScript(url);
  }
  await animLabScript('js/dev/anim_recipes.js');
  await animLabScript('js/dev/anim_poses.js');
  LAB.recipes = animLabRecipeList();
  animLabBuildUi();
  animLabBuildScene();
  animLabSetClass(0);
  LAB.lastFrame = performance.now();
  requestAnimationFrame(animLabFrame);
  await animLabLoadUrls();
  if (new URLSearchParams(location.search).has('recipes')) {
    await animLabRunRecipes();
    document.title = 'anim lab recipes done';
  }
}

// Loads the files listed in ?src=url1,url2 (same origin), so a lab session can be reopened with one link. Optional:
// &pick=<part of a clip name> selects it, &clip=<clip name> previews a clip already in the project instead,
// &at=<seconds> pauses there, &orbit=<radians> turns the camera, &dist=<units> moves it, &class=<class id> shows it,
// &action=<action> shows that action with the class's own clips (attack_2, walk...).
async function animLabLoadUrls() {
  const params = new URLSearchParams(location.search);
  const list = params.get('src');
  if (list) {
    const files = [];
    for (const url of list.split(',')) {
      const response = await fetch(url);
      const blob = await response.blob();
      files.push(new File([blob], url.split('/').pop()));
    }
    await animLabLoadFiles(files);
  }
  if (ANIM_CLIPS[params.get('clip')]) {
    LAB.previewClip = params.get('clip');
  }
  const pick = params.get('pick');
  const picked = pick && LAB.sources.find((source) => source.name.includes(pick));
  if (picked) {
    animLabSelect(picked);
  }
  if (params.has('at')) {
    LAB.time = Number(params.get('at'));
    LAB.playing = false;
  }
  if (params.has('orbit')) {
    LAB.orbit = Number(params.get('orbit'));
  }
  if (params.has('dist')) {
    LAB.distance = Number(params.get('dist'));
  }
  if (CLASS_IDS.includes(params.get('class'))) {
    animLabSetClass(CLASS_IDS.indexOf(params.get('class')));
  }
  if (params.has('action')) {
    animLabShowAction(params.get('action'));
  }
  animLabFrame(performance.now());
  if (params.has('report')) {
    animLabWriteReport(['project clips: ' + animClipCount + ', preview: ' + LAB.previewClip]);
    animLabWriteReport(LAB.sources.map(animLabPostureLine));
  }
  document.title = 'anim lab ready';
}

// One report line about a source's posture: torso tilt at the first frame, the median and the extremes (degrees).
function animLabPostureLine(source) {
  const frames = { rot: source.data.rot.map((value) => value / 1000), root: source.data.root };
  const count = frames.root.length / 3;
  const pitches = [];
  for (let frame = 0; frame < count; frame++) {
    pitches.push((animLabFramePitch(frames, frame) * 180) / PI);
  }
  const sorted = [...pitches].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const parts = [pitches[0], median, sorted[0], sorted[sorted.length - 1]].map((value) => value.toFixed(0));
  const duration = (count - 1) / ANIM_LAB_FPS;
  const isLocomotion = /_(walk|run)$/.test(source.name);
  let strideWarning = '';
  if (isLocomotion && source.stride < 0.5) {
    strideWarning = ' (WARNING: stride too short, legs will race)';
  }
  if (isLocomotion && source.walksBackward) {
    strideWarning += ' (WARNING: walks backwards, pick another FBX)';
  }
  return (
    source.name +
    ' | ' +
    duration.toFixed(2) +
    ' s | torso first/median/min/max ' +
    parts.join('/') +
    ' | travel ' +
    source.travel.toFixed(2) +
    ' | stride ' +
    source.stride.toFixed(2) +
    strideWarning +
    ' | markers ' +
    JSON.stringify(source.markers) +
    ' | from ' +
    source.fileName
  );
}

// --- Batch: recipes (js/dev/anim_recipes.js) ---

// ?animlab=1&recipes=1 builds every clip of ANIM_RECIPES (&only=<part of a name> for a subset) and reports them;
// &save=1 also writes them into the project (needs the dev server).
async function animLabRunRecipes() {
  const params = new URLSearchParams(location.search);
  const only = params.get('only');
  const shouldSave = params.has('save');
  const lines = [];
  let saved = 0;
  for (const recipe of LAB.recipes) {
    if (only && !recipe.name.includes(only)) {
      continue;
    }
    try {
      const source = await animLabSourceFromRecipe(recipe, LAB.models);
      LAB.sources.push(source);
      animLabReconvert(source);
      if (source.warning) {
        throw new Error(source.warning);
      }
      if (shouldSave && (await animLabSave(source))) {
        saved++;
      }
      lines.push(animLabPostureLine(source));
    } catch (error) {
      lines.push('ERROR ' + recipe.name + ': ' + (error.message || error));
    }
  }
  lines.push('done: ' + lines.length + ' recipes' + (shouldSave ? ', saved ' + saved : ''));
  animLabWriteReport(lines);
  if (LAB.sources.length) {
    animLabSelect(LAB.sources[0]);
  }
}

// Recipes the lab builds: ANIM_RECIPES plus, for each two-handed cast, hit and death, the same clip baked on the female
// orc (her shoulders and arms differ). Attacks stay male only: female orcs play the male attack clips.
function animLabRecipeList() {
  const list = [];
  for (const recipe of ANIM_RECIPES) {
    list.push(recipe);
    const isLoop = /_(idle|walk|run)$/.test(recipe.name);
    const isAttack = /_attack_\d+$/.test(recipe.name);
    if (recipe.twoHanded && !isLoop && !isAttack && /^[a-z]+_m_/.test(recipe.name)) {
      list.push({ ...recipe, name: recipe.name.replace('_m_', '_f_') });
    }
  }
  return list;
}

// A converted-ready source from a recipe; models caches the parsed files (each source gets its own copy).
async function animLabSourceFromRecipe(recipe, models) {
  const loaded = await animLabLoadModel(recipe.src, models);
  const source = animLabMakeSource(recipe.name, recipe.src, loaded.model.clone(true), loaded.clip, recipe);
  if (recipe.guard) {
    source.guard = await animLabGuardPose(recipe.guard, models);
  }
  return source;
}

// Parses an FBX of anim_src/ once: {model, clip}.
async function animLabLoadModel(path, models) {
  if (!models[path]) {
    const response = await fetch('/anim_src/' + encodeURI(path));
    if (!response.ok) {
      throw new Error('missing anim_src/' + path);
    }
    const model = new THREE.FBXLoader().parse(animLabTrimFbxFooter(await response.arrayBuffer()), '');
    models[path] = { model, clip: model.animations[0] };
  }
  return models[path];
}

// Guard of a recipe ({src, at, mirror, bones, weight}) as {pose, bones, weight}: the converted bones of one frame.
async function animLabGuardPose(guard, models) {
  const loaded = await animLabLoadModel(guard.src, models);
  const options = { mirror: guard.mirror, upright: false, inPlace: false };
  const source = animLabMakeSource('guard', guard.src, loaded.model.clone(true), loaded.clip, options);
  const data = animLabConvert(source);
  const count = data.root.length / 3;
  const frame = Math.min(count - 1, Math.round((guard.at || 0) * ANIM_LAB_FPS));
  const pose = data.rot.slice(frame * ANIM_LAB_QUATS, (frame + 1) * ANIM_LAB_QUATS).map((value) => value / 1000);
  return { pose, bones: guard.bones || ['aL', 'fL', 'wp', 'fR'], weight: guard.weight != null ? guard.weight : 1 };
}

// Writes report lines into a <pre id="anim-lab-report"> that headless runs read with --dump-dom.
function animLabWriteReport(lines) {
  let report = document.getElementById('anim-lab-report');
  if (!report) {
    report = animLabEl('pre', 'display:none');
    report.id = 'anim-lab-report';
    document.body.appendChild(report);
  }
  report.textContent += lines.join('\n') + '\n';
}

// Adds a <script> tag and resolves once it has run.
function animLabScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = () => reject(new Error('could not load ' + url));
    document.head.appendChild(script);
  });
}

// --- UI ---

// Creates an element with inline style, text and children.
function animLabEl(tag, style, text, children) {
  const element = document.createElement(tag);
  if (style) {
    element.style.cssText = style;
  }
  if (text != null) {
    element.textContent = text;
  }
  for (const child of children || []) {
    element.appendChild(child);
  }
  return element;
}

// A button that runs onClick.
function animLabButton(label, onClick) {
  const button = animLabEl(
    'button',
    'margin:2px;padding:4px 8px;background:#333;color:#eee;border:1px solid #555;border-radius:3px;cursor:pointer;' +
      'font:12px sans-serif;width:auto;height:auto;min-width:0;min-height:0',
    label
  );
  button.onclick = onClick;
  return button;
}

// Builds the overlay: side panel (files, clip settings, export) and the bottom bar (timeline, class).
function animLabBuildUi() {
  const root = animLabEl(
    'div',
    'position:fixed;inset:0;z-index:100000;background:#15151a;color:#ddd;font:13px sans-serif;display:flex'
  );
  const panel = animLabEl(
    'div',
    'width:340px;padding:10px;overflow:auto;background:#1d1d24;border-right:1px solid #333;box-sizing:border-box'
  );
  const view = animLabEl('div', 'flex:1;position:relative');
  root.append(panel, view);
  document.body.appendChild(root);
  LAB.root = root;
  LAB.view = view;

  panel.appendChild(animLabEl('h3', 'margin:0 0 6px', 'Anim lab'));
  panel.appendChild(
    animLabEl(
      'div',
      'color:#999;margin-bottom:8px',
      'Mixamo: FBX Binary, Without Skin, 30 fps, In Place for walk/run/dash. Name files <family>_<m|f>_<action>.fbx'
    )
  );
  const fileInput = animLabEl('input');
  fileInput.type = 'file';
  fileInput.multiple = true;
  fileInput.accept = '.fbx,.glb,.gltf';
  fileInput.onchange = () => animLabLoadFiles([...fileInput.files]);
  panel.appendChild(fileInput);
  const recipeSelect = animLabEl('select', 'display:block;width:100%;margin-top:6px');
  recipeSelect.appendChild(animLabEl('option', null, '- open a recipe clip (to pose it) -'));
  recipeSelect.firstChild.value = '';
  for (const recipe of LAB.recipes) {
    const option = animLabEl('option', null, recipe.name);
    option.value = recipe.name;
    recipeSelect.appendChild(option);
  }
  recipeSelect.onchange = () => {
    animLabOpenRecipe(recipeSelect.value);
    recipeSelect.value = '';
  };
  panel.appendChild(recipeSelect);
  LAB.list = animLabEl('div', 'margin:8px 0');
  panel.appendChild(LAB.list);
  LAB.settings = animLabEl('div', 'border-top:1px solid #333;padding-top:8px');
  panel.appendChild(LAB.settings);
  LAB.status = animLabEl('div', 'color:#8c8;margin-top:8px;white-space:pre-wrap');
  panel.appendChild(LAB.status);

  const bar = animLabEl(
    'div',
    'position:absolute;left:0;right:0;bottom:0;padding:8px;background:#0008;display:flex;gap:8px;align-items:center'
  );
  LAB.playButton = animLabButton('Pause', () => animLabSetPlaying(!LAB.playing));
  const timeline = animLabEl('div', 'flex:1;position:relative');
  LAB.keyMarks = animLabEl('div', 'position:absolute;left:8px;right:8px;top:-10px;height:8px;pointer-events:none');
  LAB.slider = animLabEl('input', 'width:100%');
  LAB.slider.type = 'range';
  LAB.slider.min = 0;
  LAB.slider.max = 1000;
  LAB.slider.oninput = () => {
    const clip = animLabCurrentClip();
    LAB.time = clip ? (LAB.slider.value / 1000) * clip.dur : 0;
    if (LAB.poseMode) {
      animLabSnapTime();
      animLabRenderPoseFields();
    }
  };
  timeline.append(LAB.keyMarks, LAB.slider);
  LAB.timeLabel = animLabEl('span', 'width:90px', '0.00 s');
  const speedSelect = animLabEl('select');
  for (const speed of [0.1, 0.25, 0.5, 1, 1.5, 2]) {
    const option = animLabEl('option', null, speed + 'x');
    option.value = speed;
    option.selected = speed == 1;
    speedSelect.appendChild(option);
  }
  speedSelect.onchange = () => {
    LAB.speed = Number(speedSelect.value);
  };
  const classSelect = animLabEl('select');
  CLASS_IDS.forEach((id, w) => {
    const option = animLabEl('option', null, id + ' (' + (classApi(w).animSet || 'common') + ')');
    option.value = w;
    classSelect.appendChild(option);
  });
  classSelect.onchange = () => animLabSetClass(Number(classSelect.value));
  LAB.classSelect = classSelect;
  LAB.actionSelect = animLabEl('select');
  LAB.actionSelect.onchange = () => animLabShowAction(LAB.actionSelect.value);
  const closeButton = animLabButton('Close (play with these clips)', () => {
    root.remove();
    LAB.closed = true;
  });
  bar.append(LAB.playButton, timeline, LAB.timeLabel, speedSelect, classSelect, LAB.actionSelect, closeButton);
  view.appendChild(bar);
}

// Starts or pauses the preview (in Pose mode a pause lands on a whole frame, where keys go).
function animLabSetPlaying(isPlaying) {
  LAB.playing = isPlaying;
  LAB.playButton.textContent = isPlaying ? 'Pause' : 'Play';
  if (!isPlaying && LAB.poseMode) {
    animLabSnapTime();
    animLabRenderPoseFields();
  }
}

// Opens a clip of ANIM_RECIPES in the lab (building it from anim_src/ the first time) and shows it on its class.
async function animLabOpenRecipe(name) {
  if (!name) {
    return;
  }
  let source = LAB.sources.find((loaded) => loaded.name == name);
  if (!source) {
    const recipe = LAB.recipes.find((candidate) => candidate.name == name);
    LAB.status.textContent = 'Building ' + name + ' from anim_src/' + recipe.src + '...';
    try {
      source = await animLabSourceFromRecipe(recipe, LAB.models);
    } catch (error) {
      LAB.status.textContent = name + ': ' + (error.message || error);
      return;
    }
    LAB.sources.push(source);
    animLabReconvert(source);
    LAB.status.textContent = '';
  }
  const prefix = name.split('_')[0];
  if (CLASS_IDS.includes(prefix)) {
    animLabSetClass(CLASS_IDS.indexOf(prefix));
  }
  animLabSelect(source);
}

// Redraws the list of loaded animations.
function animLabRenderList() {
  LAB.list.textContent = '';
  for (const source of LAB.sources) {
    const isCurrent = source === LAB.current;
    const row = animLabEl(
      'div',
      'padding:3px 6px;cursor:pointer;border-radius:3px;' + (isCurrent ? 'background:#3a3a55' : ''),
      source.name + (source.warning ? '  (!)' : '')
    );
    row.onclick = () => animLabSelect(source);
    LAB.list.appendChild(row);
  }
}

// Draws the settings of the selected animation: name, loop, mirror, stride, markers and export buttons.
function animLabRenderSettings() {
  const box = LAB.settings;
  box.textContent = '';
  const source = LAB.current;
  if (!source) {
    return;
  }
  const field = (label, input) => animLabEl('label', 'display:block;margin:4px 0', label + ' ', [input]);
  const nameInput = animLabEl('input', 'width:200px');
  nameInput.value = source.name;
  nameInput.onchange = () => {
    source.name = animLabCleanName(nameInput.value);
    animLabReconvert(source);
  };
  box.appendChild(field('Name', nameInput));
  const loopInput = animLabEl('input');
  loopInput.type = 'checkbox';
  loopInput.checked = source.loop;
  loopInput.onchange = () => {
    source.loop = loopInput.checked;
    animLabReconvert(source);
  };
  box.appendChild(field('Loop', loopInput));
  const mirrorInput = animLabEl('input');
  mirrorInput.type = 'checkbox';
  mirrorInput.checked = source.mirror;
  mirrorInput.onchange = () => {
    source.mirror = mirrorInput.checked;
    animLabReconvert(source);
  };
  box.appendChild(field('Mirror (Mixamo right hand -> orc weapon hand)', mirrorInput));
  const twoHandedInput = animLabEl('input');
  twoHandedInput.type = 'checkbox';
  twoHandedInput.checked = source.twoHanded;
  twoHandedInput.onchange = () => {
    source.twoHanded = twoHandedInput.checked;
    animLabReconvert(source);
  };
  box.appendChild(field('Two-handed grip (both fists on the weapon)', twoHandedInput));
  const strideInput = animLabEl('input', 'width:70px');
  strideInput.type = 'number';
  strideInput.step = 0.05;
  strideInput.value = source.stride.toFixed(2);
  strideInput.onchange = () => {
    source.stride = Number(strideInput.value) || 0;
    animLabReconvert(source);
  };
  box.appendChild(field('Stride per loop (0 = not locomotion)', strideInput));
  for (const marker of ANIM_LAB_MARKERS) {
    const value = source.markers[marker];
    const label = marker + ': ' + (value == null ? '-' : value.toFixed(2) + ' s') + ' ';
    const setButton = animLabButton('set at cursor', () => {
      source.markers[marker] = Math.round(LAB.time * 100) / 100;
      animLabReconvert(source);
    });
    const clearButton = animLabButton('clear', () => {
      delete source.markers[marker];
      animLabReconvert(source);
    });
    box.appendChild(animLabEl('div', 'margin:2px 0', label, [setButton, clearButton]));
  }
  if (source.warning) {
    box.appendChild(animLabEl('div', 'color:#e96;margin:6px 0', source.warning));
  }
  box.appendChild(animLabButton('Save to project', () => animLabSave(source)));
  box.appendChild(animLabButton('Download .js', () => animLabDownload(source)));
  box.appendChild(animLabButton('Save all', () => animLabSaveAll()));
  animLabRenderPoseSection(box);
}

// File-name friendly clip name: lowercase a-z, 0-9 and single underscores.
function animLabCleanName(text) {
  return text
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// Warning for names that the clip lookup will not find, or '' when the name is fine.
function animLabNameWarning(name) {
  const match = /^([a-z]+)_(m|f)_([a-z0-9_]+)$/.exec(name);
  if (!match) {
    return 'Name must be <family or class id>_<m|f>_<action>.';
  }
  const isKnownPrefix = ANIM_LAB_FAMILIES.includes(match[1]) || CLASS_IDS.includes(match[1]);
  if (!isKnownPrefix) {
    return 'Unknown family or class "' + match[1] + '" (' + ANIM_LAB_FAMILIES.join(', ') + ', or a class id).';
  }
  return '';
}

// --- Scene ---

// Renderer, camera, lights and floor of the preview.
function animLabBuildScene() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  LAB.view.prepend(renderer.domElement);
  LAB.renderer = renderer;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x24242c);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404050, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 0.9);
  sun.position.set(3, 6, 5);
  scene.add(sun);
  const grid = new THREE.GridHelper(14, 14, 0x555566, 0x33333d);
  scene.add(grid);
  LAB.scene = scene;
  LAB.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  animLabBuildGizmo(renderer.domElement);
  let dragX = null;
  let pressX = 0;
  let pressY = 0;
  renderer.domElement.onpointerdown = (event) => {
    dragX = event.clientX;
    pressX = event.clientX;
    pressY = event.clientY;
  };
  addEventListener('pointerup', () => {
    dragX = null;
  });
  // A click (no drag) in Pose mode picks the joint under the pointer, unless it lands on the gizmo.
  renderer.domElement.addEventListener('pointerup', (event) => {
    const isClick = Math.hypot(event.clientX - pressX, event.clientY - pressY) < 5;
    const isOnGizmo = LAB.gizmo.axis != null || LAB.gizmo.dragging;
    if (LAB.poseMode && isClick && !isOnGizmo) {
      animLabPickBone(event);
    }
  });
  renderer.domElement.onwheel = (event) => {
    LAB.distance = Math.min(30, Math.max(4, LAB.distance * (event.deltaY > 0 ? 1.1 : 0.9)));
  };
  renderer.domElement.onpointermove = (event) => {
    if (dragX != null && !LAB.gizmo.dragging) {
      LAB.orbit -= (event.clientX - dragX) * 0.01;
      dragX = event.clientX;
    }
  };
}

// Shows a male and a female orc of class w.
function animLabSetClass(w) {
  for (const figure of LAB.figures) {
    LAB.scene.remove(figure);
  }
  LAB.classW = w;
  LAB.figures = [false, true].map((fem, index) => {
    const figure = orcFigure(w, fem, PCLOTH[index]);
    figure.position.x = index == 0 ? -1.3 : 1.3;
    LAB.scene.add(figure);
    return figure;
  });
  if (LAB.classSelect) {
    LAB.classSelect.value = w;
    animLabRenderActions();
  }
  if (LAB.gizmo) {
    animLabAttachGizmo();
  }
}

// Actions the game can play with a clip, besides the attack combo (see js/anim/clip_registry.js).
const ANIM_LAB_ACTIONS = ['idle', 'walk', 'dash', 'hit', 'death', 'get_up', 'victory', 'taunt', 'cast_raise', 'cast_shout'];

// Clip the game picks for a figure and action ('attack_<n>' is the nth hit of its combo): {clip, femStyle} or null.
function animLabResolve(figure, action) {
  const state = animState(figure);
  const attack = /^attack_(\d+)$/.exec(action);
  if (attack) {
    const combo = animVariantsFor(state.family, state.fem, 'attack', state.classId);
    return combo[Number(attack[1]) - 1] || null;
  }
  return animClipFor(state.family, state.fem, action, state.classId);
}

// Fills the action menu with what the shown class has a clip for, labelled with the clip each orc uses.
function animLabRenderActions() {
  const [male, female] = LAB.figures;
  const combo = animVariantsFor(animState(male).family, false, 'attack', animState(male).classId);
  const actions = ANIM_LAB_ACTIONS.concat(combo.map((found, index) => 'attack_' + (index + 1)));
  LAB.actionSelect.textContent = '';
  LAB.actionSelect.appendChild(animLabEl('option', null, '- loaded FBX -'));
  LAB.actionSelect.firstChild.value = '';
  for (const action of actions) {
    const maleClip = animLabResolve(male, action);
    if (!maleClip) {
      continue;
    }
    const femaleClip = animLabResolve(female, action);
    let label = action + ' - ' + maleClip.clip.name;
    if (femaleClip && femaleClip.clip !== maleClip.clip) {
      label += ' / ' + femaleClip.clip.name;
    }
    const option = animLabEl('option', null, label);
    option.value = action;
    LAB.actionSelect.appendChild(option);
  }
  const keepsAction = [...LAB.actionSelect.options].some((option) => option.value && option.value == LAB.previewAction);
  if (!keepsAction) {
    LAB.previewAction = null;
  }
  LAB.actionSelect.value = LAB.previewAction || '';
}

// Shows an action with the class's own clips (empty or unknown action: back to the loaded FBX).
function animLabShowAction(action) {
  const isKnown = !!action && !!animLabResolve(LAB.figures[0], action);
  if (isKnown && LAB.poseMode) {
    animLabSetPoseMode(false); // poses are keyed on the selected clip, not on the class's clips
  }
  LAB.previewAction = isKnown ? action : null;
  LAB.previewClip = null;
  LAB.time = 0;
  LAB.actionSelect.value = LAB.previewAction || '';
}

// One frame: advance time, pose the orcs with the selected clip, pose the source skeleton, render.
function animLabFrame(now) {
  if (LAB.closed) {
    return;
  }
  requestAnimationFrame(animLabFrame);
  const dt = Math.min(0.1, (now - LAB.lastFrame) / 1000);
  LAB.lastFrame = now;
  const clip = animLabCurrentClip();
  if (clip && LAB.playing) {
    LAB.time += dt * LAB.speed;
    if (clip.loop) {
      LAB.time %= clip.dur;
    } else if (LAB.time > clip.dur + 0.6) {
      LAB.time = 0; // one-shots hold their last frame a moment, then replay
    }
  }
  if (clip) {
    animLabPoseFigures(clip, Math.min(LAB.time, clip.dur));
    LAB.slider.value = Math.round((Math.min(LAB.time, clip.dur) / clip.dur) * 1000);
    LAB.timeLabel.textContent = Math.min(LAB.time, clip.dur).toFixed(2) + ' / ' + clip.dur.toFixed(2) + ' s';
  }
  if (LAB.current) {
    LAB.current.mixer.setTime(Math.min(LAB.time, LAB.current.clip.duration));
  }
  const width = LAB.view.clientWidth;
  const height = LAB.view.clientHeight;
  LAB.renderer.setSize(width, height, false);
  // The game's CSS fixes every canvas to the window and hides it on the menu: the lab canvas opts out.
  LAB.renderer.domElement.style.cssText =
    'position:absolute;left:0;top:0;width:100%;height:100%;display:block;visibility:visible!important';
  LAB.camera.aspect = width / height;
  LAB.camera.updateProjectionMatrix();
  LAB.camera.position.set(1.2 + Math.sin(LAB.orbit) * LAB.distance, 3.5, Math.cos(LAB.orbit) * LAB.distance);
  LAB.camera.lookAt(1.2, 1.2, 0);
  LAB.renderer.render(LAB.scene, LAB.camera);
}

// The runtime clip of the selected animation (or of the male orc's action, or the project clip of &clip=), or null.
function animLabCurrentClip() {
  if (LAB.previewAction) {
    const found = animLabResolve(LAB.figures[0], LAB.previewAction);
    return found ? found.clip : null;
  }
  if (LAB.previewClip) {
    return ANIM_CLIPS[LAB.previewClip];
  }
  return LAB.current ? ANIM_CLIPS[LAB.current.name] || null : null;
}

// Poses both orcs at the given clip time with the game's own sampler and writer. With an action shown, each orc
// plays the clip the game picks for it. A male clip on the female orc gets the female gait (only on loops, like the
// game); the spear and the guitar then take the arms, as in animOrc() (death clips: as in animDeathPose()).
function animLabPoseFigures(clip, time) {
  for (const figure of LAB.figures) {
    const u = figure.userData;
    const state = animState(figure);
    let figureClip = clip;
    let femStyle = state.fem && /^[a-z]+_m_/.test(clip.name);
    if (LAB.previewAction) {
      const found = animLabResolve(figure, LAB.previewAction);
      if (!found) {
        continue;
      }
      figureClip = found.clip;
      femStyle = found.femStyle;
    }
    let figureTime = Math.min(time, figureClip.dur);
    if (figureClip.loop) {
      figureTime = time % figureClip.dur;
    }
    animSample(figureClip, figureTime, state.pose);
    if (femStyle && figureClip.loop) {
      animFemaleGait(state.pose, figureTime / figureClip.dur, state.twoHanded);
    }
    animWritePose(u, state, state.pose);
    const isWalking = LAB.previewAction == 'walk';
    // A downed orc keeps the clip's torso, as in animDeathPose(): no spear pose, the guitar only stays hugged.
    const isDeath = /_death$/.test(figureClip.name);
    if (u.lance && !isDeath) {
      spearPose(u, isWalking, 0, {});
    }
    if (u.guitar && isDeath) {
      guitarHoldWhileDown(u);
    } else if (u.guitar) {
      guitarPose(u, isWalking, 0, {});
    }
  }
}

// --- Loading and retargeting ---

// Reads FBX / GLB files; each animation inside becomes a source.
async function animLabLoadFiles(files) {
  for (const file of files) {
    try {
      const buffer = await file.arrayBuffer();
      const baseName = animLabCleanName(file.name);
      if (/\.fbx$/i.test(file.name)) {
        const model = new THREE.FBXLoader().parse(animLabTrimFbxFooter(buffer), '');
        animLabAddSource(baseName, file.name, model, model.animations[0]);
      } else {
        const gltf = await new Promise((resolve, reject) => new THREE.GLTFLoader().parse(buffer, '', resolve, reject));
        for (const clip of gltf.animations) {
          const name = gltf.animations.length > 1 ? baseName + '_' + animLabCleanName(clip.name) : baseName;
          animLabAddSource(name, file.name, gltf.scene, clip);
        }
      }
    } catch (error) {
      LAB.status.textContent = file.name + ': ' + (error.message || error);
    }
  }
  animLabRenderList();
}

// A binary FBX cut right after the null record that ends its nodes, plus 160 zero bytes. The r128 FBXLoader finds
// the end of the nodes by guessing the footer size, and some Mixamo footers are longer than its guess ("Unknown
// property type"); with this padding its guess lands exactly after the null record. Other files are returned as is.
function animLabTrimFbxFooter(buffer) {
  const header = new TextDecoder().decode(new Uint8Array(buffer, 0, 18));
  if (header != 'Kaydara FBX Binary') {
    return buffer;
  }
  const view = new DataView(buffer);
  const isWide = view.getUint32(23, true) >= 7500; // 64-bit node offsets
  let offset = 27;
  while (offset < buffer.byteLength) {
    const nodeEnd = isWide ? Number(view.getBigUint64(offset, true)) : view.getUint32(offset, true);
    if (nodeEnd == 0) {
      const afterNull = offset + (isWide ? 25 : 13);
      let size = afterNull + 160;
      if (size % 16 == 0) {
        size++; // the loader rounds sizes that are multiples of 16, which would stop it one node early
      }
      const trimmed = new Uint8Array(size);
      trimmed.set(new Uint8Array(buffer, 0, Math.min(afterNull, buffer.byteLength)));
      return trimmed.buffer;
    }
    offset = nodeEnd;
  }
  return buffer;
}

// Registers one loaded animation: finds its bones, reads the rest pose, guesses loop / markers and converts it.
function animLabAddSource(name, fileName, model, clip) {
  // A model shared by several GLB clips gets its own copy, so each mixer keeps its rest pose.
  const isShared = LAB.sources.some((source) => source.model === model);
  const source = animLabMakeSource(name, fileName, isShared ? model.clone(true) : model, clip, {});
  LAB.sources.push(source);
  animLabReconvert(source);
  if (!LAB.current) {
    animLabSelect(source);
  }
}

// A source (not yet converted) for an animation of a model the source owns. options: the recipe fields (see
// js/dev/anim_recipes.js), applied before loop, stride and markers are guessed.
function animLabMakeSource(name, fileName, model, clip, options) {
  if (!clip) {
    throw new Error('no animation in the file');
  }
  const bones = animLabFindBones(model);
  const missing = ANIM_LAB_SOURCE_BONES.filter((boneName) => !bones[boneName]);
  if (missing.length) {
    throw new Error('missing Mixamo bones: ' + missing.join(', '));
  }
  const rest = animLabReadBones(model, bones);
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(clip).play();
  const action = /^[a-z]+_[mf]_(.+)$/.exec(name);
  const actionName = action ? action[1] : name;
  const isLocomotion = /^(walk|run)/.test(actionName);
  const source = {
    name,
    fileName,
    model,
    bones,
    rest,
    clip,
    mixer,
    loop: options.loop != null ? options.loop : /^(idle|walk|run)/.test(actionName),
    mirror: options.mirror != null ? options.mirror : true,
    stride: 0,
    markers: {},
    warning: '',
    trim: options.trim || null, // [start, end] seconds of the Mixamo clip (end null = to the end)
    speed: options.speed || 1, // playback speed baked into the clip
    upright: options.upright != null ? options.upright : 0, // target torso tilt in degrees, or false to keep the clip's
    inPlace: options.inPlace != null ? options.inPlace : true, // removes the forward / sideways travel of the hips
    // Max degrees the torso may face away from the walk direction (Mixamo combat stances turn it 30-60°), or false.
    facing: options.facing != null ? options.facing : animLabDefaultFacing(actionName),
    offsets: options.offsets || [], // extra bone rotations, see animLabApplyOffsets()
    twoHanded: !!options.twoHanded, // both hands on the weapon, see animLabTwoHandedGrip()
    poseKeys: JSON.parse(JSON.stringify(ANIM_POSES[name] || {})), // hand-made keys per bone, see animLabApplyPoseKeys()
    unposed: null, // the converted frames before the hand-made keys (set by animLabConvert)
    guard: null, // {pose, bones, weight}: upper body held from another clip, see animLabApplyGuard()
  };
  const frames = animLabSampleFrames(source);
  const hipsStart = frames[0].Hips.position;
  const hipsEnd = frames[frames.length - 1].Hips.position;
  const travel = Math.hypot(hipsEnd.x - hipsStart.x, hipsEnd.z - hipsStart.z);
  source.travel = travel * (ANIM_LAB_LEG / animLabLegLength(rest)); // figure units the Mixamo hips move, start to end
  if (options.stride != null) {
    source.stride = options.stride;
  } else if (isLocomotion) {
    source.stride = animLabGuessStride(source, frames);
  }
  animLabGuessMarkers(source, frames, actionName);
  const strikeWindow = animLabStrikeWindow(actionName, options);
  const strike = source.markers.hit != null ? source.markers.hit : source.markers.release;
  if (strikeWindow && strike != null && !source.trim) {
    source.trim = [Math.max(0, strike - strikeWindow[0]), strike + strikeWindow[1]];
  }
  for (const [marker, seconds] of Object.entries(source.markers)) {
    source.markers[marker] = animLabFinalTime(source, seconds);
  }
  Object.assign(source.markers, options.markers || {});
  return source;
}

// Default torso facing limit: locomotion faces forward (10°), actions keep their stance (false).
function animLabDefaultFacing(actionName) {
  if (/^(idle|walk|run)/.test(actionName)) {
    return 10;
  }
  return false;
}

// Seconds kept [before, after] the strike of an attack or cast, or null to keep the whole clip. The game squeezes
// everything before the strike into a fraction of a second, so a long wind-up would look sped up. options.window
// overrides it (false keeps the whole clip).
function animLabStrikeWindow(actionName, options) {
  if (options.window != null) {
    return options.window || null;
  }
  if (/^attack/.test(actionName)) {
    return [0.45, 0.7];
  }
  if (/^cast/.test(actionName)) {
    return [0.4, 0.7];
  }
  return null;
}

// Time in the exported clip of a time in the Mixamo clip, after trim and speed.
function animLabFinalTime(source, seconds) {
  const start = source.trim ? source.trim[0] : 0;
  const result = Math.max(0, seconds - start) / source.speed;
  return Math.round(result * 100) / 100;
}

// Mixamo bones of a model by their name without the mixamorig prefix (FBX "mixamorig:Hips", GLB "mixamorigHips").
function animLabFindBones(model) {
  const bones = {};
  model.traverse((object) => {
    const name = object.name.replace(/^mixamorig\d*[:_]?/, '');
    if (ANIM_LAB_SOURCE_BONES.includes(name) && !bones[name]) {
      bones[name] = object;
    }
  });
  if (!bones.Spine2) {
    model.traverse((object) => {
      if (/Spine1$/.test(object.name) && !bones.Spine2) {
        bones.Spine2 = object;
      }
    });
  }
  return bones;
}

// World (model space) position and rotation of every source bone, in the pose the model has now.
function animLabReadBones(model, bones) {
  model.updateMatrixWorld(true);
  const toModel = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const result = {};
  for (const name of ANIM_LAB_SOURCE_BONES) {
    const matrix = new THREE.Matrix4().multiplyMatrices(toModel, bones[name].matrixWorld);
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    matrix.decompose(position, rotation, new THREE.Vector3());
    result[name] = { position, rotation };
  }
  return result;
}

// Bone positions and rotations of every exported frame.
function animLabSampleFrames(source) {
  const duration = source.clip.duration;
  const count = Math.max(2, Math.round(duration * ANIM_LAB_FPS) + 1);
  const frames = [];
  for (let frame = 0; frame < count; frame++) {
    source.mixer.setTime(Math.min(duration, frame / ANIM_LAB_FPS));
    frames.push(animLabReadBones(source.model, source.bones));
  }
  return frames;
}

// Mixamo hip-to-ankle length at rest, to scale hip movement to the orc.
function animLabLegLength(rest) {
  const thigh = rest.LeftUpLeg.position.distanceTo(rest.LeftLeg.position);
  const shin = rest.LeftLeg.position.distanceTo(rest.LeftFoot.position);
  return thigh + shin || 1;
}

// Figure units walked per loop of an in-place walk/run: mean backward speed of the planted (lower) foot relative to the
// hips, times the clip length. Also flags clips that walk backwards (the planted foot slides forward instead).
function animLabGuessStride(source, frames) {
  let distance = 0;
  let netBack = 0; // backward minus forward slide of the planted foot (Mixamo characters face +z)
  for (let frame = 1; frame < frames.length; frame++) {
    const before = frames[frame - 1];
    const now = frames[frame];
    // The planted foot slides back under the hips; measured on the floor plane, so clips that walk along another
    // axis (or diagonally, in a combat stance) still get their stride.
    const side = now.LeftFoot.position.y < now.RightFoot.position.y ? 'LeftFoot' : 'RightFoot';
    const moveX = now[side].position.x - now.Hips.position.x - (before[side].position.x - before.Hips.position.x);
    const moveZ = now[side].position.z - now.Hips.position.z - (before[side].position.z - before.Hips.position.z);
    distance += Math.hypot(moveX, moveZ);
    netBack -= moveZ;
  }
  source.walksBackward = netBack < 0;
  const scale = ANIM_LAB_LEG / animLabLegLength(source.rest);
  return Math.round(distance * scale * 100) / 100;
}

// First guesses of the markers: attacks hit when the weapon hand moves fastest, casts release the same way, deaths
// land when the hips have done 85% of their drop.
function animLabGuessMarkers(source, frames, actionName) {
  const isAttack = /^attack/.test(actionName);
  const isCast = /^cast/.test(actionName);
  if (isAttack || isCast) {
    const hand = source.mirror ? 'RightHand' : 'LeftHand';
    let bestFrame = 0;
    let bestSpeed = -1;
    const from = Math.floor(frames.length * 0.15);
    const to = Math.ceil(frames.length * 0.85);
    for (let frame = Math.max(1, from); frame < to; frame++) {
      const speed = frames[frame][hand].position.distanceTo(frames[frame - 1][hand].position);
      if (speed > bestSpeed) {
        bestSpeed = speed;
        bestFrame = frame;
      }
    }
    source.markers[isAttack ? 'hit' : 'release'] = Math.round((bestFrame / ANIM_LAB_FPS) * 100) / 100;
  }
  if (/^death/.test(actionName)) {
    const startY = frames[0].Hips.position.y;
    const endY = frames[frames.length - 1].Hips.position.y;
    const landFrame = frames.findIndex((bones) => startY - bones.Hips.position.y >= (startY - endY) * 0.85);
    source.markers.impact = Math.round((Math.max(0, landFrame) / ANIM_LAB_FPS) * 100) / 100;
  }
}

// Rest direction (unit) of a limb bone toward its child joint, in model space.
function animLabRestDirection(rest, from, to) {
  return rest[to].position.clone().sub(rest[from].position).normalize();
}

// Mirrors a model-space rotation across the x = 0 plane (left and right swap).
function animLabMirror(q) {
  return new THREE.Quaternion(q.x, -q.y, -q.z, q.w);
}

// Converts a source into the runtime clip format and registers it (defAnimClip), so the preview uses the game's code.
function animLabReconvert(source) {
  source.warning = animLabNameWarning(source.name);
  source.data = animLabConvert(source);
  defAnimClip(source.name, source.data);
  animLabRenderList();
  if (source === LAB.current) {
    animLabRenderSettings();
  }
}

// Retarget. For every frame, each Mixamo bone's change from its rest rotation (model space) is applied to the orc bone,
// after a fixed correction that turns the orc's rest direction (limbs hanging down) into the Mixamo rest direction
// (T-pose). The result is made local to the orc hierarchy: g > legs (thigh > shin), g > torso > head / arms (> forearm).
function animLabConvert(source) {
  const frames = animLabSampleFrames(source);
  const rest = source.rest;
  const down = new THREE.Vector3(0, -1, 0);
  const sides = source.mirror
    ? { lL: 'Left', lR: 'Right', aL: 'Left', wp: 'Right' }
    : { lL: 'Right', lR: 'Left', aL: 'Right', wp: 'Left' };
  // Orc bone: [Mixamo bone, Mixamo child joint for the rest direction (null = upright bone, no correction)].
  const mapping = {
    up: ['Spine2', null],
    hd: ['Head', null],
    lL: [sides.lL + 'UpLeg', sides.lL + 'Leg'],
    sL: [sides.lL + 'Leg', sides.lL + 'Foot'],
    lR: [sides.lR + 'UpLeg', sides.lR + 'Leg'],
    sR: [sides.lR + 'Leg', sides.lR + 'Foot'],
    aL: [sides.aL + 'Arm', sides.aL + 'ForeArm'],
    fL: [sides.aL + 'ForeArm', sides.aL + 'Hand'],
    wp: [sides.wp + 'Arm', sides.wp + 'ForeArm'],
    fR: [sides.wp + 'ForeArm', sides.wp + 'Hand'],
  };
  const corrections = {};
  for (const [orcBone, [bone, child]] of Object.entries(mapping)) {
    corrections[orcBone] = child
      ? new THREE.Quaternion().setFromUnitVectors(down, animLabRestDirection(rest, bone, child))
      : new THREE.Quaternion();
  }
  const parents = { up: null, hd: 'up', lL: null, sL: 'lL', lR: null, sR: 'lR', aL: 'up', fL: 'aL', wp: 'up', fR: 'wp' };
  const hipScale = ANIM_LAB_LEG / animLabLegLength(rest);
  const rot = [];
  const root = [];
  for (const bonesNow of frames) {
    const world = {};
    for (const [orcBone, [bone]] of Object.entries(mapping)) {
      const change = bonesNow[bone].rotation.clone().multiply(rest[bone].rotation.clone().invert());
      const orcWorld = change.multiply(corrections[orcBone]);
      world[orcBone] = source.mirror ? animLabMirror(orcWorld) : orcWorld;
    }
    for (const orcBone of ANIM_BONES) {
      const parent = parents[orcBone];
      const local = parent ? world[parent].clone().invert().multiply(world[orcBone]) : world[orcBone].clone();
      rot.push(local.x, local.y, local.z, local.w);
    }
    const hipOffset = bonesNow.Hips.position.clone().sub(rest.Hips.position).multiplyScalar(hipScale);
    if (source.mirror) {
      hipOffset.x = -hipOffset.x;
    }
    root.push(hipOffset.x, hipOffset.y, hipOffset.z);
  }
  if (source.twoHanded) {
    animLabTwoHandedGrip(source, frames, rot);
  }
  const shaped = animLabPostProcess(source, { rot, root });
  source.unposed = { rot: shaped.rot.slice(), root: shaped.root };
  animLabApplyPoseKeys(shaped, source.poseKeys, source.loop);
  const markers = {};
  for (const [marker, seconds] of Object.entries(source.markers)) {
    markers[marker] = seconds;
  }
  return {
    fps: ANIM_LAB_FPS,
    loop: source.loop,
    stride: source.stride,
    markers,
    rot: shaped.rot.map((value) => Math.round(value * 1000)),
    root: shaped.root.map((value) => Math.round(value * 1000)),
  };
}

// --- Two-handed grip (recipe twoHanded): both fists on the weapon, the weapon along the Mixamo blade ---
// Rotations alone can't keep the hands together: orcs have wider shoulders and longer arms than the Mixamo body.
// So each frame takes where the Mixamo hands are (relative to the chest, scaled to the orc arm) and solves the orc
// arms with inverse kinematics, all in torso space (the parent space of the arms).

const ANIM_LAB_GRIP_GAP = 0.2; // weapon units from the weapon fist to the other fist along the shaft
const ANIM_LAB_GRIP_FULL = 0.25; // Mixamo hand gap (leg lengths) up to which both hands hold the weapon
const ANIM_LAB_GRIP_NONE = 0.4; // Mixamo hand gap from which the off hand lets go (casts, power-ups)
const ANIM_LAB_FIST = new THREE.Vector3(0, -0.29, 0); // fist centre in forearm space (the weapon grip, WY - ELBOW.y)
const ANIM_LAB_NO_TURN = new THREE.Quaternion();
const ANIM_LAB_ELBOW_INERTIA = 1.5; // pull of the elbow side of the frame before, against the clip's (1 = equal)
const ANIM_LAB_TWIST_INERTIA = 0.15; // cost of turning the forearm away from the twist of the frame before
const ANIM_LAB_TWIST_STEP = (30 * PI) / 180; // most the weapon forearm twists from one frame to the next
const ANIM_LAB_OFF_TWIST_STEP = (10 * PI) / 180; // same for the off forearm (its twist only turns the fist)
const ANIM_LAB_BLADE_BLEND = 3; // frames either side averaged into the blade direction (hands that just met are noisy)
const ANIM_LAB_GRIP_BLEND = 6; // frames either side averaged into the grip weight, so a hand takes or leaves the shaft gently

// Shoulders (torso space) and arm length scale of the orc figure of a gender, measured once.
function animLabArmLayout(isFemale) {
  if (!LAB.armLayouts[isFemale]) {
    const u = orcFigure(0, isFemale, PCLOTH[0]).userData;
    LAB.armLayouts[isFemale] = {
      off: { shoulder: u.aL.position.clone(), scaleY: u.aL.scale.y },
      weapon: { shoulder: u.wp.position.clone(), scaleY: u.wp.scale.y },
    };
  }
  return LAB.armLayouts[isFemale];
}

// Torso-space position of a forearm-space point, for an arm ({shoulder, scaleY}) turned by armRotation with its
// forearm turned by foreRotation (the forearm hangs from the elbow, inside the arm's length scale).
function animLabArmPoint(arm, armRotation, foreRotation, point) {
  const inArm = point.clone().applyQuaternion(foreRotation);
  inArm.y += ELBOW.y;
  inArm.y *= arm.scaleY;
  return inArm.applyQuaternion(armRotation).add(arm.shoulder);
}

// Forearm rotation: bent forward by bend (radians), after a twist about its own axis (which keeps the fist in place).
function animLabForeRotation(bend, twist) {
  const bendTurn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -bend);
  const twistTurn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), twist);
  return bendTurn.multiply(twistTurn);
}

// Elbow bend (radians) that puts the fist at a distance from the shoulder, clamped to what the arm can reach.
function animLabBendFor(arm, distance) {
  const reachAt = (bend) => {
    const fist = animLabArmPoint(arm, ANIM_LAB_NO_TURN, animLabForeRotation(bend, 0), ANIM_LAB_FIST);
    return fist.distanceTo(arm.shoulder);
  };
  let straighter = 0;
  let bentMore = 2.6; // the reach shrinks as the elbow bends
  if (distance >= reachAt(straighter)) {
    return straighter;
  }
  if (distance <= reachAt(bentMore)) {
    return bentMore;
  }
  for (let step = 0; step < 24; step++) {
    const middle = (straighter + bentMore) / 2;
    if (reachAt(middle) > distance) {
      straighter = middle;
    } else {
      bentMore = middle;
    }
  }
  return (straighter + bentMore) / 2;
}

// Rotation matrix whose x axis runs along main and whose y axis leans toward side (its part across main).
function animLabBasis(main, side) {
  const x = main.clone().normalize();
  const y = side.clone().addScaledVector(x, -side.dot(x));
  if (y.lengthSq() < 1e-8) {
    y.set(0, 0, 1).addScaledVector(x, -x.z); // side along main: any direction across it will do
  }
  y.normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Matrix4().makeBasis(x, y, z);
}

// Two-bone IK of one arm: {armRotation, bend, elbowSide} that put the fist on target (or as near as the arm
// reaches). The elbow points toward hint (a torso-space direction from the shoulder); previousSide, the elbowSide of
// the frame before (or null), keeps it from flipping round where the hint runs along the shoulder-to-fist line.
function animLabSolveArm(arm, target, hint, previousSide) {
  const bend = animLabBendFor(arm, target.distanceTo(arm.shoulder));
  const foreRotation = animLabForeRotation(bend, 0);
  const restFist = animLabArmPoint(arm, ANIM_LAB_NO_TURN, foreRotation, ANIM_LAB_FIST).sub(arm.shoulder);
  // The forearm bends forward (+z), so at rest the elbow juts back off the shoulder-to-fist line; unlike the elbow
  // position itself this stays defined with the arm straight.
  const restElbowSide = new THREE.Vector3(0, 0, -1);
  const toFist = target.clone().sub(arm.shoulder).normalize();
  const across = (vector) => vector.clone().addScaledVector(toFist, -vector.dot(toFist));
  const side = across(hint);
  if (side.lengthSq() > 1e-8) {
    side.normalize();
  }
  if (previousSide) {
    side.addScaledVector(across(previousSide).normalize(), ANIM_LAB_ELBOW_INERTIA);
  }
  const from = animLabBasis(restFist, restElbowSide);
  const to = animLabBasis(toFist, side);
  const elbowSide = new THREE.Vector3().setFromMatrixColumn(to, 1);
  const armRotation = new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.transpose()));
  return { armRotation, bend, elbowSide };
}

// Forearm twist (radians) that points the forearm's +z (the held weapon) closest to a torso-space direction. Near
// previousTwist (null: anywhere) when the direction runs along the forearm and every twist points about as well,
// and at most maxStep (radians) away from it.
function animLabTwistFor(arm, armRotation, bend, direction, previousTwist, maxStep) {
  const score = (twist) => {
    const foreRotation = animLabForeRotation(bend, twist);
    const fist = animLabArmPoint(arm, armRotation, foreRotation, ANIM_LAB_FIST);
    const ahead = animLabArmPoint(arm, armRotation, foreRotation, ANIM_LAB_FIST.clone().setZ(1));
    const alignment = ahead.sub(fist).normalize().dot(direction);
    if (previousTwist == null) {
      return alignment;
    }
    return alignment - ANIM_LAB_TWIST_INERTIA * (1 - Math.cos(twist - previousTwist));
  };
  let best = previousTwist || 0;
  let bestScore = score(best);
  let stepSize = (2 * PI) / 72;
  let from = 0;
  let steps = 72;
  // A coarse turn all the way round, then a finer one around the best twist.
  for (let pass = 0; pass < 2; pass++) {
    for (let step = 0; step < steps; step++) {
      const twist = from + step * stepSize;
      const value = score(twist);
      if (value > bestScore) {
        bestScore = value;
        best = twist;
      }
    }
    from = best - stepSize;
    stepSize /= 10;
    steps = 21;
  }
  if (previousTwist == null) {
    return best;
  }
  const change = Math.atan2(Math.sin(best - previousTwist), Math.cos(best - previousTwist));
  return previousTwist + Math.max(-maxStep, Math.min(maxStep, change));
}

// How much each frame's Mixamo hands hold the weapon together: {held: 1 together .. 0 apart, weight: held averaged
// over ANIM_LAB_GRIP_BLEND frames either side, so a hand takes or leaves the shaft gently}.
function animLabGripWeights(frames, legLength, isLoop) {
  const held = frames.map((bones) => {
    const handGap = bones.LeftHand.position.distanceTo(bones.RightHand.position) / legLength;
    const gripRatio = (ANIM_LAB_GRIP_NONE - handGap) / (ANIM_LAB_GRIP_NONE - ANIM_LAB_GRIP_FULL);
    return Math.max(0, Math.min(1, gripRatio));
  });
  const weight = held.map((value, frame) => {
    let sum = 0;
    for (let offset = -ANIM_LAB_GRIP_BLEND; offset <= ANIM_LAB_GRIP_BLEND; offset++) {
      sum += held[animLabFrameIndex(frame + offset, held.length, isLoop)];
    }
    return sum / (2 * ANIM_LAB_GRIP_BLEND + 1);
  });
  return { held, weight };
}

// A frame index moved past the ends of a clip: wrapped round on loops, held at the ends otherwise.
function animLabFrameIndex(index, count, isLoop) {
  if (isLoop) {
    return (index + count) % count;
  }
  return Math.max(0, Math.min(count - 1, index));
}

// Where both fists can hold the weapon, nearest to the wanted hands centre. Orc shoulders are wide for their arms, so a
// grip beside the hip (Mixamo idles) is out of the off arm's reach: the centre slides to the body's midline, then
// toward a point in front of the chest, just as far as needed. Fists sit halfGrip either side of the centre.
function animLabReachableCentre(layout, centre, towardWeaponFist, halfGrip) {
  const reach = 0.95 * -(ELBOW.y + ANIM_LAB_FIST.y) * Math.min(layout.off.scaleY, layout.weapon.scaleY);
  const midline = centre.clone().setX(0);
  // On the midline, down and forward from the shoulders, well inside both arms' reach.
  const shoulderHalfWidth = Math.max(-layout.off.shoulder.x, layout.weapon.shoulder.x);
  const forward = Math.sqrt(Math.max(0, (0.8 * reach) ** 2 - shoulderHalfWidth ** 2));
  const chestFront = new THREE.Vector3(0, layout.off.shoulder.y - forward * 0.6, forward * 0.8);
  // Path from the wanted centre (0) to the midline (1) to the chest front (2).
  const pointAt = (progress) => {
    if (progress <= 1) {
      return centre.clone().lerp(midline, progress);
    }
    return midline.clone().lerp(chestFront, progress - 1);
  };
  const isReachable = (point) => {
    const weaponFist = point.clone().addScaledVector(towardWeaponFist, halfGrip);
    const offFist = point.clone().addScaledVector(towardWeaponFist, -halfGrip);
    return weaponFist.distanceTo(layout.weapon.shoulder) <= reach && offFist.distanceTo(layout.off.shoulder) <= reach;
  };
  if (isReachable(centre)) {
    return centre;
  }
  let unreachable = 0;
  let reachable = 2;
  for (let step = 0; step < 20; step++) {
    const middle = (unreachable + reachable) / 2;
    if (isReachable(pointAt(middle))) {
      reachable = middle;
    } else {
      unreachable = middle;
    }
  }
  return pointAt(reachable);
}

// Mixamo model-space vector at a frame -> orc torso space: undo the chest's turn from rest, mirror, scale to the orc.
function animLabToTorso(vector, chestTurnInverse, mirror, scale) {
  const result = vector.clone().applyQuaternion(chestTurnInverse);
  if (mirror) {
    result.x = -result.x;
  }
  return result.multiplyScalar(scale);
}

// Replaces the arm rotations of raw converted frames (rot, before post-processing) with a two-handed grip: the
// weapon fist where the Mixamo hands are, the weapon along the blade (Mixamo's right hand holds it by the guard)
// and the off fist on the shaft. Where the Mixamo hands part, the fists glide back to where the plain retarget puts
// them. Every frame is solved, with each elbow and the weapon twist carried on from the frame before, so the arms
// never flip round between frames.
function animLabTwoHandedGrip(source, frames, rot) {
  const rest = source.rest;
  const layout = animLabArmLayout(/^[a-z]+_f_/.test(source.name));
  const orcArmLength = -(ELBOW.y + ANIM_LAB_FIST.y) * layout.weapon.scaleY; // shoulder to fist, arm straight
  const mixamoArmLength =
    rest.RightArm.position.distanceTo(rest.RightForeArm.position) +
    rest.RightForeArm.position.distanceTo(rest.RightHand.position);
  const scale = orcArmLength / mixamoArmLength;
  const legLength = animLabLegLength(rest);
  const weaponIsTop = source.mirror; // the orc weapon hand follows Mixamo's right hand, the upper one
  const offOnShaft = ANIM_LAB_FIST.clone().setZ(weaponIsTop ? -ANIM_LAB_GRIP_GAP : ANIM_LAB_GRIP_GAP);
  const shoulderMiddle = layout.off.shoulder.clone().add(layout.weapon.shoulder).multiplyScalar(0.5);
  const restChestInverse = rest.Spine2.rotation.clone().invert();
  const boneOffsets = ['aL', 'fL', 'wp', 'fR'].map((boneName) => ANIM_BONES.indexOf(boneName) * 4);
  const elbowAt = (arm, armRotation) => {
    const elbow = new THREE.Vector3(0, ELBOW.y * arm.scaleY, 0);
    return elbow.applyQuaternion(armRotation);
  };
  const carried = { offSide: null, weaponSide: null, offTwist: null, weaponTwist: null }; // from the frame before
  const grip = animLabGripWeights(frames, legLength, source.loop);
  const toTorsoAt = (bones) => {
    const chestTurnInverse = bones.Spine2.rotation.clone().multiply(restChestInverse).invert();
    return (vector) => animLabToTorso(vector, chestTurnInverse, source.mirror, scale);
  };
  // Blade direction (torso space) of each frame, from Mixamo's lower to upper hand, weighted by how well they hold.
  const rawBlades = frames.map((bones) => {
    const between = bones.RightHand.position.clone().sub(bones.LeftHand.position);
    return toTorsoAt(bones)(between).normalize();
  });
  const blades = rawBlades.map((blade, frame) => {
    const sum = new THREE.Vector3();
    for (let offset = -ANIM_LAB_BLADE_BLEND; offset <= ANIM_LAB_BLADE_BLEND; offset++) {
      const index = animLabFrameIndex(frame + offset, frames.length, source.loop);
      sum.addScaledVector(rawBlades[index], grip.held[index]);
    }
    return sum.lengthSq() > 1e-8 ? sum.normalize() : blade;
  });
  frames.forEach((bonesNow, frame) => {
    const frameStart = frame * ANIM_LAB_QUATS;
    const original = boneOffsets.map((offset) => new THREE.Quaternion().fromArray(rot, frameStart + offset));
    const [offArmTurn, offForeTurn, weaponArmTurn, weaponForeTurn] = original;
    // Where the plain retarget puts each fist, which way the forearms point and where the elbows are.
    const plainOffFist = animLabArmPoint(layout.off, offArmTurn, offForeTurn, ANIM_LAB_FIST);
    const plainWeaponFist = animLabArmPoint(layout.weapon, weaponArmTurn, weaponForeTurn, ANIM_LAB_FIST);
    const aheadOf = (arm, armTurn, foreTurn, fist) =>
      animLabArmPoint(arm, armTurn, foreTurn, ANIM_LAB_FIST.clone().setZ(1)).sub(fist).normalize();
    const plainOffAhead = aheadOf(layout.off, offArmTurn, offForeTurn, plainOffFist);
    const plainWeaponAhead = aheadOf(layout.weapon, weaponArmTurn, weaponForeTurn, plainWeaponFist);
    const weight = grip.weight[frame];
    let weaponTarget = plainWeaponFist;
    let weaponAhead = plainWeaponAhead;
    if (weight > 0) {
      const toTorso = toTorsoAt(bonesNow);
      const at = (boneName) => bonesNow[boneName].position.clone();
      const mixamoShoulders = at('LeftArm').add(at('RightArm')).multiplyScalar(0.5);
      const mixamoHands = at('LeftHand').add(at('RightHand')).multiplyScalar(0.5);
      const blade = blades[frame];
      const wantedCentre = shoulderMiddle.clone().add(toTorso(mixamoHands.sub(mixamoShoulders)));
      const towardWeaponFist = blade.clone().multiplyScalar(weaponIsTop ? 1 : -1);
      const halfGrip = ANIM_LAB_GRIP_GAP / 2;
      const handsCentre = animLabReachableCentre(layout, wantedCentre, towardWeaponFist, halfGrip);
      const gripFist = handsCentre.addScaledVector(towardWeaponFist, halfGrip);
      weaponTarget = plainWeaponFist.clone().lerp(gripFist, weight);
      // The weapon follows the blade only where the hands really hold it, not while they are still meeting.
      weaponAhead = plainWeaponAhead.clone().lerp(blade, weight * grip.held[frame]).normalize();
    }
    const weaponElbow = elbowAt(layout.weapon, weaponArmTurn);
    const weaponArm = animLabSolveArm(layout.weapon, weaponTarget, weaponElbow, carried.weaponSide);
    carried.weaponSide = weaponArm.elbowSide;
    const weaponTwist = animLabTwistFor(
      layout.weapon,
      weaponArm.armRotation,
      weaponArm.bend,
      weaponAhead,
      carried.weaponTwist,
      ANIM_LAB_TWIST_STEP
    );
    carried.weaponTwist = weaponTwist;
    const weaponFore = animLabForeRotation(weaponArm.bend, weaponTwist);
    const onShaft = animLabArmPoint(layout.weapon, weaponArm.armRotation, weaponFore, offOnShaft);
    const offTarget = plainOffFist.clone().lerp(onShaft, weight);
    const offArm = animLabSolveArm(layout.off, offTarget, elbowAt(layout.off, offArmTurn), carried.offSide);
    carried.offSide = offArm.elbowSide;
    const offTwist = animLabTwistFor(
      layout.off,
      offArm.armRotation,
      offArm.bend,
      plainOffAhead,
      carried.offTwist,
      ANIM_LAB_OFF_TWIST_STEP
    );
    carried.offTwist = offTwist;
    const solved = [offArm.armRotation, animLabForeRotation(offArm.bend, offTwist), weaponArm.armRotation, weaponFore];
    solved.forEach((turn, index) => {
      turn.toArray(rot, frameStart + boneOffsets[index]);
    });
  });
}

// --- Post-processing (recipe steps), on float frames: {rot: ANIM_BONES quaternions per frame, root: xyz per frame} ---

const ANIM_LAB_QUATS = ANIM_BONES.length * 4; // floats of bone rotations per frame

// Applies, in order: upright (measured on the whole clip, so a trimmed attack keeps its guard's tilt), trim, speed,
// in place, guard, offsets. Returns new frames.
function animLabPostProcess(source, frames) {
  let result = frames;
  // Facing first: turning a torso that leans sideways makes it lean forward, which straightening then corrects.
  if (source.facing !== false) {
    animLabFaceForward(result, source.facing);
  }
  if (source.upright !== false) {
    animLabStraighten(result, source.upright, source.loop);
  }
  if (source.trim) {
    result = animLabTrim(result, source.trim);
  }
  if (source.speed != 1) {
    result = animLabResample(result, source.speed);
  }
  if (source.inPlace) {
    animLabRemoveTravel(result);
  }
  if (source.guard) {
    animLabApplyGuard(result, source.guard);
  }
  animLabApplyOffsets(result, source.offsets);
  if (source.loop) {
    animLabCloseLoop(result);
  }
  return result;
}

// Makes a loop's last frame equal its first (the runtime wraps from one to the other), so it doesn't pop each cycle:
// the gap between them, per bone and for the hips, is spread over the whole clip, growing from none at the start.
function animLabCloseLoop(frames) {
  const count = frames.root.length / 3;
  if (count < 3) {
    return;
  }
  const last = count - 1;
  const first = new THREE.Quaternion();
  const end = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  for (let bone = 0; bone < ANIM_BONES.length; bone++) {
    first.fromArray(frames.rot, bone * 4);
    end.fromArray(frames.rot, last * ANIM_LAB_QUATS + bone * 4);
    const gap = first.clone().multiply(end.clone().invert()); // turns the last frame onto the first
    for (let frame = 1; frame <= last; frame++) {
      const index = frame * ANIM_LAB_QUATS + bone * 4;
      turn.identity().slerp(gap, frame / last);
      const rotation = new THREE.Quaternion().fromArray(frames.rot, index).premultiply(turn);
      rotation.toArray(frames.rot, index);
    }
  }
  for (let axis = 0; axis < 3; axis++) {
    const gap = frames.root[axis] - frames.root[last * 3 + axis];
    for (let frame = 1; frame <= last; frame++) {
      frames.root[frame * 3 + axis] += gap * (frame / last);
    }
  }
}

// Frames between two times of the clip, in seconds (end null = to the end).
function animLabTrim(frames, trim) {
  const count = frames.root.length / 3;
  const first = Math.min(count - 2, Math.max(0, Math.round(trim[0] * ANIM_LAB_FPS)));
  const last = trim[1] == null ? count - 1 : Math.min(count - 1, Math.round(trim[1] * ANIM_LAB_FPS));
  return {
    rot: frames.rot.slice(first * ANIM_LAB_QUATS, (last + 1) * ANIM_LAB_QUATS),
    root: frames.root.slice(first * 3, (last + 1) * 3),
  };
}

// Frames played back at the given speed (2 = twice as fast), interpolated at the export fps.
function animLabResample(frames, speed) {
  const count = frames.root.length / 3;
  const newCount = Math.max(2, Math.round((count - 1) / speed) + 1);
  const rot = new Array(newCount * ANIM_LAB_QUATS);
  const root = new Array(newCount * 3);
  for (let frame = 0; frame < newCount; frame++) {
    const at = Math.min(frame * speed, count - 1);
    const frameA = Math.floor(at);
    const frameB = Math.min(frameA + 1, count - 1);
    const k = at - frameA;
    const fromA = frameA * ANIM_LAB_QUATS;
    const fromB = frameB * ANIM_LAB_QUATS;
    const to = frame * ANIM_LAB_QUATS;
    for (let i = 0; i < ANIM_LAB_QUATS; i += 4) {
      animNlerp(frames.rot, fromA + i, frames.rot, fromB + i, k, rot, to + i);
    }
    for (let axis = 0; axis < 3; axis++) {
      const rootA = frames.root[frameA * 3 + axis];
      const rootB = frames.root[frameB * 3 + axis];
      root[frame * 3 + axis] = rootA + (rootB - rootA) * k;
    }
  }
  return { rot, root };
}

// Removes the hips' forward and sideways travel (a straight line from the first frame to the last), keeping the bob.
// The game moves the orc itself, so clips play in place.
function animLabRemoveTravel(frames) {
  const count = frames.root.length / 3;
  const last = (count - 1) * 3;
  for (const axis of [0, 2]) {
    const start = frames.root[axis];
    const end = animLabTravelEnd(frames.root, count, axis);
    frames.root[last + axis] = end; // a snapped-back last frame rejoins the travel line
    for (let frame = 0; frame < count; frame++) {
      const progress = count > 1 ? frame / (count - 1) : 0;
      frames.root[frame * 3 + axis] -= start + (end - start) * progress;
    }
  }
}

// Where the hips' travel ends on one axis. Some Mixamo walks snap the hips back to the start on their last frame (the
// loop's reset is baked in): then the end is carried on from the frames before, at their usual step.
function animLabTravelEnd(root, count, axis) {
  const end = root[(count - 1) * 3 + axis];
  if (count < 4) {
    return end;
  }
  const steps = [];
  for (let frame = 1; frame < count - 1; frame++) {
    steps.push(root[frame * 3 + axis] - root[(frame - 1) * 3 + axis]);
  }
  const usualStep = [...steps].sort((a, b) => a - b)[Math.floor(steps.length / 2)];
  const lastStep = end - root[(count - 2) * 3 + axis];
  const snapsBack = Math.abs(lastStep - usualStep) > 5 * Math.abs(usualStep) + 0.05;
  if (!snapsBack) {
    return end;
  }
  return root[(count - 2) * 3 + axis] + usualStep;
}

// Forward tilt of the torso in a float frame, in radians (positive leans forward).
function animLabFramePitch(frames, frame) {
  const i = frame * ANIM_LAB_QUATS;
  const torso = new THREE.Quaternion(frames.rot[i], frames.rot[i + 1], frames.rot[i + 2], frames.rot[i + 3]);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(torso);
  return Math.atan2(up.z, up.y);
}

// Stands the orc up: Mixamo combat stances lean 20-35 degrees forward, which on top of the orc hunch reads as bent
// over. The whole clip turns back so its base tilt (median for loops, first frame for one-shots) becomes the target
// (degrees); the motion around it (a swing leaning in and out) is kept, softly limited (animLabLimitTilt).
function animLabStraighten(frames, targetDegrees, isLoop) {
  const count = frames.root.length / 3;
  const pitches = [];
  for (let frame = 0; frame < count; frame++) {
    pitches.push(animLabFramePitch(frames, frame));
  }
  let base = pitches[0];
  if (isLoop) {
    base = [...pitches].sort((a, b) => a - b)[Math.floor(count / 2)];
  }
  const correction = (targetDegrees * PI) / 180 - base;
  if (correction < 0) {
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), correction);
    for (let frame = 0; frame < count; frame++) {
      animPremultiply(frames.rot, frame * ANIM_LAB_QUATS, turn);
    }
  }
  animLabLimitTilt(frames);
}

// Turns the whole clip's torso about the vertical so its median heading is at most limitDegrees off the front (the
// legs keep walking forward; arms, head and weapon follow the torso). The sway around that heading is kept.
function animLabFaceForward(frames, limitDegrees) {
  const count = frames.root.length / 3;
  const torso = new THREE.Quaternion();
  const headings = [];
  for (let frame = 0; frame < count; frame++) {
    const i = frame * ANIM_LAB_QUATS;
    torso.set(frames.rot[i], frames.rot[i + 1], frames.rot[i + 2], frames.rot[i + 3]);
    const front = new THREE.Vector3(0, 0, 1).applyQuaternion(torso);
    headings.push(Math.atan2(front.x, front.z));
  }
  const median = [...headings].sort((a, b) => a - b)[Math.floor(count / 2)];
  const limit = (limitDegrees * PI) / 180;
  const kept = Math.max(-limit, Math.min(limit, median));
  if (kept == median) {
    return;
  }
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), kept - median);
  for (let frame = 0; frame < count; frame++) {
    animPremultiply(frames.rot, frame * ANIM_LAB_QUATS, turn);
  }
}

const ANIM_LAB_TILT_LIMIT =(14 * PI) / 180; // torso tilt (any direction) kept as the clip has it
const ANIM_LAB_TILT_EXCESS = 0.25; // share of the tilt past the limit that is kept

// Softly limits how far the torso bends from upright in any direction (forward, back, sideways), so deep Mixamo
// lunges and low swings don't fold the orc over. The twist around the spine is untouched.
function animLabLimitTilt(frames) {
  const count = frames.root.length / 3;
  const vertical = new THREE.Vector3(0, 1, 0);
  const torso = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  for (let frame = 0; frame < count; frame++) {
    const i = frame * ANIM_LAB_QUATS;
    torso.set(frames.rot[i], frames.rot[i + 1], frames.rot[i + 2], frames.rot[i + 3]);
    const up = vertical.clone().applyQuaternion(torso);
    const tilt = up.angleTo(vertical);
    if (tilt <= ANIM_LAB_TILT_LIMIT) {
      continue;
    }
    const keptTilt = ANIM_LAB_TILT_LIMIT + (tilt - ANIM_LAB_TILT_LIMIT) * ANIM_LAB_TILT_EXCESS;
    const axis = up.clone().cross(vertical).normalize();
    turn.setFromAxisAngle(axis, tilt - keptTilt);
    animPremultiply(frames.rot, i, turn);
  }
}

// Holds some bones at a pose taken from another clip (e.g. the arms of a spear guard over the common walk).
// guard: {pose: one frame of quaternions, bones: orc bone names, weight: 0..1}.
function animLabApplyGuard(frames, guard) {
  const count = frames.root.length / 3;
  for (let frame = 0; frame < count; frame++) {
    for (const boneName of guard.bones) {
      const i = ANIM_BONES.indexOf(boneName) * 4;
      const at = frame * ANIM_LAB_QUATS + i;
      animNlerp(frames.rot, at, guard.pose, i, guard.weight, frames.rot, at);
    }
  }
}

// Extra rotations, each {bone, x, y, z (degrees, about the parent's axes), from, to (seconds, optional)}: posture
// tweaks that give a class its identity (lean, arm spread, crouch). A timed one fades in and out over 0.1 s.
function animLabApplyOffsets(frames, offsets) {
  const count = frames.root.length / 3;
  const euler = new THREE.Euler();
  const turn = new THREE.Quaternion();
  for (const offset of offsets) {
    const boneIndex = ANIM_BONES.indexOf(offset.bone);
    if (boneIndex < 0) {
      throw new Error('unknown bone ' + offset.bone);
    }
    for (let frame = 0; frame < count; frame++) {
      const weight = animLabOffsetWeight(offset, frame / ANIM_LAB_FPS);
      if (weight <= 0) {
        continue;
      }
      const toRadians = (weight * PI) / 180;
      euler.set((offset.x || 0) * toRadians, (offset.y || 0) * toRadians, (offset.z || 0) * toRadians);
      turn.setFromEuler(euler);
      animPremultiply(frames.rot, frame * ANIM_LAB_QUATS + boneIndex * 4, turn);
    }
  }
}

// Weight of an offset at a clip time: 1 inside its from..to window (whole clip when it has none), fading 0.1 s.
function animLabOffsetWeight(offset, seconds) {
  const fade = 0.1;
  if (offset.from != null && seconds < offset.from) {
    return Math.max(0, 1 - (offset.from - seconds) / fade);
  }
  if (offset.to != null && seconds > offset.to) {
    return Math.max(0, 1 - (seconds - offset.to) / fade);
  }
  return 1;
}

// Selects a source for the settings panel and the preview (shows its Mixamo skeleton next to the orcs).
function animLabSelect(source) {
  LAB.current = source;
  LAB.time = 0;
  LAB.previewAction = null;
  LAB.actionSelect.value = '';
  if (LAB.sourceView) {
    LAB.scene.remove(LAB.sourceView);
  }
  const view = new THREE.Group();
  // Only the skeleton is drawn: a cloned skinned mesh would still follow the original model's bones.
  source.model.traverse((object) => {
    if (object.isMesh) {
      object.visible = false;
    }
  });
  view.add(source.model, new THREE.SkeletonHelper(source.model));
  const hipsHeight = source.rest.Hips.position.y || 1;
  view.scale.setScalar((ANIM_TORSO_Y * 1.14) / hipsHeight);
  view.position.x = 3.9;
  LAB.scene.add(view);
  LAB.sourceView = view;
  animLabRenderList();
  animLabRenderSettings();
  animLabAttachGizmo();
}

// --- Pose mode: hand-made keys on the orc bones, and gear mounts ---

// Orc bones Pose mode can key, with the name shown in the bone menu.
const ANIM_LAB_BONE_LABELS = {
  up: 'up - torso',
  hd: 'hd - head',
  lL: 'lL - thigh (off-hand side)',
  sL: 'sL - shin (off-hand side)',
  lR: 'lR - thigh (weapon side)',
  sR: 'sR - shin (weapon side)',
  aL: 'aL - off arm',
  fL: 'fL - off forearm',
  wp: 'wp - weapon arm',
  fR: 'fR - weapon forearm',
};
const ANIM_LAB_MOUNT_PREFIX = 'mount:'; // poseBone value of a gear mount: 'mount:<id>'

// Creates the Pose mode gizmo (hidden until a bone is selected in Pose mode).
function animLabBuildGizmo(canvas) {
  const gizmo = new THREE.TransformControls(LAB.camera, canvas);
  gizmo.setSize(0.8);
  gizmo.setSpace('local');
  gizmo.addEventListener('dragging-changed', (event) => {
    if (event.value) {
      animLabSetPlaying(false);
    }
  });
  gizmo.addEventListener('objectChange', animLabOnGizmoChange);
  gizmo.visible = false;
  LAB.scene.add(gizmo);
  LAB.gizmo = gizmo;
}

// Turns Pose mode on or off. On: shows the selected source (not the class's clips), paused on a whole frame.
function animLabSetPoseMode(isOn) {
  LAB.poseMode = isOn;
  if (isOn) {
    LAB.previewAction = null;
    LAB.previewClip = null;
    LAB.actionSelect.value = '';
    animLabSetPlaying(false);
    animLabSnapTime();
  }
  animLabAttachGizmo();
  animLabRenderSettings();
}

// Moves the preview time to the nearest exported frame, where keys are stored.
function animLabSnapTime() {
  const clip = animLabCurrentClip();
  if (!clip) {
    return;
  }
  LAB.time = Math.min(clip.dur, Math.round(LAB.time * ANIM_LAB_FPS) / ANIM_LAB_FPS);
}

// True when the Pose mode selection is a gear mount instead of a bone.
function animLabIsMount(selection) {
  return selection.startsWith(ANIM_LAB_MOUNT_PREFIX);
}

// Gear holders (strapForearmGear in js/entities/figures.js) of a figure, by mount id.
function animLabGearHolders(figure) {
  const holders = {};
  figure.traverse((object) => {
    if (object.userData.gearMount) {
      holders[object.userData.gearMount] = object;
    }
  });
  return holders;
}

// The male orc's object for a Pose mode selection (bone group or gear holder), or null.
function animLabSelectionObject(selection) {
  const figure = LAB.figures[0];
  if (animLabIsMount(selection)) {
    return animLabGearHolders(figure)[selection.slice(ANIM_LAB_MOUNT_PREFIX.length)] || null;
  }
  return figure.userData[selection] || null;
}

// Puts the gizmo on the selection of the male orc (turning, or moving for gear), or hides it outside Pose mode.
function animLabAttachGizmo() {
  const gizmo = LAB.gizmo;
  const target = LAB.poseMode && LAB.current ? animLabSelectionObject(LAB.poseBone) : null;
  if (!target) {
    gizmo.detach();
    return;
  }
  gizmo.attach(target);
  const isMoving = animLabIsMount(LAB.poseBone) && LAB.poseMove;
  gizmo.setMode(isMoving ? 'translate' : 'rotate');
}

// Selects a bone or gear mount in Pose mode.
function animLabSelectBone(selection) {
  LAB.poseBone = selection;
  if (!animLabIsMount(selection)) {
    LAB.poseMove = false;
  }
  animLabAttachGizmo();
  animLabRenderSettings();
}

// Picks the joint (or gear) of the male orc under a click on the canvas.
function animLabPickBone(event) {
  const canvas = LAB.renderer.domElement;
  const rect = canvas.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, LAB.camera);
  for (const hit of raycaster.intersectObject(LAB.figures[0], true)) {
    const selection = animLabSelectionOf(hit.object);
    if (selection) {
      animLabSelectBone(selection);
      return;
    }
  }
}

// Pose mode selection that moves an object of the male orc (its nearest gear holder or orc bone), or null.
function animLabSelectionOf(object) {
  const u = LAB.figures[0].userData;
  for (let node = object; node && node !== LAB.figures[0]; node = node.parent) {
    if (node.userData.gearMount) {
      return ANIM_LAB_MOUNT_PREFIX + node.userData.gearMount;
    }
    const boneName = ANIM_BONES.find((name) => u[name] === node);
    if (boneName) {
      return boneName;
    }
  }
  return null;
}

// The gizmo moved its object: key the bone at the cursor frame, or store the gear mount.
function animLabOnGizmoChange() {
  if (animLabIsMount(LAB.poseBone)) {
    animLabMountFromGizmo();
  } else {
    animLabKeyFromFigure();
  }
}

// Keys the selected bone at the cursor frame with the rotation the male orc shows now (after a gizmo turn).
function animLabKeyFromFigure() {
  const source = LAB.current;
  const figure = LAB.figures[0];
  const boneIndex = ANIM_BONES.indexOf(LAB.poseBone);
  const pose = new Float32Array(ANIM_POSE_SIZE);
  animReadPose(figure.userData, animState(figure), pose);
  const posed = new THREE.Quaternion().fromArray(pose, boneIndex * 4);
  const turn = posed.multiply(animLabUnposedAt(source, LAB.time, boneIndex).invert());
  animLabSetKey(source, LAB.poseBone, LAB.time, animLabTurnToDegrees(turn));
}

// Bone rotation of a source's unposed frames (before the hand-made keys) at a time.
function animLabUnposedAt(source, seconds, boneIndex) {
  const rot = source.unposed.rot;
  const count = source.unposed.root.length / 3;
  const frame = Math.min(Math.max(0, seconds) * ANIM_LAB_FPS, count - 1);
  const frameA = Math.floor(frame);
  const frameB = Math.min(frameA + 1, count - 1);
  const out = [0, 0, 0, 1];
  const offset = boneIndex * 4;
  animNlerp(rot, frameA * ANIM_LAB_QUATS + offset, rot, frameB * ANIM_LAB_QUATS + offset, frame - frameA, out, 0);
  return new THREE.Quaternion().fromArray(out);
}

// A rotation as rounded degrees {x, y, z} (XYZ order, like recipe offsets).
function animLabTurnToDegrees(turn) {
  const euler = new THREE.Euler().setFromQuaternion(turn);
  const toDegrees = (radians) => Math.round((radians * 1800) / PI) / 10;
  return { x: toDegrees(euler.x), y: toDegrees(euler.y), z: toDegrees(euler.z) };
}

// Quaternion of a key ({x, y, z} degrees), written to out.
function animLabKeyQuat(key, out) {
  const toRadians = PI / 180;
  return out.setFromEuler(new THREE.Euler(key.x * toRadians, key.y * toRadians, key.z * toRadians));
}

// Adds or replaces the key of a bone at the frame of a time, and rebuilds the clip.
function animLabSetKey(source, boneName, seconds, degrees) {
  const time = Math.round(seconds * ANIM_LAB_FPS) / ANIM_LAB_FPS;
  if (!source.poseKeys[boneName]) {
    source.poseKeys[boneName] = [];
  }
  const keys = source.poseKeys[boneName];
  const existing = keys.find((key) => Math.abs(key.t - time) < 0.5 / ANIM_LAB_FPS);
  if (existing) {
    Object.assign(existing, degrees);
  } else {
    keys.push({ t: Math.round(time * 1000) / 1000, ...degrees });
    keys.sort((a, b) => a.t - b.t);
  }
  animLabApplyPose(source);
}

// Removes the selected bone's key at the cursor frame.
function animLabDeleteKey() {
  const source = LAB.current;
  const keys = source.poseKeys[LAB.poseBone] || [];
  const remaining = keys.filter((key) => Math.abs(key.t - LAB.time) >= 0.5 / ANIM_LAB_FPS);
  animLabReplaceKeys(source, LAB.poseBone, remaining);
}

// Replaces every key of a bone (none: the bone plays as converted) and rebuilds the clip.
function animLabReplaceKeys(source, boneName, keys) {
  if (keys.length) {
    source.poseKeys[boneName] = keys;
  } else {
    delete source.poseKeys[boneName];
  }
  animLabApplyPose(source);
}

// Moves the cursor to the selected bone's next (direction 1) or previous (-1) key.
function animLabJumpToKey(direction) {
  const keys = LAB.current.poseKeys[LAB.poseBone] || [];
  const margin = 0.5 / ANIM_LAB_FPS;
  let target = null;
  if (direction > 0) {
    target = keys.find((key) => key.t > LAB.time + margin);
  } else {
    target = [...keys].reverse().find((key) => key.t < LAB.time - margin);
  }
  if (target) {
    LAB.time = target.t;
    animLabRenderPoseFields();
  }
}

// Rebuilds a source's clip from its unposed frames plus its hand-made keys (no retarget, so it is quick).
function animLabApplyPose(source) {
  const frames = { rot: source.unposed.rot.slice(), root: source.unposed.root };
  animLabApplyPoseKeys(frames, source.poseKeys, source.loop);
  source.data.rot = frames.rot.map((value) => Math.round(value * 1000));
  defAnimClip(source.name, source.data);
  animLabRenderPoseFields();
}

// Applies hand-made keys ({bone: [{t, x, y, z}]}) to float frames: each bone turns by its keys' rotation at that
// time, about the parent's axes (like recipe offsets). One key holds for the whole clip.
function animLabApplyPoseKeys(frames, poseKeys, isLoop) {
  const count = frames.root.length / 3;
  const loopDuration = isLoop ? (count - 1) / ANIM_LAB_FPS : 0;
  const turn = new THREE.Quaternion();
  const scratch = new THREE.Quaternion();
  for (const [boneName, keys] of Object.entries(poseKeys)) {
    const boneIndex = ANIM_BONES.indexOf(boneName);
    if (boneIndex < 0) {
      throw new Error('unknown bone ' + boneName);
    }
    if (!keys.length) {
      continue;
    }
    for (let frame = 0; frame < count; frame++) {
      animLabKeyTurn(keys, frame / ANIM_LAB_FPS, loopDuration, turn, scratch);
      animPremultiply(frames.rot, frame * ANIM_LAB_QUATS + boneIndex * 4, turn);
    }
  }
}

// Rotation of a bone's keys (sorted by t) at a time, written to out: slerped between the keys around it, held before
// the first and after the last; a loop (loopDuration > 0) instead blends from the last key back to the first.
function animLabKeyTurn(keys, seconds, loopDuration, out, scratch) {
  const nextIndex = keys.findIndex((key) => key.t > seconds + 1e-6);
  const isBetweenKeys = nextIndex > 0;
  const wraps = !isBetweenKeys && keys.length > 1 && loopDuration > 0;
  if (!isBetweenKeys && !wraps) {
    const held = nextIndex == 0 ? keys[0] : keys[keys.length - 1];
    return animLabKeyQuat(held, out);
  }
  let from = keys[nextIndex - 1];
  let to = keys[nextIndex];
  let progress = 0;
  if (isBetweenKeys) {
    progress = (seconds - from.t) / (to.t - from.t);
  } else {
    from = keys[keys.length - 1];
    to = keys[0];
    const gap = loopDuration - from.t + to.t;
    const along = nextIndex == 0 ? seconds + loopDuration - from.t : seconds - from.t;
    progress = gap > 0 ? along / gap : 0;
  }
  animLabKeyQuat(from, out);
  return out.slerp(animLabKeyQuat(to, scratch), progress);
}

// Stores the gear mount the gizmo just moved and places it on both orcs.
function animLabMountFromGizmo() {
  const holder = LAB.gizmo.object;
  const toDegrees = (radians) => Math.round((radians * 1800) / PI) / 10;
  GEAR_MOUNTS[holder.userData.gearMount] = {
    position: holder.position.toArray().map((value) => Math.round(value * 1000) / 1000),
    rotation: [holder.rotation.x, holder.rotation.y, holder.rotation.z].map(toDegrees),
  };
  animLabPlaceMount(holder.userData.gearMount);
}

// Places a gear mount (GEAR_MOUNTS) on the gear holders of both orcs.
function animLabPlaceMount(mountId) {
  const mount = GEAR_MOUNTS[mountId];
  const toRadians = PI / 180;
  for (const figure of LAB.figures) {
    const holder = animLabGearHolders(figure)[mountId];
    if (holder) {
      holder.position.fromArray(mount.position);
      holder.rotation.set(mount.rotation[0] * toRadians, mount.rotation[1] * toRadians, mount.rotation[2] * toRadians);
    }
  }
  animLabRenderPoseFields();
}

// The Pose section of the settings panel: mode toggle, selection, its numbers, keys and save.
function animLabRenderPoseSection(box) {
  const section = animLabEl('div', 'border-top:1px solid #333;margin-top:8px;padding-top:8px');
  box.appendChild(section);
  const toggle = animLabEl('input');
  toggle.type = 'checkbox';
  toggle.checked = LAB.poseMode;
  toggle.onchange = () => animLabSetPoseMode(toggle.checked);
  section.appendChild(animLabEl('label', 'display:block;font-weight:bold', 'Pose mode ', [toggle]));
  LAB.poseFields = null;
  if (!LAB.poseMode) {
    animLabRenderKeyMarks();
    return;
  }
  section.appendChild(
    animLabEl(
      'div',
      'color:#999;margin:4px 0',
      'Click a joint of the left orc (or pick it below) and drag the rings. Each change keys the cursor frame; ' +
        'one key holds for the whole clip, several blend from frame to frame.'
    )
  );
  const boneSelect = animLabEl('select', 'width:100%');
  for (const [boneName, label] of Object.entries(ANIM_LAB_BONE_LABELS)) {
    const option = animLabEl('option', null, label);
    option.value = boneName;
    boneSelect.appendChild(option);
  }
  for (const mountId of Object.keys(animLabGearHolders(LAB.figures[0]))) {
    const option = animLabEl('option', null, 'gear - ' + mountId + ' (both orcs, every clip)');
    option.value = ANIM_LAB_MOUNT_PREFIX + mountId;
    boneSelect.appendChild(option);
  }
  boneSelect.value = LAB.poseBone;
  boneSelect.onchange = () => animLabSelectBone(boneSelect.value);
  section.appendChild(boneSelect);
  if (animLabIsMount(LAB.poseBone)) {
    animLabRenderMountControls(section);
  } else {
    animLabRenderKeyControls(section);
  }
  section.appendChild(animLabButton('Save pose (clip + keys + gear)', () => animLabSavePose(LAB.current)));
  animLabRenderPoseFields();
}

// Number field for Pose mode values; onChange gets the new number.
function animLabPoseNumber(onChange) {
  const input = animLabEl('input', 'width:58px');
  input.type = 'number';
  input.step = 1;
  input.onchange = () => onChange(Number(input.value) || 0);
  return input;
}

// Key controls of a bone: its turn at the cursor (degrees), key buttons and the list of its keys.
function animLabRenderKeyControls(section) {
  const fields = {};
  const row = animLabEl('div', 'margin:6px 0', 'turn ');
  for (const axis of ['x', 'y', 'z']) {
    fields[axis] = animLabPoseNumber(() => {
      const degrees = { x: Number(fields.x.value) || 0, y: Number(fields.y.value) || 0, z: Number(fields.z.value) || 0 };
      animLabSetKey(LAB.current, LAB.poseBone, LAB.time, degrees);
    });
    row.append(axis + ' ', fields[axis], ' ');
  }
  section.appendChild(row);
  section.appendChild(animLabButton('< key', () => animLabJumpToKey(-1)));
  section.appendChild(animLabButton('key >', () => animLabJumpToKey(1)));
  section.appendChild(
    animLabButton('Key here', () => {
      const degrees = { x: Number(fields.x.value) || 0, y: Number(fields.y.value) || 0, z: Number(fields.z.value) || 0 };
      animLabSetKey(LAB.current, LAB.poseBone, LAB.time, degrees);
    })
  );
  section.appendChild(animLabButton('Delete key', () => animLabDeleteKey()));
  section.appendChild(animLabButton('Clear bone', () => animLabReplaceKeys(LAB.current, LAB.poseBone, [])));
  fields.keyList = animLabEl('div', 'color:#cb8;margin:4px 0');
  section.appendChild(fields.keyList);
  LAB.poseFields = fields;
}

// Controls of a gear mount: turn or move with the gizmo, and its position / rotation numbers.
function animLabRenderMountControls(section) {
  const mountId = LAB.poseBone.slice(ANIM_LAB_MOUNT_PREFIX.length);
  section.appendChild(
    animLabButton(LAB.poseMove ? 'Gizmo: move (switch to turn)' : 'Gizmo: turn (switch to move)', () => {
      LAB.poseMove = !LAB.poseMove;
      animLabAttachGizmo();
      animLabRenderSettings();
    })
  );
  const fields = { mountId, position: [], rotation: [] };
  for (const [field, label] of [
    ['position', 'position'],
    ['rotation', 'rotation (deg)'],
  ]) {
    const row = animLabEl('div', 'margin:4px 0', label + ' ');
    for (let axis = 0; axis < 3; axis++) {
      const input = animLabPoseNumber((value) => {
        GEAR_MOUNTS[mountId][field][axis] = value;
        animLabPlaceMount(mountId);
      });
      input.step = field == 'position' ? 0.01 : 1;
      fields[field].push(input);
      row.appendChild(input);
    }
    section.appendChild(row);
  }
  LAB.poseFields = fields;
}

// Refreshes the Pose mode numbers (the selection's value at the cursor) and the key marks on the timeline.
function animLabRenderPoseFields() {
  animLabRenderKeyMarks();
  const fields = LAB.poseFields;
  if (!fields || !LAB.current) {
    return;
  }
  if (fields.mountId) {
    const mount = GEAR_MOUNTS[fields.mountId];
    for (let axis = 0; axis < 3; axis++) {
      fields.position[axis].value = mount.position[axis];
      fields.rotation[axis].value = mount.rotation[axis];
    }
    return;
  }
  const keys = LAB.current.poseKeys[LAB.poseBone] || [];
  let degrees = { x: 0, y: 0, z: 0 };
  if (keys.length) {
    const loopDuration = LAB.current.loop ? animLabCurrentClip().dur : 0;
    const turn = animLabKeyTurn(keys, LAB.time, loopDuration, new THREE.Quaternion(), new THREE.Quaternion());
    degrees = animLabTurnToDegrees(turn);
  }
  for (const axis of ['x', 'y', 'z']) {
    fields[axis].value = degrees[axis];
  }
  fields.keyList.textContent = '';
  fields.keyList.append(keys.length ? 'keys: ' : 'no keys (plays as converted)');
  for (const key of keys) {
    const link = animLabEl('span', 'cursor:pointer;text-decoration:underline;margin-right:6px', key.t.toFixed(2) + 's');
    link.onclick = () => {
      LAB.time = key.t;
      animLabRenderPoseFields();
    };
    fields.keyList.appendChild(link);
  }
}

// Marks the selected bone's keys above the timeline (Pose mode only).
function animLabRenderKeyMarks() {
  LAB.keyMarks.textContent = '';
  const clip = animLabCurrentClip();
  const isKeyable = LAB.poseMode && LAB.current && clip && !animLabIsMount(LAB.poseBone);
  if (!isKeyable) {
    return;
  }
  for (const key of LAB.current.poseKeys[LAB.poseBone] || []) {
    const left = (Math.min(key.t, clip.dur) / clip.dur) * 100;
    LAB.keyMarks.appendChild(
      animLabEl('div', 'position:absolute;top:0;width:3px;height:8px;margin-left:-1px;background:#fc4;left:' + left + '%')
    );
  }
}

// Saves the posed clip, the hand-made keys of every clip (js/dev/anim_poses.js) and the gear mounts.
async function animLabSavePose(source) {
  if (Object.keys(source.poseKeys).length) {
    ANIM_POSES[source.name] = JSON.parse(JSON.stringify(source.poseKeys));
  } else {
    delete ANIM_POSES[source.name];
  }
  if (!(await animLabSave(source))) {
    return;
  }
  const savedPoses = await animLabWriteData('poses', animLabPosesCode());
  const savedMounts = savedPoses && (await animLabWriteData('mounts', animLabMountsCode()));
  if (savedMounts) {
    LAB.status.textContent = 'Saved ' + source.name + ', js/dev/anim_poses.js and js/anim/gear_mounts.js';
  }
}

// Writes a Pose mode data file through the dev server (file: 'poses' or 'mounts'). True when it worked.
async function animLabWriteData(file, code) {
  try {
    const response = await fetch('/__anim_lab/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file, code }),
    });
    const result = await response.json();
    if (!result.ok) {
      throw new Error(result.error);
    }
    return true;
  } catch (error) {
    LAB.status.textContent = 'Saving ' + file + ' failed (is `yarn dev` running?): ' + (error.message || error);
    return false;
  }
}

// Text of js/dev/anim_poses.js for ANIM_POSES.
function animLabPosesCode() {
  const lines = [
    "// Generated by the anim lab (?animlab=1, Pose mode): hand-made bone rotations per clip, applied after the recipe's",
    "// offsets. Don't edit by hand. Per bone, keys {t: seconds, x, y, z: degrees about the parent's axes}, interpolated.",
    'const ANIM_POSES = {',
  ];
  for (const clipName of Object.keys(ANIM_POSES).sort()) {
    lines.push('  ' + clipName + ': {');
    for (const [boneName, keys] of Object.entries(ANIM_POSES[clipName])) {
      lines.push('    ' + boneName + ': [');
      for (const key of keys) {
        lines.push('      { t: ' + key.t + ', x: ' + key.x + ', y: ' + key.y + ', z: ' + key.z + ' },');
      }
      lines.push('    ],');
    }
    lines.push('  },');
  }
  lines.push('};');
  return lines.join('\n') + '\n';
}

// Text of js/anim/gear_mounts.js for GEAR_MOUNTS.
function animLabMountsCode() {
  const lines = [
    "// Generated by the anim lab (?animlab=1, Pose mode): where strapped gear sits on its bone. Don't edit by hand.",
    "// position: bone units, without the arm's length scale; rotation: degrees (x, y, z).",
  ];
  for (const mountId of Object.keys(GEAR_MOUNTS).sort()) {
    const mount = GEAR_MOUNTS[mountId];
    lines.push(
      "defGearMount('" +
        mountId +
        "', { position: [" +
        mount.position.join(', ') +
        '], rotation: [' +
        mount.rotation.join(', ') +
        '] });'
    );
  }
  return lines.join('\n') + '\n';
}

// --- Export ---

// Text of js/anim/clips/<name>.js for a source.
function animLabCode(source) {
  const data = source.data;
  return (
    '// Generated by the anim lab from ' +
    animLabCleanName(source.fileName) +
    ". Don't edit by hand: convert the source again.\n" +
    "defAnimClip('" +
    source.name +
    "', {\n" +
    '  fps: ' +
    data.fps +
    ',\n' +
    '  loop: ' +
    data.loop +
    ',\n' +
    '  stride: ' +
    data.stride +
    ',\n' +
    '  markers: ' +
    JSON.stringify(data.markers) +
    ',\n' +
    '  rot: [' +
    data.rot.join(',') +
    '],\n' +
    '  root: [' +
    data.root.join(',') +
    '],\n' +
    '});\n'
  );
}

// Writes the clip into the project through the dev server (yarn dev).
async function animLabSave(source) {
  if (source.warning) {
    LAB.status.textContent = source.name + ': ' + source.warning;
    return false;
  }
  try {
    const response = await fetch('/__anim_lab/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: source.name, code: animLabCode(source) }),
    });
    const result = await response.json();
    if (!result.ok) {
      throw new Error(result.error);
    }
    LAB.status.textContent = 'Saved js/anim/clips/' + source.name + '.js (' + result.clips + ' clips in the manifest)';
    return true;
  } catch (error) {
    LAB.status.textContent = 'Save failed (is `yarn dev` running?): ' + (error.message || error) + '\nUse Download instead.';
    return false;
  }
}

// Saves every loaded source.
async function animLabSaveAll() {
  let saved = 0;
  for (const source of LAB.sources) {
    if (await animLabSave(source)) {
      saved++;
    }
  }
  LAB.status.textContent = 'Saved ' + saved + ' of ' + LAB.sources.length + ' clips.';
}

// Downloads the clip file (to copy into js/anim/clips/ and list in js/anim/clip_manifest.js).
function animLabDownload(source) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([animLabCode(source)], { type: 'text/javascript' }));
  link.download = source.name + '.js';
  link.click();
  URL.revokeObjectURL(link.href);
}
