(function (W) {
  'use strict';
  // Glencraft Zombies v1.2.406: Borderlands-style CAYDE art filter.
  // The painterly look is a full-screen post-process over the finished Zombies frame
  // (world + first-person view model). Surface textures stay crisp and untouched:
  // no brush strokes or smears are baked into any material map.
  if (W.__glxZombiesOilStyle) return;
  var D = W.document;
  var VERSION = '3.0.1';

  var S = {
    enabled: true,
    ctx: null,
    active: false,
    rt: null,
    quadScene: null,
    quadCam: null,
    quadMat: null,
    sizeVec: null,
    overlay: null,
    overlayDisplay: '',
    renderWrap: null,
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

  // Crisp ink outlines from depth + colour edges (6-tap forward difference), gentle
  // painterly tone bands, light saturation lift and a trig-free fine canvas weave.
  var FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform sampler2D tDepth;',
    'uniform vec2 uTexel;',
    'uniform float uPix;',
    'uniform float uOn;',
    'uniform float uDepthOk;',
    'varying vec2 vUv;',
    'float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }',
    'void main(){',
    '  vec4 src = texture2D(tDiffuse, vUv);',
    '  if (uOn < 0.5) { gl_FragColor = src; return; }',
    '  vec2 t = uTexel * 2.2;',
    '  vec2 uvR = vUv + vec2(t.x, 0.0);',
    '  vec2 uvU = vUv + vec2(0.0, t.y);',
    '  float lC = lum(src.rgb);',
    // geometry outlines from depth (3 taps: center, right, up)
    '  float inkD = 0.0;',
    '  if (uDepthOk > 0.5) {',
    '    float zC = texture2D(tDepth, vUv).x;',
    '    float zR = texture2D(tDepth, uvR).x;',
    '    float zU = texture2D(tDepth, uvU).x;',
    '    float jump = max(abs(zR - zC), abs(zU - zC));',
    '    inkD = smoothstep(0.0012, 0.006, jump);',
    '  }',
    // colour edges only where the change is strong (object borders), keeping tile grout clean
    '  float lR = lum(texture2D(tDiffuse, uvR).rgb);',
    '  float lU = lum(texture2D(tDiffuse, uvU).rgb);',
    '  float gc = abs(lR - lC) + abs(lU - lC);',
    '  float inkC = smoothstep(0.18, 0.36, gc) * (uDepthOk > 0.5 ? 0.45 : 1.0);',
    '  float ink = max(inkD, inkC);',
    // painterly tone bands: soft steps in brightness, hue kept
    '  float q = floor(lC * 7.0 + 0.5) * 0.14285714;',
    '  float band = mix(lC, q, 0.48);',
    '  vec3 col = src.rgb * (band / max(lC, 0.002));',
    // painted colour: slightly richer, warm highlights like the CAYDE canvases
    '  float l2 = lum(col);',
    '  col = mix(vec3(l2), col, 1.14);',
    '  col += vec3(0.025, 0.014, -0.004) * smoothstep(0.35, 0.95, l2);',
    // fine canvas weave (branchless triangle wave, no sin/cos)
    '  vec2 px = gl_FragCoord.xy / max(uPix, 1.0);',
    '  vec2 wp = abs(fract(px * 0.3333333) - 0.5) * 4.0 - 1.0;',
    '  float over = step(0.5, fract(dot(floor(px * 0.3333333), vec2(0.5))));',
    '  col *= 1.0 + 0.016 * mix(wp.x, wp.y, over);',
    // ink lines
    '  col *= 1.0 - ink * 0.92;',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), src.a);',
    '}'
  ].join('\n');

  function ensurePipeline(c) {
    var T = c.THREE, r = c.renderer;
    if (!S.quadMat) {
      S.quadMat = new T.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: null },
          uTexel: { value: new T.Vector2(1 / 1024, 1 / 512) },
          uPix: { value: 1 },
          uOn: { value: 1 },
          tDepth: { value: null },
          uDepthOk: { value: 0 }
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        depthTest: false,
        depthWrite: false
      });
      var geo = new T.PlaneGeometry(2, 2);
      var mesh = new T.Mesh(geo, S.quadMat);
      mesh.frustumCulled = false;
      S.quadScene = new T.Scene();
      S.quadScene.add(mesh);
      S.quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      S.sizeVec = new T.Vector2();
    }
    var size = r.getDrawingBufferSize(S.sizeVec);
    var w = Math.max(2, Math.floor(size.x)), h = Math.max(2, Math.floor(size.y));
    if (!S.rt || S.rt.width !== w || S.rt.height !== h) {
      if (S.rt) S.rt.dispose();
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
        var caps = r.capabilities || {};
        var gl = r.getContext();
        var hasDepthTex = caps.isWebGL2 || (gl && gl.getExtension('WEBGL_depth_texture'));
        if (hasDepthTex && T.DepthTexture) {
          var dt = new T.DepthTexture(w, h);
          dt.type = T.UnsignedShortType;
          S.rt.depthTexture = dt;
          S.depthOk = true;
        }
      } catch (e) { fail('depth texture', e); }
      // Same encoding the canvas uses, so the frame keeps its normal colours.
      if ('outputColorSpace' in r && T.SRGBColorSpace) S.rt.texture.colorSpace = r.outputColorSpace;
      else if (r.outputEncoding !== undefined) S.rt.texture.encoding = r.outputEncoding;
      S.quadMat.uniforms.uTexel.value.set(1 / w, 1 / h);
      S.quadMat.uniforms.uPix.value = Math.max(1, r.getPixelRatio ? r.getPixelRatio() : 1);
    }
  }

  function blit(c) {
    var r = c.renderer;
    var prevTarget = r.getRenderTarget();
    var prevAuto = r.autoClear;
    r.setRenderTarget(null);
    r.autoClear = true;
    S.quadMat.uniforms.tDiffuse.value = S.rt.texture;
    S.quadMat.uniforms.tDepth.value = S.rt.depthTexture || S.rt.texture;
    S.quadMat.uniforms.uDepthOk.value = (S.depthOk && S.rt.depthTexture) ? 1 : 0;
    S.quadMat.uniforms.uOn.value = S.enabled ? 1 : 0;
    r.render(S.quadScene, S.quadCam);
    r.autoClear = prevAuto;
    if (prevTarget && prevTarget !== S.rt) r.setRenderTarget(prevTarget);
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
        var out;
        try { out = orig.apply(this, arguments); }
        finally { /* stay on the target until the view model is drawn */ }
        S.frames++;
        S.worldDrawn = true;
        return out;
      }
      if (scene === c.viewScene && S.worldDrawn && r.getRenderTarget() === S.rt) {
        // Blit the filtered world first, while its depth is still intact, then draw the view model on screen.
        S.worldDrawn = false;
        try { blit(c); } catch (e) { fail('blit', e); S.failed = true; }
        r.setRenderTarget(null);
        return orig.apply(this, arguments);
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
