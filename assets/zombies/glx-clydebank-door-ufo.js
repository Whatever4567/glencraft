(function (W) {
  'use strict';
  // Clyde Shopping Centre west exit, open forecourt and cloaked UFO.
  // Owned by the Zombies map lifecycle: no timers, lights or normal-world objects.
  var ID = 'clydebank_west_entrance';

  function disabled() {
    var s = (W.location && W.location.search) || '';
    return !!W.__noClydebankDoorUfo || /[?&]noClydebankDoorUfo=1(?:&|$)/.test(s);
  }

  function builder(T) {
    var pos = [], nor = [], uv = [], col = [], kind = [];
    var m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    var p = new T.Vector3(), one = new T.Vector3(1, 1, 1), c = new T.Color();
    var nm = new T.Matrix3(), v = new T.Vector3(), n = new T.Vector3();

    function add(geo, x, y, z, o) {
      o = o || {};
      e.set(o.rx || 0, o.ry || 0, o.rz || 0);
      q.setFromEuler(e);
      m.compose(p.set(x, y, z), q, one);
      nm.getNormalMatrix(m);
      var g = geo.index ? geo.toNonIndexed() : geo;
      if (!g.attributes.normal) g.computeVertexNormals();
      var P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      c.set(o.color == null ? 0xffffff : o.color);
      for (var i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m);
        n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        pos.push(v.x, v.y, v.z);
        nor.push(n.x, n.y, n.z);
        var u = U ? U.getX(i) : 0, t = U ? U.getY(i) : 0;
        if (o.region) {
          var r = o.region;
          uv.push((r[0] + 2 + u * (r[2] - 4)) / 1024,
                  1 - (r[1] + 2 + (1 - t) * (r[3] - 4)) / 1024);
        } else uv.push(u, t);
        col.push(c.r, c.g, c.b);
        kind.push(o.kind || 0);
      }
      if (g !== geo) g.dispose();
      geo.dispose();
    }
    function box(x0, x1, y0, y1, z0, z1, o) {
      add(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0),
        (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, o);
    }
    function finish(kindName) {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3));
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
      if (kindName) g.setAttribute(kindName, new T.BufferAttribute(new Float32Array(kind), 1));
      g.computeBoundingBox();
      g.computeBoundingSphere();
      return g;
    }
    return {add: add, box: box, finish: finish};
  }

  function build(api) {
    var ctx = api.ctx, T = ctx.THREE, root = api.root, A = api.anchors;
    var d = A.doors.find(function (item) { return item.id === ID; });
    if (!d || disabled()) return null;

    var west = -76, east = -52, north = -13, south = 13, Y = 5;
    var half = 2.1, height = 3.05;

    // Collision and floor data are registered before the map builds its spatial index.
    api.floor(west, east, north, south, Y);
    var gateCollider = api.solid(-52.4, -half, -51.72, half, Y, Y + height, {door: ID});
    api.solid(west - .4, north - .4, west, south + .4, Y - .5, Y + 2.6);
    api.solid(west, north - .4, -52.4, north, Y - .5, Y + 2.6);
    api.solid(west, south, -52.4, south + .4, Y - .5, Y + 2.6);
    api.solid(-52.75, north, -52.4, -5.8, Y - .5, Y + 2.6);
    api.solid(-52.75, 5.8, -52.4, south, Y - .5, Y + 2.6);

    // ---------- reinforced timber gate: one merged mesh ----------
    var cv = document.createElement('canvas');
    cv.width = cv.height = 1024;
    var g = cv.getContext('2d');
    var seed = 719;
    function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var WOOD = [0, 0, 1024, 512], IRON = [0, 512, 512, 256],
        CHALK = [0, 768, 1024, 256], STRIPE = [512, 512, 512, 256];

    g.fillStyle = '#796149';
    g.fillRect(0, 0, 1024, 512);
    for (var i = 0; i < 1500; i++) {
      var gx = rand() * 1024, gy = rand() * 512;
      g.strokeStyle = rand() > .48 ? 'rgba(35,29,24,.20)' : 'rgba(190,169,137,.16)';
      g.lineWidth = .6 + rand() * 2.5;
      g.beginPath();
      g.moveTo(gx, gy);
      g.lineTo(gx + (rand() - .5) * 7, gy + 20 + rand() * 180);
      g.stroke();
    }
    for (i = 0; i < 12; i++) {
      g.fillStyle = 'rgba(25,21,18,.72)';
      g.fillRect(i * 1024 / 12, 0, 4, 512);
      g.fillStyle = rand() > .5 ? 'rgba(255,235,200,.06)' : 'rgba(0,0,0,.10)';
      g.fillRect(i * 1024 / 12 + 4, 0, 1024 / 12 - 4, 512);
    }
    g.fillStyle = '#454746';
    g.fillRect(0, 512, 512, 256);
    for (i = 0; i < 650; i++) {
      g.fillStyle = rand() > .55 ? 'rgba(126,72,43,.35)' : 'rgba(15,17,18,.22)';
      g.fillRect(rand() * 500, 512 + rand() * 246, 2 + rand() * 12, 2 + rand() * 8);
    }
    g.fillStyle = '#3b3530';
    g.fillRect(0, 768, 1024, 256);
    g.strokeStyle = 'rgba(220,213,190,.86)';
    g.lineWidth = 5;
    g.strokeRect(16, 784, 992, 224);
    g.fillStyle = 'rgba(229,222,200,.94)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 76px monospace';
    g.fillText('CLYDEBANK EXIT', 512, 842, 920);
    g.font = 'bold 48px monospace';
    g.fillText('!  QUARANTINE  -  KEEP OUT  !', 512, 936, 910);
    for (i = 0; i < 900; i++) {
      g.fillStyle = 'rgba(59,53,48,.55)';
      g.fillRect(rand() * 1024, 768 + rand() * 256, 1 + rand() * 5, 1 + rand() * 3);
    }
    g.fillStyle = '#393a36';
    g.fillRect(512, 512, 512, 256);
    g.save();
    g.beginPath(); g.rect(512, 512, 512, 256); g.clip();
    g.fillStyle = '#b39b55';
    for (i = 256; i < 1200; i += 128) {
      g.beginPath();
      g.moveTo(i, 512); g.lineTo(i + 64, 512);
      g.lineTo(i - 192, 768); g.lineTo(i - 256, 768);
      g.closePath(); g.fill();
    }
    g.restore();

    var tex = new T.CanvasTexture(cv);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    else if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    api.textures.push(tex);

    var gate = new T.Group();
    gate.name = 'clydebank-entrance-barrier';
    root.add(gate);
    var db = builder(T);
    var dx = -51.88;
    db.add(new T.BoxGeometry(.16, height, half * 2), dx, Y + height / 2, 0,
      {region: WOOD});
    [Y + .28, Y + 1.52, Y + 2.78].forEach(function (yy) {
      db.add(new T.BoxGeometry(.28, .13, half * 2), dx, yy, 0, {region: IRON});
      [-1.85, -1.2, -.6, 0, .6, 1.2, 1.85].forEach(function (zz) {
        [-1, 1].forEach(function (side) {
          db.add(new T.BoxGeometry(.035, .055, .055), dx + side * .15, yy, zz,
            {region: IRON, color: 0xd0c8b8});
        });
      });
    });
    // Diagonal reinforcing braces on both faces.
    [-1, 1].forEach(function (side) {
      [-1, 1].forEach(function (halfSide) {
        var len = Math.hypot(1.85, 2.35);
        db.add(new T.BoxGeometry(.09, len, .10), dx + side * .13, Y + 1.5, halfSide * .98,
          {region: IRON, rx: halfSide * Math.atan2(1.85, 2.35), color: 0xb8b6ae});
      });
      db.add(new T.PlaneGeometry(3.1, .775), dx + side * .205, Y + 1.72, 0,
        {region: CHALK, ry: side * Math.PI / 2});
      db.add(new T.PlaneGeometry(3.8, .19), dx + side * .205, Y + .28, 0,
        {region: STRIPE, ry: side * Math.PI / 2});
    });
    db.add(new T.BoxGeometry(.30, height, .055), dx, Y + height / 2, 0, {region: IRON});

    var gateMat = new T.MeshLambertMaterial({
      map: tex, vertexColors: true, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .24
    });
    // The raised gate retracts behind the lintel instead of covering the arch glass.
    gateMat.onBeforeCompile = function (sh) {
      sh.vertexShader = 'varying float vGateY;\n' + sh.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvGateY=(modelMatrix*vec4(transformed,1.0)).y;');
      sh.fragmentShader = 'varying float vGateY;\n' + sh.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif(vGateY>8.051)discard;');
    };
    gateMat.customProgramCacheKey = function () { return 'clydebank-retracting-gate-v1'; };
    var gateMesh = new T.Mesh(db.finish(), gateMat);
    gateMesh.name = 'clydebank-entrance-barrier-mesh';
    gate.add(gateMesh);
    api.geometries.push(gateMesh.geometry);
    api.materials.push(gateMat);

    api.doors[ID] = {data: d, open: false, amount: 0, group: gate, collider: gateCollider};

    // ---------- grounded open-air forecourt: one merged mesh ----------
    var eb = builder(T);
    function E(x0, x1, y0, y1, z0, z1, color, k) {
      eb.box(x0, x1, y0, y1, z0, z1, {color: color, kind: k == null ? 0 : k});
    }
    // 1 paving, 2 masonry, 3 road, 0 plain.
    E(west - .4, east, -5, Y - .02, north - .4, south + .4, 0x77716a, 2);
    E(west, east, Y - .03, Y + .002, north, south, 0x99958b, 1);
    // Surrounding street level matches the upper entrance terrace.
    E(-125, -52.4, -5, Y - .16, -55, 55, 0x565b5d, 3);
    E(-125, -83, Y - .18, Y, -55, 55, 0x77766e, 1);

    // Paved border and central crossing guide.
    for (var z = north + 1; z < south; z += 2) {
      E(west + .25, west + .48, Y + .003, Y + .009, z, z + 1.0, 0xb6ad91, 0);
    }
    E(-52.4, -51.98, Y - .02, Y + .002, -half, half, 0x777d7d, 0);

    // Stone parapets with iron rails.
    E(west - .4, west, Y, Y + .8, north - .4, south + .4, 0x82796c, 2);
    E(west, -52.4, Y, Y + .8, north - .4, north, 0x82796c, 2);
    E(west, -52.4, Y, Y + .8, south, south + .4, 0x82796c, 2);
    E(-52.75, -52.4, Y, Y + .8, north, -5.8, 0x82796c, 2);
    E(-52.75, -52.4, Y, Y + .8, 5.8, south, 0x82796c, 2);
    E(west - .22, west - .14, Y + 1.18, Y + 1.25, north - .2, south + .2, 0x303638, 0);
    E(west, -52.4, Y + 1.18, Y + 1.25, north - .24, north - .16, 0x303638, 0);
    E(west, -52.4, Y + 1.18, Y + 1.25, south + .16, south + .24, 0x303638, 0);
    for (var x = west; x <= -54; x += 3) {
      E(x, x + .08, Y + .8, Y + 1.25, north - .24, north - .16, 0x303638, 0);
      E(x, x + .08, Y + .8, Y + 1.25, south + .16, south + .24, 0x303638, 0);
    }
    for (z = north; z <= south; z += 3) {
      E(west - .22, west - .14, Y + .8, Y + 1.25, z, z + .08, 0x303638, 0);
    }

    // Exterior sandstone facing around the existing entrance, leaving the doorway clear.
    E(-52.46, -52.4, Y, Y + 9.2, -5.8, -half, 0x89695a, 2);
    E(-52.46, -52.4, Y, Y + 9.2, half, 5.8, 0x89695a, 2);
    E(-52.46, -52.4, Y + height + .3, Y + 9.2, -half, half, 0x89695a, 2);
    // Side extensions give the entrance a continuous exterior facade.
    E(-52.46, -52.4, -5, Y + 6.5, -13.4, -5.8, 0x806454, 2);
    E(-52.46, -52.4, -5, Y + 6.5, 5.8, 13.4, 0x806454, 2);
    [-1, 1].forEach(function (s) {
      var z0 = s < 0 ? -half - .16 : half;
      var z1 = s < 0 ? -half : half + .16;
      E(-52.52, -51.68, Y, Y + height + .16, z0, z1, 0x343a3b, 0);
    });
    E(-52.52, -51.68, Y + height, Y + height + .16, -half - .16, half + .16, 0x343a3b, 0);

    // Road markings beyond the western parapet, and a pedestrian crossing.
    for (z = -48; z < 48; z += 5) {
      E(-79.65, -79.5, Y - .155, Y - .145, z, z + 2.5, 0xb8b29d, 0);
    }
    for (x = -82.6; x < -76.7; x += 1.1) {
      E(x, x + .55, Y - .155, Y - .14, -2.6, 2.6, 0xb0aa98, 0);
    }

    // Scottish sandstone tenements remain outside the walkable plaza.
    function tenement(x0, x1, z0, z1, h, color, facing) {
      E(x0, x1, -3, Y + h, z0, z1, color, 2);
      E(x0 - .25, x1 + .25, Y + h, Y + h + .3, z0 - .25, z1 + .25, 0x565552, 0);
      E(x0 + .3, x1 - .3, Y + h + .3, Y + h + 1.2, z0 + .3, z1 - .3, 0x3c4146, 0);
      var alongZ = facing === 'east';
      var a0 = alongZ ? z0 : x0, a1 = alongZ ? z1 : x1;
      for (var row = 0; row < Math.floor(h / 2.6); row++) {
        var yy = Y + .8 + row * 2.6, idx = 0;
        for (var a = a0 + 1; a + 1.2 < a1; a += 2.5, idx++) {
          var lit = ((row * 7 + idx * 3 + Math.abs(Math.round(x0))) % 5) === 0;
          var wc = lit ? 0xc7a66c : 0x252d35;
          if (facing === 'east') {
            E(x1, x1 + .04, yy, yy + 1.45, a, a + 1.2, wc, lit ? 4 : 0);
          } else if (facing === 'south') {
            E(a, a + 1.2, yy, yy + 1.45, z1, z1 + .04, wc, lit ? 4 : 0);
          } else {
            E(a, a + 1.2, yy, yy + 1.45, z0 - .04, z0, wc, lit ? 4 : 0);
          }
        }
      }
    }
    // Left / south side: taller Clydebank tenements.
    tenement(-73, -61, 16, 24, 8.2, 0x815b4c, 'north');
    tenement(-60, -52.6, 16.5, 24, 6.0, 0x92775e, 'north');
    // Ahead: low buildings on the right preserve the sky sightline.
    tenement(-103, -91, 8, 25, 7.8, 0x896b57, 'east');
    tenement(-110, -98, -7, 6, 3.1, 0x75685b, 'east');
    tenement(-116, -103, -35, -12, 2.4, 0x756557, 'east');
    tenement(-72, -54, -28, -20, 3.0, 0x806956, 'south');

    // Perimeter planters and lamp posts stay against the parapets.
    [[-60, -11.8], [-70, -11.8], [-60, 11.8], [-70, 11.8]].forEach(function (pt, j) {
      var px = pt[0], pz = pt[1];
      E(px - 1.5, px + 1.5, Y, Y + .55, pz - .65, pz + .65, 0x6f6b61, 2);
      E(px - 1.32, px + 1.32, Y + .55, Y + .58, pz - .48, pz + .48, 0x3e4033, 0);
      api.solid(px - 1.5, pz - .65, px + 1.5, pz + .65, Y, Y + .55);
      eb.add(new T.CylinderGeometry(.065, .09, 3.5, 8), px + 1.8, Y + 1.75, pz,
        {color: 0x303638, kind: 0});
      E(px + 1.6, px + 2.0, Y + 3.35, Y + 3.8, pz - .2, pz + .2, j === 2 ? 0x444444 : 0xe1c58c, j === 2 ? 0 : 4);
      E(px + 1.52, px + 2.08, Y + 3.8, Y + 3.92, pz - .28, pz + .28, 0x303638, 0);
      api.solid(px + 1.7, pz - .1, px + 1.9, pz + .1, Y, Y + 3.5);
    });

    var extMat = new T.MeshLambertMaterial({vertexColors: true});
    extMat.onBeforeCompile = function (sh) {
      sh.vertexShader = 'attribute float aSurface;\nvarying float vSurface;\nvarying vec3 vExt;\nvarying vec3 vExtN;\n' +
        sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nvSurface=aSurface;vExt=position;vExtN=normal;');
      sh.fragmentShader = [
        'varying float vSurface;varying vec3 vExt;varying vec3 vExtN;',
        'float extHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
        ''
      ].join('\n') + sh.fragmentShader;
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'vec2 ep=abs(vExtN.y)>.5?vExt.xz:(abs(vExtN.x)>.5?vExt.zy:vExt.xy);',
        'if(vSurface>.5&&vSurface<2.5){',
        '  vec2 gridSize=vSurface<1.5?vec2(1.5,1.5):vec2(1.2,.45);',
        '  vec2 q=ep/gridSize;',
        '  if(vSurface>1.5)q.x+=mod(floor(q.y),2.0)*.5;',
        '  vec2 cell=floor(q);vec2 f=fract(q);',
        '  float seam=min(min(f.x,1.0-f.x)*gridSize.x,min(f.y,1.0-f.y)*gridSize.y);',
        '  float shade=.86+.22*extHash(cell);',
        '  shade*=mix(.64,1.0,smoothstep(.012,.035,seam));',
        '  diffuseColor.rgb*=shade;',
        '}else if(vSurface>2.5&&vSurface<3.5){',
        '  diffuseColor.rgb*=.88+.18*extHash(floor(ep*5.0));',
        '}'
      ].join('\n'));
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(vSurface>3.5?1.1:.32);');
    };
    extMat.customProgramCacheKey = function () { return 'clydebank-forecourt-v1'; };
    var exterior = new T.Mesh(eb.finish('aSurface'), extMat);
    exterior.name = 'clydebank-west-forecourt';
    exterior.matrixAutoUpdate = false;
    exterior.updateMatrix();
    root.add(exterior);
    api.geometries.push(exterior.geometry);
    api.materials.push(extMat);

    // ---------- cloaked UFO ----------
    var forward = [-1, 0, 0], right = [0, 0, -1];
    var anchor = [-55, Y + 1.62, 0];
    var along = 39, lateral = 13;
    var home = [anchor[0] + forward[0] * along + right[0] * lateral,
                20,
                anchor[2] + forward[2] * along + right[2] * lateral];
    var ub = builder(T);
    var profile = [
      [0, -.78], [.85, -.78], [1.1, -.68], [1.3, -.52],
      [1.55, -.70], [1.85, -.91], [2.15, -.88], [2.4, -.62],
      [3.25, -.40], [4.25, -.18], [4.8, -.04], [4.9, .04],
      [4.65, .16], [3.8, .34], [2.85, .56], [1.95, .69],
      [1.78, .76], [1.72, .98], [1.48, 1.31], [1.05, 1.57],
      [.52, 1.72], [0, 1.76]
    ].map(function (pt) { return new T.Vector2(pt[0], pt[1]); });
    ub.add(new T.LatheGeometry(profile, 40), 0, 0, 0, {kind: 0});
    var ring = new T.TorusGeometry(2.05, .09, 6, 40);
    ring.rotateX(Math.PI / 2);
    ub.add(ring, 0, -.94, 0, {kind: 1});
    for (i = 0; i < 12; i++) {
      var ang = i * Math.PI * 2 / 12;
      ebNode(Math.cos(ang) * 2.85, -.51, Math.sin(ang) * 2.85);
    }
    function ebNode(nx, ny, nz) {
      var ng = new T.SphereGeometry(.18, 8, 5);
      // Flatten the node vertices before merging.
      ng.scale(1, .45, 1);
      ub.add(ng, nx, ny, nz, {kind: 2});
    }

    var uniforms = {uTime: {value: 0}};
    var ufoMat = new T.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: [
        'attribute float aPart;',
        'uniform float uTime;',
        'varying vec3 vLocal;varying vec3 vNormalView;varying vec3 vView;varying float vPart;',
        'void main(){',
        ' vLocal=position;vPart=aPart;',
        ' vec3 p=position;',
        ' p+=normal*.035*sin(position.x*1.6+position.z*1.3+uTime*.9);',
        ' vec4 mv=modelViewMatrix*vec4(p,1.0);',
        ' vNormalView=normalMatrix*normal;vView=-mv.xyz;',
        ' gl_Position=projectionMatrix*mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        '// GLX_ZOMBIES_FX',
        'uniform float uTime;',
        'varying vec3 vLocal;varying vec3 vNormalView;varying vec3 vView;varying float vPart;',
        'void main(){',
        ' vec3 n=normalize(vNormalView);vec3 v=normalize(vView);',
        ' float rim=pow(1.0-abs(dot(n,v)),2.0);',
        ' float r=length(vLocal.xz);',
        ' float phase=sin(r*2.3-uTime*.85+1.5*sin(vLocal.x*.8+vLocal.z*.65+uTime*.37));',
        ' float shift=.5+.5*sin(vLocal.x*.65-vLocal.z*.55+uTime*.42+phase*1.3);',
        ' vec3 cyan=vec3(.30,.88,.96);',
        ' vec3 violet=vec3(.65,.43,1.0);',
        ' vec3 silver=vec3(.76,.83,.91);',
        ' vec3 tint=mix(cyan,violet,shift);',
        ' tint=mix(tint,silver,.25+.35*(.5+.5*phase));',
        ' float bands=smoothstep(.35,1.0,phase);',
        ' float cloak=.5+.5*sin(uTime*.31+vLocal.y*2.0);',
        ' float alpha=.07+.105*rim+.045*bands+.015*cloak;',
        ' if(vPart>.5){',
        '   float pulse=.5+.5*sin(uTime*1.25+vLocal.x*1.4+vLocal.z);',
        '   alpha=.10+(vPart>1.5?.10:.045)*pulse;',
        '   tint=mix(cyan,silver,.25+.3*pulse);',
        ' }',
        ' gl_FragColor=vec4(tint,clamp(alpha,.07,.24));',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      side: T.FrontSide
    });
    var ufo = new T.Mesh(ub.finish('aPart'), ufoMat);
    ufo.name = 'clydebank-cloaked-ufo';
    ufo.position.set(home[0], home[1], home[2]);
    ufo.castShadow = false;
    ufo.receiveShadow = false;
    // Draw after the transparent Zombies sky; depth testing still respects the building.
    ufo.renderOrder = 20;
    root.add(ufo);
    api.geometries.push(ufo.geometry);
    api.materials.push(ufoMat);

    var clock = 0;
    var state = {
      id: ID, door: api.doors[ID], exterior: exterior, ufo: ufo,
      forward: forward, right: right, anchor: anchor, home: home,
      bounds: {minX: west, maxX: east, minZ: north, maxZ: south, y: Y}
    };
    state.update = function (dt) {
      var pp = ctx.player.position;
      var near = root.parent !== null && pp.x < -29 && pp.z < 24 && pp.x > -125 && pp.z > -55;
      if (!near) {
        if (ufo.visible) ufo.visible = false;
      } else {
        if (!ufo.visible) ufo.visible = true;
        clock += dt || 0;
        uniforms.uTime.value = clock;
        ufo.position.set(home[0] + Math.sin(clock * .21) * .22,
                         home[1] + Math.sin(clock * .48) * .32,
                         home[2] + Math.cos(clock * .17) * .18);
        ufo.rotation.set(Math.sin(clock * .35) * .045, clock * .045,
                         .07 + Math.sin(clock * .29) * .035);
      }
    };
    return state;
  }

  W.__glxClydebankDoorUfo = {id: ID, disabled: disabled, build: build};
})(window);
