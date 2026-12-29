(function (W) {
  'use strict';
  var TILES = ['asphalt_scorched','asphalt_road_markings','asphalt_lava_cracks','brick_weathered_soot','concrete_ruined_plaster','metal_rusted_shutter','wood_charred_boards'];
  var PANELS = ['shopfront_smashed_bank','shopfront_boarded_garage','neon_sign_motel_vacancy','neon_sign_arcade_open24','neon_sign_auto_garage'];
  var EMISSIVE = ['asphalt_lava_cracks','neon_sign_motel_vacancy','neon_sign_arcade_open24','neon_sign_auto_garage'];

  function register(name, mod) {
    if (W.__glxZombies && W.__glxZombies.register) W.__glxZombies.register(name, mod);
    else (W.__glxZombiesQueue = W.__glxZombiesQueue || []).push([name, mod]);
  }
  W.__glxZombiesRegister = register;

  var mod = {
    async init(ctx) {
      var T = ctx.THREE, loader = new T.TextureLoader(), owned = [], materials = {};
      ctx.addCleanup(function () {
        Object.keys(materials).forEach(function (k) { materials[k].dispose(); });
        owned.forEach(function (t) { t.dispose(); });
        materials = {}; owned = [];
      });
      var jobs = [];
      function load(id, channel, tile) {
        var url = 'assets/zombies/textures/' + id + '_' + channel + '.webp?v=1.2.398';
        return new Promise(function (resolve, reject) {
          loader.load(url, function (t) {
            if (ctx.signal.aborted) { t.dispose(); resolve(null); return; }
            t.wrapS = t.wrapT = tile ? T.RepeatWrapping : T.ClampToEdgeWrapping;
            t.anisotropy = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy());
            if (channel === 'albedo' || channel === 'emissive') {
              if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
              else t.encoding = T.sRGBEncoding;
            }
            t.name = id + '_' + channel;
            owned.push(t); resolve(t);
          }, undefined, function () { reject(new Error('Could not load ' + url)); });
        });
      }
      TILES.concat(PANELS).forEach(function (id) {
        var tile = TILES.indexOf(id) >= 0;
        var channels = ['albedo','normal','roughness'];
        if (EMISSIVE.indexOf(id) >= 0) channels.push('emissive');
        jobs.push(Promise.all(channels.map(function (ch) { return load(id, ch, tile); })).then(function (ts) {
          if (ctx.signal.aborted) return;
          var neon = id.indexOf('neon_') === 0;
          var m = new T.MeshStandardMaterial({
            map: ts[0], normalMap: ts[1], roughnessMap: ts[2],
            roughness: neon ? .55 : id === 'metal_rusted_shutter' ? .72 : .94,
            metalness: id === 'metal_rusted_shutter' ? .25 : 0,
            normalScale: new T.Vector2(.85,.85),
            vertexColors: true,
            color: new T.Color(neon ? 0xffffff : 0xffffff)
          });
          m.name = id;
          if (ts[3]) {
            m.emissive = new T.Color(0xffffff);
            m.emissiveMap = ts[3];
            m.emissiveIntensity = neon ? 2.4 : 2.0;
          }
          materials[id] = m;
        }));
      });
      await Promise.all(jobs);
      if (ctx.signal.aborted) return;
      ctx.textures = {materials:materials, maps:owned, get:function(id){return materials[id];}};
      // Lift the very dark photographic surfaces slightly while retaining their detail.
      var lift = {'asphalt_scorched':1.65,'asphalt_road_markings':1.6,'asphalt_lava_cracks':1.35,
        'brick_weathered_soot':1.8,'concrete_ruined_plaster':1.65,'metal_rusted_shutter':1.7,
        'wood_charred_boards':1.8,'shopfront_smashed_bank':1.45,'shopfront_boarded_garage':1.45};
      Object.keys(lift).forEach(function(id){materials[id].color.setScalar(lift[id]);});
    },
    dispose(ctx) { ctx.textures = null; }
  };
  register('streetview', mod);
})(window);
