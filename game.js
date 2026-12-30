/* ============================================================
   شارع القاهرة — ديمو صغير
   كل الموديلات والتكستشرات معمولة بالكود (procedural).
   ثلاثي الأبعاد بمكتبة three.js r150 (رخصة MIT).
   مفيش أي أصول من أي لعبة تانية.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('c');
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ---------------- renderer / scene ---------------- */
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

  var HAZE = 0xd9c6a4;
  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 55, 215);

  var camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 600);

  scene.add(new THREE.HemisphereLight(0xffe3bd, 0x6a5842, 0.5));
  var sun = new THREE.DirectionalLight(0xffd39a, 0.92);
  sun.position.set(-35, 55, 25);
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.07));

  // sky dome (gradient)
  var skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5b8dbb) }, bot: { value: new THREE.Color(0xe8cfa4) } },
    vertexShader: 'varying float h; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); h = normalize(wp.xyz).y; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float h; void main(){ float t = clamp(h*1.5+0.22,0.0,1.0); gl_FragColor = vec4(mix(bot,top,t),1.0); }'
  });
  var sky = new THREE.Mesh(new THREE.SphereGeometry(320, 20, 14), skyMat);
  scene.add(sky);

  var world = new THREE.Group();
  scene.add(world);

  /* ---------------- canvas texture helpers ---------------- */
  function cvs(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function makeTex(c, rx, ry) {
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx || ry) t.repeat.set(rx || 1, ry || 1);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function noise(ctx, w, h, n, alpha) {
    for (var i = 0; i < n; i++) {
      var g = Math.random();
      ctx.fillStyle = 'rgba(' + (90 + g * 120 | 0) + ',' + (85 + g * 120 | 0) + ',' + (78 + g * 115 | 0) + ',' + (alpha * Math.random()).toFixed(3) + ')';
      var s = 1 + Math.random() * 2;
      ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  }

  var asphaltTex = (function () {
    var c = cvs(256, 256), x = c.getContext('2d');
    x.fillStyle = '#2e2d2b'; x.fillRect(0, 0, 256, 256);
    noise(x, 256, 256, 5000, 0.14);
    for (var i = 0; i < 14; i++) {
      x.fillStyle = 'rgba(28,28,28,' + (0.10 + Math.random() * 0.16).toFixed(2) + ')';
      x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 34, 8 + Math.random() * 22, Math.random() * 3, 0, 6.3); x.fill();
    }
    for (var j = 0; j < 6; j++) {
      x.strokeStyle = 'rgba(24,24,24,.5)'; x.lineWidth = 1 + Math.random() * 1.5;
      x.beginPath(); var sx = Math.random() * 256, sy = Math.random() * 256;
      x.moveTo(sx, sy);
      for (var k = 0; k < 5; k++) { sx += rand(-30, 30); sy += rand(-30, 30); x.lineTo(sx, sy); }
      x.stroke();
    }
    return makeTex(c, 3, 26);
  })();

  var pavingTex = (function () {
    var c = cvs(256, 256), x = c.getContext('2d');
    x.fillStyle = '#b1a48a'; x.fillRect(0, 0, 256, 256);
    noise(x, 256, 256, 2600, 0.16);
    x.strokeStyle = 'rgba(120,112,98,.55)'; x.lineWidth = 2;
    for (var i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
    for (var s = 0; s < 26; s++) {
      x.fillStyle = 'rgba(90,84,72,' + (0.05 + Math.random() * 0.1).toFixed(2) + ')';
      x.fillRect(Math.random() * 256, Math.random() * 256, rand(6, 26), rand(6, 26));
    }
    return makeTex(c, 3, 44);
  })();

  function facadeTex(floors, cols, base) {
    var W = 256, H = 512, c = cvs(W, H), x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, base); g.addColorStop(1, '#b8a58a');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    noise(x, W, H, 5200, 0.10);
    var fh = H / floors, cw = W / cols;
    for (var f = 0; f < floors; f++) {
      var y = f * fh;
      x.fillStyle = 'rgba(120,105,88,.16)'; x.fillRect(0, y + fh - 3, W, 3);
      for (var cI = 0; cI < cols; cI++) {
        var cx = cI * cw + cw * 0.18, wy = y + fh * 0.22, ww = cw * 0.64, wh = fh * 0.5;
        x.fillStyle = '#4a4438'; x.fillRect(cx - 2, wy - 2, ww + 4, wh + 4);
        var lit = Math.random() < 0.22;
        x.fillStyle = lit ? 'rgba(255,214,140,.85)' : 'rgba(38,48,54,.9)';
        x.fillRect(cx, wy, ww, wh);
        x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(cx, wy, ww * 0.45, wh);
        if (Math.random() < 0.35) { // curtain
          x.fillStyle = ['rgba(180,60,50,.75)', 'rgba(60,110,150,.7)', 'rgba(210,190,150,.75)'][Math.floor(Math.random() * 3)];
          x.fillRect(cx, wy, ww * rand(0.25, 0.55), wh);
        }
        if (Math.random() < 0.3) { // ac unit
          x.fillStyle = '#c9c6bd'; x.fillRect(cx + ww * 0.55, wy + wh - 6, ww * 0.45, 10);
          x.fillStyle = '#8d8a82'; x.fillRect(cx + ww * 0.6, wy + wh - 4, ww * 0.35, 6);
        }
      }
    }
    // grime streaks
    for (var s = 0; s < 30; s++) {
      x.fillStyle = 'rgba(80,70,55,' + (0.03 + Math.random() * 0.07).toFixed(3) + ')';
      x.fillRect(Math.random() * W, 0, rand(3, 14), H);
    }
    return makeTex(c);
  }

  function shopFrontTex(kind) {
    var c = cvs(256, 256), x = c.getContext('2d');
    x.fillStyle = '#211d19'; x.fillRect(0, 0, 256, 256);
    if (kind === 0) { // glass shop
      x.fillStyle = '#2b3a42'; x.fillRect(10, 40, 170, 200);
      x.fillStyle = 'rgba(255,255,255,.10)';
      x.beginPath(); x.moveTo(20, 40); x.lineTo(90, 40); x.lineTo(30, 240); x.lineTo(10, 240); x.fill();
      x.fillStyle = '#3c3226'; x.fillRect(190, 40, 56, 216); // door
      x.fillStyle = '#f2c86a'; x.fillRect(196, 52, 44, 120);
    } else if (kind === 1) { // shutter
      x.fillStyle = '#7d7f80'; x.fillRect(8, 30, 240, 210);
      for (var i = 0; i < 210; i += 9) { x.fillStyle = 'rgba(50,52,54,.55)'; x.fillRect(8, 30 + i, 240, 3); }
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(8, 30, 240, 40);
    } else { // open shop with goods
      x.fillStyle = '#2a231c'; x.fillRect(10, 34, 236, 206);
      x.fillStyle = '#e8d6ae'; x.fillRect(16, 40, 224, 14);
      for (var s = 0; s < 5; s++) {
        x.fillStyle = ['#c0392b', '#2e7d32', '#f0b429', '#5b3a1e', '#2d6fa8'][s];
        x.fillRect(22 + s * 44, 96 + (s % 2) * 46, 34, 30);
      }
      x.fillStyle = 'rgba(255,220,150,.35)'; x.fillRect(10, 200, 236, 40);
    }
    noise(x, 256, 256, 900, 0.12);
    return makeTex(c);
  }

  var AWNING = ['#b3352c', '#1f5f4a', '#20487a', '#8a5a1e', '#6b2f6b'];
  function awningTex(color) {
    var c = cvs(128, 64), x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, 128, 64);
    x.fillStyle = 'rgba(255,248,230,.85)';
    for (var i = 0; i < 128; i += 32) x.fillRect(i, 0, 16, 64);
    x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 52, 128, 12);
    return makeTex(c, 3, 1);
  }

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
    x.strokeStyle = 'rgba(255,248,224,.8)'; x.lineWidth = 6; x.strokeRect(9, 9, 494, 110);
    x.fillStyle = '#fff8e0'; x.textAlign = 'center'; x.textBaseline = 'middle';
    try { x.direction = 'rtl'; } catch (e) { }
    var size = 60;
    x.font = '700 ' + size + 'px Tahoma, "Noto Naskh Arabic", "Segoe UI", Arial, sans-serif';
    while (x.measureText(text).width > 440 && size > 26) {
      size -= 3;
      x.font = '700 ' + size + 'px Tahoma, "Noto Naskh Arabic", "Segoe UI", Arial, sans-serif';
    }
    x.fillText(text, 256, sub ? 56 : 64);
    if (sub) {
      x.font = '500 20px Arial, sans-serif';
      x.fillStyle = 'rgba(255,248,224,.72)';
      x.fillText(sub, 256, 102);
    }
    return makeTex(c);
  }

  /* ---------------- instancing helper ---------------- */
  var INST = {};
  function instAdd(kind, x, y, z, sx, sy, sz, ry, color) {
    (INST[kind] = INST[kind] || []).push({ x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, ry: ry || 0, color: color || 0xffffff });
  }
  var INST_GEO = {
    slab: function () { return new THREE.BoxGeometry(1, 1, 1); },
    rail: function () { return new THREE.BoxGeometry(1, 1, 1); },
    dish: function () { return new THREE.CylinderGeometry(0.42, 0.42, 0.07, 12); },
    ac: function () { return new THREE.BoxGeometry(1, 1, 1); },
    laundry: function () { return new THREE.PlaneGeometry(1, 1); },
    tank: function () { return new THREE.CylinderGeometry(0.55, 0.55, 1.1, 10); }
  };
  function buildInstances() {
    Object.keys(INST).forEach(function (kind) {
      var items = INST[kind];
      var mat = kind === 'laundry'
        ? new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
        : new THREE.MeshLambertMaterial();
      var mesh = new THREE.InstancedMesh(INST_GEO[kind](), mat, items.length);
      var d = new THREE.Object3D(), col = new THREE.Color();
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(kind === 'dish' ? 0 : 0, it.ry, kind === 'dish' ? Math.PI / 2 : 0);
        d.scale.set(it.sx, it.sy, it.sz);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
        mesh.setColorAt(i, col.set(it.color));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.frustumCulled = true;
      world.add(mesh);
    });
  }

  /* ---------------- street ---------------- */
  var ROAD_HALF = 7, WALK = 3.6, HALF_LEN = 120, FACADE = ROAD_HALF + WALK + 0.1;
  var obstacles = [];

  var road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, HALF_LEN * 2), new THREE.MeshLambertMaterial({ map: asphaltTex }));
  road.rotation.x = -Math.PI / 2;
  world.add(road);

  var walkTexMat = new THREE.MeshLambertMaterial({ map: pavingTex });
  for (var si = 0; si < 2; si++) {
    var sgn = si === 0 ? 1 : -1;
    var sw = new THREE.Mesh(new THREE.BoxGeometry(WALK, 0.22, HALF_LEN * 2), walkTexMat);
    sw.position.set(sgn * (ROAD_HALF + WALK / 2), 0.11, 0);
    world.add(sw);
    var curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, HALF_LEN * 2), new THREE.MeshLambertMaterial({ color: 0xd3c9b4 }));
    curb.position.set(sgn * (ROAD_HALF + 0.1), 0.13, 0);
    world.add(curb);
  }

  var dashMat = new THREE.MeshBasicMaterial({ color: 0xe6dcc4 });
  var dashGeo = new THREE.PlaneGeometry(0.2, 3.4);
  for (var dz = -HALF_LEN + 4; dz < HALF_LEN; dz += 9) {
    var dash = new THREE.Mesh(dashGeo, dashMat);
    dash.rotation.x = -Math.PI / 2; dash.position.set(0, 0.015, dz);
    world.add(dash);
  }
  // crosswalk
  var zebra = new THREE.MeshBasicMaterial({ color: 0xe9e2cf });
  for (var zi = 0; zi < 7; zi++) {
    var st = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 5.6), zebra);
    st.rotation.x = -Math.PI / 2;
    st.position.set(-6 + zi * 2, 0.016, 24);
    world.add(st);
  }

  /* ---------------- buildings ---------------- */
  var facadeTexes = [];
  var bases = ['#cbb691', '#c0a67f', '#b99c77', '#d2c19c', '#bda98a', '#b09c80'];
  for (var fi = 0; fi < 6; fi++) facadeTexes.push(facadeTex(5 + (fi % 4), 3 + (fi % 2), bases[fi]));

  var laundryColors = [0xd45b4a, 0x4a86c8, 0xe8d7a8, 0x63b57a, 0xe08ab0, 0xf0f0e6];

  function addShop(side, z0, w) {
    var fx = side * FACADE;
    var sw2 = Math.min(w - 1.4, 8.5);
    if (sw2 < 3) return;
    var zc = z0 + w / 2;
    var ry = side > 0 ? -Math.PI / 2 : Math.PI / 2;

    var front = new THREE.Mesh(new THREE.PlaneGeometry(sw2, 2.9), new THREE.MeshLambertMaterial({ map: shopFrontTex(Math.floor(Math.random() * 3)) }));
    front.position.set(fx - side * 0.03, 1.45, zc);
    front.rotation.y = ry;
    world.add(front);

    var shop = pick(SHOPS);
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(sw2 * 0.92, 7), 1.0), new THREE.MeshBasicMaterial({ map: signTex(shop[0], shop[1]) }));
    sign.position.set(fx - side * 0.08, 3.4, zc);
    sign.rotation.y = ry;
    world.add(sign);

    var hang = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.78), new THREE.MeshBasicMaterial({ map: signTex(shop[0], ''), side: THREE.DoubleSide }));
    hang.position.set(fx - side * 1.0, 4.15, zc + sw2 * 0.42);
    world.add(hang);
    var bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.05), darkMetal);
    bar.position.set(fx - side * 0.5, 4.58, zc + sw2 * 0.42);
    world.add(bar);

    var col = pick(AWNING);
    var awn = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, Math.min(sw2 * 0.96, 7)), new THREE.MeshLambertMaterial({ map: awningTex(col) }));
    awn.position.set(fx - side * 0.62, 3.02, zc);
    awn.rotation.z = side * 0.14;
    world.add(awn);
  }

  function addBuilding(side, z0, w, depth) {
    var h = rand(11, 28);
    var fx = side * FACADE;
    var tex = pick(facadeTexes);
    var tint = new THREE.Color().setHSL(rand(0.06, 0.11), rand(0.10, 0.30), rand(0.52, 0.72));
    var b = new THREE.Mesh(new THREE.BoxGeometry(depth, h, w), new THREE.MeshLambertMaterial({ map: tex, color: tint }));
    b.position.set(fx + side * depth / 2, h / 2, z0 + w / 2);
    world.add(b);

    // rooftop water tanks + parapet
    var parapet = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.5, w), new THREE.MeshLambertMaterial({ color: 0xbfae92 }));
    parapet.position.set(fx + side * depth / 2, h + 0.25, z0 + w / 2);
    world.add(parapet);
    for (var t = 0; t < 2; t++) {
      instAdd('tank', fx + side * (depth * rand(0.3, 0.7)), h + 0.75, z0 + rand(1, w - 1), 1, 1, 1, 0, pick([0xd8d2c4, 0xc9c2b2, 0xe2ddd0]));
    }

    // balconies + dishes + acs
    var floors = Math.max(3, Math.floor(h / 3.1));
    for (var f = 1; f < floors; f++) {
      var y = 3.5 + (f - 1) * 3.05;
      if (y + 1.2 > h) break;
      var nb = w > 13 ? 2 : 1;
      for (var bi = 0; bi < nb; bi++) {
        var bz = z0 + w * (nb === 1 ? 0.5 : (0.3 + bi * 0.4)) + rand(-0.6, 0.6);
        var bx = fx - side * 0.62;
        instAdd('slab', bx, y, bz, 1.0, 0.14, 2.2, 0, 0x998a6d);
        instAdd('rail', bx - side * 0.5, y + 0.42, bz, 0.08, 0.72, 2.2, 0, pick([0x6f6a5e, 0x5c584e, 0x8b8477]));
        instAdd('rail', bx, y + 0.42, bz - 1.08, 1.1, 0.72, 0.07, 0, 0x6f6a5e);
        instAdd('rail', bx, y + 0.42, bz + 1.08, 1.1, 0.72, 0.07, 0, 0x6f6a5e);
        if (Math.random() < 0.75) {
          for (var l = 0; l < 3; l++) {
            instAdd('laundry', bx - side * 0.5, y + 0.72, bz + rand(-0.8, 0.8), rand(0.3, 0.55), rand(0.4, 0.7), 1, side > 0 ? -Math.PI / 2 : Math.PI / 2, pick(laundryColors));
          }
        }
      }
      if (Math.random() < 0.5) {
        instAdd('dish', fx - side * 0.18, y + rand(0.4, 1.6), z0 + rand(1, w - 1), 1, 1, 1, 0, pick([0xd9d5cc, 0xbdb8ac, 0xe6e2d8]));
      }
      if (Math.random() < 0.6) {
        instAdd('ac', fx - side * 0.22, y + rand(0.5, 1.8), z0 + rand(1, w - 1), 0.72, 0.5, 0.42, 0, 0xd5d2c8);
      }
    }
    addShop(side, z0, w);
  }

  function buildSide(side) {
    var z = -HALF_LEN;
    while (z < HALF_LEN - 8) {
      var w = rand(10, 19);
      if (z + w > HALF_LEN) w = HALF_LEN - z;
      if (w < 6) break;
      var depth = rand(7, 11);
      addBuilding(side, z, w, depth);
      z += w + rand(0.3, 1.2);
    }
  }
  buildSide(1);
  buildSide(-1);

  /* ---------------- props ---------------- */
  var metal = new THREE.MeshLambertMaterial({ color: 0xb9bcc0 });
  var darkMetal = new THREE.MeshLambertMaterial({ color: 0x5d6166 });
  var wood = new THREE.MeshLambertMaterial({ color: 0x8b5a2b });

  function box(w, h, d, mat, x, y, z, parent) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    (parent || world).add(m);
    return m;
  }

  // كشري
  function buildKoshary(x, z) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = -Math.PI / 2;
    world.add(g);
    box(1.9, 0.9, 0.95, new THREE.MeshLambertMaterial({ color: 0xb0462c }), 0, 0.85, 0, g);
    box(1.9, 0.12, 0.95, darkMetal, 0, 1.32, 0, g);
    var glass = box(1.75, 0.55, 0.85, new THREE.MeshLambertMaterial({ color: 0xcfe2e8, transparent: true, opacity: 0.32 }), 0, 1.66, 0, g);
    var foods = [0xf3e8cc, 0xe4b83f, 0x6b4423, 0xc0392b, 0xe8c98a];
    for (var i = 0; i < 5; i++) {
      box(0.3, 0.18, 0.62, new THREE.MeshLambertMaterial({ color: foods[i] }), -0.66 + i * 0.33, 1.45, 0, g);
    }
    var wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12);
    var wheelMat = new THREE.MeshLambertMaterial({ color: 0x22201e });
    for (var w = -1; w <= 1; w += 2) {
      var wh = new THREE.Mesh(wheelGeo, wheelMat);
      wh.rotation.z = Math.PI / 2; wh.position.set(-0.7, 0.3, w * 0.42);
      g.add(wh);
      var wh2 = wh.clone(); wh2.position.x = 0.7; g.add(wh2);
    }
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.42), new THREE.MeshBasicMaterial({ map: signTex('كشري', 'KOSHARY'), side: THREE.DoubleSide }));
    sign.position.set(0, 2.15, 0.1);
    g.add(sign);
    box(0.08, 0.6, 0.08, darkMetal, -0.6, 2.0, 0, g);
    box(0.08, 0.6, 0.08, darkMetal, 0.6, 2.0, 0, g);
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), darkMetal);
    pole.position.set(0, 1.3, 0); g.add(pole);
    var umb = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.55, 10), new THREE.MeshLambertMaterial({ color: 0xd0402c }));
    umb.position.set(0, 2.55, 0); g.add(umb);
    var umb2 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.4, 10), new THREE.MeshLambertMaterial({ color: 0xf2e8cf }));
    umb2.position.set(0, 2.72, 0); g.add(umb2);
    obstacles.push({ x: x, z: z, r: 1.5 });
  }

  // قهوة بلدي
  function buildAhwa(x, z) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = -Math.PI / 2;
    world.add(g);
    // canopy
    var canopy = box(4.6, 0.1, 6.0, new THREE.MeshLambertMaterial({ map: awningTex('#1f5f4a') }), -1.6, 3.1, 0, g);
    canopy.rotation.z = 0.06;
    for (var p = -1; p <= 1; p += 2) {
      box(0.1, 3.1, 0.1, darkMetal, -3.6, 1.55, p * 2.8, g);
    }
    // counter
    box(1.2, 1.0, 4.2, wood, 1.2, 0.5, 0, g);
    box(1.25, 0.1, 4.3, darkMetal, 1.2, 1.05, 0, g);
    // tea pots
    for (var t = 0; t < 3; t++) {
      var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.3, 8), metal);
      pot.position.set(1.2, 1.22, -1.2 + t * 1.1); g.add(pot);
    }
    // shisha
    var sh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 8), new THREE.MeshLambertMaterial({ color: 0xc9a227 }));
    sh.position.set(2.4, 0.25, -1.6); g.add(sh);
    var sh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 6), darkMetal);
    sh2.position.set(2.4, 0.85, -1.6); g.add(sh2);
    // tables + chairs
    var tableMat = new THREE.MeshLambertMaterial({ color: 0x9a9a94 });
    var chairMat = new THREE.MeshLambertMaterial({ color: 0x2f5f4f });
    for (var ti = 0; ti < 3; ti++) {
      var tz = -1.8 + ti * 1.8, tx = -1.4;
      var top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12), tableMat);
      top.position.set(tx, 0.72, tz); g.add(top);
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.7, 8), darkMetal);
      leg.position.set(tx, 0.36, tz); g.add(leg);
      for (var ci = -1; ci <= 1; ci += 2) {
        box(0.34, 0.06, 0.34, chairMat, tx + ci * 0.72, 0.44, tz, g);
        box(0.06, 0.42, 0.34, chairMat, tx + ci * 0.72 + ci * 0.14, 0.64, tz, g);
      }
    }
    obstacles.push({ x: x - 1.4, z: z, r: 3.0 });
  }

  // ميكروباص
  function buildMicrobus(x, z, ry, color) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    world.add(g);
    var bodyMat = new THREE.MeshLambertMaterial({ color: color || 0xf0eee6 });
    box(1.95, 1.35, 4.6, bodyMat, 0, 1.05, 0, g);
    box(1.98, 0.28, 4.6, new THREE.MeshLambertMaterial({ color: 0x2a6fb0 }), 0, 0.85, 0, g);
    box(1.85, 0.62, 3.4, new THREE.MeshLambertMaterial({ color: 0x22303a }), 0, 1.62, 0.1, g);
    box(1.9, 0.12, 4.4, bodyMat, 0, 1.96, 0, g);
    var wg = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), wm = new THREE.MeshLambertMaterial({ color: 0x1d1b19 });
    [[-0.92, 1.55], [0.92, 1.55], [-0.92, -1.55], [0.92, -1.55]].forEach(function (p) {
      var w = new THREE.Mesh(wg, wm);
      w.rotation.z = Math.PI / 2;
      w.position.set(p[0], 0.36, p[1]);
      g.add(w);
    });
    var s = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.3), new THREE.MeshBasicMaterial({ map: signTex('ميكروباص', ''), side: THREE.DoubleSide }));
    s.position.set(0, 1.15, 2.32); g.add(s);
    obstacles.push({ x: x, z: z, r: 2.4 });
    return g;
  }

  // إشارة مرور
  function buildSignal(x, z, side) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    world.add(g);
    box(0.16, 4.4, 0.16, darkMetal, 0, 2.2, 0, g);
    var arm = box(2.6, 0.14, 0.14, darkMetal, -side * 1.3, 4.3, 0, g);
    var head = box(0.34, 1.0, 0.34, new THREE.MeshLambertMaterial({ color: 0x24211f }), -side * 2.5, 4.0, 0, g);
    var cols = [0xff2a1a, 0xffc21a, 0x2ee06a];
    for (var i = 0; i < 3; i++) {
      var l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: i === 0 ? cols[0] : 0x2a2622 }));
      l.position.set(-side * 2.5, 4.32 - i * 0.3, 0.2);
      g.add(l);
    }
    obstacles.push({ x: x, z: z, r: 0.5 });
  }

  function buildLamp(x, z, side) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    world.add(g);
    box(0.12, 5.0, 0.12, darkMetal, 0, 2.5, 0, g);
    var arm = box(1.0, 0.1, 0.1, darkMetal, -side * 0.5, 5.0, 0, g);
    var head = box(0.5, 0.14, 0.3, new THREE.MeshLambertMaterial({ color: 0x3a3733 }), -side * 1.0, 4.95, 0, g);
    var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe6a8 }));
    bulb.position.set(-side * 1.0, 4.86, 0);
    g.add(bulb);
    obstacles.push({ x: x, z: z, r: 0.4 });
  }

  function buildPalm(x, z) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    world.add(g);
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 4.4, 8), new THREE.MeshLambertMaterial({ color: 0x8a6b45 }));
    trunk.position.y = 2.2; g.add(trunk);
    var leafMat = new THREE.MeshLambertMaterial({ color: 0x3f6b3a, side: THREE.DoubleSide });
    for (var i = 0; i < 7; i++) {
      var leaf = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.6), leafMat);
      leaf.position.set(0, 4.4, 0);
      leaf.rotation.y = i * (Math.PI * 2 / 7);
      leaf.rotation.z = -0.45;
      leaf.translateX(1.0);
      g.add(leaf);
    }
    obstacles.push({ x: x, z: z, r: 0.6 });
  }

  function buildParkedCar(x, z, color) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    world.add(g);
    box(1.7, 0.66, 3.7, new THREE.MeshLambertMaterial({ color: color }), 0, 0.62, 0, g);
    box(1.55, 0.55, 1.9, new THREE.MeshLambertMaterial({ color: 0x2a333a }), 0, 1.18, -0.1, g);
    box(1.6, 0.08, 1.7, new THREE.MeshLambertMaterial({ color: color }), 0, 1.45, -0.1, g);
    var wg = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), wm = new THREE.MeshLambertMaterial({ color: 0x1b1a18 });
    [[-0.85, 1.2], [0.85, 1.2], [-0.85, -1.2], [0.85, -1.2]].forEach(function (p) {
      var w = new THREE.Mesh(wg, wm); w.rotation.z = Math.PI / 2; w.position.set(p[0], 0.32, p[1]); g.add(w);
    });
    obstacles.push({ x: x, z: z, r: 2.0 });
    return g;
  }

  // distant skyline + minaret
  function buildSkyline() {
    var mat = new THREE.MeshLambertMaterial({ color: 0xcbb896 });
    for (var i = 0; i < 26; i++) {
      var side = Math.random() < 0.5 ? -1 : 1;
      var b = new THREE.Mesh(new THREE.BoxGeometry(rand(10, 26), rand(12, 42), rand(10, 24)), mat);
      b.position.set(side * rand(20, 70), b.geometry.parameters.height / 2, (Math.random() < 0.5 ? -1 : 1) * rand(140, 190));
      world.add(b);
    }
    var m = new THREE.Group();
    m.position.set(-34, 0, -150);
    world.add(m);
    box(7, 26, 7, mat, 0, 13, 0, m);
    var shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 14, 10), mat);
    shaft.position.y = 33; m.add(shaft);
    var cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4, 10), new THREE.MeshLambertMaterial({ color: 0x7d9c86 }));
    cap.position.y = 42; m.add(cap);
  }

  buildSkyline();
  buildKoshary(9.2, 36);
  buildAhwa(9.0, 31);
  buildMicrobus(-3.6, 14, 0, 0xf2efe4);
  buildMicrobus(3.5, -58, 0, 0xe8e4d6);
  buildParkedCar(-3.7, -34, 0x9c2b21);
  buildParkedCar(3.7, 34, 0x1f6b4a);
  buildParkedCar(-3.7, 60, 0x2f4f74);
  buildParkedCar(3.7, -20, 0xd8d3c4);
  buildParkedCar(-3.7, 74, 0x3a6b5a);
  buildParkedCar(3.7, 6, 0x8a6a2a);
  buildParkedCar(3.6, -86, 0x274b7a);
  buildSignal(7.9, 24, 1);
  buildSignal(-7.9, 20, -1);
  for (var lz = -110; lz <= 110; lz += 26) {
    buildLamp(7.9, lz, 1);
    buildLamp(-7.9, lz + 13, -1);
  }
  buildPalm(9.6, 62);
  buildPalm(9.6, 66);
  buildPalm(-9.6, -76);
  buildPalm(-9.6, -80);

  /* ---------------- laundry wires across the street ---------------- */
  function buildWires() {
    var wireMat = new THREE.MeshLambertMaterial({ color: 0x2b2724 });
    var zs = [-84, -46, -12, 22, 58, 92];
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i] + rand(-2, 2), y = rand(7.5, 9.5);
      var wire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, FACADE * 2, 5), wireMat);
      wire.rotation.z = Math.PI / 2;
      wire.position.set(0, y, z);
      world.add(wire);
      for (var l = 0; l < 4; l++) {
        var cl = new THREE.Mesh(new THREE.PlaneGeometry(rand(0.45, 0.8), rand(0.5, 0.9)), new THREE.MeshLambertMaterial({ color: pick(laundryColors), side: THREE.DoubleSide }));
        cl.position.set(rand(-8, 8), y - 0.5, z + 0.03);
        world.add(cl);
      }
    }
  }
  buildWires();

  /* ---------------- character ---------------- */
  var skinMat = new THREE.MeshLambertMaterial({ color: 0xc98f63 });
  var shirtMat = new THREE.MeshLambertMaterial({ color: 0x2f4f74 });
  var pantsMat = new THREE.MeshLambertMaterial({ color: 0x27303a });
  var shoeMat = new THREE.MeshLambertMaterial({ color: 0x141414 });

  function buildCharacter(shirtCol, pantsCol, skinCol) {
    var g = new THREE.Group();
    var shirtMat = new THREE.MeshLambertMaterial({ color: shirtCol || 0x2f4f74 });
    var pantsMat = new THREE.MeshLambertMaterial({ color: pantsCol || 0x27303a });
    var skinMat = new THREE.MeshLambertMaterial({ color: skinCol || 0xc98f63 });
    box(0.5, 0.6, 0.3, shirtMat, 0, 1.16, 0, g);
    box(0.52, 0.12, 0.32, new THREE.MeshLambertMaterial({ color: 0x22374f }), 0, 1.42, 0, g);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), skinMat);
    head.position.y = 1.62; g.add(head);
    var hair = new THREE.Mesh(new THREE.SphereGeometry(0.196, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshLambertMaterial({ color: 0x1b1512 }));
    hair.position.y = 1.63; g.add(hair);
    var nose = box(0.06, 0.06, 0.06, skinMat, 0, 1.61, -0.18, g);
    function limb(x, y, w, h, d, mat) {
      var pivot = new THREE.Object3D();
      pivot.position.set(x, y, 0);
      g.add(pivot);
      box(w, h, d, mat, 0, -h / 2, 0, pivot);
      return pivot;
    }
    var armL = limb(-0.33, 1.42, 0.13, 0.56, 0.13, shirtMat);
    var armR = limb(0.33, 1.42, 0.13, 0.56, 0.13, shirtMat);
    var legL = limb(-0.13, 0.86, 0.17, 0.82, 0.2, pantsMat);
    var legR = limb(0.13, 0.86, 0.17, 0.82, 0.2, pantsMat);
    box(0.19, 0.1, 0.28, shoeMat, 0, -0.86, -0.04, legL);
    box(0.19, 0.1, 0.28, shoeMat, 0, -0.86, -0.04, legR);
    // fake contact shadow
    var sh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
    return { group: g, armL: armL, armR: armR, legL: legL, legR: legR };
  }

  var chr = buildCharacter();
  world.add(chr.group);
  var player = { x: 8.5, y: 0, z: 52, yaw: 0, phase: 0, speed: 0, stepTimer: 0 };

  var npcs = [];
  function addNpc(x, z, dir, speed) {
    var c = buildCharacter(pick([0x8a4b3a, 0x3a5a8a, 0x4a7a52, 0x7a6a3a, 0x5a3a6a, 0x9a7a3a]), pick([0x2a2f36, 0x4a4038, 0x22303a, 0x3b3630]));
    c.group.scale.set(0.94, 0.94, 0.94);
    world.add(c.group);
    npcs.push({ c: c, x: x, z: z, dir: dir, speed: speed, phase: Math.random() * 6 });
  }
  addNpc(8.3, 18, 1, 1.25);
  addNpc(8.7, -14, -1, 1.05);
  addNpc(9.2, 62, -1, 1.35);
  addNpc(-8.3, 4, 1, 1.15);
  addNpc(-8.7, 48, -1, 1.3);
  addNpc(8.1, -70, 1, 1.0);

  function updateNpcs(dt) {
    for (var i = 0; i < npcs.length; i++) {
      var n = npcs[i];
      n.z += n.dir * n.speed * dt;
      if (n.z > HALF_LEN - 4) n.z = -HALF_LEN + 4;
      if (n.z < -HALF_LEN + 4) n.z = HALF_LEN - 4;
      n.phase += dt * n.speed * 2.3;
      var sw = Math.sin(n.phase) * 0.5;
      n.c.legL.rotation.x = sw; n.c.legR.rotation.x = -sw;
      n.c.armL.rotation.x = -sw * 0.8; n.c.armR.rotation.x = sw * 0.8;
      n.c.group.position.set(n.x, groundY(n.x), n.z);
      n.c.group.rotation.y = n.dir > 0 ? Math.PI : 0;
    }
  }

  /* ---------------- drivable car ---------------- */
  function buildCar() {
    var g = new THREE.Group();
    var paint = new THREE.MeshLambertMaterial({ color: 0xb03127 });
    var glass = new THREE.MeshLambertMaterial({ color: 0x1c2a33 });
    box(1.74, 0.56, 3.95, paint, 0, 0.6, 0, g);
    box(1.66, 0.22, 3.4, paint, 0, 0.92, 0, g);
    box(1.5, 0.5, 1.9, glass, 0, 1.18, -0.12, g);
    box(1.56, 0.1, 1.98, paint, 0, 1.44, -0.12, g);
    box(1.78, 0.1, 0.3, new THREE.MeshLambertMaterial({ color: 0x2a2a2a }), 0, 0.42, -1.95, g);
    box(1.78, 0.1, 0.3, new THREE.MeshLambertMaterial({ color: 0x2a2a2a }), 0, 0.42, 1.95, g);
    // lights
    box(0.34, 0.16, 0.08, new THREE.MeshBasicMaterial({ color: 0xfff2c8 }), -0.6, 0.66, -1.99, g);
    box(0.34, 0.16, 0.08, new THREE.MeshBasicMaterial({ color: 0xfff2c8 }), 0.6, 0.66, -1.99, g);
    box(0.3, 0.14, 0.08, new THREE.MeshBasicMaterial({ color: 0xc02020 }), -0.62, 0.7, 1.99, g);
    box(0.3, 0.14, 0.08, new THREE.MeshBasicMaterial({ color: 0xc02020 }), 0.62, 0.7, 1.99, g);
    var wheels = [];
    var wg = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
    var wm = new THREE.MeshLambertMaterial({ color: 0x181716 });
    var rim = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 });
    [[-0.86, -1.28], [0.86, -1.28], [-0.86, 1.3], [0.86, 1.3]].forEach(function (p) {
      var pivot = new THREE.Object3D();
      pivot.position.set(p[0], 0.34, p[1]);
      g.add(pivot);
      var w = new THREE.Mesh(wg, wm);
      w.rotation.z = Math.PI / 2;
      pivot.add(w);
      var r = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 10), rim);
      r.rotation.z = Math.PI / 2; pivot.add(r);
      wheels.push(pivot);
    });
    var sh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 4.3), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
    return { group: g, wheels: wheels };
  }

  var carMesh = buildCar();
  world.add(carMesh.group);
  var car = { x: 4.6, z: 48.5, yaw: 0, speed: 0 };

  /* ---------------- audio ---------------- */
  var Snd = {
    ctx: null, master: null, engGain: null, engOsc: null, ambGain: null, ready: false,
    init: function () {
      if (this.ctx) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(ctx.destination);

      // ambient traffic rumble
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      var last = 0;
      for (var i = 0; i < len; i++) {
        var white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        d[i] = last * 3.2;
      }
      var src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 420;
      var g = ctx.createGain(); g.gain.value = 0.28;
      src.connect(lp); lp.connect(g); g.connect(this.master);
      src.start();
      this.ambGain = g;

      // engine
      this.engOsc = ctx.createOscillator();
      this.engOsc.type = 'sawtooth';
      this.engOsc.frequency.value = 52;
      var ef = ctx.createBiquadFilter();
      ef.type = 'lowpass'; ef.frequency.value = 340;
      this.engGain = ctx.createGain();
      this.engGain.gain.value = 0;
      this.engOsc.connect(ef); ef.connect(this.engGain); this.engGain.connect(this.master);
      this.engOsc.start();
      this.ready = true;
      this.nextHorn();
    },
    nextHorn: function () {
      var self = this;
      if (!this.ctx) return;
      setTimeout(function () { self.horn(0.05 + Math.random() * 0.05, rand(260, 460)); self.nextHorn(); }, rand(3500, 9000));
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
        var o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = (freq || 400) * m;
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
      var g = ctx.createGain(); g.gain.value = 0.16;
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t);
    },
    engine: function (speed) {
      if (!this.ctx || !this.engGain) return;
      var t = this.ctx.currentTime;
      var v = Math.min(Math.abs(speed) / 20, 1);
      this.engGain.gain.setTargetAtTime(v > 0.02 ? 0.05 + v * 0.10 : 0, t, 0.1);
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
    var k = Math.min(1, d / R);
    var nx = dx / d, ny = dy / d;
    input.x = nx * k; input.y = ny * k;
    knob.style.transform = 'translate(' + (nx * R * k) + 'px,' + (ny * R * k) + 'px)';
  }
  function stickReset() {
    stickId = null; input.x = 0; input.y = 0;
    knob.style.transform = 'translate(0,0)';
  }
  stickEl.addEventListener('pointerdown', function (e) {
    var r = stickEl.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    stickId = e.pointerId;
    try { stickEl.setPointerCapture(e.pointerId); } catch (err) { }
    stickMove(e);
    e.preventDefault();
  });
  stickEl.addEventListener('pointermove', function (e) { if (e.pointerId === stickId) stickMove(e); });
  stickEl.addEventListener('pointerup', stickReset);
  stickEl.addEventListener('pointercancel', stickReset);
  stickEl.addEventListener('pointerleave', function (e) { if (e.pointerId === stickId) stickReset(); });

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

  buildInstances();

  /* ---------------- game state ---------------- */
  var driving = false;
  var camLook = new THREE.Vector3(player.x, 1.2, player.z - 2);
  var camPos = new THREE.Vector3(player.x, 2.6, player.z + 4.6);
  var ctxBtn = $('ctxBtn'), hornBtn = $('horn'), hintEl = $('hint');
  var started = false;

  function nearCar() {
    var dx = player.x - car.x, dz = player.z - car.z;
    return Math.hypot(dx, dz) < 3.4;
  }

  function toggleCar() {
    if (!started) return;
    if (driving) {
      driving = false;
      player.x = car.x - Math.cos(car.yaw) * 1.9;
      player.z = car.z - Math.sin(car.yaw) * 1.9;
      player.yaw = car.yaw;
      chr.group.visible = true;
      Snd.horn(0.06, 300);
    } else if (nearCar()) {
      driving = true;
      car.speed = 0;
      chr.group.visible = false;
    }
  }
  ctxBtn.addEventListener('click', toggleCar);
  hornBtn.addEventListener('click', function () { Snd.horn(0.18, 400); });

  /* ---------------- update ---------------- */
  var tmpV = new THREE.Vector3();

  function groundY(x) { return Math.abs(x) > ROAD_HALF ? 0.22 : 0; }

  function updatePlayer(dt) {
    var kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    var ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    var mx = input.x + kx, my = input.y + ky;
    var mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; mag = 1; }
    var run = keys.ShiftLeft || keys.ShiftRight;
    var speed = (mag > 0.05) ? (run ? 6.2 : 3.5) * Math.min(1, mag) : 0;

    if (speed > 0.05) {
      var dx = mx, dz = my;
      var l = Math.hypot(dx, dz) || 1;
      player.x += (dx / l) * speed * dt;
      player.z += (dz / l) * speed * dt;
      var targetYaw = Math.atan2(-(dx / l), -(dz / l));
      var diff = ((targetYaw - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      player.yaw += diff * Math.min(1, dt * 12);
      player.phase += dt * speed * 2.0;
      player.stepTimer += dt * speed;
      if (player.stepTimer > 1.55) { player.stepTimer = 0; Snd.step(); }
    } else {
      player.phase = lerp(player.phase, Math.round(player.phase / Math.PI) * Math.PI, Math.min(1, dt * 8));
      player.stepTimer = 0;
    }
    player.speed = speed;

    // bounds
    player.x = clamp(player.x, -FACADE + 0.4, FACADE - 0.4);
    player.z = clamp(player.z, -HALF_LEN + 2, HALF_LEN - 2);

    // obstacle push-out
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      var dx2 = player.x - o.x, dz2 = player.z - o.z;
      var d2 = Math.hypot(dx2, dz2);
      if (d2 < o.r && d2 > 0.0001) {
        player.x = o.x + (dx2 / d2) * o.r;
        player.z = o.z + (dz2 / d2) * o.r;
      }
    }

    chr.group.position.set(player.x, groundY(player.x), player.z);
    chr.group.rotation.y = player.yaw;
    var sw = Math.sin(player.phase) * 0.6 * Math.min(1, speed / 3.5);
    chr.legL.rotation.x = sw; chr.legR.rotation.x = -sw;
    chr.armL.rotation.x = -sw * 0.85; chr.armR.rotation.x = sw * 0.85;
  }

  function updateCar(dt) {
    var kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    var ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    var sx = clamp(input.x + kx, -1, 1);
    var sy = clamp(input.y + ky, -1, 1);

    var throttle = -sy;
    var accel = 11;
    if (throttle > 0.05) car.speed += throttle * accel * dt;
    else if (throttle < -0.05) car.speed += throttle * accel * 1.4 * dt;
    car.speed *= (1 - 0.55 * dt);
    car.speed = clamp(car.speed, -7, 21);
    if (Math.abs(car.speed) < 0.05) car.speed = 0;

    var turn = sx * 1.75 * dt * clamp(Math.abs(car.speed) / 6, 0, 1.4);
    car.yaw -= turn * Math.sign(car.speed || 1);

    car.x += -Math.sin(car.yaw) * car.speed * dt;
    car.z += -Math.cos(car.yaw) * car.speed * dt;

    var CAR_X = ROAD_HALF - 1.0;
    if (car.x < -CAR_X) { car.x = -CAR_X; car.speed *= 0.55; }
    if (car.x > CAR_X) { car.x = CAR_X; car.speed *= 0.55; }
    if (car.z < -HALF_LEN + 3) { car.z = -HALF_LEN + 3; car.speed *= 0.2; }
    if (car.z > HALF_LEN - 3) { car.z = HALF_LEN - 3; car.speed *= 0.2; }

    carMesh.group.position.set(car.x, groundY(car.x) * 0.6, car.z);
    carMesh.group.rotation.y = car.yaw;
    var spin = car.speed * dt * 2.4;
    carMesh.wheels.forEach(function (w) { w.rotation.x += spin; });
    Snd.engine(car.speed);
  }

  function updateCamera(dt) {
    var tx, ty, tz, dist, height, yaw;
    if (driving) {
      tx = car.x; ty = 0; tz = car.z; yaw = car.yaw; dist = 7.8; height = 3.7;
    } else {
      tx = player.x; ty = groundY(player.x); tz = player.z; yaw = 0; dist = 6.6; height = 3.4;
    }
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    tmpV.set(tx - fx * dist, ty + height, tz - fz * dist);
    camPos.lerp(tmpV, 1 - Math.exp(-6 * dt));
    camPos.x = clamp(camPos.x, -(FACADE - 2.6), FACADE - 2.6);
    camPos.z = clamp(camPos.z, -HALF_LEN + 2, HALF_LEN - 2);
    camPos.y = Math.max(camPos.y, 1.7);
    camera.position.copy(camPos);
    tmpV.set(tx + fx * 2.4, ty + 1.45, tz + fz * 2.4);
    camLook.lerp(tmpV, 1 - Math.exp(-9 * dt));
    camera.lookAt(camLook);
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
        hintEl.textContent = 'اضغط اركب (أو حرف E)';
      } else {
        ctxBtn.classList.remove('on');
        hintEl.textContent = 'اسحب العصا للمشي · Shift للجري';
      }
    }
  }

  /* ---------------- loop ---------------- */
  var clock = new THREE.Clock();
  var acc = 0;
  function frame() {
    requestAnimationFrame(frame);
    var dt = Math.min(clock.getDelta(), 0.05);
    if (!started) { renderer.render(scene, camera); return; }
    if (driving) updateCar(dt); else updatePlayer(dt);
    updateNpcs(dt);
    updateCamera(dt);
    updateHud();
    sky.position.set(camera.position.x, 0, camera.position.z);
    renderer.render(scene, camera);
  }

  // initial placement
  chr.group.position.set(player.x, 0, player.z);
  carMesh.group.position.set(car.x, 0, car.z);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  renderer.render(scene, camera);

  $('start').addEventListener('click', function () {
    started = true;
    $('overlay').style.display = 'none';
    Snd.init();
    try { if (Snd.ctx && Snd.ctx.state === 'suspended') Snd.ctx.resume(); } catch (e) { }
    hintEl.textContent = 'اسحب العصا للمشي · Shift للجري';
  });
  $('loading').textContent = 'جاهز — اضغط ابدأ';
  frame();
})();
