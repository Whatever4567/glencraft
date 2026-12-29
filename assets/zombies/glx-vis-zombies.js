/* GLX-VIS-ZOMBIES: dark volcanic night, lava, lamps, neon and weapon effects.
   Classic script. Inert until Zombies mode is enabled. */
(function (W) {
  'use strict';
  if (!W || W.__glxZombiesVisuals) return;
  var D = W.document;
  var T = null, ctx = null, active = false, root = null;
  var time = 0, last = 0, scanClock = 0, skyClock = 0;
  var fog = null, sky = null, particles = null, light = null;
  var opaque = null, glow = null, signMesh = null, signAtlas = null;
  var opaqueMat = null, glowMat = null, signMat = null, lavaMat = null;
  var buffers = [], lavaMeshes = [], propList = [], pending = [], dirty = false;
  var pap = {212: false, 213: false}, papMap = new Map(), papMats = [];
  var hooks = [], skin = null, skyObjects = [], sceneLights = [];
  var muzzle = null, damage = null, lowHealth = 1, lastHp = null, manualHealth = false;
  var autoProps = true, arenaDone = false, initialPap = false;
  var errors = [], shotCount = 0, statsSum = 0, statsCount = 0, statsMax = 0;
  var owned = [], sharedTime = {value: 0};
  var fogColor = null, fogDensity = {value: 0.018};
  var v1, v2, v3, m1, m2, q1, up;
  var renderedOverride = false, overrideState = null;
  var shellUnsubs = [], lastFlag = false, suppressFlag = false;
  var params;
  try { params = new URLSearchParams(W.location.search); } catch (_) { params = {get: function () { return null; }}; }
  var urlPending = params.get('zombies') === '1' || params.get('zombies') === 'true';
  if (params.get('zombiesprops') === '0') autoProps = false;

  var G = {
    scene: function () { return typeof scene !== 'undefined' ? scene : W.scene; },
    camera: function () { return typeof camera !== 'undefined' ? camera : W.camera; },
    renderer: function () { return typeof renderer !== 'undefined' ? renderer : W.renderer; },
    player: function () { return typeof P !== 'undefined' ? P : null; },
    held: function () { return typeof held !== 'undefined' ? held : null; },
    held3: function () { return typeof heldMesh3p !== 'undefined' ? heldMesh3p : null; },
    hemi: function () { return typeof hemi !== 'undefined' ? hemi : null; },
    sun: function () { return typeof sunL !== 'undefined' ? sunL : null; },
    hp: function () { return typeof hp !== 'undefined' ? hp : null; },
    started: function () { return typeof started !== 'undefined' ? !!started : true; },
    third: function () { return !!(W.__thirdPerson || (typeof camMode !== 'undefined' && camMode)); },
    sky: function () { return typeof skyUniforms !== 'undefined' ? skyUniforms : null; }
  };
  function SC() { return ctx ? ctx.scene : G.scene(); }
  function CAM() { return ctx ? ctx.camera : G.camera(); }
  function REN() { return ctx ? ctx.renderer : G.renderer(); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function fail(where, e) {
    var s = where + ': ' + String(e && e.message || e);
    if (errors.length < 12 && errors.indexOf(s) < 0) errors.push(s);
  }
  var seedCounter = 1;
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function own(x) { if (x) owned.push(x); return x; }
  function col(c) { return c && c.isColor ? c : new T.Color(c); }

  var NOISE = [
    'float zvHash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float zvNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(zvHash(i),zvHash(i+vec2(1.0,0.0)),f.x),mix(zvHash(i+vec2(0.0,1.0)),zvHash(i+vec2(1.0,1.0)),f.x),f.y);}',
    'float zvFbm(vec2 p){float v=0.0;float a=0.5;for(int i=0;i<3;i++){v+=a*zvNoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(3.1,1.7);a*=0.5;}return v;}',
    'float zvFlick(float t,float s){float h=0.93+0.035*sin(t*39.0+s*5.1)+0.025*sin(t*13.0+s*2.3);float c=mod(t+s*1.91,5.7+fract(s*0.47)*2.6);if(c<0.72){float k=zvHash(vec2(floor(t*19.0),floor(s*13.0)+1.0));if(k<0.30)h=0.10;else if(k<0.52)h=1.55;else if(k<0.72)h=0.38;}return h;}'
  ].join('\n');
  var FOGF = '\nuniform vec3 uFogColor;uniform float uFogDensity;\nfloat zvFog(float d){return 1.0-exp(-uFogDensity*uFogDensity*d*d);}\n';

  function uniforms(extra) {
    var u = {uTime: sharedTime, uFogColor: {value: fogColor}, uFogDensity: fogDensity};
    if (extra) for (var k in extra) u[k] = extra[k];
    return u;
  }
  function shader(vs, fs, extra, opts) {
    var o = {uniforms: uniforms(extra), vertexShader: vs, fragmentShader: '// GLX_ZOMBIES_FX\n' + fs};
    if (opts) for (var k in opts) o[k] = opts[k];
    return own(new T.ShaderMaterial(o));
  }
  var ADD = function () {
    return {transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide};
  };
  function mergeOpts(a, b) { for (var k in b) a[k] = b[k]; return a; }

  function mark(o, name) {
    o.name = name || 'glx-zombies-visual';
    o.userData.zvOwn = true;
    o.raycast = function () {};
    return o;
  }
  function mesh(g, m, name) {
    var o = mark(new T.Mesh(g, m), name);
    o.frustumCulled = false;
    return o;
  }

  /* ---------- merged geometry ---------- */
  function Buf() { this.p = []; this.n = []; this.c = []; this.uv = []; this.d = []; }
  Buf.prototype.v = function (x, y, z, nx, ny, nz, c, u, v, kind, s) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz);
    this.c.push(c.r, c.g, c.b); this.uv.push(u || 0, v || 0); this.d.push(kind || 0, s || 0);
  };
  Buf.prototype.geometry = function () {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aData', new T.Float32BufferAttribute(this.d, 2));
    g.computeBoundingSphere();
    return g;
  };
  function builder(x, y, z, yaw, scale) {
    var s = scale || 1;
    var base = new T.Matrix4().compose(new T.Vector3(x, y, z),
      new T.Quaternion().setFromAxisAngle(up, yaw || 0), new T.Vector3(s, s, s));
    return {base: base, solid: new Buf(), glow: new Buf(), sign: new Buf(), meshes: [], seed: (seedCounter++ * 1.618) % 11};
  }
  function addGeo(b, target, g, matrix, color, kind, dataSeed) {
    var ng = g.index ? g.toNonIndexed() : g;
    if (!ng.attributes.normal) ng.computeVertexNormals();
    var world = new T.Matrix4().multiplyMatrices(b.base, matrix || identity());
    var normal = new T.Matrix3().getNormalMatrix(world);
    var p = ng.attributes.position, n = ng.attributes.normal, uv = ng.attributes.uv;
    var c = col(color), vv = new T.Vector3(), nn = new T.Vector3();
    for (var i = 0; i < p.count; i++) {
      vv.fromBufferAttribute(p, i).applyMatrix4(world);
      nn.fromBufferAttribute(n, i).applyMatrix3(normal).normalize();
      target.v(vv.x, vv.y, vv.z, nn.x, nn.y, nn.z, c,
        uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, kind || 0, dataSeed == null ? b.seed : dataSeed);
    }
    if (ng !== g) ng.dispose();
    g.dispose();
  }
  function identity() { return new T.Matrix4(); }
  function tr(x, y, z, rx, ry, rz) {
    return new T.Matrix4().compose(new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(1, 1, 1));
  }
  function box(b, w, h, d, x, y, z, color, rx, ry, rz) {
    addGeo(b, b.solid, new T.BoxGeometry(w, h, d), tr(x, y, z, rx, ry, rz), color, 0);
  }
  function rod(b, a, c, r1, r2, color, glowKind, sides) {
    var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(c[0], c[1], c[2]);
    var dir = B.clone().sub(A), len = dir.length();
    if (len < 0.00001) return;
    var q = new T.Quaternion().setFromUnitVectors(up, dir.multiplyScalar(1 / len));
    var m = new T.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1));
    addGeo(b, glowKind ? b.glow : b.solid, new T.CylinderGeometry(r2 == null ? r1 : r2, r1, len, sides || 8),
      m, color, glowKind || 0);
  }
  function quad(b, target, center, ax, ay, color, kind, uvRect) {
    var corners = [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];
    var c = col(color);
    var n = new T.Vector3(ax[0],ax[1],ax[2]).cross(new T.Vector3(ay[0],ay[1],ay[2])).normalize();
    var nm = new T.Matrix3().getNormalMatrix(b.base);
    n.applyMatrix3(nm).normalize();
    var sc = b.base.getMaxScaleOnAxis();
    for (var i = 0; i < 6; i++) {
      var cx = corners[i][0], cy = corners[i][1];
      var p = new T.Vector3(center[0], center[1], center[2]);
      if (kind !== 1 || target !== b.glow) {
        p.x += ax[0] * cx + ay[0] * cy;
        p.y += ax[1] * cx + ay[1] * cy;
        p.z += ax[2] * cx + ay[2] * cy;
      }
      p.applyMatrix4(b.base);
      var u = (cx + 1) * 0.5, v = (cy + 1) * 0.5;
      if (uvRect) { u = uvRect[0] + u * uvRect[2]; v = uvRect[1] + v * uvRect[3]; }
      if (kind === 1 && target === b.glow) {
        target.v(p.x, p.y, p.z, ax[0] * sc, ay[1] * sc, 0, c, cx, cy, kind, b.seed);
      } else target.v(p.x, p.y, p.z, n.x, n.y, n.z, c, u, v, kind, b.seed);
    }
  }

  /* ---------- ground ---------- */
  function terrain(x, z, ref, conform) {
    if (!conform) return ref;
    try {
      if (ctx) {
        if (ctx.map && typeof ctx.map.heightAt === 'function') {
          var hh = ctx.map.heightAt(x, z);
          if (typeof hh === 'number' && isFinite(hh) && Math.abs(hh - ref) < 3.5) return hh;
        }
        return ref;
      }
      if (typeof getB === 'function' && typeof solid === 'function') {
        var bx = Math.floor(x), bz = Math.floor(z), top = Math.floor(ref + 1.6);
        for (var y = top; y >= Math.floor(ref - 4); y--) {
          if (solid(bx, y, bz)) return y + 1;
        }
      }
    } catch (_) {}
    return ref;
  }

  /* ---------- environment ---------- */
  function makeSky() {
    var vs = 'varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);gl_Position=p.xyww;}';
    // The sky mesh follows the camera; use its local direction and remove translation above.
    vs = 'varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}';
    var fs = NOISE + [
      '\nuniform float uTime;varying vec3 vDir;',
      'void main(){vec3 d=normalize(vDir);float h=d.y;',
      'vec3 top=vec3(0.018,0.020,0.052);vec3 mid=vec3(0.075,0.064,0.105);',
      'vec3 c=mix(mid,top,smoothstep(0.04,0.72,h));',
      'float az=atan(d.z,d.x);',
      'float uneven=0.72+0.18*sin(az*3.0+0.8)+0.10*sin(az*7.0-1.2);',
      'float band=exp(-max(h,0.0)*7.0);',
      'c+=vec3(0.95,0.25,0.055)*band*uneven*0.82;',
      'c+=vec3(1.0,0.48,0.12)*exp(-abs(h)*32.0)*uneven*0.45;',
      'vec2 cp=d.xz/(max(h,0.0)+0.16);',
      'float n=zvFbm(cp*1.35+vec2(uTime*0.009,uTime*0.003));',
      'float n2=zvNoise(cp*4.2-vec2(uTime*0.012,0.0));',
      'float cloud=smoothstep(0.32,0.78,n+n2*0.16);',
      'vec3 moonDir=normalize(vec3(-0.32,0.34,-0.88));float md=dot(d,moonDir);',
      'float disc=smoothstep(0.9980,0.9985,md);',
      'vec3 mt=normalize(cross(moonDir,vec3(0.0,1.0,0.0)));vec3 mb=cross(mt,moonDir);',
      'vec2 mp=vec2(dot(d,mt),dot(d,mb))*19.0;',
      'float maria=zvFbm(mp*2.4+4.0);',
      'c+=vec3(0.20,0.20,0.29)*pow(max(md,0.0),90.0)*0.60;',
      'c=mix(c,vec3(0.57,0.55,0.53)*(0.65+0.45*maria),disc*(1.0-cloud*0.55));',
      'vec3 cc=mix(vec3(0.035,0.032,0.052),vec3(0.30,0.105,0.065),band);',
      'cc+=vec3(0.12,0.11,0.16)*pow(max(md,0.0),12.0);',
      'c=mix(c,cc,cloud*0.86*smoothstep(-0.02,0.12,h));',
      // Distant volcanic ridgeline and glowing summit.
      'float ridge=0.018+0.027*(0.5+0.5*sin(az*5.0+1.0))+0.018*zvNoise(vec2(az*12.0,2.0));',
      'float da=abs(atan(sin(az+1.92),cos(az+1.92)));',
      'float volcano=max(0.0,1.0-da/0.30);ridge=max(ridge,volcano*0.145);',
      'float land=1.0-smoothstep(ridge-0.004,ridge+0.004,h);',
      'vec3 rc=mix(vec3(0.105,0.047,0.035),uFogColor,0.50);',
      'float stream=(1.0-smoothstep(0.0,0.018,abs(sin((az+1.92)*48.0+h*35.0))))*volcano*smoothstep(0.015,0.12,h);',
      'rc+=vec3(0.9,0.22,0.025)*stream*0.65;',
      'c=mix(c,rc,land);',
      'c=mix(c,uFogColor,(1.0-smoothstep(-0.12,0.015,h))*0.8);',
      'gl_FragColor=vec4(c,1.0);}',
      ''
    ].join('\n');
    // Declare fog colour before the main function body.
    fs = 'uniform vec3 uFogColor;\n' + fs;
    var m = own(new T.ShaderMaterial({
      uniforms: {uTime: sharedTime, uFogColor: {value: fogColor}},
      vertexShader: vs, fragmentShader: '// GLX_ZOMBIES_FX\n' + fs, side: T.BackSide,
      depthWrite: false, depthTest: true, fog: false, transparent: true
    }));
    var o = mesh(own(new T.SphereGeometry(10, 32, 16)), m, 'glx-zombies-sky');
    o.renderOrder = ctx ? -5 : 1.5;
    o.onBeforeRender=function(r,sc,cam){o.position.setFromMatrixPosition(cam.matrixWorld);o.updateMatrixWorld(true);};
    o.material.depthFunc = T.LessEqualDepth;
    return o;
  }

  function makeParticles() {
    var mobile = !!(ctx && ctx.phone) || (W.innerWidth <= 960);
    var N = mobile ? 640 : 900, R = rng(74);
    var pos = new Float32Array(N * 3), dat = new Float32Array(N * 4);
    for (var i = 0; i < N; i++) {
      pos[i*3] = R()*32; pos[i*3+1] = R()*16; pos[i*3+2] = R()*32;
      dat[i*4] = i < N * 0.56 ? 0 : 1;
      dat[i*4+1] = R(); dat[i*4+2] = R(); dat[i*4+3] = R();
    }
    var g = own(new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aData', new T.BufferAttribute(dat, 4));
    var vs = [
      'attribute vec4 aData;uniform float uTime;uniform vec3 uCenter;uniform float uScale;',
      'varying vec4 vData;varying float vAlpha;varying float vFlick;',
      'void main(){vec3 box=vec3(32.0,16.0,32.0);vec3 p=position;float t=uTime;float ph=aData.y*6.28318;',
      'if(aData.x<0.5){p.y+=t*(0.55+aData.z*1.05);p.x+=sin(t*0.8+ph)*0.65+t*0.28;p.z+=cos(t*0.63+ph*1.7)*0.55;}',
      'else{p.y-=t*(0.30+aData.z*0.38);p.x+=sin(t*0.45+ph)*1.1+t*0.38;p.z+=cos(t*0.38+ph)*0.8;}',
      'vec3 rel=mod(p-uCenter+box*0.5,box)-box*0.5;vec3 wp=uCenter+rel;',
      'vec4 mv=viewMatrix*vec4(wp,1.0);float dist=max(0.15,-mv.z);',
      'float size=aData.x<0.5?(0.075+aData.w*0.095):(0.055+aData.w*0.085);',
      'gl_PointSize=clamp(size*uScale/dist,aData.x<0.5?2.4:1.8,aData.x<0.5?18.0:12.0);',
      'vAlpha=(1.0-smoothstep(10.0,16.0,length(rel.xz)))*smoothstep(0.25,1.0,dist);',
      'vFlick=0.55+0.45*sin(t*(4.0+aData.z*8.0)+ph*3.0);vData=aData;',
      'gl_Position=projectionMatrix*mv;}'
    ].join('\n');
    var fs = [
      'uniform float uTime;varying vec4 vData;varying float vAlpha;varying float vFlick;',
      'void main(){vec2 p=gl_PointCoord*2.0-1.0;',
      'if(vData.x<0.5){float r=dot(p,p);if(r>1.0)discard;float a=pow(1.0-r,2.0)*vAlpha;',
      'vec3 c=mix(vec3(1.0,0.24,0.035),vec3(1.0,0.72,0.25),vData.z);',
      'gl_FragColor=vec4(c*a*(0.65+0.9*vFlick),0.0);}',
      'else{float a0=uTime*(0.6+vData.y)+vData.z*6.28;float cs=cos(a0),sn=sin(a0);p=mat2(cs,-sn,sn,cs)*p;p.x*=1.65;',
      'float r=length(p);if(r>1.0)discard;float a=(1.0-smoothstep(0.35,1.0,r))*0.62*vAlpha;',
      'gl_FragColor=vec4(vec3(0.65,0.62,0.60)*a,a);}}'
    ].join('\n');
    var m = own(new T.ShaderMaterial({
      uniforms: {uTime: sharedTime, uCenter: {value: new T.Vector3()}, uScale: {value: 500}},
      vertexShader: vs, fragmentShader: '// GLX_ZOMBIES_FX\n' + fs, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendEquation: T.AddEquation,
      blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor
    }));
    var p = mark(new T.Points(g, m), 'glx-zombies-embers-ash');
    p.frustumCulled = false; p.renderOrder = 8;
    return p;
  }

  var PROP_VS = [
    'attribute vec2 aData;',
    'varying vec2 vUv;varying vec3 vColor;varying vec3 vNormal;varying vec3 vView;varying vec2 vData;varying float vDist;varying vec3 vWorld;',
    'void main(){vUv=uv;vColor=color;vData=aData;vec4 w=modelMatrix*vec4(position,1.0);vWorld=w.xyz;vec4 mv=viewMatrix*w;',
    'if(aData.x>0.5&&aData.x<1.5){mv.xy+=uv*normal.xy;}',
    'vNormal=normalize(normalMatrix*normal);vView=-mv.xyz;vDist=length(mv.xyz);gl_Position=projectionMatrix*mv;}'
  ].join('\n');

  function makeMaterials() {
    opaqueMat = shader(PROP_VS, NOISE + FOGF + [
      'varying vec2 vUv;varying vec3 vColor;varying vec3 vNormal;varying vec3 vView;varying vec2 vData;varying float vDist;varying vec3 vWorld;',
      'void main(){vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;',
      'float moon=max(dot(n,normalize(vec3(-0.4,0.8,-0.3))),0.0);',
      'float rim=pow(1.0-abs(dot(n,normalize(vView))),3.0);',
      'float gr=zvNoise(vWorld.xz*5.0+vWorld.y*3.0);',
      'vec3 c=vColor*(0.65+0.65*moon+0.25*gr)+vColor*vec3(1.0,0.38,0.12)*rim*0.9;',
      'c+=vec3(0.025,0.028,0.040);',
      'gl_FragColor=vec4(mix(c,uFogColor,zvFog(vDist)),1.0);}'
    ].join('\n'), null, {vertexColors: true, side: T.DoubleSide});

    glowMat = shader(PROP_VS, NOISE + FOGF + [
      'uniform float uTime;varying vec2 vUv;varying vec3 vColor;varying vec3 vNormal;varying vec3 vView;varying vec2 vData;varying float vDist;varying vec3 vWorld;',
      'void main(){float k=vData.x;float f=zvFlick(uTime,vData.y);float a=0.0;',
      'if(k<0.5){float facing=abs(dot(normalize(vNormal),normalize(vView)));float v=vUv.y;',
      ' a=pow(facing,1.65)*pow(v,1.35)*smoothstep(0.0,0.16,v)*0.30;}',
      'else if(k<1.5){float r=length(vUv);a=exp(-r*r*5.0)*(1.0-smoothstep(0.75,1.0,r))*0.8;}',
      'else if(k<2.5){vec2 p=vUv*2.0-1.0;float r=dot(p,p);a=pow(max(0.0,1.0-r),2.0)*0.48;}',
      'else if(k<3.5){a=0.95;}',
      'else if(k<4.5){vec2 p=vUv*2.0-1.0;a=exp(-dot(p,p)*3.2)*(1.0-smoothstep(0.7,1.0,max(abs(p.x),abs(p.y))))*0.32;}',
      'else if(k<5.5){vec2 p=vUv*2.0-1.0;float r=dot(p,p);a=pow(max(0.0,1.0-r),2.0)*0.42*(0.85+0.15*sin(uTime*2.0+vData.y));f=1.0;}',
      'a*=f*(1.0-zvFog(vDist)*0.78);',
      'gl_FragColor=vec4(vColor*a,1.0);}'
    ].join('\n'), null, mergeOpts(ADD(), {
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      vertexColors: true
    }));

    lavaMat = shader([
      'attribute vec3 aLava;varying vec3 vLava;varying vec3 vWorld;varying float vDist;',
      'void main(){vLava=aLava;vec4 w=modelMatrix*vec4(position,1.0);vWorld=w.xyz;vec4 mv=viewMatrix*w;vDist=length(mv.xyz);gl_Position=projectionMatrix*mv;}'
    ].join('\n'), NOISE + FOGF + [
      'uniform float uTime;varying vec3 vLava;varying vec3 vWorld;varying float vDist;',
      'vec2 cells(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.0,b=8.0;',
      'for(int y=-1;y<=1;y++){for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));vec2 o=vec2(zvHash(i+g),zvHash(i+g+19.7));',
      'o=0.5+0.38*sin(6.2831*o+uTime*0.12);vec2 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b){b=d;}}}return vec2(sqrt(a),sqrt(b));}',
      'void main(){vec2 p=vWorld.xz*1.15;float t=uTime;',
      'vec2 w=vec2(zvNoise(p*0.7+vec2(t*0.12,-t*0.08)),zvNoise(p*0.7+vec2(7.3-t*0.09,3.1+t*0.10)));',
      'vec2 c=cells(p+w*1.35+vec2(t*0.06,0.0));float gap=c.y-c.x;',
      'float flow=zvFbm(p*1.4+w*2.0-vec2(0.0,t*0.22));',
      'float seam=1.0-smoothstep(0.025,0.19,gap);',
      'float vein=1.0-smoothstep(0.02,0.12,abs(flow-0.46));',
      'float thermal=clamp(seam*0.95+vein*0.42+smoothstep(0.52,0.72,flow)*0.55,0.0,1.0);',
      'float edge=vLava.x;float alpha=1.0;',
      'vec3 crust=mix(vec3(0.035,0.022,0.020),vec3(0.16,0.065,0.035),flow);',
      'if(vLava.z>0.5){float across=abs(vLava.y);float jag=zvNoise(vWorld.xz*8.0)*0.24;',
      ' float core=1.0-smoothstep(0.08,0.62,across+jag*0.35);thermal=max(core*(0.78+0.22*flow),seam*core);',
      ' alpha=1.0-smoothstep(0.75,1.0,across);}',
      'else{thermal*=1.0-smoothstep(0.67,0.91,edge);}',
      'vec3 molten=mix(vec3(0.85,0.10,0.008),vec3(1.0,0.43,0.025),smoothstep(0.15,0.65,thermal));',
      'molten=mix(molten,vec3(1.0,0.91,0.48),smoothstep(0.72,1.0,thermal));',
      'float pulse=0.90+0.10*sin(t*1.8+flow*7.0);',
      'vec3 outc=mix(crust,molten*1.25,smoothstep(0.08,0.55,thermal))*pulse;',
      'if(vLava.z<0.5){float rim=smoothstep(0.76,0.94,edge);vec3 basalt=vec3(0.055,0.045,0.043)*(0.65+flow);',
      ' basalt+=vec3(0.30,0.065,0.008)*(1.0-smoothstep(0.76,0.98,edge));outc=mix(outc,basalt,rim);alpha=1.0-smoothstep(1.0,1.28,edge);}',
      'outc=mix(outc,uFogColor,zvFog(vDist)*0.72);gl_FragColor=vec4(outc,alpha);}'
    ].join('\n'), null, {
      side: T.DoubleSide, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4
    });
  }

  /* ---------- neon atlas ---------- */
  var SIGNS = {
    diner:        {text:'DINER', sub:'OPEN 24H', color:'#ff4426', alt:'#20e5ff', w:4.8, h:2.25},
    open24h:      {text:'OPEN 24H', color:'#20e5ff', alt:'#20e5ff', w:2.6, h:0.85},
    quickrevive:  {text:'QUICK REVIVE', color:'#20e5ff', alt:'#51bfff', w:3.3, h:1.05},
    juggershield: {text:'JUGGER-SHIELD', color:'#ff3048', alt:'#ff7040', w:3.3, h:1.05},
    speedreload:  {text:'SPEED RELOAD', color:'#35ff78', alt:'#a4ff52', w:3.3, h:1.05},
    doubletap:    {text:'DOUBLE TAP', color:'#ffc12c', alt:'#ff8d22', w:3.3, h:1.05},
    packapunch:   {text:'PACK-A-PUNCH', color:'#b65cff', alt:'#35dcff', w:3.8, h:1.15},
    mysterybox:   {text:'MYSTERY BOX', color:'#e6dbff', alt:'#9c72ff', w:3.3, h:1.05}
  };
  var signKeys = Object.keys(SIGNS);
  function signKey(type) {
    var k = String(type || 'diner').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (k === 'pap') k = 'packapunch';
    if (k === 'juggernaut' || k === 'jugger') k = 'juggershield';
    return SIGNS[k] ? k : 'diner';
  }
  function atlas() {
    if (signMat) return;
    var c = D.createElement('canvas'); c.width = 2048; c.height = 2048;
    var x = c.getContext('2d'), R = rng(19);
    for (var i = 0; i < signKeys.length; i++) {
      var def = SIGNS[signKeys[i]], ox = (i % 2) * 1024, oy = Math.floor(i / 2) * 512;
      x.save(); x.translate(ox, oy); x.beginPath(); x.rect(0,0,1024,512); x.scale(1,512/512); x.clip();
      // Draw in the sign's native aspect ratio, then stretch into the atlas cell.
      var H = 1024 * def.h / def.w;
      x.scale(1, 512 / H);
      x.fillStyle = '#100d12'; x.fillRect(0,0,1024,H);
      for (var j = 0; j < 260; j++) {
        x.fillStyle = 'rgba(110,85,70,' + (R()*0.12).toFixed(3) + ')';
        x.fillRect(R()*1024,R()*H,4+R()*70,1+R()*3);
      }
      var cy = def.sub ? H*0.40 : H*0.5;
      var size = def.sub ? H*0.53 : H*0.58;
      x.font = '900 ' + Math.round(size) + 'px Impact, "Arial Black", sans-serif';
      var measured = x.measureText(def.text).width;
      if (measured > 880) { size *= 880 / measured; x.font = '900 ' + Math.round(size) + 'px Impact, "Arial Black", sans-serif'; }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      function letters(text, y, color, sz) {
        x.shadowColor = color; x.shadowBlur = sz*0.35;
        x.strokeStyle = color; x.lineWidth = Math.max(3,sz*0.10);
        x.strokeText(text,512,y); x.strokeText(text,512,y);
        x.shadowBlur = sz*0.10; x.fillStyle = color; x.fillText(text,512,y);
        x.shadowBlur = 0; x.globalAlpha = 0.65;
        x.strokeStyle = '#fff4df'; x.lineWidth = Math.max(1,sz*0.018);
        x.strokeText(text,512,y); x.globalAlpha = 1;
      }
      if (signKeys[i] === 'packapunch') {
        var grad = x.createLinearGradient(80,0,944,0);
        grad.addColorStop(0,'#bd63ff'); grad.addColorStop(0.5,'#f06bff'); grad.addColorStop(1,'#35dcff');
        letters(def.text,cy,'#b65cff',size);
        x.fillStyle = grad; x.fillText(def.text,512,cy);
      } else letters(def.text,cy,def.color,size);
      if (def.sub) {
        x.strokeStyle = def.alt; x.lineWidth = 3; x.shadowColor = def.alt; x.shadowBlur = 12;
        x.beginPath(); x.moveTo(110,H*0.68); x.lineTo(914,H*0.68); x.stroke();
        var ss = H*0.19;
        x.font = '800 ' + Math.round(ss) + 'px "Arial Black", sans-serif';
        letters(def.sub,H*0.82,def.alt,ss);
      }
      x.shadowBlur = 0;
      for (var k = 0; k < 4; k++) {
        x.fillStyle = '#51464a'; x.beginPath();
        x.arc(k%2 ? 1004 : 20, k<2 ? 18 : H-18,5,0,Math.PI*2); x.fill();
      }
      x.restore();
    }
    signAtlas = own(new T.CanvasTexture(c));
    signAtlas.anisotropy = Math.min(4, REN() && REN().capabilities ? REN().capabilities.getMaxAnisotropy() : 1);
    signMat = shader(PROP_VS, NOISE + FOGF + [
      'uniform sampler2D uMap;uniform float uTime;varying vec2 vUv;varying vec3 vColor;varying vec2 vData;varying float vDist;',
      'void main(){vec4 tx=texture2D(uMap,vUv);vec2 cell=vec2(fract(vUv.x*2.0),fract(vUv.y*4.0));',
      'float seg=floor(cell.x*9.0);float n=zvHash(vec2(floor(uTime*11.0),seg+floor(vData.y*17.0)));',
      'float period=mod(uTime+vData.y*1.37,4.8);float f=0.95+0.05*sin(uTime*47.0+vData.y);',
      'if(period<0.32 && mod(seg,3.0)<1.0)f=n<0.55?0.18:1.15;',
      'if(period>2.4 && period<2.52 && mod(seg,4.0)<1.0)f=0.30;',
      'float lum=max(tx.r,max(tx.g,tx.b));vec3 c=tx.rgb*(0.35+1.05*f);',
      'c=mix(tx.rgb*0.8,c,smoothstep(0.08,0.3,lum));',
      'gl_FragColor=vec4(mix(c,uFogColor,zvFog(vDist)*0.55),1.0);}'
    ].join('\n'), {uMap:{value:signAtlas}}, {side:T.DoubleSide, vertexColors:true});
  }

  function readyToPlace(name, args) {
    if (active && root) return true;
    pending.push({name:name,args:args});
    return false;
  }
  function commit(b, kind) {
    var rec = {id:propList.length+1, kind:kind, data:b, visible:true};
    propList.push(rec); buffers.push(b); dirty = true;
    for (var i=0;i<b.meshes.length;i++) { root.add(b.meshes[i]); lavaMeshes.push(b.meshes[i]); }
    return {id:rec.id,kind:kind,remove:function(){return removeProp(rec);}};
  }
  function removeProp(rec) {
    var i=propList.indexOf(rec); if(i<0)return false;
    propList.splice(i,1); buffers.splice(buffers.indexOf(rec.data),1);
    rec.data.meshes.forEach(function(m){root && root.remove(m);m.geometry.dispose();var j=lavaMeshes.indexOf(m);if(j>=0)lavaMeshes.splice(j,1);});
    dirty=true;return true;
  }
  function append(dst, src) {
    // Concatenation is only used when props are added or removed.
    for (var key in dst) {
      if (!Object.prototype.hasOwnProperty.call(dst,key)) continue;
      var a=dst[key], s=src[key];
      for(var i=0;i<s.length;i++) a.push(s[i]);
    }
  }
  function replaceMerged(old, buf, mat, name, order) {
    if(old){root.remove(old);old.geometry.dispose();}
    if(!buf.p.length)return null;
    var m=mesh(buf.geometry(),mat,name);m.renderOrder=order;root.add(m);return m;
  }
  function rebuild() {
    if(!dirty || !root)return;
    dirty=false;
    var a=new Buf(), b=new Buf(), c=new Buf();
    for(var i=0;i<buffers.length;i++){append(a,buffers[i].solid);append(b,buffers[i].glow);append(c,buffers[i].sign);}
    opaque=replaceMerged(opaque,a,opaqueMat,'glx-zombies-ironwork',0);
    glow=replaceMerged(glow,b,glowMat,'glx-zombies-glows',6);
    signMesh=replaceMerged(signMesh,c,signMat || opaqueMat,'glx-zombies-neon',1);
  }

  function lavaGeometry(pos, data) {
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('aLava',new T.Float32BufferAttribute(data,3));
    g.computeBoundingSphere();
    var m=mesh(g,lavaMat,'glx-zombies-lava');m.renderOrder=2;return m;
  }
  function conformOf(o) { return !!(o && typeof o==='object' && o.conform); }

  function placeLavaPool(x,y,z,radius,options) {
    if(!readyToPlace('placeLavaPool',arguments))return null;
    x=+x||0;y=+y||0;z=+z||0;radius=Math.max(0.25,+radius||2.4);
    var b=builder(x,y,z,0,1), R=rng(seedCounter*97+13);
    var p1=R()*6.28,p2=R()*6.28,p3=R()*6.28;
    var segments=48, rings=[0,0.3,0.55,0.75,0.88,1.0,1.28];
    var pos=[],dat=[], conform=conformOf(options);
    function point(r,a) {
      var edge=1+0.13*Math.sin(3*a+p1)+0.085*Math.sin(5*a+p2)+0.045*Math.sin(8*a+p3);
      var px=x+Math.cos(a)*radius*r*edge, pz=z+Math.sin(a)*radius*r*edge*0.82;
      return [px,terrain(px,pz,y,conform)+0.045,pz];
    }
    function put(r,a){var p=point(r,a);pos.push(p[0],p[1],p[2]);dat.push(r,0,0);}
    for(var j=0;j<rings.length-1;j++)for(var i=0;i<segments;i++){
      var a0=i/segments*Math.PI*2,a1=(i+1)/segments*Math.PI*2;
      put(rings[j],a0);put(rings[j+1],a1);put(rings[j+1],a0);
      if(j>0){put(rings[j],a0);put(rings[j],a1);put(rings[j+1],a1);}
    }
    if(conform){
      var fp=[],fd=[];
      for(var ti=0;ti<pos.length;ti+=9){
        var cx=0,cz=0,ok=true;
        for(var vi=0;vi<9;vi+=3){
          cx+=pos[ti+vi]/3;cz+=pos[ti+vi+2]/3;
          if(Math.abs(pos[ti+vi+1]-0.045-y)>0.26)ok=false;
        }
        if(ok&&Math.abs(terrain(cx,cz,y,conform)-y)<0.26){
          for(var zvi=ti;zvi<ti+9;zvi++){fp.push(pos[zvi]);fd.push(dat[zvi]);}
        }
      }
      pos=fp;dat=fd;
    }
    b.meshes.push(lavaGeometry(pos,dat));
    // Broken basalt chunks around the rim.
    for(var k=0;k<12;k++){
      var a=k/12*Math.PI*2+R()*0.3, p=point(0.98+R()*0.15,a);
      var s=radius*(0.07+R()*0.10);
      var g=new T.DodecahedronGeometry(s,0);
      g.scale(1.3,0.48,1);
      addGeo(b,b.solid,g,tr(p[0]-x,p[1]-y+s*0.12,p[2]-z,R(),R()*6,R()),k%3?0x514943:0x69503f,0);
    }
    quad(b,b.glow,[0,0.025,0],[radius*1.85,0,0],[0,0,radius*1.55],0xff4b0c,5);
    return commit(b,'lavaPool');
  }

  function placeLavaCrack(x,y,z,length,yaw,options) {
    if(!readyToPlace('placeLavaCrack',arguments))return null;
    x=+x||0;y=+y||0;z=+z||0;length=Math.max(0.5,+length||6);yaw=+yaw||0;
    var b=builder(x,y,z,yaw,1),R=rng(seedCounter*131+7);
    var pos=[],dat=[],conform=conformOf(options);
    function strip(pts,width){
      var left=[],right=[];
      for(var i=0;i<pts.length;i++){
        var a=pts[Math.max(0,i-1)],c=pts[Math.min(pts.length-1,i+1)];
        var dx=c[0]-a[0],dz=c[1]-a[1],l=Math.sqrt(dx*dx+dz*dz)||1;
        var t=i/(pts.length-1), taper=Math.pow(Math.sin(Math.PI*t),0.55);
        var w=width*(0.12+0.88*taper)*(0.72+R()*0.5);
        var p=pts[i];
        for(var s=-1;s<=1;s+=2){
          var v=new T.Vector3(p[0]-dz/l*w*s,0,p[1]+dx/l*w*s).applyMatrix4(b.base);
          v.y=terrain(v.x,v.z,y,conform)+0.055;
          (s<0?left:right).push(v);
        }
      }
      function put(v,side){pos.push(v.x,v.y,v.z);dat.push(0,side,1);}
      // Three longitudinal vertices keep the centre on uneven ground.
      for(var j=0;j<pts.length-1;j++){
        var c0=left[j].clone().add(right[j]).multiplyScalar(0.5);
        var c1=left[j+1].clone().add(right[j+1]).multiplyScalar(0.5);
        c0.y=terrain(c0.x,c0.z,y,conform)+0.055;c1.y=terrain(c1.x,c1.z,y,conform)+0.055;
        put(left[j],-1);put(c0,0);put(left[j+1],-1);
        put(c0,0);put(c1,0);put(left[j+1],-1);
        put(c0,0);put(right[j],1);put(c1,0);
        put(right[j],1);put(right[j+1],1);put(c1,0);
      }
    }
    var n=Math.max(8,Math.ceil(length/0.32)), main=[];
    for(var i=0;i<=n;i++)main.push([-length/2+length*i/n,(R()-0.5)*Math.min(0.65,length*0.12)]);
    strip(main,Math.min(0.42,0.16+length*0.035));
    var branches=length>3?4:2;
    for(var k=0;k<branches;k++){
      var at=main[Math.floor((0.18+0.64*(k+0.5)/branches)*n)];
      var side=k%2?1:-1, bl=length*(0.16+R()*0.15), pts=[], ang=side*(0.65+R()*0.55);
      var px=at[0],pz=at[1];pts.push([px,pz]);
      for(var j=1;j<=5;j++){px+=Math.cos(ang)*bl/5;pz+=Math.sin(ang)*bl/5;ang+=(R()-0.5)*0.65;pts.push([px,pz]);}
      strip(pts,0.12+Math.min(length,10)*0.009);
    }
    if(conform){
      var cp=[],cd=[];
      for(var ci=0;ci<pos.length;ci+=9){
        var ys=[pos[ci+1],pos[ci+4],pos[ci+7]];
        if(Math.max.apply(null,ys)-Math.min.apply(null,ys)<=0.65){
          for(var cj=ci;cj<ci+9;cj++){cp.push(pos[cj]);cd.push(dat[cj]);}
        }
      }
      pos=cp;dat=cd;
    }
    b.meshes.push(lavaGeometry(pos,dat));
    return commit(b,'lavaCrack');
  }

  function placeStreetlamp(x,y,z,yaw,options) {
    if(!readyToPlace('placeStreetlamp',arguments))return null;
    options=options||{};
    var b=builder(+x||0,+y||0,+z||0,+yaw||0,options.scale||1);
    var h=options.height||4.5, iron=0x55545a, rust=0x8a5234;
    // Arm extends along local -Z.
    rod(b,[0,0,0],[0,0.18,0],0.30,0.26,rust,0,10);
    rod(b,[0,0.18,0],[0,0.65,0],0.20,0.12,iron,0,10);
    rod(b,[0,0.65,0],[0,h-0.65,0],0.105,0.065,iron,0,10);
    rod(b,[0,h*0.42,0],[0,h*0.42+0.10,0],0.13,0.13,rust,0,10);
    rod(b,[0,0.64,0],[0,0.76,0],0.15,0.15,rust,0,10);
    var prev=[0,h-0.72,0];
    for(var i=1;i<=8;i++){
      var a=i/8*Math.PI/2;
      var next=[0,h-0.72+Math.sin(a)*0.72,-(1-Math.cos(a))*0.85];
      rod(b,prev,next,0.065,0.060,iron,0,8);prev=next;
    }
    rod(b,prev,[0,h,-1.35],0.06,0.05,rust,0,8);
    rod(b,[0,h-0.95,0],[0,h-0.03,-0.85],0.03,0.03,rust,0,6);
    var lz=-1.35;
    rod(b,[0,h-0.20,lz],[0,h+0.08,lz],0.52,0.12,rust,0,12);
    rod(b,[0,h-0.24,lz],[0,h-0.18,lz],0.54,0.54,iron,0,12);
    rod(b,[0,h+0.08,lz],[0,h+0.20,lz],0.10,0.04,iron,0,8);
    var color=new T.Color(options.color==null?0xffae4c:options.color);
    addGeo(b,b.glow,new T.SphereGeometry(0.16,10,8),tr(0,h-0.28,lz),color,3);
    quad(b,b.glow,[0,h-0.30,lz],[1.05,0,0],[0,1.05,0],color,1);
    var bottom=0.06, top=h-0.32, radius=options.radius||2.25;
    addGeo(b,b.glow,new T.CylinderGeometry(0.20,radius,top-bottom,24,5,true),
      tr(0,(top+bottom)/2,lz),color,0);
    quad(b,b.glow,[0,0.065,lz],[radius*1.25,0,0],[0,0,radius*1.25],color,2);
    return commit(b,'streetlamp');
  }

  function tube(b,a,c,color){rod(b,a,c,0.035,0.035,color,3,6);}
  function placeNeonSign(type,x,y,z,yaw,scale) {
    if(!readyToPlace('placeNeonSign',arguments))return null;
    atlas();
    var key=signKey(type),def=SIGNS[key],idx=signKeys.indexOf(key);
    var b=builder(+x||0,+y||0,+z||0,+yaw||0,scale||1);
    var w=def.w,h=def.h;
    // y is the vertical centre of the sign.
    box(b,w+0.22,h+0.22,0.16,0,0,-0.10,0x62565a);
    box(b,w+0.38,0.08,0.24,0,h/2+0.16,-0.08,0x8a5234);
    var u=(idx%2)/2, v=1-(Math.floor(idx/2)+1)/4;
    quad(b,b.sign,[0,0,0],[w/2,0,0],[0,h/2,0],0xffffff,0,[u+0.001,v+0.001,0.498,0.248]);
    var c1=new T.Color(def.color),c2=new T.Color(def.alt);
    var X=w/2+0.06,Y=h/2+0.06;
    tube(b,[-X,Y,0.04],[X,Y,0.04],c2);tube(b,[-X,-Y,0.04],[X,-Y,0.04],c2);
    tube(b,[-X,-Y,0.04],[-X,Y,0.04],c2);tube(b,[X,-Y,0.04],[X,Y,0.04],c2);
    // Halo is split around the board so it does not wash out the lettering.
    quad(b,b.glow,[0,0,-0.23],[w*0.78,0,0],[0,h*1.05,0],c1,4);
    quad(b,b.glow,[0,-h/2-0.5,0.5],[w*0.65,0,0],[0,0,1.3],c1,5);
    if(key==='diner'){
      for(var i=0;i<15;i++){
        var bx=-w/2+w*i/14;
        addGeo(b,b.glow,new T.SphereGeometry(0.045,6,4),tr(bx,h/2+0.23,0.08),i%2?c1:c2,3);
      }
      // Retro stepped crown.
      tube(b,[-w*0.30,Y+0.12,0],[-w*0.20,Y+0.43,0],c1);
      tube(b,[-w*0.20,Y+0.43,0],[w*0.20,Y+0.43,0],c1);
      tube(b,[w*0.20,Y+0.43,0],[w*0.30,Y+0.12,0],c1);
    }
    if(!(type && typeof type==='object')){
      // Support posts extend down to the base for freestanding signs.
    }
    return commit(b,'neon:'+key);
  }

  function playerPosition() {
    if(ctx&&ctx.player&&ctx.player.position)return ctx.player.position;
    var p=G.player();return p||CAM().position;
  }
  function playerYaw() {
    if(ctx&&ctx.player)return ctx.player.yaw||0;
    var p=G.player();return p&&typeof p.yaw==='number'?p.yaw:0;
  }
  function spawnDefaultArenaProps(cx,cy,cz,options) {
    if(!active){
      if(!setEnabled(true,{autoProps:false}))return false;
    }
    if(cx&&typeof cx==='object'){cy=cx.y;cz=cx.z;cx=cx.x;}
    var p=playerPosition();
    if(cx==null){cx=p.x;cy=p.y;cz=p.z;}
    else if(cz==null){cz=cy;cy=p.y;}
    options=options||{};
    clearProps();
    var yaw=typeof options.yaw==='number'?options.yaw:playerYaw();
    var cs=Math.cos(yaw),sn=Math.sin(yaw);
    var conform=options.conform!==false;
    function at(lx,lz){return [cx+lx*cs+lz*sn,cz-lx*sn+lz*cs];}
    function gy(a){return terrain(a[0],a[1],cy,conform);}
    function pool(lx,lz,r){var a=at(lx,lz);placeLavaPool(a[0],gy(a),a[1],r,{conform:conform});}
    function crack(lx,lz,l,r){var a=at(lx,lz);placeLavaCrack(a[0],gy(a),a[1],l,yaw+r,{conform:conform});}
    function lamp(lx,lz,r){var a=at(lx,lz);placeStreetlamp(a[0],gy(a),a[1],yaw+r);}
    function sign(type,lx,lz,h,s,r){
      var a=at(lx,lz),g=gy(a),sc=s||1;r=r||0;
      placeNeonSign(type,a[0],g+h,a[1],yaw+r,sc);
      var b=builder(a[0],g,a[1],yaw+r,1),w=SIGNS[signKey(type)].w*sc;
      var top=h+SIGNS[signKey(type)].h*sc*0.5;
      for(var k=-1;k<=1;k+=2){
        rod(b,[k*w*0.40,-0.1,-0.18],[k*w*0.40,top,-0.18],0.075,0.065,0x65564e,0,8);
        box(b,0.32,0.15,0.32,k*w*0.40,0.06,-0.18,0x514743);
      }
      if(type!=='diner'){
        // Weathered perk cabinet beneath each neon header.
        var cc=new T.Color(SIGNS[signKey(type)].color);
        var bodyH=Math.max(0.8,h-SIGNS[signKey(type)].h*sc/2-0.12);
        box(b,1.15,bodyH,0.62,0,bodyH/2,-0.38,0x4b4148);
        box(b,1.30,0.12,0.76,0,0.06,-0.38,0x777071);
        box(b,0.88,bodyH*0.48,0.035,0,bodyH*0.57,-0.05,0x29252d);
        tube(b,[-0.48,0.18,-0.015],[-0.48,bodyH-0.12,-0.015],cc);
        tube(b,[0.48,0.18,-0.015],[0.48,bodyH-0.12,-0.015],cc);
        box(b,0.72,0.08,0.30,0,bodyH*0.30,0.04,0x8a7666);
      }else{
        // Ruined roadside diner facade, striped metal awning and dark windows.
        var baseTop=h-SIGNS.diner.h*sc/2-0.2;
        box(b,w+1.0,baseTop,0.30,0,baseTop/2,-0.65,0x62544e);
        for(var j=0;j<10;j++){
          var xx=-w/2-0.5+(j+0.5)*(w+1)/10;
          box(b,(w+1)/10,0.13,1.25,xx,baseTop-0.12,-0.05,j%2?0x9a8c78:0x8c3c2c,0.12,0,0);
        }
        for(var q=-1;q<=1;q+=2){
          box(b,w*0.34,baseTop*0.40,0.04,q*w*0.25,baseTop*0.48,-0.48,0x302c32);
          box(b,0.06,baseTop*0.43,0.08,q*w*0.25,baseTop*0.48,-0.44,0x8b7964);
          rod(b,[q*w*0.25-w*0.17,baseTop*0.27,-0.42],[q*w*0.25+w*0.17,baseTop*0.27,-0.42],0.035,0.035,0x8b7964);
        }
        box(b,0.85,baseTop*0.72,0.05,0,baseTop*0.36,-0.47,0x252126);
        box(b,w+1.2,0.16,0.8,0,0.08,-0.55,0x77706a);
      }
      commit(b,'support');
    }
    pool(-3.5,-6.0,2.15);
    pool(4.4,-9.0,2.65);
    pool(0.4,-16.5,1.65);
    pool(-8.5,-13.0,1.5);
    crack(0.1,-3.5,5.2,-0.22);
    crack(-6.2,-9.6,5.5,0.85);
    crack(3.0,-4.2,3.8,-0.65);
    crack(7.3,-13.8,6.0,0.25);
    crack(-2.0,-12.5,4.5,-0.1);
    lamp(-5.8,-4.8,-Math.PI/2);
    lamp(6.3,-5.8,Math.PI/2);
    lamp(-6.8,-15.5,-Math.PI/2);
    lamp(2.4,-12.0,Math.PI);
    sign('diner',-3.8,-18.5,3.65,1.15,0.10);
    sign('quickrevive',-8.0,-10.5,2.15,0.82,0.55);
    sign('juggershield',8.2,-10.8,2.15,0.82,-0.55);
    sign('speedreload',2.0,-19.5,2.2,0.88,-0.05);
    sign('doubletap',6.5,-18.0,2.2,0.82,-0.25);
    sign('packapunch',-0.5,-24.0,3.0,1.0,0);
    arenaDone=true;rebuild();return true;
  }
  function clearProps() {
    if(root){
      for(var i=0;i<lavaMeshes.length;i++){root.remove(lavaMeshes[i]);lavaMeshes[i].geometry.dispose();}
    }
    lavaMeshes=[];propList=[];buffers=[];dirty=true;arenaDone=active;
    if(root)rebuild();
    return true;
  }

  /* ---------- weapons ---------- */
  function gunId(id) {
    if(id==null||id==='all'||id==='*')return 'all';
    if(id===212||id==='212')return 212;
    if(id===213||id==='213')return 213;
    var s=String(id).toLowerCase();
    if(s.indexOf('pistol')>=0||s==='gun1')return 212;
    if(s.indexOf('rifle')>=0||s.indexOf('musket')>=0||s==='gun2')return 213;
    return null;
  }
  function isGun(id){return id===212||id===213;}
  var gunScratch=[];
  function findGun(o, fallback) {
    if(!o)return null;
    if(o.userData && isGun(o.userData.gun))return o;
    var stack=[o];
    while(stack.length){
      var n=stack.pop();
      if(n.userData&&n.userData.zvOwn)continue;
      if(n.userData&&isGun(n.userData.gun))return n;
      for(var i=n.children.length-1;i>=0;i--)if(!n.children[i].userData.zvOwn)stack.push(n.children[i]);
    }
    return fallback&&isGun(fallback)?o:null;
  }
  function currentGun(third) {
    if(ctx){
      var vm=ctx.viewmodels&&ctx.viewmodels[ctx.gunId];
      if(vm)return vm.model;
      if(ctx.guns&&ctx.guns.viewmodel){vm=ctx.guns.viewmodel();return vm&&vm.model;}
      return null;
    }
    if(third){
      var h3=G.held3(),sid=typeof selId!=='undefined'?selId:null;
      return findGun(h3,sid);
    }
    return findGun(G.held(),null);
  }
  function idOfGun(g) {
    if(!g)return null;
    if(ctx&&ctx.viewmodels){
      if(ctx.viewmodels[212]&&ctx.viewmodels[212].model===g)return 212;
      if(ctx.viewmodels[213]&&ctx.viewmodels[213].model===g)return 213;
    }
    if(g.userData&&isGun(g.userData.gun))return g.userData.gun;
    if(!ctx&&typeof selId!=='undefined'&&isGun(selId))return selId;
    return null;
  }

  var PAP_VS=[
    'uniform mat4 uLocal;varying vec3 vP;varying vec3 vN;varying vec3 vV;varying vec2 vUv;',
    '#include <common>',
    '#include <skinning_pars_vertex>',
    'void main(){vec3 transformed=position;vec3 objectNormal=normal;',
    '#include <skinbase_vertex>',
    '#include <beginnormal_vertex>',
    '#include <skinnormal_vertex>',
    '#include <skinning_vertex>',
    'vP=(uLocal*vec4(transformed,1.0)).xyz;vUv=uv;',
    'vec4 mv=modelViewMatrix*vec4(transformed,1.0);vN=normalize(normalMatrix*objectNormal);vV=-mv.xyz;',
    'gl_Position=projectionMatrix*mv;}'
  ].join('\n');
  // Avoid duplicate objectNormal declaration from beginnormal_vertex.
  PAP_VS=PAP_VS.replace('#include <beginnormal_vertex>\n','');

  var PAP_FS=NOISE+FOGF+[
    'uniform float uTime;uniform float uWarm;uniform sampler2D uMap;uniform float uHasMap;',
    'varying vec3 vP;varying vec3 vN;varying vec3 vV;varying vec2 vUv;',
    'void main(){vec3 p=vP*9.0;vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(vV);',
    'vec3 an=abs(n);vec2 q=an.x>an.y&&an.x>an.z?p.zy:(an.y>an.z?p.xz:p.xy);',
    'float t=uTime;',
    'vec2 grid=q*1.65;vec2 cell=floor(grid);vec2 f=fract(grid)-0.5;',
    'float r=zvHash(cell);float l1=abs(f.x);float l2=abs(f.y);',
    'float trace=min(r<0.5?abs(f.x-f.y):abs(f.x+f.y),min(l1,l2)+ (r>0.35?0.0:0.18));',
    'float circuit=1.0-smoothstep(0.025,0.085,trace);',
    'float node=1.0-smoothstep(0.10,0.17,length(f-vec2(0.0,0.0)));',
    'float wave=zvNoise(q*0.65+vec2(-t*0.35,t*0.18));',
    'float rune=1.0-smoothstep(0.025,0.10,abs(sin(q.x*1.8+sin(q.y*1.7+t*0.7)*1.4+t*0.8)*0.5));',
    'float flow=0.5+0.5*sin(p.z*1.1-p.y*0.8-t*2.3+wave*4.0);',
    'vec3 cyan=vec3(0.03,0.85,1.0),mag=vec3(1.0,0.06,0.72),vio=vec3(0.43,0.10,1.0);',
    'vec3 energy=mix(cyan,mix(vio,mag,smoothstep(0.35,0.9,wave)),flow);',
    'float detail=uHasMap>0.5?dot(texture2D(uMap,vUv).rgb,vec3(0.299,0.587,0.114)):0.3;',
    'float diff=max(dot(n,normalize(vec3(-0.35,0.75,0.55))),0.0);',
    'float spec=pow(max(dot(reflect(-normalize(vec3(-0.4,0.8,0.6)),n),v),0.0),28.0);',
    'vec3 base=vec3(0.055,0.040,0.10)+vec3(0.15,0.12,0.23)*diff+vec3(0.12)*detail+vec3(0.35,0.32,0.48)*spec;',
    'float veins=clamp(circuit*(0.45+0.55*wave)+rune*0.40+node*0.22,0.0,1.0);',
    'float fres=pow(1.0-abs(dot(n,v)),2.0);',
    'vec3 c=base+energy*veins*(1.10+0.35*sin(t*3.0+p.z*2.0));',
    'c+=mix(cyan,mag,0.5+0.5*sin(t*0.8+p.y))*fres*0.95;',
    'c+=vec3(0.65,0.75,1.0)*pow(0.5+0.5*sin(p.z*2.4-t*3.0),16.0)*0.16;',
    'c+=vec3(1.0,0.32,0.04)*uWarm*(0.25+fres);',
    'gl_FragColor=vec4(c,1.0);}'
  ].join('\n');

  function restoreMesh(m,rec) {
    if(m.material===rec.replacement)m.material=rec.original;
    if(m.userData)delete m.userData.zvPap;
    for(var i=0;i<rec.mats.length;i++){
      rec.mats[i].dispose();
      var j=papMats.indexOf(rec.mats[i]);if(j>=0)papMats.splice(j,1);
    }
    papMap.delete(m);
  }
  function applyGun(g,id) {
    if(!g)return;
    g.updateMatrixWorld(true);
    var inv=new T.Matrix4().copy((g.userData.rig||g).matrixWorld).invert();
    var bounds=new T.Box3(),tmpBox=new T.Box3(),localTmp=new T.Matrix4();
    g.traverse(function(mm){
      if(!mm.isMesh||mm.userData.zvOwn||!mm.geometry)return;
      if(!mm.geometry.boundingBox)mm.geometry.computeBoundingBox();
      if(mm.geometry.boundingBox){
        localTmp.multiplyMatrices(inv,mm.matrixWorld);
        tmpBox.copy(mm.geometry.boundingBox).applyMatrix4(localTmp);
        bounds.union(tmpBox);
      }
    });
    if(!bounds.isEmpty()){
      var extent=bounds.getSize(new T.Vector3());
      var longest=Math.max(extent.x,extent.y,extent.z);
      if(longest>0.0001){
        var factor=0.65/longest;
        inv.premultiply(new T.Matrix4().makeScale(factor,factor,factor));
      }
    }
    g.traverse(function(m){
      if(!m.isMesh||!m.material||m.userData.zvOwn)return;
      var cursor=m;
      while(cursor&&cursor!==g){if(cursor.userData&&cursor.userData.zvOwn)return;cursor=cursor.parent;}
      var rec=papMap.get(m);
      if(rec&&m.material===rec.replacement)return;
      if(rec){restoreMesh(m,rec);}
      var original=m.material, arr=Array.isArray(original)?original:[original];
      var local=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld);
      var made=[];
      var replacements=arr.map(function(src){
        if(!src||src.visible===false||src.colorWrite===false||(src.transparent&&src.opacity<0.2))return src;
        var pm=new T.ShaderMaterial({
          uniforms:uniforms({
            uLocal:{value:local},uWarm:{value:0},
            uMap:{value:src.map||null},uHasMap:{value:src.map?1:0}
          }),
          vertexShader:PAP_VS,fragmentShader:'// GLX_ZOMBIES_FX\n'+PAP_FS,side:src.side,
          skinning:!!m.isSkinnedMesh
        });
        // Muted viewmodel fog would make a close weapon look unchanged; keep camo emissive.
        pm.uniforms.uFogDensity={value:0};
        made.push(pm);papMats.push(pm);return pm;
      });
      if(!made.length)return;
      var replacement=Array.isArray(original)?replacements:replacements[0];
      papMap.set(m,{original:original,replacement:replacement,mats:made,id:id,gun:g});
      m.material=replacement;m.userData.zvPap=true;
    });
  }
  function collectGuns() {
    gunScratch.length=0;
    function add(g,id){if(g&&isGun(id)){for(var i=0;i<gunScratch.length;i++)if(gunScratch[i].g===g)return;gunScratch.push({g:g,id:id});}}
    if(ctx){
      if(ctx.viewmodels)for(var k in ctx.viewmodels){var vm=ctx.viewmodels[k];add(vm.model,+k);}
    }else{
      var a=currentGun(false),b=currentGun(true);
      add(a,idOfGun(a));add(b,idOfGun(b));
    }
    return gunScratch;
  }
  function syncPap() {
    if(!active)return;
    try{
      var list=collectGuns();
      papMap.forEach(function(rec,m){
        var keep=false;
        if(pap[rec.id])for(var i=0;i<list.length;i++)if(list[i].g===rec.gun){keep=true;break;}
        if(!keep)restoreMesh(m,rec);
      });
      for(var i=0;i<list.length;i++)if(pap[list[i].id])applyGun(list[i].g,list[i].id);
    }catch(e){fail('pack',e);}
  }
  function restorePap() {
    papMap.forEach(function(rec,m){restoreMesh(m,rec);});
    papMap.clear();
  }
  function setPackAPunch(id,on) {
    var k=gunId(id);if(k===null)return false;
    on=on!==false;
    if(k==='all'){pap[212]=on;pap[213]=on;}else pap[k]=on;
    if(!on)initialPap=false;
    if(active)syncPap();
    return true;
  }
  function isPackAPunch(id) {
    var k=gunId(id);
    if(k==='all')return !!(pap[212]&&pap[213]);
    return k===null?false:!!pap[k];
  }

  /* ---------- pooled muzzle effects ---------- */
  function makeMuzzle() {
    var group=mark(new T.Group(),'glx-zombies-muzzle');
    var pos=[],uv=[],kind=[],corners=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];
    // type 0: camera-facing star; types 1 and 2: crossed forward flames;
    // type 3: residual barrel glow.
    for(var j=0;j<4;j++)for(var i=0;i<6;i++){
      var a=corners[i][0],b=corners[i][1];
      if(j===0){pos.push(a,b,0);}
      else if(j===1){pos.push(a*0.19,0,-(b+1)*0.5);}
      else if(j===2){pos.push(0,a*0.19,-(b+1)*0.5);}
      else{pos.push(a,b,0.025);}
      uv.push((a+1)*0.5,(b+1)*0.5);kind.push(j);
    }
    var g=own(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('aKind',new T.Float32BufferAttribute(kind,1));
    var u={uFlash:{value:0},uWarm:{value:0},uRot:{value:0},uSize:{value:1},uTint:{value:0}};
    var mat=shader([
      'attribute float aKind;uniform float uSize;uniform float uRot;uniform float uFlash;',
      'varying vec2 vUv;varying float vKind;',
      'void main(){vUv=uv;vKind=aKind;vec3 p=position;',
      'if(aKind<0.5||aKind>2.5){vec4 mv=modelViewMatrix*vec4(0.0,0.0,position.z,1.0);',
      'float s=aKind>2.5?0.045:0.105*uSize*(0.75+0.25*uFlash);',
      'float cs=cos(uRot),sn=sin(uRot);mv.xy+=mat2(cs,-sn,sn,cs)*p.xy*s;gl_Position=projectionMatrix*mv;}',
      'else{p*=uSize*(0.65+0.35*uFlash);vec4 mv2=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);',
      // Remove attachment scale by transforming direction only.
      'mat3 rot=mat3(modelViewMatrix);vec3 dir=vec3(0.0);',
      'dir+=normalize(rot[0])*p.x+normalize(rot[1])*p.y+normalize(rot[2])*p.z*0.36;',
      'mv2.xyz+=dir;gl_Position=projectionMatrix*mv2;}}'
    ].join('\n'),NOISE+[
      '\nuniform float uFlash;uniform float uWarm;uniform float uTime;uniform float uTint;varying vec2 vUv;varying float vKind;',
      'void main(){vec2 p=vUv*2.0-1.0;float a=0.0;vec3 c=vec3(1.0,0.45,0.08);',
      'if(vKind<0.5){float r=length(p);float ang=atan(p.y,p.x);',
      'float rays=pow(abs(cos(ang*3.0)),12.0)*0.8+pow(abs(cos(ang*2.0+0.6)),18.0)*0.55;',
      'float edge=0.30+rays*0.65;a=(1.0-smoothstep(edge*0.25,edge,r))*(1.0-smoothstep(0.8,1.0,r));',
      'a+=exp(-r*r*18.0);c=mix(vec3(1.0,0.28,0.025),vec3(1.0,0.95,0.65),clamp(1.0-r*1.8,0.0,1.0));a*=uFlash;}',
      'else if(vKind<2.5){float along=vUv.y;float across=abs(p.x);',
      'float width=(1.0-along)*(0.65+0.25*sin(along*19.0+uTime*80.0));',
      'a=(1.0-smoothstep(width*0.15,width+0.015,across))*(1.0-along)*smoothstep(0.0,0.06,along);',
      'c=mix(vec3(1.0,0.88,0.48),vec3(1.0,0.25,0.02),along);a*=uFlash*1.3;}',
      'else{float rr=length(p);a=exp(-rr*rr*5.0)*(1.0-smoothstep(0.7,1.0,rr))*uWarm*0.8;c=vec3(1.0,0.30,0.035);}',
      'c=mix(c,c*vec3(0.65,0.8,1.5)+vec3(0.12,0.0,0.18),uTint*0.55);',
      'gl_FragColor=vec4(c*a,1.0);}'
    ].join('\n'),u,mergeOpts(ADD(),{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,depthTest:false}));
    var flash=mesh(g,mat,'glx-zombies-muzzle-flash');flash.renderOrder=30;group.add(flash);

    var N=24,sp=new Float32Array(N*3),R=rng(91);
    for(var s=0;s<N;s++){sp[s*3]=(R()-0.5)*1.6;sp[s*3+1]=(R()-0.5)*1.6;sp[s*3+2]=-0.35-R()*1.5;}
    var sg=own(new T.BufferGeometry());sg.setAttribute('position',new T.BufferAttribute(sp,3));
    var sm=shader([
      'uniform float uAge;uniform float uSize;varying float vA;',
      'void main(){float t=uAge;vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);mat3 r=mat3(modelViewMatrix);',
      'vec3 d=normalize(r[0])*position.x+normalize(r[1])*position.y+normalize(r[2])*position.z;',
      'mv.xyz+=d*t*1.8*uSize;mv.y-=t*t*1.5;vA=1.0-smoothstep(0.02,0.24,t);',
      'gl_PointSize=clamp(7.0*uSize/max(0.3,-mv.z),1.5,7.0);gl_Position=projectionMatrix*mv;}'
    ].join('\n'),[
      'varying float vA;void main(){float r=length(gl_PointCoord*2.0-1.0);if(r>1.0)discard;gl_FragColor=vec4(vec3(1.0,0.55,0.12)*(1.0-r)*vA,1.0);}'
    ].join('\n'),{uAge:{value:1},uSize:u.uSize},mergeOpts(ADD(),{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor}));
    var sparks=mark(new T.Points(sg,sm),'glx-zombies-muzzle-sparks');sparks.frustumCulled=false;sparks.renderOrder=31;group.add(sparks);
    group.visible=false;root.add(group);
    return {group:group,mat:mat,sm:sm,age:10,duration:0.085,anchor:null,id:null,hold:false,size:1};
  }
  function vec(input,out) {
    if(!input)return false;
    if(input.isObject3D){input.getWorldPosition(out);return true;}
    if(Array.isArray(input)){out.set(+input[0]||0,+input[1]||0,+input[2]||0);return true;}
    if(typeof input.x==='number'){out.set(input.x,input.y||0,input.z||0);return true;}
    return false;
  }
  var negZ;
  function anchorWorld(anchor,out,dir) {
    anchor.updateWorldMatrix(true,false);
    out.setFromMatrixPosition(anchor.matrixWorld);
    var parent=anchor.parent||anchor;
    // Rig-local -Z is the barrel direction for both Glencraft guns.
    var rig=anchor.userData.zvRig||null;
    var o=anchor;
    while(o){if(o.userData&&o.userData.rig){rig=o.userData.rig;break;}o=o.parent;}
    if(!rig)rig=parent;
    m1.extractRotation(rig.matrixWorld);
    dir.copy(negZ).applyMatrix4(m1).normalize();
  }
  function triggerMuzzleFlash(worldPos,worldDir,options) {
    if(!active||!muzzle)return false;
    options=options||{};
    var id=gunId(options.gunId!=null?options.gunId:options.id);
    var anchor=options.muzzle&&options.muzzle.isObject3D?options.muzzle:null;
    if(worldPos&&worldPos.isObject3D)anchor=worldPos;
    if(!worldPos&&!anchor){
      var g=currentGun(!ctx&&G.third());anchor=g&&g.userData.muzzle;
      if(id==='all'||id==null)id=idOfGun(g);
    }
    var m=muzzle;
    m.anchor=anchor;m.id=isGun(id)?id:null;
    if(anchor){
      if(m.group.parent!==anchor)anchor.add(m.group);
      m.group.position.set(0,0,0);
      // Align flash to the gun rig even if the imported anchor has its own rotation.
      anchor.updateWorldMatrix(true,false);
      anchor.getWorldQuaternion(q1);
      anchorWorld(anchor,v1,v2);
      m.group.quaternion.copy(q1).invert().multiply(muzzleDesired(v2));
    }else{
      if(m.group.parent!==root)root.add(m.group);
      if(!vec(worldPos,m.group.position))return false;
      if(!vec(worldDir,v2))CAM().getWorldDirection(v2);
      if(v2.lengthSq()<0.000001)v2.set(0,0,-1);
      v2.normalize();m.group.quaternion.copy(muzzleDesired(v2));
    }
    m.group.scale.set(1,1,1);
    m.age=0;m.duration=options.duration>0?options.duration:0.10;
    m.size=options.scale>0?options.scale:(m.id===213?1.22:1);
    m.hold=!!options.hold;
    m.mat.uniforms.uRot.value=(shotCount*2.399)%6.283;
    m.mat.uniforms.uTint.value=m.id&&pap[m.id]?1:0;
    m.group.visible=true;m.fresh=true;
    shotCount++;
    updateMuzzle(0);
    return true;
  }
  var desiredQ;
  function muzzleDesired(dir){return desiredQ.setFromUnitVectors(negZ,dir);}
  function setLayers(o,layerMask) {
    o.layers.mask=layerMask;
    for(var i=0;i<o.children.length;i++)o.children[i].layers.mask=layerMask;
  }
  function updateMuzzle(dt) {
    if(!muzzle)return;
    var m=muzzle;
    if(!m.hold){
      if(m.fresh&&dt>0){m.fresh=false;}
      else m.age+=dt;
    }
    var age=m.hold?0.018:m.age;
    if(age>0.38){
      m.group.visible=false;light.intensity=0;
      if(m.group.parent!==root){root.add(m.group);}
      m.anchor=null;return;
    }
    var f=clamp(1-age/m.duration,0,1);
    m.mat.uniforms.uFlash.value=f;
    m.mat.uniforms.uWarm.value=clamp(1-age/0.38,0,1);
    m.mat.uniforms.uSize.value=m.size;
    m.sm.uniforms.uAge.value=age;
    if(m.anchor){
      m.group.updateWorldMatrix(true,false);
      m.anchor.getWorldPosition(v1);
      setLayers(m.group,m.anchor.layers.mask);
      if(ctx&&ctx.viewCamera){
        ctx.viewCamera.updateMatrixWorld(true);
        v1.applyMatrix4(m2.copy(ctx.viewCamera.matrixWorld).invert());
        CAM().localToWorld(v1);
      }
      light.position.copy(v1);
    }else light.position.copy(m.group.position);
    light.intensity=2.8*f;
  }

  /* ---------- damage overlay ---------- */
  function makeDamage() {
    var c=D.createElement('canvas');c.id='glx-zombies-damage';
    c.setAttribute('aria-hidden','true');
    c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:35;opacity:0;display:block;';
    var parent=ctx&&ctx.root&&ctx.root.appendChild?ctx.root:D.body;
    if(ctx&&ctx.hud&&ctx.hud.parentNode)ctx.hud.parentNode.insertBefore(c,ctx.hud);
    else parent.appendChild(c);
    damage={canvas:c,flash:0,w:0,h:0,opacity:-1,checked:0};
    paintDamage();
  }
  function paintDamage() {
    if(!damage)return;
    var c=damage.canvas,w=Math.max(1,W.innerWidth),h=Math.max(1,W.innerHeight);
    damage.w=w;damage.h=h;
    c.width=Math.min(1266,Math.round(w*1.5));c.height=Math.max(1,Math.round(c.width*h/w));
    var x=c.getContext('2d'),R=rng(311);
    x.setTransform(c.width/w,0,0,c.height/h,0,0);x.clearRect(0,0,w,h);
    var depth=Math.min(w,h)*0.19;
    function band(x0,y0,x1,y1,rx,ry,rw,rh){
      var g=x.createLinearGradient(x0,y0,x1,y1);
      g.addColorStop(0,'rgba(105,0,5,0.88)');g.addColorStop(0.28,'rgba(145,0,8,0.55)');
      g.addColorStop(0.65,'rgba(160,5,12,0.18)');g.addColorStop(1,'rgba(120,0,5,0)');
      x.fillStyle=g;x.fillRect(rx,ry,rw,rh);
    }
    band(0,0,depth,0,0,0,depth,h);band(w,0,w-depth,0,w-depth,0,depth,h);
    band(0,0,0,depth,0,0,w,depth);band(0,h,0,h-depth,0,h-depth,w,depth);
    function edgePoint(side,t,inset){
      if(side===0)return [inset,t*h];
      if(side===1)return [w-inset,t*h];
      if(side===2)return [t*w,inset];
      return [t*w,h-inset];
    }
    x.lineCap='round';x.lineJoin='round';
    for(var i=0;i<64;i++){
      var side=i%4,t=R(),len=depth*(0.35+R()*0.85);
      var p=edgePoint(side,t,0);
      x.beginPath();x.moveTo(p[0],p[1]);
      var points=[p];
      for(var j=1;j<=6;j++){
        t+=(R()-0.5)*0.035;
        p=edgePoint(side,t,len*j/6);points.push(p);x.lineTo(p[0],p[1]);
      }
      x.strokeStyle='rgba(65,0,4,0.82)';x.lineWidth=2+R()*4;x.stroke();
      x.strokeStyle='rgba(185,8,20,0.68)';x.lineWidth=0.8+R()*1.2;x.stroke();
      for(var k=2;k<6;k+=2){
        var a=points[k],b=edgePoint(side,t+(R()<0.5?-1:1)*(0.015+R()*0.035),len*(k/6+0.18));
        x.beginPath();x.moveTo(a[0],a[1]);x.quadraticCurveTo((a[0]+b[0])/2,a[1],b[0],b[1]);
        x.strokeStyle='rgba(100,0,7,0.72)';x.lineWidth=1.3;x.stroke();
      }
    }
    for(var s=0;s<150;s++){
      var sd=s%4,ins=Math.pow(R(),1.8)*depth*1.05,pt=edgePoint(sd,R(),ins);
      var rr=(1.0+R()*7.0)*(1-ins/(depth*1.3));
      x.fillStyle=R()<0.5?'rgba(115,0,6,0.78)':'rgba(170,5,15,0.65)';
      x.beginPath();x.ellipse(pt[0],pt[1],Math.max(0.6,rr*1.5),Math.max(0.6,rr),R()*3.14,0,Math.PI*2);x.fill();
    }
    // Keep the central sight area completely transparent.
    x.save();x.globalCompositeOperation='destination-out';
    x.translate(w/2,h/2);x.scale(w*0.34,h*0.34);
    var clear=x.createRadialGradient(0,0,0,0,0,1);
    clear.addColorStop(0,'rgba(0,0,0,1)');clear.addColorStop(0.72,'rgba(0,0,0,1)');clear.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=clear;x.fillRect(-1,-1,2,2);x.restore();
  }
  function triggerDamageFlash(intensity) {
    if(!active||!damage)return false;
    var n=intensity==null?0.8:+intensity;
    if(!isFinite(n))n=0.8;
    damage.flash=Math.max(damage.flash,clamp(n,0,1));
    updateDamage(0);return true;
  }
  function setLowHealth(ratio) {
    var n=+ratio;if(!isFinite(n))return;
    lowHealth=clamp(n,0,1);
    manualHealth=true;
    if(active)updateDamage(0);
  }
  function updateDamage(dt) {
    if(!damage)return;
    if(dt>0&&(time-damage.checked>1)){damage.checked=time;if(damage.w!==W.innerWidth||damage.h!==W.innerHeight)paintDamage();}
    damage.flash=Math.max(0,damage.flash-dt*1.35);
    var low=0;
    if(lowHealth<0.4){
      var rate=lowHealth<0.2?1.65:1.15;
      var ph=(time*rate)%1;
      var beat=Math.exp(-Math.pow((ph-0.12)/0.075,2))+0.65*Math.exp(-Math.pow((ph-0.34)/0.09,2));
      low=(0.20+0.38*(1-lowHealth/0.4))*(0.55+0.45*beat);
    }
    var a=clamp(Math.max(damage.flash,low),0,1);
    a=Math.round(a*100)/100;
    if(a!==damage.opacity){damage.canvas.style.opacity=String(a);damage.opacity=a;}
  }
  function readHealth() {
    if(ctx&&ctx.player){
      var p=ctx.player;
      return [typeof p.health==='number'?p.health:null,p.maxHealth||100];
    }
    return [G.hp(),20];
  }

  /* ---------- reversible hooks ---------- */
  function hook(get,set,make) {
    var original=get();
    if(typeof original!=='function')return;
    var rec={active:true,original:original,wrapper:null};
    rec.wrapper=make(original,rec);
    for(var k in original){try{if(Object.prototype.hasOwnProperty.call(original,k))rec.wrapper[k]=original[k];}catch(_){}}
    set(rec.wrapper);hooks.push(rec);rec.get=get;rec.set=set;
  }
  function unhook() {
    for(var i=hooks.length-1;i>=0;i--){
      var h=hooks[i];h.active=false;
      try{if(h.get()===h.wrapper)h.set(h.original);}catch(e){fail('unhook',e);}
    }
    hooks=[];
  }
  function installHooks() {
    var R=REN();
    var had=Object.prototype.hasOwnProperty.call(R,'render');
    hook(function(){return R.render;},function(fn){
      if(!had&&fn===R.__zvBaseRender){delete R.render;}else R.render=fn;
    },function(prev,h){
      R.__zvBaseRender=prev;
      return function(sc,cam){
        if(!h.active||!active)return prev.apply(this,arguments);
        if(sc===SC()&&cam===CAM()){
          var t0=performance.now();
          try{
            if(!ctx){tick();prepareFrame();}else prepareFrame();
            beginOverride();
          }catch(e){fail('render',e);}
          statsAdd(performance.now()-t0,false);
          var result;
          try{result=prev.apply(this,arguments);}
          finally{
            var t1=performance.now();
            try{endOverride();}catch(e){fail('restore',e);}
            statsAdd(performance.now()-t1,true);
          }
          return result;
        }
        if(!ctx&&W.__vm&&sc===W.__vm.vs){
          // The first-person pass follows the world pass.
        }
        return prev.apply(this,arguments);
      };
    });
    if(!ctx){
      hook(function(){return typeof fireGun!=='undefined'?fireGun:W.fireGun;},
        function(fn){try{fireGun=fn;}catch(_){W.fireGun=fn;}if(W.fireGun&&W.__zvFireWindow)W.fireGun=fn;},
        function(prev,h){return function(id){
          var result=prev.apply(this,arguments);
          if(h.active&&active&&isGun(+id)){
            try{var g=currentGun(G.third());triggerMuzzleFlash(null,null,{gunId:+id,muzzle:g&&g.userData.muzzle});}
            catch(e){fail('fire',e);}
          }
          return result;
        };});
      hook(function(){return typeof hurt!=='undefined'?hurt:W.hurt;},
        function(fn){try{hurt=fn;}catch(_){W.hurt=fn;}},
        function(prev,h){return function(){
          var before=G.hp(),result=prev.apply(this,arguments),after=G.hp();
          if(h.active&&active&&typeof before==='number'&&typeof after==='number'&&after<before){
            triggerDamageFlash(0.5+(before-after)/16);lastHp=after;
          }
          return result;
        };});
    }
  }
  var frameCost=0;
  function statsAdd(ms,end) {
    frameCost+=ms;
    if(end){
      statsSum+=frameCost;statsCount++;
      if(statsCount>5&&frameCost>statsMax)statsMax=frameCost;
      frameCost=0;
    }
  }

  function collectEnvironment() {
    skyObjects.length=0;
    var sc=SC();
    function add(o){if(o&&o.isObject3D&&skyObjects.indexOf(o)<0)skyObjects.push(o);}
    if(!ctx){
      try{if(typeof skyDome!=='undefined')add(skyDome);}catch(_){}
      try{if(typeof stars!=='undefined')add(stars);}catch(_){}
      try{if(typeof sunDisc!=='undefined')add(sunDisc);}catch(_){}
      try{if(typeof moonDisc!=='undefined')add(moonDisc);}catch(_){}
      try{if(typeof moonHalo!=='undefined')add(moonHalo);}catch(_){}
      try{if(typeof clouds!=='undefined'&&clouds)for(var i=0;i<clouds.length;i++)add(clouds[i]);}catch(_){}
      if(W.__nsky)add(W.__nsky.dome);
      if(W.__sky1312){add(W.__sky1312.plateMesh);add(W.__sky1312.mesh);}
      ['ha335Clouds','rain1500-clouds','cl1316-cumulus','sky1312-sunset-plate','nsky'].forEach(function(nm){add(sc.getObjectByName(nm));});
      try{
        var cm=typeof cloudMat!=='undefined'?cloudMat:null;
        for(var ci=0;ci<sc.children.length;ci++){
          var top=sc.children[ci];
          if(top===root)continue;
          if(cm&&top.material===cm)add(top);
          for(var cj=0;cj<top.children.length;cj++){
            var child=top.children[cj];
            if(cm&&child.material===cm)add(child);
          }
        }
      }catch(_){}
      ['glxHighlandAtmo335','glxHighlandSkyWater351','rain1490-storm-dome','glx_aurora_362','glxWarmHorizonGlow367'].forEach(function(nm){add(sc.getObjectByName(nm));});
      try{if(typeof sunHalo!=='undefined')add(sunHalo);}catch(_){}
      if(W.__sky1312){add(W.__sky1312.root);add(W.__sky1312.blitQuad);}
      for(var j=0;j<sc.children.length;j++){
        var o=sc.children[j];
        if(o===root||o.userData&&o.userData.zvOwn)continue;
        var name=String(o.name||'');
        if(/^(sky|skydome|skyDome|cl1316|clouds?|stars|sun|moon|aurora|nsky|planets|earth324)/i.test(name)||/glx[-_]?(sky|cloud|aurora)/i.test(name)||/^glxDiscStar/i.test(name))add(o);
        else if(o.renderOrder<=-10&&(o.isMesh||o.isPoints)&&!/terrain|ground/i.test(name))add(o);
      }
    }
    sceneLights.length=0;
    for(var k=0;k<sc.children.length;k++){
      var l=sc.children[k];
      if(l.isLight&&!l.userData.zvOwn&&(l.isHemisphereLight||l.isDirectionalLight||l.isAmbientLight))sceneLights.push(l);
    }
  }
  function saveColor(c){return [c.r,c.g,c.b];}
  function loadColor(c,a){c.setRGB(a[0],a[1],a[2]);}

  var skyLocks=[];
  var fogLocks = [];
  function colorLock(c, base) {
    var saved = {r:c.r, g:c.g, b:c.b};
    var target = {r:base.r, g:base.g, b:base.b};
    var desc = {};
    ['r','g','b'].forEach(function(k){
      desc[k] = Object.getOwnPropertyDescriptor(c,k);
      Object.defineProperty(c,k,{
        configurable:true, enumerable:true,
        get:function(){return target[k];},
        set:function(v){saved[k]=v;}
      });
    });
    fogLocks.push(function(){
      ['r','g','b'].forEach(function(k){
        Object.defineProperty(c,k,{configurable:true,enumerable:true,writable:true,value:target[k]});
      });
    });
  }
  function lockFog(sc) {
    colorLock(fog.color,fogColor);
    colorLock(fogColor,fogColor);
    // Background and fog share the same tint.
    var descBg=Object.getOwnPropertyDescriptor(sc,'background');
    var descFog=Object.getOwnPropertyDescriptor(sc,'fog');
    if((!descBg||descBg.configurable)&&(!descFog||descFog.configurable)){
      Object.defineProperty(sc,'fog',{
        configurable:true,enumerable:true,
        get:function(){return fog;},
        set:function(v){}
      });
      Object.defineProperty(sc,'background',{
        configurable:true,enumerable:true,
        get:function(){return fogColor;},
        set:function(v){}
      });
      fogLocks.push(function(){
        if(descFog)Object.defineProperty(sc,'fog',descFog);else delete sc.fog;
        if(descBg)Object.defineProperty(sc,'background',descBg);else delete sc.background;
      });
    }
  }
  function unlockFog() {
    for(var i=fogLocks.length-1;i>=0;i--)fogLocks[i]();
    fogLocks.length=0;
  }

  // Overrides exist only during rendering. Between frames the host game sees its
  // own fog and lighting, and can continue updating them normally.
  function beginOverride() {
    if(renderedOverride)return;
    var sc=SC(),s=overrideState;
    s.fog=sc.fog;s.background=sc.background;
    sc.fog=fog;sc.background=fogColor;
    if(!ctx)lockFog(sc);
    s.hiddenCount=0;
    for(var i=0;i<skyObjects.length;i++){
      var o=skyObjects[i];
      if(o.visible){s.hidden[s.hiddenCount++]=o;o.visible=false;}
      // Inner game wrappers may switch sky layers back on during the same frame.
      if(!ctx){
        (function(obj){
          var desc=Object.getOwnPropertyDescriptor(obj,'visible');
          if(!desc||!desc.configurable||!('value' in desc))return;
          var desired=false;
          Object.defineProperty(obj,'visible',{configurable:true,enumerable:desc.enumerable,
            get:function(){return false;},set:function(v){desired=!!v;}});
          skyLocks.push(function(){
            Object.defineProperty(obj,'visible',{configurable:true,enumerable:desc.enumerable,writable:true,value:desired});
          });
        })(o);
      }
    }
    s.lightCount=0;
    for(var j=0;j<sceneLights.length;j++){
      var l=sceneLights[j],r=s.lights[j];
      if(!r)r=s.lights[j]={color:[0,0,0],ground:[0,0,0],intensity:0,light:null};
      r.light=l;r.color[0]=l.color.r;r.color[1]=l.color.g;r.color[2]=l.color.b;r.intensity=l.intensity;
      if(l.groundColor){r.ground[0]=l.groundColor.r;r.ground[1]=l.groundColor.g;r.ground[2]=l.groundColor.b;}
      s.lightCount++;
      if(l.isHemisphereLight){l.color.setRGB(0.45,0.52,0.80);l.groundColor.setRGB(0.43,0.22,0.12);l.intensity=ctx?0.95:0.62;}
      else if(l.isDirectionalLight){l.color.setRGB(1.0,0.57,0.34);l.intensity=ctx?0.85:0.55;}
      else if(l.isAmbientLight){l.color.setRGB(0.40,0.44,0.62);l.intensity=Math.min(l.intensity,0.45);}
    }
    if(!ctx&&G.sky()){
      var su=G.sky();s.skyCount=0;
      for(var n=0;n<skyKeys.length;n++){
        var key=skyKeys[n],u=su[key];
        if(u&&u.value&&u.value.isColor){
          var sr=s.sky[n]||(s.sky[n]={u:null,c:[0,0,0]});
          sr.u=u;sr.c[0]=u.value.r;sr.c[1]=u.value.g;sr.c[2]=u.value.b;
          s.skyCount=n+1;
          if(key==='top')u.value.setRGB(0.018,0.020,0.052);else u.value.copy(fogColor);
        }
      }
    }
    if(!ctx){
      var tm=W.__TA&&W.__TA.mat, us=tm&&tm.uniforms;
      if(us){
        overrideUniform(us.uVis322HazeK,0);
        overrideUniform(us.uNgDay,0);
        overrideUniform(us.uLMin,0.16);
      }
    }
    renderedOverride=true;
  }
  var terrainSaved=[];
  function overrideUniform(u,v){
    if(!u)return;
    terrainSaved.push({u:u,value:typeof u.value==='number'?u.value:u.value.clone()});
    u.value=v;
  }
  var skyKeys=['top','hor'];
  function endOverride() {
    if(!renderedOverride)return;
    unlockFog();
    var sc=SC(),s=overrideState;
    for(var q=0;q<terrainSaved.length;q++){
      var ts=terrainSaved[q];
      if(typeof ts.value==='number')ts.u.value=ts.value;
      else ts.u.value.copy(ts.value);
    }
    terrainSaved.length=0;
    sc.fog=s.fog;sc.background=s.background;
    for(var i=0;i<s.hiddenCount;i++){s.hidden[i].visible=true;s.hidden[i]=null;}
    for(var sl=0;sl<skyLocks.length;sl++)skyLocks[sl]();
    skyLocks.length=0;
    for(var j=0;j<s.lightCount;j++){
      var r=s.lights[j],l=r.light;
      loadColor(l.color,r.color);l.intensity=r.intensity;
      if(l.groundColor)loadColor(l.groundColor,r.ground);
    }
    for(var n=0;n<(s.skyCount||0);n++){var sr=s.sky[n];if(sr&&sr.u)loadColor(sr.u.value,sr.c);}
    renderedOverride=false;
  }

  function patchFogCompatibility() {
    var chunks=T.ShaderChunk;if(!chunks)return;
    skin={pars:chunks.fog_pars_fragment,fragment:chunks.fog_fragment};
    // Some Glencraft shaders assume linear-fog identifiers. Supply matching
    // constants only in exponential-fog variants, without changing their textures.
    chunks.fog_pars_fragment=skin.pars.replace(
      /uniform\s+float\s+fogDensity\s*;/,
      'uniform float fogDensity;\nconst float fogNear=-12.0;\nconst float fogFar=105.0;'
    );
    chunks.fog_fragment=skin.fragment+
      '\n#ifdef USE_FOG\n#ifdef FOG_EXP2\n#endif\n#endif\n';
  }
  function restoreFogCompatibility() {
    if(skin&&T&&T.ShaderChunk){
      T.ShaderChunk.fog_pars_fragment=skin.pars;
      T.ShaderChunk.fog_fragment=skin.fragment;
    }
    skin=null;
  }

  // Glencraft terrain applies its own daylight haze after lighting. Grade only
  // existing fogged world fragment shaders while standalone Zombies is active.
  var gradeHook=null;
  function installGrading() {
    if(ctx)return;
    var R=REN(),gl=R&&R.getContext&&R.getContext();
    if(!gl||typeof gl.shaderSource!=='function')return;
    var ownProp=Object.prototype.hasOwnProperty.call(gl,'shaderSource');
    var prev=gl.shaderSource;
    var h={gl:gl,prev:prev,own:ownProp,active:true,count:0};
    h.fn=function(sh,src){
      try{
        if(h.active&&active&&typeof src==='string'&&
           gl.getShaderParameter(sh,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER&&
           src.indexOf('GLX_ZOMBIES_FX')<0&&
           src.indexOf('#define FOG_EXP2')>=0&&
           src.indexOf('varying float fogDepth')>=0&&
           src.indexOf('uniform float fogDensity')>=0){
          var matches=listMain(src);
          if(matches.length===1){
            var m=matches[0];
            src=src.slice(0,m)+'void zvHostMain()'+src.slice(m+src.slice(m).match(/^void\s+main\s*\(\s*(?:void)?\s*\)/)[0].length);
            src+='\nvoid main(){zvHostMain();\n'+
              '#if defined(USE_FOG) && defined(FOG_EXP2)\n'+
              'vec3 zvC=max(gl_FragColor.rgb,vec3(0.0));\n'+
              'float zvL=dot(zvC,vec3(0.2126,0.7152,0.0722));\n'+
              'zvC=mix(vec3(zvL),zvC,0.55);\n'+
              'float zvD=max(fogDepth,0.0);\n'+
              'float zvF=1.0-exp(-fogDensity*fogDensity*zvD*zvD);\n'+
              'vec3 zvNight=zvC*mix(vec3(0.34,0.39,0.56),vec3(0.49,0.36,0.30),clamp(zvL*0.8,0.0,0.65));\n'+
              'vec3 zvHaze=mix(vec3(0.145,0.105,0.125),vec3(0.30,0.135,0.075),smoothstep(30.0,110.0,zvD));\n'+
              'gl_FragColor.rgb=mix(zvNight,zvHaze,zvF*0.92);\n'+
              '#endif\n}\n';
            h.count++;
          }
        }
      }catch(e){fail('grading',e);}
      return prev.call(this,sh,src);
    };
    gl.shaderSource=h.fn;
    gradeHook=h;
    recompileWorld();
  }
  function listMain(src){
    var re=/\bvoid\s+main\s*\(\s*(?:void)?\s*\)/g,out=[],m;
    while((m=re.exec(src)))out.push(m.index);
    return out;
  }
  function recompileWorld() {
    var sc=G.scene();
    if(!sc)return;
    var seen=new Set();
    sc.traverse(function(o){
      if(!o.material||o.userData&&o.userData.zvOwn)return;
      var ms=Array.isArray(o.material)?o.material:[o.material];
      for(var i=0;i<ms.length;i++){
        var m=ms[i];
        if(m&&!seen.has(m)){seen.add(m);m.needsUpdate=true;}
      }
    });
  }
  function removeGrading() {
    var h=gradeHook;if(!h)return;
    h.active=false;gradeHook=null;
    if(h.gl.shaderSource===h.fn){
      if(h.own)h.gl.shaderSource=h.prev;else delete h.gl.shaderSource;
    }
    recompileWorld();
  }

  function addOwnedLights() {
    if(ctx){
      var h=new T.HemisphereLight(0x8290c9,0x70402a,1.0);mark(h,'glx-zombies-ambient');root.add(h);
      var d=new T.DirectionalLight(0xff9560,0.85);mark(d,'glx-zombies-rim');
      d.position.set(-30,45,20);root.add(d);root.add(d.target);
    }
    light=new T.PointLight(0xff8b35,0,12,1.6);mark(light,'glx-zombies-muzzle-light');root.add(light);
  }

  function tick() {
    var now=performance.now();
    var dt=last?Math.min(0.1,Math.max(0,(now-last)/1000)):0;
    last=now;advance(dt);
  }
  function advance(dt) {
    time+=dt;sharedTime.value=time;
    if(!arenaDone&&autoProps&&(ctx||G.started())){
      // Default placement is deferred until the player has entered the world.
      if(propList.length===0)spawnDefaultArenaProps();
      else arenaDone=true;
    }
    scanClock-=dt;skyClock-=dt;
    if(scanClock<=0){
      scanClock=0.2;
      if(pap[212]||pap[213]||papMap.size)syncPap();
    }
    if(skyClock<=0){skyClock=2;collectEnvironment();}
    var hpNow=readHealth();
    if(typeof hpNow[0]==='number'&&!manualHealth){
      if(lastHp!==null&&hpNow[0]<lastHp)triggerDamageFlash(0.5+(lastHp-hpNow[0])/Math.max(1,hpNow[1])*3);
      lastHp=hpNow[0];
      lowHealth=clamp(hpNow[0]/hpNow[1],0,1);
    }
    updateMuzzle(dt);
    for(var i=0;i<papMats.length;i++){
      var pm=papMats[i];
      pm.uniforms.uWarm.value=0;
    }
    if(muzzle&&muzzle.anchor&&muzzle.age<0.38){
      papMap.forEach(setWarmth);
    }
    updateDamage(dt);
  }
  function setWarmth(rec) {
    if(rec.id!==muzzle.id)return;
    for(var i=0;i<rec.mats.length;i++)rec.mats[i].uniforms.uWarm.value=clamp(1-muzzle.age/0.38,0,1)*0.45;
  }
  function prepareFrame() {
    if(!root)return;
    rebuild();
    var cam=CAM();
    cam.updateMatrixWorld(false);
    sky.position.setFromMatrixPosition(cam.matrixWorld);
    var u=particles.material.uniforms;
    u.uCenter.value.copy(sky.position);
    var R=REN();
    u.uScale.value=(R&&R.domElement?R.domElement.height:720)/(2*Math.tan((cam.fov||70)*Math.PI/360));
  }

  var apiEvents=[];
  function setEnabled(on,options) {
    on=!!on;options=options||{};
    if(on===active){
      if(on&&ctx!== (options.context||ctx))return false;
      return active;
    }
    if(!on){disable();return false;}
    var c=options.context||null;
    T=c&&c.THREE||W.THREE||(typeof THREE!=='undefined'?THREE:null);
    if(!T)return false;
    ctx=c;
    if(!SC()||!CAM()||!REN()){ctx=null;return false;}
    try{
      up=new T.Vector3(0,1,0);negZ=new T.Vector3(0,0,-1);
      v1=new T.Vector3();v2=new T.Vector3();v3=new T.Vector3();
      m1=new T.Matrix4();m2=new T.Matrix4();q1=new T.Quaternion();desiredQ=new T.Quaternion();
      fogColor=new T.Color(0x392b31);
      fogDensity.value=typeof options.fogDensity==='number'?options.fogDensity:0.018;
      fog=new T.FogExp2(fogColor.getHex(),fogDensity.value);fog.near=-12;fog.far=140;
      fog.color.copy(fogColor);
      root=mark(new T.Group(),'glx-zombies-visuals');SC().add(root);
      // World-baked geometry spans the arena. Keep Glencraft's mobile culler
      // from hiding the whole group because its local origin is (0,0,0).
      root.userData.__zl348Keep=true;
      root.userData.__dcR=10000;
      overrideState={fog:null,background:null,hidden:[],hiddenCount:0,lights:[],lightCount:0,sky:[],skyCount:0};
      makeMaterials();sky=makeSky();root.add(sky);
      particles=makeParticles();root.add(particles);
      addOwnedLights();muzzle=makeMuzzle();makeDamage();
      active=true;last=0;time=0;scanClock=0;skyClock=0;arenaDone=false;
      lastHp=null;manualHealth=false;lowHealth=1;frameCost=0;
      if(typeof options.autoProps==='boolean')autoProps=options.autoProps;
      patchFogCompatibility();installGrading();collectEnvironment();installHooks();
      var q=pending;pending=[];
      for(var i=0;i<q.length;i++)api[q[i].name].apply(api,q[i].args);
      if(params.get('pap')==='1'||initialPap||options.pap){initialPap=false;setPackAPunch('all',true);}
      else syncPap();
      if(propList.length&&autoProps)arenaDone=true;
      tick();prepareFrame();
      W.dispatchEvent(new CustomEvent('glx-zombies-visuals',{detail:{enabled:true}}));
      return true;
    }catch(e){fail('enable',e);disable();return false;}
  }
  function disable() {
    try{endOverride();}catch(e){fail('disable restore',e);}
    active=false;
    unhook();restorePap();
    removeGrading();restoreFogCompatibility();
    if(muzzle&&muzzle.group.parent)muzzle.group.parent.remove(muzzle.group);
    if(root){
      if(root.parent)root.parent.remove(root);
      root.traverse(function(o){if(o.geometry)o.geometry.dispose();});
    }
    for(var i=0;i<owned.length;i++){try{owned[i].dispose();}catch(_){}}
    if(damage&&damage.canvas.parentNode)damage.canvas.parentNode.removeChild(damage.canvas);
    owned=[];root=null;sky=null;particles=null;light=null;muzzle=null;damage=null;
    opaque=null;glow=null;signMesh=null;signAtlas=null;signMat=null;
    opaqueMat=null;glowMat=null;lavaMat=null;
    buffers=[];lavaMeshes=[];propList=[];skyObjects=[];sceneLights=[];
    pap[212]=false;pap[213]=false;initialPap=false;pending=[];
    lowHealth=1;manualHealth=false;lastHp=null;arenaDone=false;dirty=false;
    var R=REN();if(R&&R.__zvBaseRender){try{delete R.__zvBaseRender;}catch(_){}}
    ctx=null;
    W.dispatchEvent(new CustomEvent('glx-zombies-visuals',{detail:{enabled:false}}));
  }

  function stats() {
    var lights=0,ownLights=0,draws=0;
    var sc=T&&SC();
    if(sc)sc.traverse(function(o){if(o.isLight){lights++;if(o.userData.zvOwn)ownLights++;}});
    function count(o){if((o.isMesh||o.isPoints)&&o.visible)draws++;}
    if(root)root.traverse(count);
    if(muzzle&&muzzle.group.parent!==root&&muzzle.group.visible)muzzle.group.traverse(count);
    return {
      enabled:active,dedicated:!!ctx,props:propList.length,drawCalls:draws,
      lights:lights,addedLights:ownLights,particles:particles?particles.geometry.attributes.position.count:0,
      tickMs:statsCount?+(statsSum/statsCount).toFixed(4):0,maxTickMs:+statsMax.toFixed(4),
      frames:statsCount,shots:shotCount,packAPunch:{212:pap[212],213:pap[213]},
      packMeshes:papMap.size,errors:errors.slice()
    };
  }
  var api={
    version:'1.1.0',
    setEnabled:setEnabled,
    isEnabled:function(){return active;},
    placeLavaPool:placeLavaPool,
    placeLavaCrack:placeLavaCrack,
    placeStreetlamp:placeStreetlamp,
    placeNeonSign:placeNeonSign,
    spawnDefaultArenaProps:spawnDefaultArenaProps,
    clearProps:clearProps,
    triggerMuzzleFlash:triggerMuzzleFlash,
    triggerDamageFlash:triggerDamageFlash,
    setLowHealth:setLowHealth,
    setPackAPunch:setPackAPunch,
    isPackAPunch:isPackAPunch,
    setFogDensity:function(d){if(!active)return false;d=clamp(+d||0,0,0.2);fog.density=d;fogDensity.value=d;return true;},
    stats:stats,
    resetStats:function(){statsSum=0;statsCount=0;statsMax=0;},
    guns:{pistol:212,rifle:213,musket:213},
    signTypes:signKeys.slice(),
    attach:function(c){if(active)disable();return setEnabled(true,{context:c,autoProps:optionsForContext(c)});},
    detach:function(){if(ctx&&active)disable();}
  };
  function optionsForContext(c) {
    // A dedicated town supplies its own geometry. Keep a compact default layout
    // unless the integrator explicitly requests manual placement.
    return params.get('zombiesprops')!=='0'&&!(c&&c.shared&&c.shared.manualVisualProps);
  }
  W.__glxZombiesVisuals=api;

  function subscribe(name,fn) {
    var a=ctx&&ctx.api;
    if(a&&typeof a.on==='function'){
      var off=a.on(name,fn);
      shellUnsubs.push(typeof off==='function'?off:function(){});
    }
  }
  var shellModule={
    init:function(){},
    start:function(c){
      api.attach(c);
      subscribe('gun:ready',function(){syncPap();});
      subscribe('gun:equip',function(){syncPap();});
      subscribe('gun:fire',function(e){
        if(!active)return;
        triggerMuzzleFlash(null,null,{gunId:e.id,muzzle:e.muzzle});
      });
      subscribe('gun:pack',function(e){setPackAPunch(e.id,true);});
      subscribe('player:damage',function(e){triggerDamageFlash(e.intensity==null?0.8:e.intensity);});
    },
    update:function(c,dt){
      if(active&&ctx===c){
        var t0=performance.now();
        try{advance(Math.max(0,Math.min(0.1,dt||0)));}catch(e){fail('update',e);}
        frameCost+=performance.now()-t0;
      }
    },
    resize:function(){if(damage)paintDamage();},
    dispose:function(){
      shellUnsubs.forEach(function(fn){try{fn();}catch(_){}});shellUnsubs=[];
      api.detach();
    }
  };
  if(W.__glxZombies&&typeof W.__glxZombies.register==='function'){
    try{W.__glxZombies.register('visualz',shellModule);}catch(e){fail('register',e);}
  }else{
    (W.__glxZombiesQueue=W.__glxZombiesQueue||[]).push(['visualz',shellModule]);
  }

  W.addEventListener('glx-zombies-mode',function(e){
    var d=e&&e.detail;
    setEnabled(typeof d==='boolean'?d:!!(d&&d.enabled));
  });
  W.addEventListener('glx-zombies-damage',function(e){
    if(active)triggerDamageFlash(e.detail&&typeof e.detail.intensity==='number'?e.detail.intensity:0.8);
  });

  function poll() {
    try{
      if(ctx||(W.__glxZombies&&W.__glxZombies.active))return;
      var flag=W.__zombiesMode===true;
      if(!flag)suppressFlag=false;
      if(urlPending&&G.started()){
        urlPending=false;
        if(setEnabled(true)){lastFlag=flag;return;}
        urlPending=true;
      }
      if(flag&&!lastFlag&&!suppressFlag){
        if(G.started())setEnabled(true);
        else return;
      }
      if(!flag&&lastFlag&&active)setEnabled(false);
      lastFlag=flag;
    }catch(e){fail('poll',e);}
  }
  var originalSet=api.setEnabled;
  api.setEnabled=function(on,options){
    if(!on&&W.__zombiesMode===true){suppressFlag=true;lastFlag=true;}
    return originalSet(on,options);
  };
  // Idle polling only reads flags; it does not touch rendering or the scene.
  W.setInterval(poll,350);
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',poll,{once:true});
  else poll();
})(window);
