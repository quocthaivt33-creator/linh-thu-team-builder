/* 3D viewer for the Pet page: the selected outfit's model from the game client, its 'wait' (idle) loop,
   drag to rotate, wheel/pinch to zoom, outfit textures swapped like the game does (PETMODEL_TABLE).
   Data: pet3d-data.js (READER_PET3D); models and outfit textures are scripts under pet3d/ loaded on
   demand, so the page works from file:// as well as from a web server. three.js r147 (UMD build) is
   loaded on first use. */
(function () {
  'use strict';
  const VENDOR = ['vendor/three.min.js', 'vendor/GLTFLoader.js', 'vendor/OrbitControls.js'];
  const scripts = {};
  const pending = {};
  let view = null;      // {renderer, scene, camera, controls, clock, ...}
  let shown = null;     // {key, gltf, mixer, outfit, maps, textures}
  let wanted = null;    // outfit name the page currently asks for
  let playing = true;

  function loadScript(src) {
    if (!scripts[src]) {
      scripts[src] = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = () => { delete scripts[src]; reject(new Error('Không tải được ' + src)); };
        document.head.appendChild(s);
      });
    }
    return scripts[src];
  }

  // Model scripts call this with their payload ({glb: base64}); texture scripts with a data URI.
  window.READER_PET3D_LOADED = function (key, payload) {
    if (pending[key]) { pending[key].resolve(payload); delete pending[key]; }
  };
  window.READER_PET3D_TEXTURE = function (key, uri) {
    if (pending['texture:' + key]) { pending['texture:' + key].resolve(uri); delete pending['texture:' + key]; }
  };

  function runScript(id, src) {
    return new Promise((resolve, reject) => {
      pending[id] = {resolve, reject};
      // A data script runs once; loading it again (after a failure) needs a fresh element.
      const s = document.createElement('script');
      s.src = src;
      s.onerror = () => { delete pending[id]; reject(new Error('Không tải được ' + src)); };
      s.onload = () => s.remove();
      document.head.appendChild(s);
    });
  }

  const inflight = {};
  function loadModel(key) {
    if (!inflight[key]) {
      inflight[key] = fetchModel(key);
      inflight[key].then(() => delete inflight[key], () => delete inflight[key]);
    }
    return inflight[key];
  }

  function fetchModel(key) {
    return runScript(key, window.READER_PET3D.models[key].src);
  }

  function webglOK() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  function panel() {
    let el = document.getElementById('readerPet3d');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'readerPet3d';
    el.className = 'reader-pet3d';
    el.style.display = 'none';
    el.innerHTML = '<div class="reader-pet3d-head"><span class="reader-pet3d-title">Mô hình 3D</span>' +
      '<span class="reader-pet3d-tools">' +
      '<button type="button" data-act="play" title="Dừng/chạy động tác đứng chờ">⏸</button>' +
      '<button type="button" data-act="spin" title="Tự xoay">⟳</button>' +
      '<button type="button" data-act="reset" title="Về góc nhìn ban đầu">⌂</button></span></div>' +
      '<div class="reader-pet3d-stage"><div class="reader-pet3d-msg"></div></div>' +
      '<div class="reader-pet3d-hint">Kéo để xoay · cuộn hoặc chụm hai ngón để phóng to · chuột phải để dời</div>';
    const anchor = document.getElementById('outfitSwitcher');
    anchor.parentNode.insertBefore(el, anchor.nextSibling);
    el.addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      if (!b || !view) return;
      if (b.dataset.act === 'play') { playing = !playing; b.textContent = playing ? '⏸' : '▶'; }
      if (b.dataset.act === 'spin') { view.controls.autoRotate = !view.controls.autoRotate; b.classList.toggle('on', view.controls.autoRotate); }
      if (b.dataset.act === 'reset') frame();
      wake();
    });
    return el;
  }

  function message(text) {
    const m = panel().querySelector('.reader-pet3d-msg');
    m.textContent = text || '';
    m.style.display = text ? 'flex' : 'none';
  }

  function setupView() {
    const T = window.THREE;
    const stage = panel().querySelector('.reader-pet3d-stage');
    // An opaque canvas with the backdrop drawn by WebGL: additive glows over a transparent canvas would
    // leave colour where alpha is 0, which browsers drop when compositing, so glows vanished off the body.
    const renderer = new T.WebGLRenderer({antialias: true});
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x3a4358);
    stage.insertBefore(renderer.domElement, stage.firstChild);
    const scene = new T.Scene();
    scene.background = backdrop();
    scene.add(new T.HemisphereLight(0xffffff, 0x8a8f9c, 0.75));
    const sun = new T.DirectionalLight(0xffffff, 0.75);
    sun.position.set(1, 2, 2);
    scene.add(sun);
    const camera = new T.PerspectiveCamera(30, 1, 0.1, 10000);
    const controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.2;
    controls.addEventListener('start', () => {
      controls.autoRotate = false;
      panel().querySelector('[data-act="spin"]').classList.remove('on');
    });
    controls.addEventListener('change', wake);
    panel().querySelector('[data-act="spin"]').classList.add('on');
    view = {renderer, scene, camera, controls, clock: new T.Clock(), running: false, visible: true};
    new ResizeObserver(resize).observe(stage);
    if (window.IntersectionObserver) {
      new IntersectionObserver(es => { view.visible = es[0].isIntersecting; wake(); }).observe(stage);
    }
    document.addEventListener('visibilitychange', wake);
    resize();
  }

  function backdrop() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 102, 0, 128, 102, 190);
    grad.addColorStop(0, '#5d6a86');
    grad.addColorStop(0.55, '#3a4358');
    grad.addColorStop(1, '#252a3a');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new window.THREE.CanvasTexture(c);
    t.encoding = window.THREE.sRGBEncoding;
    return t;
  }

  // Material animations exported from the game file: colour (emissive flashes of glows), alpha and texture
  // offsets. 'clip' tracks follow the idle loop; 'app' tracks run on their own looping clock.
  function sampleTrack(tr, t) {
    const n = tr.values.length;
    if (n === 1) return tr.values[0];
    const p = tr.period || 1;
    let u;
    if (tr.clock === 'clip') {
      u = ((t % p) + p) % p;
    } else {
      const scaled = t * (tr.freq || 1) + (tr.phase || 0);
      if (tr.cycle === 2) u = Math.min(Math.max(scaled, 0), p);
      else if (tr.cycle === 1) { const k = ((scaled % (2 * p)) + 2 * p) % (2 * p); u = k <= p ? k : 2 * p - k; }
      else u = ((scaled % p) + p) % p;
    }
    const f = u / p * (n - 1), i = Math.min(Math.floor(f), n - 2), w = f - i;
    const a = tr.values[i], b = tr.values[i + 1];
    return Array.isArray(a) ? a.map((x, k) => x + (b[k] - x) * w) : a + (b - a) * w;
  }

  function animateMaterials(entry) {
    for (const {m, tracks} of entry.animated) {
      for (const tr of tracks) {
        const v = sampleTrack(tr, tr.clock === 'clip' && entry.action ? entry.action.time : entry.time);
        if (tr.kind === 'color') m.color.setRGB(v[0], v[1], v[2]);
        else if (tr.kind === 'alpha') m.opacity = Math.max(0, Math.min(1, v));
        else if (m.map && m.map === m.userData.ownMap) m.map.offset[tr.kind === 'u' ? 'x' : 'y'] = v;
      }
    }
  }

  function resize() {
    const stage = panel().querySelector('.reader-pet3d-stage');
    const w = stage.clientWidth || 480, h = stage.clientHeight || 360;
    view.renderer.setSize(w, h, false);
    view.renderer.domElement.style.width = '100%';
    view.renderer.domElement.style.height = '100%';
    view.camera.aspect = w / h;
    view.camera.updateProjectionMatrix();
    wake();
  }

  // Render while something moves and the panel is on screen; otherwise sleep.
  function wake() {
    if (!view || view.running) return;
    view.running = true;
    view.clock.getDelta();
    requestAnimationFrame(tick);
  }

  function tick() {
    const active = view.visible && !document.hidden && panel().style.display !== 'none' && shown;
    if (!active) { view.running = false; return; }
    const dt = Math.min(view.clock.getDelta(), 0.1);
    if (playing) {
      if (shown.mixer) shown.mixer.update(dt);
      shown.time += dt;
      animateMaterials(shown);
    }
    view.controls.update();
    view.renderer.render(view.scene, view.camera);
    requestAnimationFrame(tick);
  }

  // Bounding box of the posed model, skinned vertices included (sampled).
  function bounds(root) {
    const T = window.THREE, box = new T.Box3(), v = new T.Vector3();
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh || !o.visible || (o.material && o.material.userData.blend === 'add')) return;
      const pos = o.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 4000));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i);
        if (o.isSkinnedMesh) o.boneTransform(i, v);
        box.expandByPoint(v.applyMatrix4(o.matrixWorld));
      }
    });
    return box;
  }

  function frame() {
    if (!shown) return;
    const T = window.THREE, c = shown.center, size = shown.size;
    const radius = Math.max(size.x, size.y, size.z) * 0.62;
    const dist = radius / Math.sin(T.MathUtils.degToRad(view.camera.fov / 2)) * 1.05;
    view.camera.near = dist / 100;
    view.camera.far = dist * 20;
    view.camera.updateProjectionMatrix();
    view.camera.position.set(c.x + dist * 0.42, c.y + dist * 0.18, c.z + dist * 0.89);
    view.controls.target.copy(c);
    view.controls.minDistance = dist * 0.25;
    view.controls.maxDistance = dist * 4;
    view.controls.update();
    wake();
  }

  function dispose(entry) {
    view.scene.remove(entry.gltf.scene);
    entry.gltf.scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
    Object.values(entry.textures).forEach(t => t && t.dispose());
    Object.values(entry.maps).forEach(t => t && t.dispose());
  }

  // An outfit texture, or null while it loads (the model keeps its own texture until then).
  function texture(entry, key) {
    if (!(key in entry.textures)) {
      entry.textures[key] = null;
      const info = window.READER_PET3D.textures[key];
      if (info) {
        runScript('texture:' + key, info.src).then(uri => new window.THREE.TextureLoader().load(uri, t => {
          t.flipY = false;  // glTF UV convention, like the embedded textures
          t.encoding = window.THREE.sRGBEncoding;
          // Like the embedded textures (and the game): many meshes use UVs outside 0..1.
          t.wrapS = t.wrapT = window.THREE.RepeatWrapping;
          entry.textures[key] = t;
          if (shown === entry) applyOutfit(entry, entry.outfit);
          else t.dispose();
        }), err => console.error(err));
      }
    }
    return entry.textures[key];
  }

  function applyOutfit(entry, outfit) {
    const swaps = outfit.swaps || [];
    entry.gltf.scene.traverse(o => {
      if (!o.isMesh || !o.material) return;
      if (!(o.uuid in entry.maps)) entry.maps[o.uuid] = o.material.map;
      const names = o.userData.nif || [];
      let map = entry.maps[o.uuid];
      swaps.forEach(([node, key]) => { if (names.includes(node)) map = texture(entry, key) || map; });
      if (o.material.map !== map) { o.material.map = map; o.material.needsUpdate = true; }
    });
    entry.outfit = outfit;
    wake();
  }

  function parse(buffer) {
    return new Promise((resolve, reject) => new window.THREE.GLTFLoader().parse(buffer, '', resolve, reject));
  }

  async function show(name) {
    const data = window.READER_PET3D, outfit = data.outfits[name];
    const key = outfit.model;
    if (shown && shown.key === key) { applyOutfit(shown, outfit); return; }
    const kb = data.models[key].kb;
    message('Đang tải mô hình 3D' + (kb ? ' (' + (kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB') + ')' : '') + '…');
    for (const src of VENDOR) await loadScript(src);
    if (!view) setupView();
    const payload = await loadModel(key);
    const bin = atob(payload.glb), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const gltf = await parse(bytes.buffer);
    if (wanted !== name && !(wanted && data.outfits[wanted] && data.outfits[wanted].model === key)) return;
    gltf.scene.traverse(o => {
      // three.js culls a skinned mesh by its bind-pose bounds, which here are in the game's own Z-up
      // space; the posed mesh can lie outside them and would vanish at some view angles.
      if (o.isSkinnedMesh) o.frustumCulled = false;
      const m = o.material;
      if (!m) return;
      if (m.userData.alphaTest) m.alphaTest = m.userData.alphaTest;  // blended and alpha-tested in the game
      if (m.userData.blend === 'add') {
        // Additive glints and glows (Gamebryo ONE or SRC_ALPHA, then ONE). Leave the canvas alpha alone:
        // the canvas is transparent over the CSS backdrop, and adding alpha there would show black quads.
        const T = window.THREE;
        Object.assign(m, {blending: T.CustomBlending, blendEquation: T.AddEquation,
          blendSrc: m.userData.src === 'one' ? T.OneFactor : T.SrcAlphaFactor,
          blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
          depthWrite: false, transparent: true});
      } else if (m.transparent) {
        // Alpha-blended parts write depth in the game unless their NiZBufferProperty turns that off (`zwrite`).
        // GLTFLoader turns it off for every blended material, so a model that is one blended mesh drew its
        // triangles in file order and the body showed over limbs in front of it at some angles.
        m.depthWrite = m.userData.zwrite !== false;
        if (m.depthWrite && !m.alphaTest) m.alphaTest = 1 / 255;  // fully clear texels write no depth
      }
    });
    if (shown) dispose(shown);
    const entry = {key, gltf, maps: {}, textures: {}, mixer: null, action: null, time: 0, animated: []};
    gltf.scene.traverse(o => {
      const m = o.material;
      const tracks = m && (m.userData.anim || []).filter(tr => tr.values && tr.values.length);
      if (!tracks || !tracks.length) return;
      if (m.map && tracks.some(tr => tr.kind === 'u' || tr.kind === 'v')) {
        m.map = m.map.clone();  // textures are shared between materials; offsets are per material
        m.map.needsUpdate = true;
        m.userData.ownMap = m.map;
      }
      entry.animated.push({m, tracks});
    });
    view.scene.add(gltf.scene);
    const box = new window.THREE.Box3();
    if (gltf.animations.length) {
      // Frame the whole idle loop: it can move the body well away from the rest pose.
      entry.mixer = new window.THREE.AnimationMixer(gltf.scene);
      entry.action = entry.mixer.clipAction(gltf.animations[0]);
      entry.action.play();
      const duration = gltf.animations[0].duration;
      for (const f of [0, 0.25, 0.5, 0.75]) {
        entry.mixer.setTime(duration * f);
        box.union(bounds(gltf.scene));
      }
      entry.mixer.setTime(0);
      animateMaterials(entry);
    } else {
      animateMaterials(entry);
      box.copy(bounds(gltf.scene));
    }
    entry.center = box.getCenter(new window.THREE.Vector3());
    entry.size = box.getSize(new window.THREE.Vector3());
    shown = entry;
    applyOutfit(entry, data.outfits[wanted] || outfit);
    message('');
    frame();
  }

  // Called by the page whenever the pet or outfit changes (from renderModelDetail).
  window.readerPet3D = function () {
    const data = window.READER_PET3D;
    if (!data || typeof currentPet === 'undefined') return;
    const list = (DATA.outfits && DATA.outfits[currentPet]) || [];
    const o = list[currentOutfitIdx] || null;
    const name = o && data.outfits[o.model] ? o.model : null;
    const el = panel();
    if (!name) { wanted = null; el.style.display = 'none'; return; }
    if (wanted === name) return;
    wanted = name;
    el.style.display = '';
    if (!webglOK()) { message('Trình duyệt này không hiển thị được 3D (WebGL bị tắt).'); return; }
    show(name).catch(err => {
      console.error(err);
      if (wanted === name) message('Không tải được mô hình 3D.');
    });
  };

  const css = document.createElement('style');
  css.textContent = `
.reader-pet3d { margin: 10px 0 14px; border: 1px solid #444; border-radius: 10px; background: #23233a; overflow: hidden; }
.reader-pet3d-head { display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; border-bottom: 1px solid #3a3a52; }
.reader-pet3d-title { color: #ffd700; font-weight: bold; font-size: 14px; }
.reader-pet3d-tools button { margin-left: 6px; width: 30px; height: 26px; border: 1px solid #555; border-radius: 6px; background: #2f2f48; color: #ddd; cursor: pointer; font-size: 14px; line-height: 1; }
.reader-pet3d-tools button:hover { border-color: #999; }
.reader-pet3d-tools button.on { border-color: #ffd700; color: #ffd700; }
.reader-pet3d-stage { position: relative; height: 380px; background: radial-gradient(ellipse at 50% 40%, #5d6a86 0%, #3a4358 55%, #252a3a 100%); touch-action: none; }
.reader-pet3d-stage canvas { display: block; cursor: grab; }
.reader-pet3d-stage canvas:active { cursor: grabbing; }
.reader-pet3d-msg { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; color: #ddd; font-size: 14px; text-align: center; padding: 20px; pointer-events: none; }
.reader-pet3d-hint { padding: 5px 10px; font-size: 11px; color: #888; }
@media (max-width: 700px) { .reader-pet3d-stage { height: 300px; } }`;
  document.head.appendChild(css);
})();
