(function (W) {
  'use strict';
  // Glencraft Zombies v3.1.0: Pure Zombies-only CAYDE oil-painting + Borderlands ink art-style filter.
  // Zero game textures modified, zero material/shader patches, zero extra rAF loops, zero CSS blend/backdrop filters.
  // Reuses a single WebGLRenderTarget across two lightweight fullscreen passes:
  //   1) World pass (c.scene): linearized depth-silhouette + colour-crease charcoal-brown Borderlands ink,
  //      expressive stepped oil-paint tonal planes, warm burnt-umber shadow push, bright impasto highlights,
  //      and visible woven linen canvas tooth.
  //   2) Viewmodel pass (c.viewScene): isolated alpha+depth Borderlands ink silhouette & mechanical creases
  //      on the FPS weapon/hands + bold bright ivory/white impasto edge highlights along upper metal ridges.
  if (W.__glxZombiesOilStyle) return;
  var D = W.document;
  var VERSION = '3.1.0';

  var S = {
    enabled: true,
    ctx: null,
    active: false,
    rt: null,
    quadScene: null,
    quadCam: null,
    worldMat: null,
    viewMat: null,
    worldMesh: null,
    viewMesh: null,
    overlay: null,
    overlayDisplay: '',
    renderWrap: null,
    depthOk: false,
    worldDrawn: false,
    errors: [],
    offs: [],
    bound: false,
    frames: 0,
    passes: 0,
    failed: false
  };

  function fail(where, e) {
    S.errors.push(where + ': ' + (e && e.message ? e.message : String(e)));
    if (S.errors.length > 12) S.errors.shift();
    try { console.warn('[Zombies art filter]', where, e); } catch (_) {}
  }

  var VERT = [
    'varying vec2 vUv;',
    'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
  ].join('\n');

  var COMMON = [
    'uniform sampler2D tDiffuse;',
    'uniform sampler2D tDepth;',
    'uniform vec2 uTexel;',
    'uniform float uPix;',
    'uniform float uOn;',
    'uniform float uNear;',
    'uniform float uFar;',
    'uniform float uDepthOk;',
    'uniform float uToneMap;',
    'uniform float uExposure;',
    'varying vec2 vUv;',
    'float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }',
    'vec3 aces(vec3 x){',
    '  x *= uExposure * 0.68;',
    '  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;',
    '  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);',
    '}',
    'vec3 tone(vec3 c){ return uToneMap > 0.5 ? aces(max(c, 0.0)) : clamp(c, 0.0, 1.0); }',
    'float linZ(vec2 uv){',
    '  float d = texture2D(tDepth, uv).x;',
    '  float z = d * 2.0 - 1.0;',
    '  return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 0.0001);',
    '}',
    // Woven linen oil-canvas tooth + subtle coarse painterly grain (screen-space CSS pixels)
    'float canvasWeave(vec2 px){',
    '  vec2 p = px * 0.62;',
    '  vec2 cell = floor(p);',
    '  float over = mod(cell.x + cell.y, 2.0);',
    '  float warp = sin(px.x * 1.95) * (0.65 + 0.35 * cos(px.y * 0.42));',
    '  float weft = sin(px.y * 1.95) * (0.65 + 0.35 * cos(px.x * 0.42));',
    '  float thread = mix(warp, weft, over);',
    '  float slub = sin(px.x * 0.27 + sin(px.y * 0.11) * 1.8) * 0.35 + cos(px.y * 0.23) * 0.25;',
    '  return thread * 0.72 + slub * 0.28;',
    '}',
    // Smooth stepped oil-paint tonal planes (CAYDE painterly blocks, not harsh 8-bit banding)
    'float oilStep(float l, float bands, float strength){',
    '  float x = clamp(l, 0.0, 1.0) * bands;',
    '  float fi = floor(x);',
    '  float fr = fract(x);',
    '  float s = smoothstep(0.18, 0.82, fr);',
    '  float q = (fi + s) / bands;',
    '  return mix(l, q, strength);',
    '}'
  ].join('\n');

  // Pass 1: World (c.scene) - Borderlands charcoal-brown ink + CAYDE oil-painting style
  var FRAG_WORLD = COMMON + '\n' + [
    'void main(){',
    '  vec4 raw = texture2D(tDiffuse, vUv);',
    '  vec3 cC = tone(raw.rgb);',
    '  if (uOn < 0.5) { gl_FragColor = vec4(cC, 1.0); return; }',
    '  vec2 px = gl_FragCoord.xy / max(uPix, 1.0);',
    '  float wv = canvasWeave(px);',
    // Outline sampling radius tuned to ~1.4 CSS pixels for crisp Borderlands line weight on phones
    '  vec2 t = uTexel * (1.35 * max(uPix, 1.0));',
    '  vec3 cL = tone(texture2D(tDiffuse, vUv - vec2(t.x, 0.0)).rgb);',
    '  vec3 cR = tone(texture2D(tDiffuse, vUv + vec2(t.x, 0.0)).rgb);',
    '  vec3 cU = tone(texture2D(tDiffuse, vUv + vec2(0.0, t.y)).rgb);',
    '  vec3 cD = tone(texture2D(tDiffuse, vUv - vec2(0.0, t.y)).rgb);',
    '  float lC = lum(cC);',
    '  float lL = lum(cL), lR = lum(cR), lU = lum(cU), lD = lum(cD);',
    // 1) True 3D silhouette ink from linearized depth (second-derivative suppresses flat angled floors!)
    '  float inkD = 0.0;',
    '  if (uDepthOk > 0.5) {',
    '    float zC = linZ(vUv);',
    '    float zL = linZ(vUv - vec2(t.x, 0.0));',
    '    float zR = linZ(vUv + vec2(t.x, 0.0));',
    '    float zU = linZ(vUv + vec2(0.0, t.y));',
    '    float zD = linZ(vUv - vec2(0.0, t.y));',
    '    float lapX = abs(zL + zR - 2.0 * zC) / max(zC, 0.35);',
    '    float lapY = abs(zU + zD - 2.0 * zC) / max(zC, 0.35);',
    '    float dEdge = max(lapX, lapY);',
    '    float distFade = 1.0 - 0.32 * smoothstep(28.0, 95.0, zC);',
    '    inkD = smoothstep(0.048, 0.145, dEdge) * distFade;',
    '  }',
    // 2) Painterly colour & luma crease ink (outlines storefront trim, tree tiers, pillars, shutters)
    '  vec3 gx = cR - cL;',
    '  vec3 gy = cU - cD;',
    '  float colEdge = length(gx) + length(gy);',
    '  float lumLap = abs(lL + lR - 2.0 * lC) + abs(lU + lD - 2.0 * lC);',
    '  float inkC = smoothstep(0.28, 0.66, colEdge) * 0.68 + smoothstep(0.24, 0.52, lumLap) * 0.28;',
    '  float ink = clamp(max(inkD * 0.96, inkC * 0.88), 0.0, 1.0);',
    // Subtle hand-painted brush irregularity along the ink line
    '  ink *= 0.86 + 0.14 * wv;',
    // 3) Subtle directional painterly oil fill (micro-blend with closest-luma neighbour keeps edges/text sharp!)
    '  float dL = abs(lL - lC), dR = abs(lR - lC), dU = abs(lU - lC), dD = abs(lD - lC);',
    '  vec3 simH = dL < dR ? cL : cR;',
    '  vec3 simV = dU < dD ? cU : cD;',
    '  vec3 fillCol = mix(cC, 0.5 * (simH + simV), 0.38 * (1.0 - ink));',
    // 4) Stepped CAYDE oil-paint tonal planes + rich pigment + warm burnt-umber shadows
    '  float lF = lum(fillCol);',
    '  float lStep = oilStep(lF, 6.0, 0.68);',
    '  vec3 col = fillCol * (lStep / max(lF, 0.008));',
    '  float l2 = lum(col);',
    // Rich oil pigment saturation + CAYDE warm shadow / warm-ivory light split
    '  col = mix(vec3(l2), col, 1.24);',
    '  col *= mix(vec3(1.08, 0.93, 0.80), vec3(1.0), smoothstep(0.04, 0.34, l2));',
    '  col += vec3(0.024, 0.015, -0.004) * smoothstep(0.45, 0.95, l2);',
    // 5) Bold bright ivory/white impasto edge highlights on crisp sunlit/lit ridges
    '  float hiPop = smoothstep(0.66, 0.94, lC) * smoothstep(0.08, 0.30, colEdge);',
    '  col = mix(col, vec3(0.99, 0.97, 0.92), clamp(hiPop * 0.72, 0.0, 0.75));',
    // 6) Visible woven linen canvas tooth (strongest in midtones & highlights, gentle in deep shadows)
    '  float weaveMask = 0.35 + 0.65 * smoothstep(0.08, 0.68, l2);',
    '  col *= 1.0 + 0.044 * wv * weaveMask;',
    // 7) Borderlands warm charcoal-brown hand-painted ink outlines
    '  vec3 inkCol = vec3(0.055, 0.036, 0.025);',
    '  col = mix(col, inkCol, clamp(ink * 0.90, 0.0, 0.92));',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  // Pass 2: Viewmodel (c.viewScene) - FPS weapon & hands with bold Borderlands silhouette + CAYDE white impasto metal strokes
  var FRAG_VIEW = COMMON + '\n' + [
    'void main(){',
    '  vec4 rawC = texture2D(tDiffuse, vUv);',
    '  vec2 t = uTexel * (1.55 * max(uPix, 1.0));',
    '  vec4 rawL = texture2D(tDiffuse, vUv - vec2(t.x, 0.0));',
    '  vec4 rawR = texture2D(tDiffuse, vUv + vec2(t.x, 0.0));',
    '  vec4 rawU = texture2D(tDiffuse, vUv + vec2(0.0, t.y));',
    '  vec4 rawD = texture2D(tDiffuse, vUv - vec2(0.0, t.y));',
    '  float aMax = max(rawC.a, max(max(rawL.a, rawR.a), max(rawU.a, rawD.a)));',
    '  if (aMax < 0.01) discard;',
    '  vec3 cC = tone(rawC.rgb);',
    '  if (uOn < 0.5) { gl_FragColor = vec4(cC, rawC.a); return; }',
    '  vec2 px = gl_FragCoord.xy / max(uPix, 1.0);',
    '  float wv = canvasWeave(px);',
    '  vec3 inkCol = vec3(0.05, 0.032, 0.022);',
    // Crisp outer Borderlands silhouette around the gun & hands (works on ANY background!)
    '  if (rawC.a < 0.45) {',
    '    float outer = smoothstep(0.18, 0.72, aMax) * (0.88 + 0.12 * wv);',
    '    gl_FragColor = vec4(inkCol, clamp(outer * 0.94, 0.0, 0.96));',
    '    return;',
    '  }',
    '  vec3 cL = tone(rawL.rgb), cR = tone(rawR.rgb), cU = tone(rawU.rgb), cD = tone(rawD.rgb);',
    '  float lC = lum(cC), lL = lum(cL), lR = lum(cR), lU = lum(cU), lD = lum(cD);',
    // Inner silhouette edge + mechanical crease ink on slide, barrel, sights, knuckles
    '  float aMin = min(min(rawL.a, rawR.a), min(rawU.a, rawD.a));',
    '  float innerSil = smoothstep(0.85, 0.25, aMin);',
    '  float inkD = 0.0;',
    '  if (uDepthOk > 0.5) {',
    '    float zC = linZ(vUv);',
    '    float zL = linZ(vUv - vec2(t.x, 0.0));',
    '    float zR = linZ(vUv + vec2(t.x, 0.0));',
    '    float zU = linZ(vUv + vec2(0.0, t.y));',
    '    float zD = linZ(vUv - vec2(0.0, t.y));',
    '    float dLap = max(abs(zL + zR - 2.0 * zC), abs(zU + zD - 2.0 * zC)) / max(zC, 0.08);',
    '    inkD = smoothstep(0.025, 0.085, dLap);',
    '  }',
    '  float colEdge = length(cR - cL) + length(cU - cD);',
    '  float inkC = smoothstep(0.16, 0.42, colEdge);',
    '  float ink = clamp(max(innerSil * 0.92, max(inkD * 0.90, inkC * 0.78)), 0.0, 1.0);',
    // Stepped oil-painting shading on weapon metal & hands
    '  float lStep = oilStep(lC, 5.0, 0.72);',
    '  vec3 col = cC * (lStep / max(lC, 0.01));',
    '  float l2 = lum(col);',
    '  col = mix(vec3(l2), col, 1.22);',
    // CAYDE ref-1 signature: bold bright white/warm-ivory impasto edge strokes along upper gun metal ridges!
    '  float topEdge = max(0.0, lC - lD) + max(0.0, lC - lL) * 0.65;',
    '  float metalRidge = smoothstep(0.055, 0.19, topEdge) * smoothstep(0.10, 0.48, lC);',
    '  float specPop = smoothstep(0.56, 0.88, lC) * smoothstep(0.10, 0.32, colEdge);',
    '  float impasto = clamp(metalRidge * 0.82 + specPop * 0.70, 0.0, 0.88) * (1.0 - innerSil);',
    '  col = mix(col, vec3(0.99, 0.98, 0.94), impasto);',
    // Canvas tooth + charcoal-brown ink
    '  col *= 1.0 + 0.042 * wv;',
    '  col = mix(col, inkCol, clamp(ink * (1.0 - impasto * 0.65) * 0.90, 0.0, 0.92));',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), rawC.a);',
    '}'
  ].join('\n');

  function makeMat(T, frag, transparent) {
    return new T.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        uTexel: { value: new T.Vector2(1 / 1024, 1 / 512) },
        uPix: { value: 1 },
        uOn: { value: 1 },
        uNear: { value: 0.05 },
        uFar: { value: 180 },
        uDepthOk: { value: 0 },
        uToneMap: { value: 0 },
        uExposure: { value: 1 }
      },
      vertexShader: VERT,
      fragmentShader: frag,
      depthTest: false,
      depthWrite: false,
      transparent: !!transparent
    });
  }

  function ensurePipeline(c) {
    var T = c.THREE, r = c.renderer;
    if (!S.worldMat) {
      S.worldMat = makeMat(T, FRAG_WORLD, false);
      S.viewMat = makeMat(T, FRAG_VIEW, true);
      var geo = new T.PlaneGeometry(2, 2);
      S.worldMesh = new T.Mesh(geo, S.worldMat);
      S.worldMesh.frustumCulled = false;
      S.viewMesh = new T.Mesh(geo, S.viewMat);
      S.viewMesh.frustumCulled = false;
      S.viewMesh.visible = false;
      S.quadScene = new T.Scene();
      S.quadScene.add(S.worldMesh);
      S.quadScene.add(S.viewMesh);
      S.quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    var size = r.getDrawingBufferSize(new T.Vector2());
    var w = Math.max(2, Math.floor(size.x)), h = Math.max(2, Math.floor(size.y));
    if (!S.rt || S.rt.width !== w || S.rt.height !== h) {
      if (S.rt) S.rt.dispose();
      var caps = r.capabilities || {};
      var gl = r.getContext ? r.getContext() : null;
      S.rt = new T.WebGLRenderTarget(w, h, {
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        format: T.RGBAFormat,
        stencilBuffer: false,
        depthBuffer: true
      });
      S.rt.texture.generateMipmaps = false;
      S.depthOk = false;
      try {
        var hasDepthTex = caps.isWebGL2 || (gl && gl.getExtension('WEBGL_depth_texture'));
        if (hasDepthTex && T.DepthTexture) {
          var dt = new T.DepthTexture(w, h);
          dt.type = T.UnsignedShortType;
          S.rt.depthTexture = dt;
          S.depthOk = true;
        }
      } catch (e) { fail('depth texture', e); }
      if ('outputColorSpace' in r && T.SRGBColorSpace) S.rt.texture.colorSpace = r.outputColorSpace;
      else if (r.outputEncoding !== undefined) S.rt.texture.encoding = r.outputEncoding;
      var pix = Math.max(1, r.getPixelRatio ? r.getPixelRatio() : 1);
      S.worldMat.uniforms.uTexel.value.set(1 / w, 1 / h);
      S.worldMat.uniforms.uPix.value = pix;
      S.viewMat.uniforms.uTexel.value.set(1 / w, 1 / h);
      S.viewMat.uniforms.uPix.value = pix;
    }
  }

  function syncUniforms(mat, r, cam) {
    var u = mat.uniforms;
    u.tDiffuse.value = S.rt.texture;
    u.tDepth.value = S.rt.depthTexture || S.rt.texture;
    u.uDepthOk.value = (S.depthOk && S.rt.depthTexture) ? 1 : 0;
    u.uNear.value = (cam && cam.near) ? cam.near : 0.05;
    u.uFar.value = (cam && cam.far) ? cam.far : 180;
    u.uOn.value = S.enabled ? 1 : 0;
    // Three.js r128 skips ACESFilmicToneMapping on render targets; apply matching exposure in post.
    u.uToneMap.value = (r.toneMapping === 4) ? 1 : 0;
    u.uExposure.value = (typeof r.toneMappingExposure === 'number' && r.toneMappingExposure > 0) ? r.toneMappingExposure : 1.0;
  }

  function blit(c, orig, isView, cam) {
    var r = c.renderer;
    var prevAuto = r.autoClear;
    r.setRenderTarget(null);
    r.autoClear = !isView;
    S.worldMesh.visible = !isView;
    S.viewMesh.visible = !!isView;
    syncUniforms(isView ? S.viewMat : S.worldMat, r, cam);
    orig.call(r, S.quadScene, S.quadCam);
    r.autoClear = prevAuto;
    S.passes++;
  }

  function wrapRender(c) {
    if (!c || !c.renderer || S.renderWrap) return;
    var r = c.renderer;
    var orig = r.render;
    function wrapped(scene, camera) {
      if (!S.active || !S.enabled || S.failed || !scene) return orig.apply(this, arguments);
      if (scene === c.scene) {
        try {
          ensurePipeline(c);
          r.setRenderTarget(S.rt);
        } catch (e) { fail('target', e); S.failed = true; return orig.apply(this, arguments); }
        var out = orig.apply(this, arguments);
        S.frames++;
        S.worldDrawn = true;
        return out;
      }
      if (scene === c.viewScene && S.worldDrawn) {
        S.worldDrawn = false;
        try {
          // 1) Blit filtered world to screen while world depth buffer is intact
          blit(c, orig, false, c.camera);
          // 2) Render viewmodel into the same RT on transparent alpha with clean depth
          var prevColor = r.getClearColor ? r.getClearColor(new c.THREE.Color()) : null;
          var prevAlpha = r.getClearAlpha ? r.getClearAlpha() : 1;
          var prevAuto = r.autoClear;
          r.setRenderTarget(S.rt);
          r.setClearColor(0x000000, 0);
          r.clear(true, true, false);
          r.autoClear = false;
          var outV = orig.apply(this, arguments);
          r.autoClear = prevAuto;
          if (prevColor) r.setClearColor(prevColor, prevAlpha);
          // 3) Composite filtered viewmodel (Borderlands silhouette + CAYDE impasto metal ridges) over world
          blit(c, orig, true, camera || c.viewCamera);
          return outV;
        } catch (e) {
          fail('view', e);
          S.failed = true;
          r.setRenderTarget(null);
          return orig.apply(this, arguments);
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

  function startSession(c) {
    if (!c || !c.scene || !c.renderer) return;
    if (S.active && S.ctx === c) return;
    if (S.active) stopSession();
    S.ctx = c;
    S.active = true;
    S.failed = false;
    S.worldDrawn = false;
    try {
      hideOverlay(S.enabled);
      wrapRender(c);
    } catch (e) { fail('start', e); }
  }

  function stopSession() {
    unwrapRender();
    hideOverlay(false);
    if (S.rt) { try { S.rt.dispose(); } catch (e) {} S.rt = null; }
    if (S.ctx && S.ctx.renderer) { try { S.ctx.renderer.setRenderTarget(null); } catch (e) {} }
    S.ctx = null;
    S.active = false;
    S.worldDrawn = false;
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

  W.__glxZombiesOilStyle = {
    version: VERSION,
    mode: 'screen-filter',
    setEnabled: function (on) {
      on = !!on;
      S.enabled = on;
      if (S.active) hideOverlay(on);
      return S.enabled;
    },
    isEnabled: function () { return S.enabled; },
    stats: function () {
      return {
        active: S.active,
        enabled: S.enabled,
        mode: 'screen-filter',
        patchedMaterials: 0,
        patchedShaders: 0,
        paintedMaps: 0,
        sharedAssigned: 0,
        frames: S.frames,
        passes: S.passes,
        target: S.rt ? [S.rt.width, S.rt.height] : null,
        depthOutlines: !!(S.depthOk && S.rt && S.rt.depthTexture),
        failed: S.failed,
        overlayHidden: !!(S.overlay && S.overlay.style.display === 'none'),
        errors: S.errors.slice()
      };
    },
    rescan: function () { return W.__glxZombiesOilStyle.stats(); }
  };
})(window);
