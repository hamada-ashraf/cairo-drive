/* ============================================================
   شارع القاهرة — ديمو (v2)
   موديلات 3D حقيقية CC0 من Kenney (city kit + car kit + mini characters)
   مع إضاءة وظلال ومحرك GLTF. كل الترخيص مذكور في README.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('c');
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ---------------- renderer ---------------- */
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var HAZE = 0xd8c5a2;
  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 70, 240);

  var camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 600);

  var hemi = new THREE.HemisphereLight(0xffe6c2, 0x7a6a52, 0.72);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffd9a8, 1.75);
  sun.position.set(-38, 55, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  var sc = sun.shadow.camera;
  sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 160;
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 4;
  scene.add(sun);
  scene.add(sun.target);
  scene.add(new THREE.AmbientLight(0xffffff, 0.22));

  var skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5f92bf) }, bot: { value: new THREE.Color(0xf0d8ae) } },
    vertexShader: 'varying float h; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); h = normalize(wp.xyz).y; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float h; void main(){ float t = clamp(h*1.6+0.18,0.0,1.0); gl_FragColor = vec4(mix(bot,top,t),1.0); }'
  });
  var sky = new THREE.Mesh(new THREE.SphereGeometry(320, 20, 14), skyMat);
  scene.add(sky);

  var world = new THREE.Group();
  scene.add(world);

  /* ---------------- ground textures ---------------- */
  function cvs(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function makeTex(c, rx, ry) {
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx || ry) t.repeat.set(rx || 1, ry || 1);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }
  var asphaltTex = (function () {
    var c = cvs(256, 256), x = c.getContext('2d');
    x.fillStyle = '#33322f'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 6000; i++) {
      var g = Math.random();
      x.fillStyle = 'rgba(' + (110 + g * 90 | 0) + ',' + (106 + g * 88 | 0) + ',' + (98 + g * 84 | 0) + ',' + (0.02 + Math.random() * 0.09).toFixed(3) + ')';
      x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    for (var k = 0; k < 10; k++) {
      x.fillStyle = 'rgba(22,22,22,' + (0.06 + Math.random() * 0.12).toFixed(2) + ')';
      x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 30, 8 + Math.random() * 18, Math.random() * 3, 0, 6.3); x.fill();
    }
    return makeTex(c, 4, 30);
  })();
  var pavingTex = (function () {
    var c = cvs(256, 256), x = c.getContext('2d');
    x.fillStyle = '#a89a80'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 3000; i++) {
      x.fillStyle = 'rgba(' + (140 + Math.random() * 60 | 0) + ',' + (130 + Math.random() * 55 | 0) + ',' + (112 + Math.random() * 50 | 0) + ',' + (0.05 + Math.random() * 0.12).toFixed(3) + ')';
      x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    x.strokeStyle = 'rgba(110,100,84,.6)'; x.lineWidth = 2;
    for (var j = 0; j <= 256; j += 64) { x.beginPath(); x.moveTo(j, 0); x.lineTo(j, 256); x.stroke(); x.beginPath(); x.moveTo(0, j); x.lineTo(256, j); x.stroke(); }
    return makeTex(c, 3, 40);
  })();

  /* ---------------- arabic signs ---------------- */
  var SHOPS = [
    ['كشري التحرير', 'KOSHARY'], ['قهوة بلدي', 'AHWA'], ['بقالة الأمانة', 'GROCERY'],
    ['صيدلية النور', 'PHARMACY'], ['حلاق الأسطى حسن', 'BARBER'], ['فرن العيش', 'BAKERY'],
    ['عصير فريش', 'JUICE'], ['موبايلات النور', 'MOBILE'], ['قطع غيار', 'SPARE PARTS'],
    ['سمك بلدي', 'FISH'], ['فول وطعمية', 'FOUL'], ['مكتبة الأمل', 'BOOKS'],
    ['جزم وأحذية', 'SHOES'], ['مطعم الشرق', 'RESTAURANT']
  ];
  function signTex(text, sub) {
    var c = cvs(512, 128), x = c.getContext('2d');
    var bg = pick(['#a8261d', '#123a6b', '#0f5b3a', '#171717', '#b8570f', '#3a2a6b']);
    x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
    x.strokeStyle = 'rgba(255,248,224,.85)'; x.lineWidth = 6; x.strokeRect(9, 9, 494, 110);
    x.fillStyle = '#fff8e0'; x.textAlign = 'center'; x.textBaseline = 'middle';
    try { x.direction = 'rtl'; } catch (e) { }
    var size = 60;
    x.font = '700 ' + size + 'px Tahoma, "Noto Naskh Arabic", "Segoe UI", Arial, sans-serif';
    while (x.measureText(text).width > 440 && size > 24) {
      size -= 3;
      x.font = '700 ' + size + 'px Tahoma, "Noto Naskh Arabic", "Segoe UI", Arial, sans-serif';
    }
    x.fillText(text, 256, sub ? 56 : 64);
    if (sub) {
      x.font = '500 20px Arial, sans-serif';
      x.fillStyle = 'rgba(255,248,224,.72)';
      x.fillText(sub, 256, 102);
    }
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ---------------- model loading ---------------- */
  var MANIFEST = {
    buildings: ['building-a', 'building-c', 'building-e', 'building-g', 'building-i', 'building-k', 'building-m', 'building-skyscraper-a', 'building-skyscraper-c'],
    cars: ['sedan', 'van', 'taxi', 'hatchback-sports'],
    chars: ['character-male-a', 'character-male-c', 'character-female-a', 'character-female-c'],
    props: ['detail-awning', 'detail-parasol-a']
  };
  var M = { buildings: {}, cars: {}, chars: {}, props: {} };
  var loadTotal = 0, loadDone = 0;
  var bar = $('bar'), loadingEl = $('loading'), startBtn = $('start');

  function eachAsset(fn) {
    Object.keys(MANIFEST).forEach(function (cat) {
      MANIFEST[cat].forEach(function (name) { loadTotal++; fn(cat, name); });
    });
  }

  function loadAll(done) {
    var loader = new THREE.GLTFLoader();
    var failed = [];
    eachAsset(function (cat, name) {
      loader.load('assets/' + name + '.glb', function (gltf) {
        var root = gltf.scene;
        var box = new THREE.Box3().setFromObject(root);
        var size = box.getSize(new THREE.Vector3());
        root.traverse(function (o) {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.material) { o.material.roughness = Math.min(1, (o.material.roughness || 0.8) + 0.1); }
          }
        });
        M[cat][name] = { scene: root, clips: gltf.animations || [], size: size, min: box.min.clone() };
        loadDone++;
        bar.style.width = Math.round(loadDone / loadTotal * 100) + '%';
        loadingEl.textContent = 'بيتحمّل الموديلات… ' + loadDone + '/' + loadTotal;
        if (loadDone + failed.length === loadTotal) finish();
      }, undefined, function () {
        failed.push(cat + '/' + name);
        loadDone++;
        if (loadDone === loadTotal) finish();
      });
    });
    function finish() {
      if (failed.length) { loadingEl.textContent = 'فشل تحميل: ' + failed.join(', '); return; }
      done();
    }
  }

  /* ---------------- world ---------------- */
  var ROAD_HALF = 7, WALK = 3.6, HALF_LEN = 120, FACADE = ROAD_HALF + WALK + 0.15;
  var obstacles = [];

  function cloneObj(entry) {
    var o = THREE.SkeletonUtils.clone(entry.scene);
    o.traverse(function (n) {
      if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; n.frustumCulled = true; }
    });
    return o;
  }

  function buildGround() {
    var road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, HALF_LEN * 2), new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.95, metalness: 0.0 }));
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    world.add(road);

    var paveMat = new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.9, metalness: 0.0 });
    for (var i = 0; i < 2; i++) {
      var s = i === 0 ? 1 : -1;
      var sw = new THREE.Mesh(new THREE.BoxGeometry(WALK, 0.2, HALF_LEN * 2), paveMat);
      sw.position.set(s * (ROAD_HALF + WALK / 2), 0.1, 0);
      sw.receiveShadow = true; sw.castShadow = false;
      world.add(sw);
      var curb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, HALF_LEN * 2), new THREE.MeshStandardMaterial({ color: 0xd6ccb6, roughness: 0.85 }));
      curb.position.set(s * (ROAD_HALF + 0.12), 0.12, 0);
      curb.receiveShadow = true;
      world.add(curb);
    }
    // lane markings
    var dashMat = new THREE.MeshStandardMaterial({ color: 0xe8dfc7, roughness: 0.8 });
    var dashGeo = new THREE.PlaneGeometry(0.18, 3.2);
    for (var z = -HALF_LEN + 4; z < HALF_LEN; z += 9) {
      var d = new THREE.Mesh(dashGeo, dashMat);
      d.rotation.x = -Math.PI / 2; d.position.set(0, 0.012, z);
      world.add(d);
    }
    for (var k = 0; k < 7; k++) {
      var st = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 5.4), dashMat);
      st.rotation.x = -Math.PI / 2;
      st.position.set(-6 + k * 2, 0.013, 24);
      world.add(st);
    }
  }

  var BUILDING_NAMES = ['building-a', 'building-c', 'building-e', 'building-g', 'building-i', 'building-k', 'building-m'];
  var SKY_NAMES = ['building-skyscraper-a', 'building-skyscraper-c'];

  function addSignPlane(side, zc, width) {
    var shop = pick(SHOPS);
    var w = Math.min(width * 0.85, 7.5);
    var mat = new THREE.MeshStandardMaterial({ map: signTex(shop[0], shop[1]), roughness: 0.7, metalness: 0.0 });
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.05), mat);
    sign.position.set(side * (FACADE - 0.08), 3.35, zc);
    sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    sign.castShadow = false;
    world.add(sign);
    // hanging board
    var hb = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.8), new THREE.MeshStandardMaterial({ map: signTex(shop[0], ''), roughness: 0.7, side: THREE.DoubleSide }));
    hb.position.set(side * (FACADE - 1.0), 4.25, zc + w * 0.42);
    world.add(hb);
  }

  function placeBuilding(side, z0, name) {
    var entry = M.buildings[name];
    if (!entry) return z0;
    var isSky = name.indexOf('skyscraper') >= 0;
    var targetH = isSky ? rand(30, 44) : rand(11, 24);
    var scale = targetH / entry.size.y;
    var wZ = entry.size.x * scale;     // along street after rotation
    var dX = entry.size.z * scale;     // depth
    var obj = cloneObj(entry);
    var tint = new THREE.Color().setHSL(rand(0.05, 0.095), rand(0.35, 0.62), rand(0.42, 0.62));
    obj.traverse(function (n) {
      if (n.isMesh && n.material) { n.material = n.material.clone(); n.material.color.copy(tint); }
    });
    obj.scale.setScalar(scale);
    obj.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    obj.position.set(side * (FACADE + dX / 2), 0, z0 + wZ / 2);
    world.add(obj);
    addSignPlane(side, z0 + wZ / 2, wZ);
    // awning prop on some buildings
    if (!isSky && Math.random() < 0.4) {
      var a = M.props['detail-awning'];
      if (a) {
        var aw = cloneObj(a);
        var s2 = 4.2;
        aw.scale.setScalar(s2);
        aw.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        aw.position.set(side * (FACADE - 0.3), 3.15, z0 + wZ / 2 + rand(-2, 2));
        world.add(aw);
      }
    }
    return z0 + wZ;
  }

  function buildStreetSide(side) {
    var z = -HALF_LEN;
    while (z < HALF_LEN - 6) {
      var name;
      if (Math.random() < 0.12) name = pick(SKY_NAMES); else name = pick(BUILDING_NAMES);
      var before = z;
      z = placeBuilding(side, z, name);
      if (z <= before) break;
      z += rand(0.3, 1.6);
    }
  }

  function buildWires() {
    var wireMat = new THREE.MeshStandardMaterial({ color: 0x2b2724, roughness: 1 });
    var zs = [-88, -52, -16, 20, 56, 92];
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i] + rand(-2, 2), y = rand(7.5, 9.5);
      var wire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, FACADE * 2, 5), wireMat);
      wire.rotation.z = Math.PI / 2;
      wire.position.set(0, y, z);
      world.add(wire);
      for (var l = 0; l < 4; l++) {
        var cl = new THREE.Mesh(new THREE.PlaneGeometry(rand(0.45, 0.75), rand(0.5, 0.9)),
          new THREE.MeshStandardMaterial({ color: pick([0xd45b4a, 0x4a86c8, 0xe8d7a8, 0x63b57a, 0xe08ab0, 0xf0f0e6]), roughness: 0.9, side: THREE.DoubleSide }));
        cl.position.set(rand(-8, 8), y - 0.45, z + 0.04);
        world.add(cl);
      }
    }
  }

  function makeCar(name, x, z, ry, scaleTo) {
    var entry = M.cars[name];
    if (!entry) return null;
    var scale = scaleTo / entry.size.z;
    var o = cloneObj(entry);
    o.scale.setScalar(scale);
    o.position.set(x, -entry.min.y * scale, z);
    o.rotation.y = ry || 0;
    world.add(o);
    var wheels = [];
    o.traverse(function (n) { if (n.name && n.name.indexOf('wheel') === 0) wheels.push(n); });
    obstacles.push({ x: x, z: z, r: 2.2 });
    return { obj: o, wheels: wheels, scale: scale };
  }

  function makeChar(name, x, z, ry, scaleTo) {
    var entry = M.chars[name];
    if (!entry) return null;
    var scale = scaleTo / entry.size.y;
    var o = cloneObj(entry);
    o.scale.setScalar(scale);
    o.position.set(x, 0, z);
    o.rotation.y = ry || 0;
    world.add(o);
    var mixer = new THREE.AnimationMixer(o);
    var acts = {};
    entry.clips.forEach(function (c) { acts[c.name] = mixer.clipAction(c); });
    return { obj: o, mixer: mixer, acts: acts, scale: scale };
  }

  /* ---------------- characters ---------------- */
  function playClip(c, name, fade) {
    if (!c || !c.acts || !c.acts[name] || c.current === name) return;
    var next = c.acts[name];
    var prev = c.current ? c.acts[c.current] : null;
    next.reset();
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.play();
    if (prev) next.crossFadeFrom(prev, fade || 0.2, false);
    c.current = name;
  }

  var player = { x: 6.6, z: 51, yaw: 0, phase: 0, speed: 0, stepTimer: 0 };
  var playerChar = null;
  var npcs = [];
  var car = { x: 4.6, z: 48.5, yaw: 0, speed: 0 };
  var carObj = null, carWheels = [], carScale = 1.2;
  var driving = false;

  function buildWorld() {
    buildGround();
    buildStreetSide(1);
    buildStreetSide(-1);
    buildWires();

    // drivable sedan
    var c = makeCar('sedan', car.x, car.z, 0, 2.55 * 1.2);
    carObj = c.obj; carWheels = c.wheels; carScale = c.scale;
    obstacles.pop(); // drivable car is not a static obstacle
    // parked
    makeCar('van', -3.7, 30, Math.PI, 2.75 * 1.45);
    makeCar('taxi', 3.7, 22, 0, 2.55 * 1.2);
    makeCar('hatchback-sports', -3.7, 62, Math.PI, 2.55 * 1.15);
    makeCar('van', 3.7, -64, 0, 2.75 * 1.45);
    makeCar('taxi', -3.7, -92, Math.PI, 2.55 * 1.2);

    // player
    playerChar = makeChar('character-male-a', player.x, player.z, 0, 1.78);
    playClip(playerChar, 'idle', 0);

    // pedestrians
    var names = ['character-male-c', 'character-female-a', 'character-female-c', 'character-male-a'];
    var spots = [[8.3, 40, 1], [8.8, 24, -1], [9.2, 66, -1], [-8.3, 44, 1], [-8.8, 6, -1], [8.2, -14, 1], [-8.4, -40, 1]];
    for (var i = 0; i < spots.length; i++) {
      var n = makeChar(names[i % names.length], spots[i][0], spots[i][1], spots[i][2] > 0 ? 0 : Math.PI, 1.74);
      n.dir = spots[i][2];
      n.speed = rand(1.0, 1.5);
      n.phase = Math.random() * 6;
      playClip(n, 'walk', 0);
      npcs.push(n);
    }
  }

  function updateNpcs(dt) {
    for (var i = 0; i < npcs.length; i++) {
      var n = npcs[i];
      n.obj.position.z += n.dir * n.speed * dt;
      n.obj.position.y = groundY(n.obj.position.x);
      if (n.obj.position.z > HALF_LEN - 4) n.obj.position.z = -HALF_LEN + 4;
      if (n.obj.position.z < -HALF_LEN + 4) n.obj.position.z = HALF_LEN - 4;
      n.mixer.update(dt);
    }
  }

  /* ---------------- audio ---------------- */
  var Snd = {
    ctx: null, master: null, engGain: null, engOsc: null, ready: false,
    init: function () {
      if (this.ctx) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(ctx.destination);
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 430;
      var g = ctx.createGain(); g.gain.value = 0.26;
      src.connect(lp); lp.connect(g); g.connect(this.master); src.start();
      this.engOsc = ctx.createOscillator(); this.engOsc.type = 'sawtooth'; this.engOsc.frequency.value = 52;
      var ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 320;
      this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
      this.engOsc.connect(ef); ef.connect(this.engGain); this.engGain.connect(this.master); this.engOsc.start();
      this.ready = true;
      this.nextHorn();
    },
    nextHorn: function () {
      var self = this;
      if (!this.ctx) return;
      setTimeout(function () { self.horn(0.04 + Math.random() * 0.04, rand(280, 470)); self.nextHorn(); }, rand(4000, 10000));
    },
    horn: function (vol, freq) {
      if (!this.ctx) return;
      var ctx = this.ctx, t = ctx.currentTime;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol || 0.16, t + 0.02);
      g.gain.setValueAtTime(vol || 0.16, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      g.connect(this.master);
      [1, 1.26].forEach(function (m) {
        var o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = (freq || 400) * m;
        o.connect(g); o.start(t); o.stop(t + 0.32);
      });
    },
    step: function () {
      if (!this.ctx) return;
      var ctx = this.ctx, t = ctx.currentTime;
      var len = Math.floor(ctx.sampleRate * 0.07);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.1;
      var g = ctx.createGain(); g.gain.value = 0.15;
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t);
    },
    engine: function (speed) {
      if (!this.ctx || !this.engGain) return;
      var t = this.ctx.currentTime;
      var v = Math.min(Math.abs(speed) / 20, 1);
      this.engGain.gain.setTargetAtTime(v > 0.02 ? 0.05 + v * 0.09 : 0, t, 0.1);
      this.engOsc.frequency.setTargetAtTime(46 + v * 95, t, 0.12);
    }
  };

  /* ---------------- input ---------------- */
  var input = { x: 0, y: 0 };
  var keys = {};
  var stickEl = $('stick'), knob = $('knob');
  var stickId = null, cx = 0, cy = 0;
  function stickMove(e) {
    var dx = e.clientX - cx, dy = e.clientY - cy;
    var R = 52, d = Math.hypot(dx, dy) || 0.0001;
    var k = Math.min(1, d / R), nx = dx / d, ny = dy / d;
    input.x = nx * k; input.y = ny * k;
    knob.style.transform = 'translate(' + (nx * R * k) + 'px,' + (ny * R * k) + 'px)';
  }
  function stickReset() { stickId = null; input.x = 0; input.y = 0; knob.style.transform = 'translate(0,0)'; }
  stickEl.addEventListener('pointerdown', function (e) {
    var r = stickEl.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    stickId = e.pointerId;
    try { stickEl.setPointerCapture(e.pointerId); } catch (err) { }
    stickMove(e); e.preventDefault();
  });
  stickEl.addEventListener('pointermove', function (e) { if (e.pointerId === stickId) stickMove(e); });
  stickEl.addEventListener('pointerup', stickReset);
  stickEl.addEventListener('pointercancel', stickReset);
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'KeyE' || e.code === 'Enter') toggleCar();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------------- gameplay ---------------- */
  var camLook = new THREE.Vector3(player.x, 1.4, player.z - 2);
  var camPos = new THREE.Vector3(player.x, 3.4, player.z + 6.6);
  var ctxBtn = $('ctxBtn'), hornBtn = $('horn'), hintEl = $('hint');
  var started = false;
  var MODEL_YAW = Math.PI;

  function groundY(x) { return Math.abs(x) > ROAD_HALF ? 0.2 : 0; }
  function nearCar() { return Math.hypot(player.x - car.x, player.z - car.z) < 3.6; }

  function toggleCar() {
    if (!started) return;
    if (driving) {
      driving = false;
      player.x = car.x - Math.cos(car.yaw) * 2.0;
      player.z = car.z + Math.sin(car.yaw) * 2.0;
      player.yaw = car.yaw;
      playerChar.obj.position.set(player.x, groundY(player.x), player.z);
      playerChar.obj.visible = true;
      playClip(playerChar, 'idle', 0.2);
    } else if (nearCar()) {
      driving = true;
      car.speed = 0;
      playClip(playerChar, 'drive', 0.2);
      playerChar.obj.visible = false;
    }
  }
  ctxBtn.addEventListener('click', toggleCar);
  hornBtn.addEventListener('click', function () { Snd.horn(0.18, 400); });

  function updatePlayer(dt) {
    var kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    var ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    var mx = input.x + kx, my = input.y + ky;
    var mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; mag = 1; }
    var run = keys.ShiftLeft || keys.ShiftRight;
    var speed = (mag > 0.06) ? (run ? 6.0 : 3.3) * Math.min(1, mag) : 0;

    if (speed > 0.06) {
      var l = Math.hypot(mx, my) || 1;
      player.x += (mx / l) * speed * dt;
      player.z += (my / l) * speed * dt;
      var targetYaw = Math.atan2(-(mx / l), -(my / l));
      var diff = ((targetYaw - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      player.yaw += diff * Math.min(1, dt * 12);
      player.stepTimer += dt * speed;
      if (player.stepTimer > 1.45) { player.stepTimer = 0; Snd.step(); }
      playClip(playerChar, run ? 'sprint' : 'walk', 0.2);
    } else {
      playClip(playerChar, 'idle', 0.25);
      player.stepTimer = 0;
    }
    player.speed = speed;

    player.x = clamp(player.x, -FACADE + 0.5, FACADE - 0.5);
    player.z = clamp(player.z, -HALF_LEN + 2, HALF_LEN - 2);
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      var dx = player.x - o.x, dz = player.z - o.z;
      var d = Math.hypot(dx, dz);
      if (d < o.r && d > 0.0001) { player.x = o.x + (dx / d) * o.r; player.z = o.z + (dz / d) * o.r; }
    }
    playerChar.obj.position.set(player.x, groundY(player.x), player.z);
    playerChar.obj.rotation.y = player.yaw + MODEL_YAW;
    playerChar.mixer.update(dt);
  }

  function updateCar(dt) {
    var kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    var ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    var sx = clamp(input.x + kx, -1, 1);
    var sy = clamp(input.y + ky, -1, 1);
    var throttle = -sy;
    if (throttle > 0.05) car.speed += throttle * 10 * dt;
    else if (throttle < -0.05) car.speed += throttle * 14 * dt;
    car.speed *= (1 - 0.55 * dt);
    car.speed = clamp(car.speed, -7, 20);
    if (Math.abs(car.speed) < 0.06) car.speed = 0;
    car.yaw -= sx * 1.7 * dt * clamp(Math.abs(car.speed) / 6, 0, 1.4) * Math.sign(car.speed || 1);
    car.x += -Math.sin(car.yaw) * car.speed * dt;
    car.z += -Math.cos(car.yaw) * car.speed * dt;
    var CX = ROAD_HALF - 0.9;
    if (car.x < -CX) { car.x = -CX; car.speed *= 0.5; }
    if (car.x > CX) { car.x = CX; car.speed *= 0.5; }
    if (car.z < -HALF_LEN + 3) { car.z = -HALF_LEN + 3; car.speed *= 0.2; }
    if (car.z > HALF_LEN - 3) { car.z = HALF_LEN - 3; car.speed *= 0.2; }

    carObj.position.set(car.x, 0, car.z);
    carObj.rotation.y = car.yaw + MODEL_YAW;
    for (var i = 0; i < carWheels.length; i++) carWheels[i].rotation.x += car.speed * dt * 2.2;

    // player sitting in the car
    var off = 0.45;
    playerChar.obj.position.set(
      car.x + Math.cos(car.yaw) * off,
      0.02,
      car.z - Math.sin(car.yaw) * off
    );
    playerChar.obj.rotation.y = car.yaw + MODEL_YAW;
    playerChar.mixer.update(dt);
    Snd.engine(car.speed);
  }

  function updateCamera(dt) {
    var tx, ty, tz, dist, height, yaw;
    if (driving) { tx = car.x; ty = 0; tz = car.z; yaw = car.yaw; dist = 10.4; height = 4.9; }
    else { tx = player.x; ty = groundY(player.x); tz = player.z; yaw = 0; dist = 9.0; height = 4.3; }
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    var v = new THREE.Vector3(tx - fx * dist, ty + height, tz - fz * dist);
    camPos.lerp(v, 1 - Math.exp(-6 * dt));
    camPos.x = clamp(camPos.x, -7.4, 7.4);
    camPos.z = clamp(camPos.z, -HALF_LEN + 2, HALF_LEN - 2);
    camPos.y = Math.max(camPos.y, 1.7);
    camera.position.copy(camPos);
    var look = new THREE.Vector3(tx + fx * 2.8, ty + 1.9, tz + fz * 2.8);
    camLook.lerp(look, 1 - Math.exp(-9 * dt));
    camera.lookAt(camLook);

    // keep the shadow camera around the action
    sun.position.set(tx - 32, 52, tz + 26);
    sun.target.position.set(tx, 0, tz);
    sun.target.updateMatrixWorld();
  }

  function updateHud() {
    if (driving) {
      ctxBtn.textContent = 'انزل';
      ctxBtn.classList.add('on');
      hornBtn.classList.add('on');
      hintEl.textContent = 'سوق بالعصا · تحت = فرامل/رجوع';
    } else {
      hornBtn.classList.remove('on');
      if (nearCar()) {
        ctxBtn.textContent = 'اركب';
        ctxBtn.classList.add('on');
        hintEl.textContent = 'اضغط اركب';
      } else {
        ctxBtn.classList.remove('on');
        hintEl.textContent = 'اسحب العصا للمشي';
      }
    }
  }

  /* ---------------- loop ---------------- */
  var clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    var dt = Math.min(clock.getDelta(), 0.05);
    if (started) {
      if (driving) updateCar(dt); else updatePlayer(dt);
      updateNpcs(dt);
      updateCamera(dt);
      updateHud();
    }
    sky.position.set(camera.position.x, 0, camera.position.z);
    renderer.render(scene, camera);
  }

  /* ---------------- boot ---------------- */
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  frame();

  window.CAIRO = { player: function () { return playerChar; }, car: function () { return carObj; }, state: function () { return { driving: driving, x: player.x, z: player.z, carX: car.x, carZ: car.z, clip: playerChar && playerChar.current }; } };

  loadAll(function () {
    buildWorld();
    loadingEl.textContent = 'جاهز';
    startBtn.classList.add('on');
    startBtn.addEventListener('click', function () {
      if (started) return;
      started = true;
      $('overlay').style.display = 'none';
      Snd.init();
      try { if (Snd.ctx && Snd.ctx.state === 'suspended') Snd.ctx.resume(); } catch (e) { }
      hintEl.textContent = 'اسحب العصا للمشي';
    });
  });
})();
