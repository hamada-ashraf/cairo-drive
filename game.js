/* ============================================================
   شارع القاهرة — ديمو v3 (ستايل أقرب للواقع)
   تكستشرات: ambientCG (CC0) — أسفلت/رصيف/محارة/طوب
   سماء وإضاءة بيئية: Poly Haven HDRI (CC0)
   شخصيات: kayquer/low-poly-characters (CC0)
   عربيات: Kenney Car Kit (CC0)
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
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var HAZE = 0xd9c8ab;
  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 80, 260);
  var camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 700);

  /* ---------------- lights ---------------- */
  var hemi = new THREE.HemisphereLight(0xcfe0f0, 0x8a7358, 0.42);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffdfb0, 1.95);
  sun.position.set(-45, 60, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera;
  sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 170;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);

  var world = new THREE.Group();
  scene.add(world);

  /* ---------------- textures ---------------- */
  var TL = new THREE.TextureLoader();
  function loadTex(url, rx, ry, srgb) {
    var t = TL.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    if (srgb !== false) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  var texAsphalt = loadTex('assets/tex/asphalt.jpg', 3, 24);
  var texPaving = loadTex('assets/tex/paving.jpg', 3, 36);
  var texPlaster = loadTex('assets/tex/plaster.jpg', 3, 5);
  var texBricks = loadTex('assets/tex/bricks.jpg', 4, 6);

  // sky + environment from the HDRI (converted to equirect jpg)
  var skyTex = new THREE.TextureLoader().load('assets/tex/sky.jpg', function () {
    skyTex.mapping = THREE.EquirectangularReflectionMapping;
    skyTex.encoding = THREE.sRGBEncoding;
    scene.background = skyTex;
    var pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    scene.environment = pmrem.fromEquirectangular(skyTex).texture;
  });

  /* ---------------- arabic signs ---------------- */
  var SHOPS = [
    ['كشري التحرير', 'KOSHARY'], ['قهوة بلدي', 'AHWA'], ['بقالة الأمانة', 'GROCERY'],
    ['صيدلية النور', 'PHARMACY'], ['حلاق الأسطى حسن', 'BARBER'], ['فرن العيش', 'BAKERY'],
    ['عصير فريش', 'JUICE'], ['موبايلات النور', 'MOBILE'], ['قطع غيار', 'SPARE PARTS'],
    ['سمك بلدي', 'FISH'], ['فول وطعمية', 'FOUL'], ['مكتبة الأمل', 'BOOKS'],
    ['جزم وأحذية', 'SHOES'], ['مطعم الشرق', 'RESTAURANT'], ['كشرى أبو طارق', 'KOSHARY']
  ];
  function signTex(text, sub) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    var x = c.getContext('2d');
    var bg = pick(['#8e1f18', '#0f2f57', '#0d4a30', '#141414', '#a34a0c', '#2e2359']);
    x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
    x.strokeStyle = 'rgba(255,248,224,.85)'; x.lineWidth = 5; x.strokeRect(8, 8, 496, 112);
    x.fillStyle = '#fff8e0'; x.textAlign = 'center'; x.textBaseline = 'middle';
    try { x.direction = 'rtl'; } catch (e) { }
    var size = 58;
    x.font = '700 ' + size + 'px Tahoma, "Noto Naskh Arabic", "Segoe UI", Arial, sans-serif';
    while (x.measureText(text).width > 440 && size > 24) {
      size -= 3;
      x.font = '700 ' + size + 'px Tahoma, "Noto Naskh Arabic", "Segoe UI", Arial, sans-serif';
    }
    x.fillText(text, 256, sub ? 54 : 64);
    if (sub) {
      x.font = '500 20px Arial, sans-serif';
      x.fillStyle = 'rgba(255,248,224,.7)';
      x.fillText(sub, 256, 102);
    }
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ---------------- instancing helper ---------------- */
  var INST = {};
  function instAdd(kind, x, y, z, sx, sy, sz, ry, rz, color) {
    (INST[kind] = INST[kind] || []).push({ x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, ry: ry || 0, rz: rz || 0, color: color || 0xffffff });
  }
  function buildInstances() {
    var GEO = {
      glass: new THREE.PlaneGeometry(1.1, 1.5),
      frame: new THREE.BoxGeometry(1.26, 1.66, 0.1),
      slab: new THREE.BoxGeometry(1.9, 0.14, 1.0),
      rail: new THREE.BoxGeometry(1.9, 0.9, 0.06),
      railSide: new THREE.BoxGeometry(0.06, 0.9, 1.0),
      ac: new THREE.BoxGeometry(0.72, 0.52, 0.36),
      dish: new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12),
      tank: new THREE.CylinderGeometry(0.55, 0.55, 1.1, 10),
      laundry: new THREE.PlaneGeometry(1, 1)
    };
    var MATS = {
      glass: new THREE.MeshStandardMaterial({ color: 0x0e1519, roughness: 0.28, metalness: 0.45, envMapIntensity: 0.55 }),
      frame: new THREE.MeshStandardMaterial({ color: 0xb0a086, roughness: 0.9 }),
      slab: new THREE.MeshStandardMaterial({ color: 0x9c8a6e, roughness: 0.92 }),
      rail: new THREE.MeshStandardMaterial({ color: 0x3b3a36, roughness: 0.6, metalness: 0.5 }),
      railSide: new THREE.MeshStandardMaterial({ color: 0x3b3a36, roughness: 0.6, metalness: 0.5 }),
      ac: new THREE.MeshStandardMaterial({ color: 0xd7d4c9, roughness: 0.7, metalness: 0.2 }),
      dish: new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.6, metalness: 0.3 }),
      tank: new THREE.MeshStandardMaterial({ color: 0xcfc8b6, roughness: 0.85 }),
      laundry: new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide })
    };
    Object.keys(INST).forEach(function (kind) {
      var items = INST[kind];
      var mesh = new THREE.InstancedMesh(GEO[kind], MATS[kind], items.length);
      var d = new THREE.Object3D(), col = new THREE.Color();
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(0, it.ry, it.rz);
        d.scale.set(it.sx, it.sy, it.sz);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
        if (mesh.instanceColor || kind === 'laundry') mesh.setColorAt(i, col.set(it.color));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = kind !== 'glass' && kind !== 'laundry';
      mesh.receiveShadow = true;
      world.add(mesh);
    });
  }

  /* ---------------- street ---------------- */
  var ROAD_HALF = 7, WALK = 3.6, HALF_LEN = 120, FACADE = ROAD_HALF + WALK + 0.15;
  var obstacles = [];

  function buildGround() {
    var road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, HALF_LEN * 2),
      new THREE.MeshStandardMaterial({ map: texAsphalt, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.35 }));
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    world.add(road);

    var paveMat = new THREE.MeshStandardMaterial({ map: texPaving, color: 0xa89680, roughness: 0.9, envMapIntensity: 0.25 });
    for (var i = 0; i < 2; i++) {
      var s = i === 0 ? 1 : -1;
      var sw = new THREE.Mesh(new THREE.BoxGeometry(WALK, 0.2, HALF_LEN * 2), paveMat);
      sw.position.set(s * (ROAD_HALF + WALK / 2), 0.1, 0);
      sw.receiveShadow = true;
      world.add(sw);
      var curb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, HALF_LEN * 2),
        new THREE.MeshStandardMaterial({ color: 0xc9bda6, roughness: 0.85 }));
      curb.position.set(s * (ROAD_HALF + 0.12), 0.13, 0);
      curb.receiveShadow = true;
      world.add(curb);
    }
    var dashMat = new THREE.MeshStandardMaterial({ color: 0xd9cfb6, roughness: 0.75 });
    var dashGeo = new THREE.PlaneGeometry(0.16, 3.0);
    for (var z = -HALF_LEN + 4; z < HALF_LEN; z += 9) {
      var d = new THREE.Mesh(dashGeo, dashMat);
      d.rotation.x = -Math.PI / 2; d.position.set(0, 0.012, z);
      world.add(d);
    }
    for (var k = 0; k < 7; k++) {
      var st = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 5.4), dashMat);
      st.rotation.x = -Math.PI / 2;
      st.position.set(-6 + k * 2, 0.013, 24);
      world.add(st);
    }
  }

  /* ---------------- buildings (textured, with real details) ---------------- */
  var WALLS = [
    new THREE.MeshStandardMaterial({ map: loadTex('assets/tex/plaster.jpg', 3, 5), color: 0xd9b483, roughness: 0.93 }),
    new THREE.MeshStandardMaterial({ map: loadTex('assets/tex/plaster.jpg', 3.5, 6), color: 0xc79a63, roughness: 0.93 }),
    new THREE.MeshStandardMaterial({ map: loadTex('assets/tex/bricks.jpg', 4, 7), color: 0xb9795a, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ map: loadTex('assets/tex/bricks.jpg', 4.5, 7), color: 0xa8724f, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ map: loadTex('assets/tex/plaster.jpg', 3, 5), color: 0xcaa981, roughness: 0.93 }),
    new THREE.MeshStandardMaterial({ map: loadTex('assets/tex/plaster.jpg', 2.5, 4), color: 0xe0c9a4, roughness: 0.93 })
  ];
  var LAUNDRY = [0xb8463a, 0x3f6f9e, 0xd8c79a, 0x5f8f5a, 0xb06a86, 0xe8e4d8];

  function addSign(side, zc, w) {
    var shop = pick(SHOPS);
    var sw = Math.min(w * 0.8, 7.0);
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, 0.95),
      new THREE.MeshStandardMaterial({ map: signTex(shop[0], shop[1]), roughness: 0.55, metalness: 0.1, envMapIntensity: 0.8 }));
    sign.position.set(side * (FACADE - 0.06), 3.5, zc);
    sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    world.add(sign);
    var hb = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.7),
      new THREE.MeshStandardMaterial({ map: signTex(shop[0], ''), roughness: 0.6, side: THREE.DoubleSide }));
    hb.position.set(side * (FACADE - 0.9), 4.3, zc + sw * 0.42);
    world.add(hb);
  }

  function addBuilding(side, z0, w, depth) {
    var h = rand(11, 26);
    var wall = pick(WALLS);
    var b = new THREE.Mesh(new THREE.BoxGeometry(depth, h, w), wall);
    b.position.set(side * (FACADE + depth / 2), h / 2, z0 + w / 2);
    b.castShadow = true; b.receiveShadow = true;
    world.add(b);

    var parapet = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.55, w),
      new THREE.MeshStandardMaterial({ color: 0xb6a88e, roughness: 0.9 }));
    parapet.position.set(side * (FACADE + depth / 2), h + 0.27, z0 + w / 2);
    parapet.castShadow = true;
    world.add(parapet);
    for (var t = 0; t < 2; t++) {
      instAdd('tank', side * (FACADE + depth * rand(0.3, 0.7)), h + 0.8, z0 + rand(1, w - 1), 1, 1, 1, 0, 0, pick([0xcfc8b6, 0xbfb8a4, 0xdcd6c6]));
    }

    var floors = Math.max(3, Math.floor((h - 3.6) / 3.0));
    var cols = Math.max(1, Math.floor(w / 3.1));
    var faceX = side * FACADE;
    var ry = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    for (var f = 0; f < floors; f++) {
      var y = 4.4 + f * 3.0;
      if (y + 1.2 > h) break;
      for (var c = 0; c < cols; c++) {
        var zc = z0 + (c + 0.5) * (w / cols);
        instAdd('frame', faceX - side * 0.02, y, zc, 1, 1, 1, ry, 0, 0xffffff);
        instAdd('glass', faceX - side * 0.09, y, zc, 1, 1, 1, ry, 0, 0xffffff);
        if (Math.random() < 0.55) {
          instAdd('slab', faceX - side * 0.5, y - 0.78, zc, 1, 1, 1, 0, 0, 0xffffff);
          instAdd('rail', faceX - side * 0.98, y - 0.32, zc, 1, 1, 1, 0, 0, 0xffffff);
          instAdd('railSide', faceX - side * 0.5, y - 0.32, zc - 0.95, 1, 1, 1, 0, 0, 0xffffff);
          instAdd('railSide', faceX - side * 0.5, y - 0.32, zc + 0.95, 1, 1, 1, 0, 0, 0xffffff);
          if (Math.random() < 0.5) {
            for (var l = 0; l < 2; l++) {
              instAdd('laundry', faceX - side * 0.55, y - 0.25, zc + rand(-0.6, 0.6), rand(0.35, 0.6), rand(0.5, 0.8), 1, ry, 0, pick(LAUNDRY));
            }
          }
        }
        if (Math.random() < 0.35) {
          instAdd('ac', faceX - side * 0.2, y - 1.05, zc + rand(-0.5, 0.5), 1, 1, 1, 0, 0, 0xffffff);
        }
        if (Math.random() < 0.22) {
          instAdd('dish', faceX - side * 0.16, y + rand(-0.6, 0.6), zc + rand(-0.4, 0.4), 1, 1, 1, 0, Math.PI / 2, 0xffffff);
        }
      }
    }
    // ground floor shop
    var front = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, 3.0),
      new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.6, metalness: 0.2 }));
    front.position.set(side * (FACADE - 0.03), 1.5, z0 + w / 2);
    front.rotation.y = ry;
    world.add(front);
    addSign(side, z0 + w / 2, w);
  }

  function buildSide(side) {
    var z = -HALF_LEN;
    while (z < HALF_LEN - 6) {
      var w = rand(10, 18);
      if (z + w > HALF_LEN) w = HALF_LEN - z;
      if (w < 6) break;
      addBuilding(side, z, w, rand(7, 11));
      z += w + rand(0.3, 1.0);
    }
  }

  function buildWires() {
    var wireMat = new THREE.MeshStandardMaterial({ color: 0x272422, roughness: 1 });
    var zs = [-88, -52, -16, 20, 56, 92];
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i] + rand(-2, 2), y = rand(7.5, 9.5);
      var wire = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, FACADE * 2, 5), wireMat);
      wire.rotation.z = Math.PI / 2;
      wire.position.set(0, y, z);
      world.add(wire);
      for (var l = 0; l < 4; l++) {
        instAdd('laundry', rand(-8, 8), y - 0.45, z + 0.04, rand(0.45, 0.75), rand(0.5, 0.9), 1, 0, 0, pick(LAUNDRY));
      }
    }
  }

  /* ---------------- model loading ---------------- */
  var CAR_FILES = ['sedan', 'van', 'taxi', 'hatchback-sports'];
  var CHAR_FILES = ['crowd_spectator_man_blue_tshirt', 'co_driver_caetano', 'crowd_spectator_woman_green_polo',
    'crowd_spectator_man_white_polo', 'crowd_spectator_old_man_straw_hat', 'crowd_spectator_woman_purple_jacket'];
  var M = { cars: {}, chars: {} };
  var loadTotal = 0, loadDone = 0, loadFailed = [];
  var bar = $('bar'), loadingEl = $('loading'), startBtn = $('start');

  function loadAll(done) {
    var loader = new THREE.GLTFLoader();
    var list = [];
    CAR_FILES.forEach(function (n) { list.push({ cat: 'cars', name: n, url: 'assets/' + n + '.glb' }); });
    CHAR_FILES.forEach(function (n) { list.push({ cat: 'chars', name: n, url: 'assets/chars2/' + n + '.glb' }); });
    loadTotal = list.length;
    list.forEach(function (item) {
      loader.load(item.url, function (gltf) {
        var root = gltf.scene;
        var box = new THREE.Box3().setFromObject(root);
        var size = box.getSize(new THREE.Vector3());
        root.traverse(function (o) {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (o.material) { o.material.envMapIntensity = 0.9; }
          }
        });
        M[item.cat][item.name] = { scene: root, clips: gltf.animations || [], size: size, min: box.min.clone() };
        loadDone++;
        bar.style.width = Math.round(loadDone / loadTotal * 100) + '%';
        loadingEl.textContent = 'بيتحمّل… ' + loadDone + '/' + loadTotal;
        if (loadDone === loadTotal) finish();
      }, undefined, function () {
        loadFailed.push(item.name); loadDone++;
        loadingEl.textContent = 'فشل تحميل: ' + item.name;
        if (loadDone === loadTotal) finish();
      });
    });
    function finish() {
      if (loadFailed.length) { loadingEl.textContent = 'فشل تحميل: ' + loadFailed.join(', '); return; }
      done();
    }
  }

  function cloneObj(entry) {
    var o = THREE.SkeletonUtils.clone(entry.scene);
    o.traverse(function (n) { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
    return o;
  }

  /* ---------------- actors ---------------- */
  var CLIP = { idle: 'parado', walk: 'andar', run: 'correr', sit: 'sentar' };
  function playClip(c, key, fade) {
    if (!c || !c.acts) return;
    var name = CLIP[key] || key;
    if (!c.acts[name] || c.current === name) return;
    var next = c.acts[name];
    var prev = c.current ? c.acts[c.current] : null;
    next.reset(); next.setEffectiveWeight(1); next.play();
    if (prev) next.crossFadeFrom(prev, fade || 0.2, false);
    c.current = name;
  }

  function makeCar(name, x, z, ry, targetLen) {
    var entry = M.cars[name];
    if (!entry) return null;
    var scale = targetLen / entry.size.z;
    var o = cloneObj(entry);
    o.scale.setScalar(scale);
    o.position.set(x, -entry.min.y * scale, z);
    o.rotation.y = ry || 0;
    world.add(o);
    var wheels = [];
    o.traverse(function (n) { if (n.name && n.name.indexOf('wheel') === 0) wheels.push(n); });
    return { obj: o, wheels: wheels, scale: scale };
  }

  function makeChar(name, x, z, ry) {
    var entry = M.chars[name];
    if (!entry) return null;
    var scale = 1.72 / entry.size.y;
    var o = cloneObj(entry);
    o.scale.setScalar(scale);
    o.position.set(x, 0, z);
    o.rotation.y = ry || 0;
    world.add(o);
    var mixer = new THREE.AnimationMixer(o);
    var acts = {};
    entry.clips.forEach(function (cl) { acts[cl.name] = mixer.clipAction(cl); });
    return { obj: o, mixer: mixer, acts: acts, current: null };
  }

  var player = { x: 6.6, z: 51, yaw: 0, speed: 0, stepTimer: 0 };
  var playerChar = null;
  var npcs = [];
  var car = { x: 4.6, z: 48.5, yaw: 0, speed: 0 };
  var carObj = null, carWheels = [];
  var driving = false;
  var MODEL_YAW = Math.PI;

  function buildWorld() {
    buildGround();
    buildSide(1);
    buildSide(-1);
    buildWires();
    buildInstances();

    var c = makeCar('van', car.x, car.z, 0, 2.75 * 1.4);
    if (c) { carObj = c.obj; carWheels = c.wheels; }
    makeCar('sedan', -3.7, 30, Math.PI, 2.55 * 1.2);
    makeCar('taxi', 3.7, 22, 0, 2.55 * 1.2);
    makeCar('hatchback-sports', -3.7, 62, Math.PI, 2.55 * 1.15);
    makeCar('van', 3.7, -64, 0, 2.75 * 1.45);
    makeCar('taxi', -3.7, -92, Math.PI, 2.55 * 1.2);
    obstacles.push({ x: -3.7, z: 30, r: 2.4 }, { x: 3.7, z: 22, r: 2.4 }, { x: -3.7, z: 62, r: 2.4 });

    playerChar = makeChar('co_driver_caetano', player.x, player.z, MODEL_YAW);
    playClip(playerChar, 'idle', 0);

    var names = CHAR_FILES;
    var spots = [[8.3, 40, 1], [8.8, 24, -1], [9.2, 66, -1], [-8.3, 44, 1], [-8.8, 6, -1], [8.2, -14, 1], [-8.4, -40, 1]];
    for (var i = 0; i < spots.length; i++) {
      var n = makeChar(names[i % names.length], spots[i][0], spots[i][1], spots[i][2] > 0 ? 0 : Math.PI);
      if (!n) continue;
      n.dir = spots[i][2];
      n.speed = rand(1.0, 1.5);
      playClip(n, 'walk', 0);
      npcs.push(n);
    }
  }

  function updateNpcs(dt) {
    for (var i = 0; i < npcs.length; i++) {
      var n = npcs[i];
      n.obj.position.z += n.dir * n.speed * dt;
      if (n.obj.position.z > HALF_LEN - 4) n.obj.position.z = -HALF_LEN + 4;
      if (n.obj.position.z < -HALF_LEN + 4) n.obj.position.z = HALF_LEN - 4;
      n.obj.position.y = Math.abs(n.obj.position.x) > ROAD_HALF ? 0.2 : 0;
      n.mixer.update(dt);
    }
  }

  /* ---------------- audio ---------------- */
  var Snd = {
    ctx: null, master: null, engGain: null, engOsc: null,
    init: function () {
      if (this.ctx) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(ctx.destination);
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 430;
      var g = ctx.createGain(); g.gain.value = 0.24;
      src.connect(lp); lp.connect(g); g.connect(this.master); src.start();
      this.engOsc = ctx.createOscillator(); this.engOsc.type = 'sawtooth'; this.engOsc.frequency.value = 52;
      var ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 320;
      this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
      this.engOsc.connect(ef); ef.connect(this.engGain); this.engGain.connect(this.master); this.engOsc.start();
      this.nextHorn();
    },
    nextHorn: function () {
      var self = this;
      if (!this.ctx) return;
      setTimeout(function () { self.horn(0.035 + Math.random() * 0.04, rand(280, 470)); self.nextHorn(); }, rand(4000, 10000));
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
      var g = ctx.createGain(); g.gain.value = 0.14;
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
  var camLook = new THREE.Vector3(player.x, 1.6, player.z - 2);
  var camPos = new THREE.Vector3(player.x, 4.3, player.z + 9);
  var ctxBtn = $('ctxBtn'), hornBtn = $('horn'), hintEl = $('hint');
  var started = false;

  function groundY(x) { return Math.abs(x) > ROAD_HALF ? 0.2 : 0; }
  function nearCar() { return Math.hypot(player.x - car.x, player.z - car.z) < 4.3; }

  function toggleCar() {
    if (!started) return;
    if (driving) {
      driving = false;
      player.x = car.x - Math.cos(car.yaw) * 2.1;
      player.z = car.z + Math.sin(car.yaw) * 2.1;
      player.yaw = car.yaw;
      playerChar.obj.position.set(player.x, groundY(player.x), player.z);
      playerChar.obj.visible = true;
      playClip(playerChar, 'idle', 0.2);
    } else if (nearCar()) {
      driving = true;
      car.speed = 0;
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
    var speed = (mag > 0.06) ? (run ? 5.6 : 3.2) * Math.min(1, mag) : 0;

    if (speed > 0.06) {
      var l = Math.hypot(mx, my) || 1;
      player.x += (mx / l) * speed * dt;
      player.z += (my / l) * speed * dt;
      var targetYaw = Math.atan2(-(mx / l), -(my / l));
      var diff = ((targetYaw - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      player.yaw += diff * Math.min(1, dt * 10);
      player.stepTimer += dt * speed;
      if (player.stepTimer > 1.5) { player.stepTimer = 0; Snd.step(); }
      playClip(playerChar, run ? 'run' : 'walk', 0.2);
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
    Snd.engine(car.speed);
  }

  function updateCamera(dt) {
    var tx, ty, tz, dist, height, yaw;
    if (driving) { tx = car.x; ty = 0; tz = car.z; yaw = car.yaw; dist = 9.5; height = 4.4; }
    else { tx = player.x; ty = groundY(player.x); tz = player.z; yaw = 0; dist = 7.2; height = 3.5; }
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    var v = new THREE.Vector3(tx - fx * dist, ty + height, tz - fz * dist);
    camPos.lerp(v, 1 - Math.exp(-6 * dt));
    camPos.x = clamp(camPos.x, -7.2, 7.2);
    camPos.z = clamp(camPos.z, -HALF_LEN + 2, HALF_LEN - 2);
    camPos.y = Math.max(camPos.y, 1.8);
    camera.position.copy(camPos);
    var look = new THREE.Vector3(tx + fx * 2.6, ty + 1.7, tz + fz * 2.6);
    camLook.lerp(look, 1 - Math.exp(-9 * dt));
    camera.lookAt(camLook);

    sun.position.set(tx - 42, 58, tz + 30);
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
    renderer.render(scene, camera);
  }

  camera.position.copy(camPos);
  camera.lookAt(camLook);
  frame();

  window.CAIRO = { state: function () { return { driving: driving, x: player.x, z: player.z, carX: car.x, carZ: car.z }; } };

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
    });
  });
})();
