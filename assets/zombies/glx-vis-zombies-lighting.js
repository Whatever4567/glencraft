/* Glencraft Zombies - Clydebank Shopping Centre apocalypse lighting (v1.0.0)
 * Zombies-only. Pure lighting / fixture state / fog / batched volumetric shafts.
 * Zero texture edits. Zero new rAF loops (rides scene.onBeforeRender inside the
 * existing Zombies frame). Restores everything on mode:exit.
 */
(function (W) {
  'use strict';
  if (W.__glxZombiesApocLighting) return;

  var VERSION = '1.0.0';
  var S = {
    active: false, enabled: true, ctx: null, T: null, offs: [], errors: [],
    fixtures: [], meshes: [], savedMats: [], savedLights: [],
    root: null, pool: [], local: null, fill: null, hemi: null, rim: null,
    fog: null, fogColor: null, shafts: null, sparks: null, sparkData: null,
    prevSceneHook: null, sceneHook: null, hookedScene: null,
    listeners: [], lastT: 0, clock: 0, poolTick: 0, events: 0, frames: 0,
    counts: { dead: 0, flicker: 0, working: 0 }, sparkCooldown: 0, lastDipEvent: -10
  };

  function fail(where, e) { S.errors.push(where + ': ' + (e && e.message || e)); if (S.errors.length > 20) S.errors.shift(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hash(x, z, k) { var n = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return n - Math.floor(n); }

  // ---------- fixture discovery (read-only geometry scan, vertex-colour state) ----------
  function clusterMesh(mesh, kind, radius) {
    var g = mesh.geometry, p = g.attributes.position;
    if (!p || !g.attributes.color) return [];
    mesh.updateWorldMatrix(true, false);
    var mw = mesh.matrixWorld, T = S.T, v = new T.Vector3();
    var list = [], cell = {};
    var key = function (a, b, c) { return a + ',' + b + ',' + c; };
    for (var i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(mw);
      var cx = Math.floor(v.x / radius), cy = Math.floor(v.y / radius), cz = Math.floor(v.z / radius);
      var found = null;
      for (var dx = -1; dx <= 1 && !found; dx++) for (var dy = -1; dy <= 1 && !found; dy++) for (var dz = -1; dz <= 1 && !found; dz++) {
        var arr = cell[key(cx + dx, cy + dy, cz + dz)];
        if (!arr) continue;
        for (var j = 0; j < arr.length; j++) {
          var c = arr[j];
          if (Math.abs(c.x - v.x) < radius && Math.abs(c.z - v.z) < radius && Math.abs(c.y - v.y) < radius) { found = c; break; }
        }
      }
      if (!found) {
        found = { x: v.x, y: v.y, z: v.z, n: 0, idx: [], mesh: mesh, kind: kind, minx: v.x, maxx: v.x, minz: v.z, maxz: v.z };
        list.push(found);
        var kk = key(cx, cy, cz); (cell[kk] = cell[kk] || []).push(found);
      }
      found.n++; found.x += (v.x - found.x) / found.n; found.z += (v.z - found.z) / found.n;
      if (v.y > found.y) found.y = v.y;
      found.idx.push(i);
    }
    return list;
  }

  function discover(scene) {
    var out = [];
    scene.traverse(function (o) {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
      var nm = o.material.name;
      if (nm === 'downlight' || nm === 'flicker') out = out.concat(clusterMesh(o, 'fluorescent', 0.6));
      else if (nm === 'warm') out = out.concat(clusterMesh(o, 'fluorescent', 1.9));
      else if (nm === 'signs') o.userData.__apocSign = true;
    });
    return out;
  }

  function assignStates(list) {
    S.counts = { dead: 0, flicker: 0, working: 0 };
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      var h = hash(Math.round(f.x * 4) / 4, Math.round(f.z * 4) / 4, 1);
      var mat = f.mesh.material.name;
      // Existing "flicker" fittings lean broken; the rest spread across dead / broken / working.
      if (mat === 'flicker') h = h * 0.75 + 0.18;
      f.state = h < 0.40 ? 'dead' : (h < 0.69 ? 'flicker' : 'working');
      f.warm = hash(f.x, f.z, 2) < 0.42; // warm emergency / sodium vs cold fluorescent
      f.phase = hash(f.x, f.z, 3) * 100;
      f.speed = 0.8 + hash(f.x, f.z, 4) * 0.6;
      f.level = f.state === 'dead' ? 0.05 : 1;
      f.prevLevel = f.level;
      f.lastDip = -10;
      f.id = 'fx' + i;
      f.kind = 'fluorescent';
      S.counts[f.state]++;
    }
  }

  function saveMeshColours(list) {
    var seen = [];
    list.forEach(function (f) {
      if (seen.indexOf(f.mesh) >= 0) return;
      seen.push(f.mesh);
      var attr = f.mesh.geometry.attributes.color;
      var m = f.mesh.material;
      S.meshes.push({ mesh: f.mesh, attr: attr, copy: attr.array.slice(0), mat: m, vc: m.vertexColors });
      if (!m.vertexColors) { m.vertexColors = true; m.needsUpdate = true; }
    });
  }

  function writeFixture(f) {
    var attr = f.mesh.geometry.attributes.color, a = attr.array;
    var r, g, b, L = f.level;
    if (f.state === 'dead') { r = 0.07; g = 0.075; b = 0.085; }
    else if (f.warm) { r = 1.0 * L; g = 0.70 * L; b = 0.38 * L; }
    else { r = 0.80 * L; g = 0.93 * L; b = 1.0 * L; }
    for (var k = 0; k < f.idx.length; k++) { var i = f.idx[k] * 3; a[i] = r; a[i + 1] = g; a[i + 2] = b; }
    attr.needsUpdate = true;
  }

  // Organic failing ballast curve.
  function flickerCurve(f, t) {
    var p = t * f.speed + f.phase;
    var slow = Math.sin(p * 0.61) * 0.5 + Math.sin(p * 0.23 + 1.3) * 0.5; // -1..1 regime
    var v;
    if (slow > 0.45) {
      // stutter burst: irregular double flickers
      var s = Math.sin(p * 37.0) + 0.6 * Math.sin(p * 23.0 + 0.7) + 0.4 * Math.sin(p * 59.0 + f.phase);
      v = s > 0.25 ? 1.0 : (s > -0.3 ? 0.35 : 0.06);
      if (Math.sin(p * 11.0 + 2.0) > 0.93) v = 1.35; // sudden bright sputter
    } else if (slow < -0.55) {
      v = 0.18 + 0.10 * Math.sin(p * 9.0); // brownout dip
    } else {
      v = 0.86 + 0.08 * Math.sin(p * 13.0) + 0.04 * Math.sin(p * 47.0); // mostly on, mains hum shimmer
    }
    return clamp(v, 0.03, 1.4);
  }

  // ---------- material / light save & restore ----------
  function saveMat(m, props) {
    var rec = { m: m, props: {} };
    props.forEach(function (k) { rec.props[k] = k === 'color' || k === 'emissive' ? m[k].clone() : m[k]; });
    S.savedMats.push(rec);
  }
  function tuneMaterials(scene) {
    var done = [];
    scene.traverse(function (o) {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
      var m = o.material; if (done.indexOf(m) >= 0) return; done.push(m);
      var nm = m.name;
      if (nm === 'plaster' && m.emissive) { saveMat(m, ['emissiveIntensity']); m.emissiveIntensity = 0.06; }
      else if (nm === 'ceil' && m.emissive) { saveMat(m, ['emissiveIntensity']); m.emissiveIntensity = 0.05; }
      else if (nm === 'soffit') { saveMat(m, ['color']); m.color.multiplyScalar(0.20); }
      else if (nm === 'skylight') { saveMat(m, ['color', 'opacity']); m.color.setHex(0x16243f); }
      else if (nm === 'nightsky') { saveMat(m, ['color']); m.color.setHex(0x070b16); }
      else if (nm === 'signs' && m.emissive) { saveMat(m, ['emissiveIntensity']); m.emissiveIntensity = 0.55; }
      else if (nm === 'flicker') { saveMat(m, ['color', 'emissiveIntensity']); }
      else if (nm === 'spine') { saveMat(m, ['color']); m.color.multiplyScalar(0.55); }
    });
  }
  function steadyFlickerMaterial(scene) {
    // The map animates the shared flicker material globally; per-fixture vertex colours drive it instead.
    scene.traverse(function (o) {
      if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.name === 'flicker') {
        o.material.color.setRGB(1, 1, 1); o.material.emissiveIntensity = 1.5;
      }
    });
  }

  function findLights(c) {
    var gp = c.scene.getObjectByName('glx-zombies-gameplay');
    var vis = c.scene.getObjectByName('glx-zombies-visuals');
    S.local = null; S.fill = null; S.hemi = null; S.rim = null;
    if (gp) gp.traverse(function (o) { if (o.isPointLight) S.local = o; else if (o.isHemisphereLight && o.userData.clydeFill) S.fill = o; });
    if (vis) vis.traverse(function (o) { if (o.isHemisphereLight) S.hemi = o; else if (o.isDirectionalLight) S.rim = o; });
  }
  function saveLight(l) {
    if (!l) return;
    S.savedLights.push({ l: l, color: l.color.clone(), ground: l.groundColor ? l.groundColor.clone() : null, intensity: l.intensity, visible: l.visible, pos: l.position.clone(), distance: l.distance, decay: l.decay });
  }

  // ---------- batched volumetric shafts + sparks ----------
  var SHAFT_VS = 'attribute float aSide;attribute float aFade;varying float vSide;varying float vFade;varying float vDist;varying float vY;void main(){vSide=aSide;vFade=aFade;vec4 mv=modelViewMatrix*vec4(position,1.0);vDist=-mv.z;vY=position.y;gl_Position=projectionMatrix*mv;}';
  var SHAFT_FS = 'uniform vec3 uColor;uniform float uOpacity;uniform float uTime;varying float vSide;varying float vFade;varying float vDist;varying float vY;void main(){float edge=pow(max(0.0,1.0-abs(vSide)),1.6);float near=smoothstep(0.6,3.5,vDist);float far=1.0-smoothstep(38.0,70.0,vDist);float haze=0.85+0.15*sin(uTime*0.7+vY*1.3+vSide*2.0);float a=edge*vFade*near*far*haze*uOpacity;gl_FragColor=vec4(uColor*a,a);}';

  function buildShafts(T) {
    var pos = [], side = [], fade = [], idx = [];
    function quad(top, bot, wTop, wBot, fTop, fBot) {
      // two crossed quads for volume from any angle
      for (var c = 0; c < 2; c++) {
        var ax = c === 0 ? 1 : 0, az = c === 0 ? 0 : 1;
        var base = pos.length / 3;
        var corners = [[-1, top, wTop, fTop], [1, top, wTop, fTop], [1, bot, wBot, fBot], [-1, bot, wBot, fBot]];
        for (var k = 0; k < 4; k++) {
          var s = corners[k][0], pt = corners[k][1], w = corners[k][2];
          pos.push(pt[0] + ax * s * w, pt[1], pt[2] + az * s * w);
          side.push(s); fade.push(corners[k][3]);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    var shaftFixtures = [];
    S.fixtures.forEach(function (f) {
      if (f.state === 'dead' || f.mesh.material.name === 'warm') return;
      shaftFixtures.push(f);
      var floorY = f.y > 7 ? 5.0 : 0.0;
      var bottom = Math.max(floorY + 0.05, f.y - 4.6);
      quad([f.x, f.y - 0.04, f.z], [f.x, bottom, f.z], 0.16, 1.9, 1.0, 0.25);
      // fade stored per vertex; record range to modulate by flicker
      f.shaftRange = [side.length - 8, 8];
      f.shaftBase = [];
      for (var q = side.length - 16; q < side.length; q++) f.shaftBase.push(fade[q]);
    });
    // Moonlight shafts slanting through the barrel-vault glass roof.
    var moon = [];
    for (var z = 14; z <= 98; z += 12) moon.push([6.0, z, 0]);
    for (var x = -46; x <= -32; x += 7) moon.push([x, 0, 5]);
    moon.forEach(function (m, i) {
      var topY = m[2] === 5 ? 12.5 : 7.6;
      var floorY = m[2] === 5 ? 5.0 : 0.0;
      var top = [m[0] - 1.6, topY, m[1] - 1.2], bot = [m[0] + 2.2, floorY + 0.05, m[1] + 1.4];
      quad(top, bot, 0.7, 1.6, 0.55, 0.12);
    });
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSide', new T.Float32BufferAttribute(side, 1));
    g.setAttribute('aFade', new T.Float32BufferAttribute(fade, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    var mat = new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(0.70, 0.80, 1.0) }, uOpacity: { value: 0.34 }, uTime: { value: 0 } },
      vertexShader: SHAFT_VS, fragmentShader: SHAFT_FS,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false
    });
    var mesh = new T.Mesh(g, mat);
    mesh.name = 'glx-apoc-shafts'; mesh.frustumCulled = false; mesh.renderOrder = 6;
    mesh.userData.zvOwn = true;
    S.shaftFixtures = shaftFixtures;
    return mesh;
  }

  var SPARK_N = 36;
  function buildSparks(T) {
    var g = new T.BufferGeometry();
    var p = new Float32Array(SPARK_N * 3), a = new Float32Array(SPARK_N);
    for (var i = 0; i < SPARK_N; i++) p[i * 3 + 1] = -999;
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('aLife', new T.BufferAttribute(a, 1));
    var mat = new T.ShaderMaterial({
      uniforms: { uScale: { value: 300 } },
      vertexShader: 'attribute float aLife;uniform float uScale;varying float vL;void main(){vL=aLife;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(uScale*0.05/max(0.5,-mv.z),1.5,7.0)*step(0.001,aLife);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying float vL;void main(){vec2 d=gl_PointCoord-0.5;float r=dot(d,d);if(r>0.25)discard;float a=vL*(1.0-r*4.0);gl_FragColor=vec4(vec3(1.0,0.78,0.42)*a*1.6,a);}',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false
    });
    var pts = new T.Points(g, mat);
    pts.name = 'glx-apoc-sparks'; pts.frustumCulled = false; pts.renderOrder = 7; pts.userData.zvOwn = true;
    S.sparkData = [];
    for (var k = 0; k < SPARK_N; k++) S.sparkData.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0 });
    S.sparkCursor = 0;
    return pts;
  }
  function spawnSparks(f) {
    var p = S.sparks.geometry.attributes.position;
    var n = 3 + Math.floor(Math.random() * 3);
    for (var i = 0; i < n; i++) {
      var k = S.sparkCursor; S.sparkCursor = (S.sparkCursor + 1) % SPARK_N;
      var d = S.sparkData[k];
      d.max = d.life = 0.45 + Math.random() * 0.5;
      d.vx = (Math.random() - 0.5) * 1.6; d.vz = (Math.random() - 0.5) * 1.6; d.vy = -0.4 - Math.random() * 0.8;
      p.setXYZ(k, f.x + (Math.random() - 0.5) * 0.2, f.y - 0.06, f.z + (Math.random() - 0.5) * 0.2);
    }
    p.needsUpdate = true;
  }
  function updateSparks(dt) {
    if (!S.sparks) return;
    var p = S.sparks.geometry.attributes.position, a = S.sparks.geometry.attributes.aLife, any = false;
    for (var k = 0; k < SPARK_N; k++) {
      var d = S.sparkData[k];
      if (d.life <= 0) { if (a.array[k] !== 0) { a.array[k] = 0; any = true; } continue; }
      d.life -= dt; d.vy -= 6.5 * dt;
      p.array[k * 3] += d.vx * dt; p.array[k * 3 + 1] += d.vy * dt; p.array[k * 3 + 2] += d.vz * dt;
      a.array[k] = Math.max(0, d.life / d.max);
      any = true;
    }
    if (any) { p.needsUpdate = true; a.needsUpdate = true; }
  }

  // ---------- events ----------
  function fireEvent(f, type) {
    var detail = { id: f.id, x: +f.x.toFixed(2), y: +f.y.toFixed(2), z: +f.z.toFixed(2), kind: f.kind, type: type };
    S.events++;
    try { W.dispatchEvent(new CustomEvent('glx:light', { detail: detail })); } catch (e) { fail('event', e); }
    for (var i = 0; i < S.listeners.length; i++) { try { S.listeners[i](detail); } catch (e) { fail('listener', e); } }
  }

  // ---------- per-frame ----------
  function frame() {
    if (!S.active || !S.enabled || !S.ctx) return;
    var c = S.ctx, T = S.T;
    try {
      var t = c.time || 0;
      var dt = clamp(t - S.lastT, 0, 0.1); S.lastT = t;
      S.frames++;
      var pp = c.player.position;

      // fixture states
      var shaftAttr = S.shafts ? S.shafts.geometry.attributes.aFade : null;
      for (var i = 0; i < S.fixtures.length; i++) {
        var f = S.fixtures[i];
        if (f.state === 'flicker') {
          var L = flickerCurve(f, t);
          f.prevLevel = f.level; f.level = L;
          if (f.prevLevel > 0.45 && L < 0.22 && t - f.lastDip > 0.35) {
            f.lastDip = t;
            var ndx = f.x - pp.x, ndz = f.z - pp.z;
            if (t - S.lastDipEvent > 0.4 && ndx * ndx + ndz * ndz < 900) { S.lastDipEvent = t; fireEvent(f, 'flicker_dip'); }
            var dx = f.x - pp.x, dz = f.z - pp.z;
            if (S.sparkCooldown <= 0 && dx * dx + dz * dz < 400 && Math.random() < 0.6) { spawnSparks(f); fireEvent(f, 'arc_spark'); S.sparkCooldown = 0.9; }
          }
          writeFixture(f);
        } else if (!f.written) { writeFixture(f); f.written = true; }
        if (shaftAttr && f.shaftRange) {
          var mul = f.state === 'flicker' ? clamp(f.level, 0, 1.2) : 1;
          if (f.shaftMul !== mul) {
            f.shaftMul = mul;
            for (var q = 0; q < f.shaftRange[1]; q++) shaftAttr.array[f.shaftRange[0] + q] = f.shaftBase[q] * mul;
            shaftAttr.needsUpdate = true;
          }
        }
      }
      S.sparkCooldown -= dt;
      updateSparks(dt);
      if (S.shafts) S.shafts.material.uniforms.uTime.value = t;
      steadyFlickerMaterial(c.scene);

      // pooled local lights: bind to nearest lit/flickering fixtures
      S.poolTick -= dt;
      var lights = [];
      if (S.local) lights.push(S.local);
      for (var pl = 0; pl < S.pool.length; pl++) lights.push(S.pool[pl]);
      if (S.poolTick <= 0 || !S.bound || S.bound.length !== lights.length) {
        S.poolTick = 0.25;
        var cand = [];
        for (var ci = 0; ci < S.fixtures.length; ci++) {
          var cf = S.fixtures[ci]; if (cf.state === 'dead') continue;
          var ddx = cf.x - pp.x, ddz = cf.z - pp.z, ddy = cf.y - pp.y;
          cand.push([ddx * ddx + ddz * ddz + ddy * ddy * 0.5, cf]);
        }
        cand.sort(function (a, b) { return a[0] - b[0]; });
        S.bound = [];
        for (var b = 0; b < lights.length; b++) S.bound.push(cand[b] ? cand[b][1] : null);
      }
      for (var li = 0; li < lights.length; li++) {
        var L2 = lights[li], bf = S.bound[li];
        if (!bf) { L2.intensity = 0; continue; }
        L2.position.set(bf.x, bf.y - 0.35, bf.z);
        var lvl = bf.state === 'flicker' ? clamp(bf.level, 0, 1.3) : 1;
        L2.intensity = (bf.mesh.material.name === 'warm' ? 0.9 : 1.55) * lvl;
        if (bf.warm) L2.color.setRGB(1.0, 0.72, 0.42); else L2.color.setRGB(0.78, 0.90, 1.0);
      }

      // global mood (applied after visualz render-time overrides)
      if (S.hemi) { S.hemi.color.setRGB(0.16, 0.20, 0.30); S.hemi.groundColor.setRGB(0.06, 0.06, 0.075); S.hemi.intensity = 0.55; }
      if (S.fill) S.fill.visible = false;
      if (S.rim) { S.rim.color.setRGB(0.50, 0.62, 0.88); S.rim.intensity = 0.42; }
      c.scene.traverse(function (o) {
        if (o.isHemisphereLight && !o.userData.zvOwn && o !== S.fill && o.visible) {
          o.color.setRGB(0.16, 0.20, 0.30); if (o.groundColor) o.groundColor.setRGB(0.06, 0.06, 0.075); o.intensity = 0.5;
        }
      });
      if (S.fog) { c.scene.fog = S.fog; c.scene.background = S.fogColor; }
    } catch (e) { fail('frame', e); }
  }

  function installSceneHook(scene) {
    if (S.hookedScene === scene) return;
    removeSceneHook();
    S.prevSceneHook = scene.onBeforeRender;
    var prev = S.prevSceneHook;
    S.sceneHook = function () {
      if (prev && prev !== S.sceneHook) { try { prev.apply(this, arguments); } catch (e) { fail('prevHook', e); } }
      frame();
    };
    scene.onBeforeRender = S.sceneHook;
    S.hookedScene = scene;
  }
  function removeSceneHook() {
    if (S.hookedScene && S.hookedScene.onBeforeRender === S.sceneHook) S.hookedScene.onBeforeRender = S.prevSceneHook;
    S.hookedScene = null; S.sceneHook = null; S.prevSceneHook = null;
  }

  function start(c) {
    if (!c || !c.scene || !c.THREE) return;
    if (S.active) stop();
    S.ctx = c; S.T = c.THREE;
    var T = S.T;
    try {
      S.fixtures = discover(c.scene);
      assignStates(S.fixtures);
      S.fixtures.forEach(function (f) { f.written = false; });
      saveMeshColours(S.fixtures);
      tuneMaterials(c.scene);
      findLights(c);
      S.savedLights = [];
      [S.local, S.fill, S.hemi, S.rim].forEach(saveLight);
      if (S.local) { S.local.distance = 15; S.local.decay = 1.5; }
      for (var i = 0; i < 2; i++) {
        var l = new T.PointLight(0xcfe6ff, 0, 15, 1.5);
        l.name = 'glx-apoc-pool-' + i; l.userData.zvOwn = true;
        c.scene.add(l); S.pool.push(l);
      }
      S.root = new T.Group(); S.root.name = 'glx-zombies-apoc-lighting';
      S.root.userData.zvOwn = true; S.root.userData.__zl348Keep = true; S.root.userData.__dcR = 10000;
      S.shafts = buildShafts(T); S.root.add(S.shafts);
      S.sparks = buildSparks(T); S.root.add(S.sparks);
      c.scene.add(S.root);
      S.fogColor = new T.Color(0x080c12);
      S.fog = new T.FogExp2(0x080c12, 0.03);
      // tracked skylight + neon anchors for audio spatialisation
      S.anchors = [];
      var sid = 0;
      [[-46, 12.5, 0], [-38, 12.5, 0], [6, 7.6, 18], [6, 7.6, 36], [6, 7.6, 54], [6, 7.6, 72], [6, 7.6, 90]].forEach(function (p) {
        S.anchors.push({ id: 'sky' + (sid++), x: p[0], y: p[1], z: p[2], kind: 'skylight', intensity: 0.5 });
      });
      var signMeshes = [];
      c.scene.traverse(function (o) { if (o.isMesh && o.material && !Array.isArray(o.material) && (o.material.name === 'signs' || /^sign:/.test(o.material.name || '')) && o.geometry.attributes.color) signMeshes.push(o); });
      signMeshes.forEach(function (o) {
        var cl = clusterMesh(o, 'neon', 2.4);
        cl.forEach(function (s) { S.anchors.push({ id: 'neon' + (sid++), x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), kind: 'neon', intensity: 0.55 }); });
      });
      S.lastT = c.time || 0; S.bound = null; S.poolTick = 0;
      S.active = true;
      installSceneHook(c.scene);
      applyEnabled();
    } catch (e) { fail('start', e); try { stop(); } catch (_) {} }
  }

  function applyEnabled() {
    var on = S.enabled;
    if (S.root) S.root.visible = on;
    S.pool.forEach(function (l) { l.visible = on; });
    if (!on) restoreLook();
    else {
      if (S.fill) S.fill.visible = false;
      S.meshes.forEach(function (r) { if (!r.mat.vertexColors) { r.mat.vertexColors = true; r.mat.needsUpdate = true; } });
      S.fixtures.forEach(function (f) { f.written = false; });
      S.savedMats.forEach(function (r) {
        var m = r.m;
        if (m.name === 'plaster') m.emissiveIntensity = 0.06;
        else if (m.name === 'ceil') m.emissiveIntensity = 0.05;
        else if (m.name === 'signs') m.emissiveIntensity = 0.55;
      });
    }
  }

  function restoreLook() {
    S.meshes.forEach(function (r) { r.attr.array.set(r.copy); r.attr.needsUpdate = true; if (r.mat.vertexColors !== r.vc) { r.mat.vertexColors = r.vc; r.mat.needsUpdate = true; } });
    S.savedMats.forEach(function (r) {
      Object.keys(r.props).forEach(function (k) { var v = r.props[k]; if (k === 'color' || k === 'emissive') r.m[k].copy(v); else r.m[k] = v; });
    });
    S.savedLights.forEach(function (r) {
      r.l.color.copy(r.color); if (r.ground && r.l.groundColor) r.l.groundColor.copy(r.ground); r.l.intensity = r.intensity; r.l.visible = r.visible; r.l.position.copy(r.pos);
      if (r.distance != null) r.l.distance = r.distance; if (r.decay != null) r.l.decay = r.decay;
    });
  }

  function stop() {
    if (!S.active && !S.ctx) return;
    try {
      removeSceneHook();
      restoreLook();
      S.pool.forEach(function (l) { if (l.parent) l.parent.remove(l); l.dispose && l.dispose(); });
      if (S.root) {
        if (S.root.parent) S.root.parent.remove(S.root);
        S.root.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      }
    } catch (e) { fail('stop', e); }
    S.pool = []; S.root = null; S.shafts = null; S.sparks = null; S.fixtures = []; S.meshes = []; S.savedMats = []; S.savedLights = [];
    S.anchors = []; S.local = null; S.fill = null; S.hemi = null; S.rim = null; S.fog = null; S.active = false; S.ctx = null;
  }

  function bindApi() {
    var api = W.__glxZombies;
    if (!api || typeof api.on !== 'function' || S.offs.length) return !!S.offs.length;
    S.offs.push(api.on('mode:start', function () { var c = api.context; if (c) start(c); }));
    S.offs.push(api.on('mode:exit', function () { stop(); }));
    if (api.active && api.context && api.state === 'playing') start(api.context);
    return true;
  }
  if (!bindApi()) {
    var tries = 0;
    var iv = W.setInterval(function () { tries++; if (bindApi() || tries > 200) W.clearInterval(iv); }, 100);
  }

  function countLights() {
    var n = 0, c = S.ctx; if (!c) return 0;
    [c.scene, c.viewScene].forEach(function (s) { if (s) s.traverse(function (o) { if (o.isLight && o.visible) { var p = o, vis = true; while (p) { if (!p.visible) vis = false; p = p.parent; } if (vis) n++; } }); });
    return n;
  }

  W.__glxZombiesApocLighting = {
    version: VERSION,
    setEnabled: function (on) { S.enabled = !!on; if (S.active) applyEnabled(); return S.enabled; },
    isEnabled: function () { return S.enabled; },
    getFixtures: function () {
      if (!S.active) return [];
      var out = S.fixtures.map(function (f) {
        return { id: f.id, x: +f.x.toFixed(2), y: +f.y.toFixed(2), z: +f.z.toFixed(2), kind: 'fluorescent', intensity: f.state === 'dead' ? 0 : +clamp(f.level, 0, 1.4).toFixed(3), state: f.state };
      });
      (S.anchors || []).forEach(function (a) { out.push({ id: a.id, x: a.x, y: a.y, z: a.z, kind: a.kind, intensity: a.intensity }); });
      return out;
    },
    onEvent: function (cb) {
      if (typeof cb !== 'function') return function () {};
      S.listeners.push(cb);
      return function () { var i = S.listeners.indexOf(cb); if (i >= 0) S.listeners.splice(i, 1); };
    },
    stats: function () {
      return { version: VERSION, active: S.active, enabled: S.enabled, fixtures: S.fixtures.length, dead: S.counts.dead, flicker: S.counts.flicker, working: S.counts.working, anchors: (S.anchors || []).length, pooledLights: S.pool.length + (S.local ? 1 : 0), visibleLights: countLights(), frames: S.frames, events: S.events, errors: S.errors.slice() };
    }
  };
})(window);
