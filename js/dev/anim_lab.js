// Anim lab (dev tool, open the game with ?animlab=1). Loads Mixamo animations (FBX "Without Skin", or GLB), retargets
// them onto the orc bones (js/anim/clip_registry.js ANIM_BONES) and plays them on a male and a female orc of any class.
// "Save to project" writes js/anim/clips/<name>.js and refreshes js/anim/clip_manifest.js (needs `yarn dev`);
// "Download" saves the same file by hand. Clips also register in the open page, so closing the lab lets you play with them.
// Clip names: <family>_<m|f>_<action>, see clip_registry.js. Developer-only, so its UI is English only (like perf.js).
const ANIM_LAB_ON = new URLSearchParams(location.search).get('animlab') == '1';
const ANIM_LAB_LIBS = [
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/fflate.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/FBXLoader.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js',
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
  time: 0, // preview time, seconds
  playing: true,
  speed: 1,
  classW: 0, // class shown in the preview
  figures: [], // [male, female]
  sourceView: null, // group holding the Mixamo skeleton
  orbit: 0.5, // camera angle around the figures, radians
  distance: 13, // camera distance from the figures
  lastFrame: 0,
};

if (ANIM_LAB_ON) {
  addEventListener('load', animLabStart);
}

// Loads the three.js loaders, builds the overlay and starts its render loop.
async function animLabStart() {
  for (const url of ANIM_LAB_LIBS) {
    await animLabScript(url);
  }
  animLabBuildUi();
  animLabBuildScene();
  animLabSetClass(0);
  LAB.lastFrame = performance.now();
  requestAnimationFrame(animLabFrame);
  await animLabLoadUrls();
}

