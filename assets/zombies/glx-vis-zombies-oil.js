(function (W) {
  'use strict';
  // Glencraft Zombies oil-canvas style. Zombies-only companion to glx-vis-zombies.js.
  // Brushstrokes and woven canvas are painted into textures once at mode:start.
  // The per-pixel shader only does a few colour ops and a rim highlight. No extra texture taps.
  if (W.__glxZombiesOilStyle) return;
  var D = W.document;
  var VERSION = '2.1.0';

  var S = {
    enabled: true,
    ctx: null,
    active: false,
    sharedMap: null,
    sharedBump: null,
    painted: [],
    records: [],
    shaderRecords: [],
    overlay: null,
    overlayDisplay: '',
    renderWrap: null,
    errors: [],
    offs: [],
    paintedMaps: 0,
    sharedAssigned: 0
  };

  var U = { on: { value: 1 } };

  function fail(where, e) {
    S.errors.push(where + ': ' + (e && e.message ? e.message : String(e)));
    if (S.errors.length > 12) S.errors.shift();
    try { console.warn('[Zombies oil]', where, e); } catch (_) {}
  }

  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function hash2(ix, iy) {
    var n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  var strokeField = null;
  function buildStrokeField() {
    if (strokeField) return strokeField;
    var N = 256;
    var h = new Float32Array(N * N);
    var b = new Float32Array(N * N);
    for (var i = 0; i < h.length; i++) { h[i] = 0.42; b[i] = 0; }
    var R = rng(4031);
    function dab(cx, cy, len, wid, ang, raised) {
      var ca = Math.cos(ang), sa = Math.sin(ang);
      var rad = Math.ceil(len * 0.55 + wid);
      var x0 = Math.floor(cx - rad), x1 = Math.ceil(cx + rad);
      var y0 = Math.floor(cy - rad), y1 = Math.ceil(cy + rad);
      for (var y = y0; y <= y1; y++) {
        for (var x = x0; x <= x1; x++) {
          var dx = x - cx, dy = y - cy;
          var lx = dx * ca + dy * sa;
          var ly = -dx * sa + dy * ca;
          var u = lx / (len * 0.5);
          var v = ly / (wid * 0.5);
          var d = u * u + v * v;
          if (d > 1) continue;
          var body = Math.pow(1 - d, 0.45);
          var br = Math.sin(v * 9.0 + raised * 2.0) * body;
          var val = raised ? (0.62 + 0.38 * body) : (0.38 - 0.22 * body);
          var xx = (x % N + N) % N, yy = (y % N + N) % N;
          var idx = yy * N + xx;
          if (raised) h[idx] = Math.max(h[idx], val);
          else h[idx] = Math.min(h[idx], val);
          b[idx] = b[idx] * 0.35 + br * 0.65;
        }
      }
    }
    for (var n = 0; n < 34; n++) {
      dab(R() * N, R() * N, 70 + R() * 90, 10 + R() * 12, (R() - 0.5) * 0.28, R() > 0.32);
    }
    for (var m = 0; m < 16; m++) {
      dab(R() * N, R() * N, 46 + R() * 50, 9 + R() * 10, 0.45 + (R() - 0.5) * 0.35, R() > 0.4);
    }
    strokeField = { N: N, h: h, b: b };
    return strokeField;
  }

  function strokeAt(x, y, scale) {
    var F = buildStrokeField();
    var N = F.N;
    var fx = x / scale, fy = y / scale;
    var xx = ((fx % N) + N) % N;
    var yy = ((fy % N) + N) % N;
    var x0 = Math.floor(xx), y0 = Math.floor(yy);
    var x1 = (x0 + 1) % N, y1 = (y0 + 1) % N;
    var tx = xx - x0, ty = yy - y0;
    function samp(arr) {
      var a = arr[y0 * N + x0], b2 = arr[y0 * N + x1], c = arr[y1 * N + x0], d = arr[y1 * N + x1];
      return (a * (1 - tx) + b2 * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    }
    var h = samp(F.h);
    var br = samp(F.b);
    return { h: h, b: br, e: Math.max(0, 0.55 - h), smear: h - 0.5 };
  }

  function weaveAt(x, y) {
    var period = 5.5;
    var u = (x / period) * Math.PI * 2;
    var v = (y / period) * Math.PI * 2;
    var cellX = Math.floor(x / period), cellY = Math.floor(y / period);
    var over = ((cellX + cellY) & 1) === 0;
    var warp = Math.sin(u);
    var weft = Math.sin(v);
    var h = over ? (0.55 + 0.45 * warp) : (0.45 + 0.45 * weft);
    return h;
  }

  function lumOf(r, g, b) { return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }

  function paintPixels(src, w, h, mode) {
    // mode: 'map' keeps source colour and lettering; 'shared' paints around white.
    var out = new Uint8ClampedArray(src.length);
    var bump = mode === 'shared' ? new Uint8ClampedArray(w * h * 4) : null;
    var scale = Math.max(0.7, Math.min(w, h) / 256);
    var smearPx = mode === 'map' ? 2.2 * scale : 0;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        var st = strokeAt(x, y, scale);
        var wv = weaveAt(x, y);
        var r, g, b, a = src[i + 3];
        if (mode === 'shared') {
          var v = 214 + (st.h - 0.52) * 168 + st.b * 42 + (wv - 0.5) * 78;
          v = Math.max(78, Math.min(255, v));
          r = v; g = v * 0.975; b = v * 0.93;
          if (st.h > 0.78) {
            r = Math.min(255, r + 18);
            g = Math.min(255, g + 14);
            b = Math.min(255, b + 8);
          }
          if (st.e > 0.62) { r *= 0.78; g *= 0.72; b *= 0.64; }
        } else {
          var sx = x, sy = y;
          if (smearPx) {
            sx = Math.max(0, Math.min(w - 1, Math.round(x + st.smear * smearPx)));
            sy = Math.max(0, Math.min(h - 1, Math.round(y + st.smear * smearPx * 0.25)));
          }
          var j = (sy * w + sx) * 4;
          r = src[j]; g = src[j + 1]; b = src[j + 2];
          var sr = src[i], sg = src[i + 1], sb = src[i + 2];
          var x2 = Math.min(w - 1, x + 2), y2 = Math.min(h - 1, y + 2);
          var k = (y2 * w + x2) * 4;
          var contrast = Math.abs(lumOf(sr, sg, sb) - lumOf(src[k], src[k + 1], src[k + 2]));
          var keep = Math.max(0, Math.min(1, (contrast - 0.16) / 0.22));
          r = r + (sr - r) * keep;
          g = g + (sg - g) * keep;
          b = b + (sb - b) * keep;
          var stroke = (st.h - 0.50) * 1.35 + st.b * 0.28 + (wv - 0.5) * 0.55;
          if (st.e > 0.62) stroke -= 0.28;
          if (stroke >= 0) {
            var up = Math.min(0.82, stroke * 1.25);
            var srcL = lumOf(r, g, b);
            var lift = up * (0.18 + 0.82 * srcL);
            r = r + (Math.min(255, r * 1.28 + 26) - r) * lift;
            g = g + (Math.min(255, g * 1.22 + 18) - g) * lift;
            b = b + (Math.min(255, b * 1.12 + 10) - b) * lift;
            if (srcL > 0.45) {
              r = r + (255 - r) * up * 0.28;
              g = g + (240 - g) * up * 0.22;
              b = b + (205 - b) * up * 0.14;
            }
          } else {
            var dn = Math.min(0.92, -stroke * 1.7);
            r *= 1 - 0.70 * dn;
            g *= 1 - 0.76 * dn;
            b *= 1 - 0.80 * dn;
          }
          r = r + (sr - r) * keep * 0.72;
          g = g + (sg - g) * keep * 0.72;
          b = b + (sb - b) * keep * 0.72;
          var L = lumOf(r, g, b);
          if (L < 0.24) {
            var t = (0.24 - L) / 0.24;
            r = r * (1 - 0.28 * t) + 34 * t;
            g = g * (1 - 0.40 * t) + 18 * t;
            b = b * (1 - 0.50 * t) + 10 * t;
          } else {
            r *= 1.05; b *= 0.94;
          }
        }
        out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
        if (bump) {
          var bh = Math.max(0, Math.min(255, (st.h * 0.78 + wv * 0.22) * 255));
          bump[i] = bump[i + 1] = bump[i + 2] = bh;
          bump[i + 3] = 255;
        }
      }
    }
    return { color: out, bump: bump };
  }

  function canvasFromPixels(w, h, pixels) {
    var c = D.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    var img = g.createImageData(w, h);
    img.data.set(pixels);
    g.putImageData(img, 0, 0);
    return c;
  }

  function makeTexture(T, canvas, like, bump) {
    var t = new T.CanvasTexture(canvas);
    if (like) {
      t.wrapS = like.wrapS;
      t.wrapT = like.wrapT;
      t.repeat.copy(like.repeat);
      t.offset.copy(like.offset);
      t.rotation = like.rotation;
      t.center.copy(like.center);
      t.flipY = like.flipY;
      t.encoding = like.encoding;
      t.anisotropy = like.anisotropy || 1;
    } else {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.encoding = bump ? T.LinearEncoding : T.sRGBEncoding;
      t.anisotropy = 1;
    }
    if (bump) t.encoding = T.LinearEncoding;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.needsUpdate = true;
    t.name = bump ? 'glx-zombies-oil-bump' : 'glx-zombies-oil-map';
    S.painted.push(t);
    return t;
  }

  function sourceSize(img) {
    if (!img) return null;
    var w = img.width || img.videoWidth || 0;
    var h = img.height || img.videoHeight || 0;
    if (!w || !h) return null;
    return { w: w, h: h };
  }

  var paintedCache = typeof WeakMap === 'function' ? new WeakMap() : null;

  function paintMap(T, map) {
    if (!map || !map.image) return null;
    if (paintedCache && paintedCache.has(map)) return paintedCache.get(map);
    var sz = sourceSize(map.image);
    if (!sz) return null;
    var maxDim = 768;
    var sc = Math.min(1, maxDim / Math.max(sz.w, sz.h));
    var w = Math.max(8, Math.round(sz.w * sc));
    var h = Math.max(8, Math.round(sz.h * sc));
    var c = D.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    try { g.drawImage(map.image, 0, 0, w, h); } catch (e) { fail('draw map', e); return null; }
    var src;
    try { src = g.getImageData(0, 0, w, h).data; } catch (e) { fail('read map', e); return null; }
    var painted = paintPixels(src, w, h, 'map');
    var tex = makeTexture(T, canvasFromPixels(w, h, painted.color), map, false);
    if (paintedCache) paintedCache.set(map, tex);
    S.paintedMaps++;
    return tex;
  }

  function ensureShared(T) {
    if (S.sharedMap && S.sharedBump) return;
    var N = 256;
    var src = new Uint8ClampedArray(N * N * 4);
    for (var i = 0; i < src.length; i += 4) { src[i] = 255; src[i + 1] = 255; src[i + 2] = 255; src[i + 3] = 255; }
    var painted = paintPixels(src, N, N, 'shared');
    S.sharedMap = makeTexture(T, canvasFromPixels(N, N, painted.color), null, false);
    S.sharedBump = makeTexture(T, canvasFromPixels(N, N, painted.bump), null, true);
    S.sharedMap.wrapS = S.sharedMap.wrapT = T.RepeatWrapping;
    S.sharedBump.wrapS = S.sharedBump.wrapT = T.RepeatWrapping;
  }

  var FRAG = [
    'if (uOilOn > 0.5) {',
    '  float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));',
    '  float shadow = 1.0 - smoothstep(0.015, 0.24, lum);',
    '  outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.62, 0.42, 0.30) + vec3(0.035, 0.018, 0.012), shadow * 0.62);',
    '  float mid = smoothstep(0.04, 0.32, lum) * (1.0 - smoothstep(0.42, 0.95, lum));',
    '  outgoingLight = mix(vec3(lum), outgoingLight, 1.0 + 0.28 * mid);',
    '  outgoingLight.r *= 1.03;',
    '  outgoingLight.b *= 0.97;',
    '  float ndv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);',
    '  float graze = 1.0 - ndv;',
    '  float fres = smoothstep(mix(0.55, 0.16, uOilGun), mix(0.88, 0.52, uOilGun), graze);',
    '  float ridge = smoothstep(0.10, 0.62, lum);',
    '  float bristle = 0.58 + 0.42 * smoothstep(0.18, 0.82, fract(lum * 5.0 + ndv * 2.0));',
    '  float hi = fres * mix(0.38, 1.15, uOilGun) * (0.72 + 0.28 * ridge) * bristle;',
    '  outgoingLight = mix(outgoingLight, vec3(1.0, 0.96, 0.84), clamp(hi, 0.0, 0.92));',
    '}'
  ].join('\n');

  function kindOf(m) {
    if (!m) return null;
    if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return 'standard';
    if (m.isMeshPhongMaterial) return 'phong';
    if (m.isMeshLambertMaterial) return 'lambert';
    if (m.isMeshBasicMaterial) return 'basic';
    return null;
  }

  function skipMaterial(m) {
    if (!m) return true;
    if (m.blending === 2) return true;
    if (m.isShaderMaterial || m.isSpriteMaterial || m.isPointsMaterial || m.isLineBasicMaterial) return true;
    return !kindOf(m);
  }

  function injectLit(shader, kind) {
    shader.uniforms.uOilOn = U.on;
    shader.uniforms.uOilGun = shader.uniforms.uOilGun || { value: 0 };
    var hasView = shader.fragmentShader.indexOf('vViewPosition') >= 0;
    var hasNormal = kind !== 'basic' && shader.fragmentShader.indexOf('normal') >= 0;
    shader.fragmentShader = 'uniform float uOilOn;\nuniform float uOilGun;\n' + shader.fragmentShader;
    var body;
    if (hasView && hasNormal) body = FRAG;
    else {
      body = [
        'if (uOilOn > 0.5) {',
        '  float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));',
        '  float shadow = 1.0 - smoothstep(0.015, 0.24, lum);',
        '  outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.62, 0.42, 0.30) + vec3(0.035, 0.018, 0.012), shadow * 0.55);',
        '  outgoingLight = mix(vec3(lum), outgoingLight, 1.16);',
        '}'
      ].join('\n');
    }
    var marker = 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );';
    if (shader.fragmentShader.indexOf(marker) >= 0) {
      shader.fragmentShader = shader.fragmentShader.replace(marker, body + '\n' + marker);
    } else if (shader.fragmentShader.indexOf('#include <output_fragment>') >= 0) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <output_fragment>', body + '\n#include <output_fragment>');
    } else if (shader.fragmentShader.indexOf('#include <tonemapping_fragment>') >= 0) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', 'outgoingLight = gl_FragColor.rgb;\n' + body + '\ngl_FragColor.rgb = outgoingLight;\n#include <tonemapping_fragment>');
    }
  }

  function applyMaps(m, gun, hasUv) {
    var T = S.ctx && S.ctx.THREE;
    if (!T || !hasUv) return { map: m.map, bumpMap: m.bumpMap, bumpScale: m.bumpScale, changed: false };
    var prev = { map: m.map, bumpMap: m.bumpMap, bumpScale: m.bumpScale, changed: false };
    if (m.map) {
      var painted = paintMap(T, m.map);
      if (painted && painted !== m.map) {
        m.map = painted;
        prev.changed = true;
      }
    } else if (kindOf(m) !== null) {
      ensureShared(T);
      m.map = S.sharedMap;
      prev.changed = true;
      S.sharedAssigned++;
      // Stroke ridges live in the shared diffuse map. Skip bump so the fragment stays one map lookup.
    }
    if (prev.changed) m.needsUpdate = true;
    return prev;
  }

  function patchMaterial(m, gun, hasUv) {
    if (skipMaterial(m) || (m.userData && m.userData.glxOil)) return;
    var kind = kindOf(m);
    if (!kind) return;
    if (!m.userData) m.userData = {};
    var prevCompile = m.onBeforeCompile;
    var prevKey = m.customProgramCacheKey;
    var gunU = { value: gun ? 1 : 0 };
    var maps = applyMaps(m, gun, hasUv);
    m.userData.glxOil = true;
    m.extensions = Object.assign({}, m.extensions || {}, { derivatives: true });
    m.onBeforeCompile = function (shader, renderer) {
      if (typeof prevCompile === 'function' && prevCompile !== m.onBeforeCompile) {
        try { prevCompile.call(this, shader, renderer); } catch (e) { fail('prev compile', e); }
      }
      try {
        injectLit(shader, kind);
        shader.uniforms.uOilGun = gunU;
      } catch (e) { fail('inject', e); }
    };
    m.customProgramCacheKey = function () {
      var base = '';
      try { base = typeof prevKey === 'function' ? String(prevKey.call(this)) : ''; } catch (_) {}
      return base + '|glxOil2|' + kind + '|' + (gun ? 'g' : 'w');
    };
    m.needsUpdate = true;
    S.records.push({
      m: m,
      prevCompile: prevCompile,
      prevKey: prevKey,
      prevMap: maps.map,
      prevBump: maps.bumpMap,
      prevBumpScale: maps.bumpScale,
      mapsChanged: maps.changed
    });
  }

  function restoreMaterial(rec) {
    var m = rec.m;
    m.onBeforeCompile = rec.prevCompile;
    if (rec.prevKey) m.customProgramCacheKey = rec.prevKey;
    else delete m.customProgramCacheKey;
    if (rec.mapsChanged) {
      m.map = rec.prevMap;
      m.bumpMap = rec.prevBump;
      m.bumpScale = rec.prevBumpScale;
    }
    if (m.userData) delete m.userData.glxOil;
    m.needsUpdate = true;
  }

  function patchShaderMaterial(m, role) {
    if (!m || !m.isShaderMaterial || (m.userData && m.userData.glxOilShader)) return;
    var fs = m.fragmentShader || '';
    if (fs.indexOf('uOilOn') >= 0) return;
    if (!m.userData) m.userData = {};
    var prevFs = m.fragmentShader;
    var add = '';
    if (role === 'sky') {
      if (fs.indexOf('varying vec3 vDir') < 0) return;
      add = [
        'if (uOilOn > 0.5) {',
        '  vec3 scol = gl_FragColor.rgb;',
        '  float sl = dot(scol, vec3(0.299, 0.587, 0.114));',
        '  scol = mix(scol, scol * vec3(0.72, 0.50, 0.38) + vec3(0.03, 0.016, 0.012), (1.0 - smoothstep(0.02, 0.20, sl)) * 0.45);',
        '  scol = mix(vec3(sl), scol, 1.12);',
        '  gl_FragColor.rgb = scol;',
        '}'
      ].join('\n');
    } else if (role === 'pap') {
      add = [
        'if (uOilOn > 0.5) {',
        '  vec3 pc = gl_FragColor.rgb;',
        '  float pl = dot(pc, vec3(0.299, 0.587, 0.114));',
        '  pc = mix(pc, pc * vec3(0.62, 0.42, 0.30) + vec3(0.03, 0.016, 0.012), (1.0 - smoothstep(0.02, 0.22, pl)) * 0.5);',
        '  pc = mix(vec3(pl), pc, 1.18);',
        '  float pf = pow(1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.45);',
        '  pc += vec3(1.0, 0.95, 0.84) * pf * 1.35;',
        '  gl_FragColor.rgb = pc;',
        '}'
      ].join('\n');
      if (fs.indexOf('vN') < 0 || fs.indexOf('vV') < 0) return;
    } else if (role === 'lava') {
      add = [
        'if (uOilOn > 0.5) {',
        '  vec3 lc = gl_FragColor.rgb;',
        '  float ll = dot(lc, vec3(0.299, 0.587, 0.114));',
        '  lc = mix(vec3(ll), lc, 1.12);',
        '  gl_FragColor.rgb = lc;',
        '}'
      ].join('\n');
    } else return;
    var next = 'uniform float uOilOn;\n' + fs;
    var idx = next.lastIndexOf('}');
    if (idx < 0) return;
    next = next.slice(0, idx) + add + '\n' + next.slice(idx);
    m.fragmentShader = next;
    m.uniforms.uOilOn = U.on;
    m.userData.glxOilShader = role;
    m.needsUpdate = true;
    S.shaderRecords.push({ m: m, prevFs: prevFs });
  }

  function restoreShader(rec) {
    rec.m.fragmentShader = rec.prevFs;
    if (rec.m.userData) delete rec.m.userData.glxOilShader;
    rec.m.needsUpdate = true;
  }

  function classifyShader(obj, m) {
    var name = (obj && obj.name) || '';
    var fs = m.fragmentShader || '';
    if (name === 'glx-zombies-sky' || fs.indexOf('moonDir') >= 0) return 'sky';
    if (fs.indexOf('uHasMap') >= 0 && fs.indexOf('circuit') >= 0) return 'pap';
    if (fs.indexOf('1.8,.62,.08') >= 0 || fs.indexOf('1.8, .62, .08') >= 0 || /lava/i.test(name)) return 'lava';
    return null;
  }

  function eachMaterial(obj, fn) {
    var mat = obj.material;
    if (!mat) return;
    if (Array.isArray(mat)) { for (var i = 0; i < mat.length; i++) fn(mat[i], obj); }
    else fn(mat, obj);
  }

  function scanRoot(root, gun) {
    if (!root) return;
    root.traverse(function (obj) {
      if (!(obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh)) return;
      if (obj.isPoints || obj.isSprite || obj.isLine) return;
      var hasUv = !!(obj.geometry && obj.geometry.attributes && obj.geometry.attributes.uv);
      eachMaterial(obj, function (m) {
        if (!m) return;
        if (m.isShaderMaterial) {
          var role = classifyShader(obj, m);
          if (role) patchShaderMaterial(m, role);
          return;
        }
        patchMaterial(m, gun, hasUv);
      });
    });
  }

  function scan() {
    var c = S.ctx;
    if (!c || !S.active) return;
    scanRoot(c.scene, false);
    scanRoot(c.viewScene, true);
  }

  function hideOverlay(hide) {
    var art = D.getElementById('glxZombiesArt402');
    if (!art) return;
    if (hide) {
      if (!S.overlay) { S.overlay = art; S.overlayDisplay = art.style.display || ''; }
      art.style.display = 'none';
    } else if (S.overlay) {
      S.overlay.style.display = S.overlayDisplay;
      S.overlay = null;
    }
  }

  function wrapRender(c) {
    if (!c || !c.renderer || S.renderWrap) return;
    var r = c.renderer;
    var orig = r.render;
    var frames = 0;
    function wrapped(scene, camera) {
      if (S.active && S.enabled && (scene === c.scene || scene === c.viewScene)) {
        frames++;
        if (frames === 1 || frames % 48 === 0) {
          try { scan(); } catch (e) { fail('scan', e); }
        }
      }
      return orig.apply(this, arguments);
    }
    r.render = wrapped;
    S.renderWrap = { r: r, orig: orig, wrapped: wrapped };
  }

  function unwrapRender() {
    var w = S.renderWrap;
    if (!w) return;
    if (w.r && w.r.render === w.wrapped) w.r.render = w.orig;
    S.renderWrap = null;
  }

  function startSession(c) {
    if (!c || !c.scene) return;
    if (S.active && S.ctx === c) { scan(); return; }
    if (S.active) stopSession();
    S.ctx = c;
    S.active = true;
    S.paintedMaps = 0;
    S.sharedAssigned = 0;
    try {
      U.on.value = S.enabled ? 1 : 0;
      hideOverlay(S.enabled);
      wrapRender(c);
      if (S.enabled) scan();
    } catch (e) { fail('start', e); }
  }

  function stopSession() {
    unwrapRender();
    for (var i = 0; i < S.records.length; i++) {
      try { restoreMaterial(S.records[i]); } catch (e) { fail('restore', e); }
    }
    S.records = [];
    for (var j = 0; j < S.shaderRecords.length; j++) {
      try { restoreShader(S.shaderRecords[j]); } catch (e) { fail('restore shader', e); }
    }
    S.shaderRecords = [];
    hideOverlay(false);
    for (var k = 0; k < S.painted.length; k++) {
      try { S.painted[k].dispose(); } catch (e) {}
    }
    S.painted = [];
    S.sharedMap = null;
    S.sharedBump = null;
    paintedCache = typeof WeakMap === 'function' ? new WeakMap() : null;
    S.ctx = null;
    S.active = false;
  }

  function bind() {
    var api = W.__glxZombies;
    if (!api || typeof api.on !== 'function') return false;
    if (S.bound) return true;
    S.bound = true;
    S.offs.push(api.on('mode:start', function () {
      var c = api.context;
      if (c) startSession(c);
    }));
    S.offs.push(api.on('mode:exit', function () { stopSession(); }));
    if (api.active && api.context) startSession(api.context);
    return true;
  }

  if (!bind()) {
    var tries = 0;
    var timer = W.setInterval(function () {
      tries++;
      if (bind() || tries > 40) W.clearInterval(timer);
    }, 250);
  }

  function setMapsEnabled(on) {
    for (var i = 0; i < S.records.length; i++) {
      var rec = S.records[i];
      if (!rec.mapsChanged) continue;
      if (on) {
        // reapply from stored originals by repainting
        var m = rec.m;
        if (rec.prevMap) {
          var painted = paintMap(S.ctx.THREE, rec.prevMap);
          if (painted) m.map = painted;
        } else {
          ensureShared(S.ctx.THREE);
          m.map = S.sharedMap;
        }
      } else {
        rec.m.map = rec.prevMap;
        rec.m.bumpMap = rec.prevBump;
        rec.m.bumpScale = rec.prevBumpScale;
      }
      rec.m.needsUpdate = true;
    }
  }

  var apiOut = {
    version: VERSION,
    setEnabled: function (on) {
      on = !!on;
      if (S.enabled === on) return S.enabled;
      S.enabled = on;
      U.on.value = on ? 1 : 0;
      if (S.active) {
        hideOverlay(on);
        if (on && !S.records.length) scan();
        else setMapsEnabled(on);
      }
      return S.enabled;
    },
    isEnabled: function () { return S.enabled; },
    stats: function () {
      return {
        active: S.active,
        enabled: S.enabled,
        patchedMaterials: S.records.length,
        patchedShaders: S.shaderRecords.length,
        paintedMaps: S.paintedMaps,
        sharedAssigned: S.sharedAssigned,
        brush: !!S.sharedMap,
        weave: !!S.sharedBump,
        overlayHidden: !!(S.overlay && S.overlay.style.display === 'none'),
        errors: S.errors.slice()
      };
    },
    rescan: function () { scan(); return apiOut.stats(); }
  };
  W.__glxZombiesOilStyle = apiOut;
})(window);