// Loads the files listed in ?src=url1,url2 (same origin), so a lab session can be reopened with one link. Optional:
// &pick=<part of a clip name> selects it, &at=<seconds> pauses there, &orbit=<radians> turns the camera, &dist=<units> moves it.
async function animLabLoadUrls() {
  const list = new URLSearchParams(location.search).get('src');
  if (!list) {
    return;
  }
  const files = [];
  for (const url of list.split(',')) {
    const response = await fetch(url);
    const blob = await response.blob();
    files.push(new File([blob], url.split('/').pop()));
  }
  await animLabLoadFiles(files);
  const params = new URLSearchParams(location.search);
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
  animLabFrame(performance.now());
  document.title = 'anim lab ready';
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
    'margin:2px;padding:4px 8px;background:#333;color:#eee;border:1px solid #555;border-radius:3px;cursor:pointer',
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
  LAB.playButton = animLabButton('Pause', () => {
    LAB.playing = !LAB.playing;
    LAB.playButton.textContent = LAB.playing ? 'Pause' : 'Play';
  });
  LAB.slider = animLabEl('input', 'flex:1');
  LAB.slider.type = 'range';
  LAB.slider.min = 0;
  LAB.slider.max = 1000;
  LAB.slider.oninput = () => {
    const clip = animLabCurrentClip();
    LAB.time = clip ? (LAB.slider.value / 1000) * clip.dur : 0;
  };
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
  const closeButton = animLabButton('Close (play with these clips)', () => {
    root.remove();
    LAB.closed = true;
  });
  bar.append(LAB.playButton, LAB.slider, LAB.timeLabel, speedSelect, classSelect, closeButton);
  view.appendChild(bar);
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
    return 'Name must be <family>_<m|f>_<action>.';
  }
  if (!ANIM_LAB_FAMILIES.includes(match[1])) {
    return 'Unknown family "' + match[1] + '" (' + ANIM_LAB_FAMILIES.join(', ') + ').';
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
  let dragX = null;
  renderer.domElement.onpointerdown = (event) => {
    dragX = event.clientX;
  };
  addEventListener('pointerup', () => {
    dragX = null;
  });
  renderer.domElement.onwheel = (event) => {
    LAB.distance = Math.min(30, Math.max(4, LAB.distance * (event.deltaY > 0 ? 1.1 : 0.9)));
  };
  renderer.domElement.onpointermove = (event) => {
    if (dragX != null) {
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

// The runtime clip of the selected animation, or null.
function animLabCurrentClip() {
  return LAB.current ? ANIM_CLIPS[LAB.current.name] || null : null;
}

// Poses both orcs at the given clip time with the game's own sampler and writer. A male clip on the female orc gets
// the female gait the game adds (only to loops, like locomotion).
function animLabPoseFigures(clip, time) {
  const isMaleClip = /^[a-z]+_m_/.test(clip.name);
  for (const figure of LAB.figures) {
    const state = animState(figure);
    animSample(clip, time, state.pose);
    const fem = state.fem;
    if (fem && isMaleClip && clip.loop) {
      animFemaleGait(state.pose, time / clip.dur);
    }
    animWritePose(figure.userData, state, state.pose);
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
        const model = new THREE.FBXLoader().parse(buffer, '');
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

// Registers one loaded animation: finds its bones, reads the rest pose, guesses loop / markers and converts it.
function animLabAddSource(name, fileName, model, clip) {
  if (!clip) {
    throw new Error('no animation in the file');
  }
  const bones = animLabFindBones(model);
  const missing = ANIM_LAB_SOURCE_BONES.filter((boneName) => !bones[boneName]);
  if (missing.length) {
    throw new Error('missing Mixamo bones: ' + missing.join(', '));
  }
  // A model shared by several GLB clips gets its own copy, so each mixer keeps its rest pose.
  const ownModel = LAB.sources.some((source) => source.model === model) ? model.clone(true) : model;
  const ownBones = ownModel === model ? bones : animLabFindBones(ownModel);
  const rest = animLabReadBones(ownModel, ownBones);
  const mixer = new THREE.AnimationMixer(ownModel);
  mixer.clipAction(clip).play();
  const action = /^[a-z]+_[mf]_(.+)$/.exec(name);
  const actionName = action ? action[1] : name;
  const source = {
    name,
    fileName,
    model: ownModel,
    bones: ownBones,
    rest,
    clip,
    mixer,
    loop: /^(idle|walk|run)/.test(actionName),
    mirror: true,
    stride: 0,
    markers: {},
    warning: '',
  };
  const frames = animLabSampleFrames(source);
  source.stride = /^(walk|run)/.test(actionName) ? animLabGuessStride(source, frames) : 0;
  animLabGuessMarkers(source, frames, actionName);
  LAB.sources.push(source);
  animLabReconvert(source);
  if (!LAB.current) {
    animLabSelect(source);
  }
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
// hips, times the clip length.
function animLabGuessStride(source, frames) {
  let distance = 0;
  for (let frame = 1; frame < frames.length; frame++) {
    const before = frames[frame - 1];
    const now = frames[frame];
    const side = now.LeftFoot.position.y < now.RightFoot.position.y ? 'LeftFoot' : 'RightFoot';
    const relativeNow = now[side].position.z - now.Hips.position.z;
    const relativeBefore = before[side].position.z - before.Hips.position.z;
    distance += Math.max(0, relativeBefore - relativeNow);
  }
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
      rot.push(Math.round(local.x * 1000), Math.round(local.y * 1000), Math.round(local.z * 1000), Math.round(local.w * 1000));
    }
    const hipOffset = bonesNow.Hips.position.clone().sub(rest.Hips.position).multiplyScalar(hipScale);
    if (source.mirror) {
      hipOffset.x = -hipOffset.x;
    }
    root.push(Math.round(hipOffset.x * 1000), Math.round(hipOffset.y * 1000), Math.round(hipOffset.z * 1000));
  }
  const markers = {};
  for (const [marker, seconds] of Object.entries(source.markers)) {
    markers[marker] = seconds;
  }
  return { fps: ANIM_LAB_FPS, loop: source.loop, stride: source.stride, markers, rot, root };
}

// Selects a source for the settings panel and the preview (shows its Mixamo skeleton next to the orcs).
function animLabSelect(source) {
  LAB.current = source;
  LAB.time = 0;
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
