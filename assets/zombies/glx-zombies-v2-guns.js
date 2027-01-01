(function (W) {
'use strict';
var N = W.__glxZombiesV2Parts = W.__glxZombiesV2Parts || {};

var GUN_DIR='assets/zombies/models/guns/';
var GUN_VERSION='?v=1.2.421';
var GLB_CACHE={},TEX_CACHE={};

function createGunSystem(S) {
  var c=S.c, T=c.THREE, DATA=N.DATA, base=c.guns;
  var defs={}, byKey={}, order=[];
  DATA.GUNS.forEach(function(g){defs[g.id]=g;byKey[g.key]=g.id;if(g.legacy)byKey[g.legacy]=g.id;order.push(g.id);});
  byKey.musket=213;

  var owned={geo:[],mat:[]};
  var unit=new T.BoxGeometry(1,1,1);owned.geo.push(unit);
  var slots=[];
  var stats={rpm:1,damage:1,head:1,spread:1,ads:1};
  var burstLeft=0, burstTimer=0, queued=0;
  var pool=[], live=[];
  var tmpO=new T.Vector3(), tmpD=new T.Vector3(), right=new T.Vector3(), up=new T.Vector3(), ray=new T.Vector3();
  var UP=new T.Vector3(0,1,0);

  function resolve(id){
    if(id==null)return c.gunId;
    if(defs[id])return +id;
    var k=String(id).toLowerCase();
    if(byKey[k])return byKey[k];
    return null;
  }

  // ---------- stats ----------
  // Pack-a-Punch tier: papTier 1..5; a legacy packed flag without a tier counts as Tier I.
  var PAP_ROMAN=['','I','II','III','IV','V'];
  function papTier(w){
    if(!w)return 0;
    var t=w.papTier|0;
    if(t>0)return Math.min(DATA.RULES.papMaxTier||5,t);
    return w.packed?1:0;
  }
  function scaleProjectile(pr,dmg){
    var q=Object.assign({},pr);
    if(q.splash)q.splash=Object.assign({},q.splash,{damage:q.splash.damage*dmg});
    if(q.burn)q.burn=Object.assign({},q.burn,{dps:q.burn.dps*dmg});
    return q;
  }
  function profile(w){
    var g=defs[w.id],tier=papTier(w);
    if(!tier)return g;
    var p=Object.assign({},g,g.pap);
    if(tier>1){
      var T=DATA.RULES.papTiers[tier-1];
      p.damage=g.pap.damage*T.damage;p.minDamage=g.pap.minDamage*T.damage;
      p.mag=Math.round(g.pap.mag*T.ammo);p.reserve=Math.round(g.pap.reserve*T.ammo);
      p.rpm=g.pap.rpm*T.rpm;p.reload=g.pap.reload*T.reload;
      p.name=g.pap.name+' '+PAP_ROMAN[tier];
      if(p.blast)p.blast=Object.assign({},p.blast,{damage:p.blast.damage*T.damage});
      if(p.projectile)p.projectile=scaleProjectile(p.projectile,T.damage);
    }
    p.papTier=tier;
    return p;
  }
  function applyStats(w){
    var p=profile(w);
    w.def=p;
    w.name=p.name;w.mode=p.mode;
    w.capacity=p.mag;w.reserveMax=p.reserve;
    w.damage=p.damage*stats.damage;w.minDamage=p.minDamage*stats.damage;
    w.range=p.range;
    w.rate=60/(p.rpm*stats.rpm);
    w.reloadDuration=p.reload;
    w.autoFire=p.mode==='auto';
  }
  function reset(w){
    w.packed=false;w.papTier=0;applyStats(w);
    w.ammo=w.capacity;w.reserve=w.reserveMax;
    w.cooldown=0;w.reloadLeft=0;w.reloadTotal=w.reloadDuration;w.autoReload=0;w.recoil=0;
    setPapLook(w,false);
  }
  function gunTex(name){
    if(TEX_CACHE[name])return TEX_CACHE[name];
    var t=new T.TextureLoader().load(GUN_DIR+name+GUN_VERSION);
    t.flipY=false;
    if(T.SRGBColorSpace)t.colorSpace=T.SRGBColorSpace;else t.encoding=T.sRGBEncoding;
    return TEX_CACHE[name]=t;
  }
  function setPapLook(w,on){
    var V=W.__glxZombiesVisuals,g=defs[w.id];
    if(g.model.legacy){if(V&&V.setPackAPunch&&V.isPackAPunch&&V.isPackAPunch(w.id)!==on)V.setPackAPunch(w.id,on);return;}
    var v=c.viewmodels[w.id];if(!v||!v.custom)return;
    (v.tint||[]).forEach(function(m){
      var b=m.userData.base;if(!b)return;
      if(g.wonder&&/energy_glow/.test(m.name)){m.map=on?null:b.map;m.emissiveMap=on?null:b.em;m.color.setHex(on?w.def.projectile.color:0xffffff);if(on)m.emissive.setHex(w.def.projectile.color);else m.emissive.copy(b.ec);m.needsUpdate=true;return;}
      if(!b.map||/glass|lens/.test(m.name))return;
      if(on&&g.model.pap){
        m.map=gunTex(g.model.pap[0]);m.emissiveMap=gunTex(g.model.pap[1]);m.emissive.setRGB(1.1,1.1,1.1);
      }else{m.map=b.map;m.emissiveMap=b.em;m.emissive.copy(b.ec);}
      m.needsUpdate=true;
    });
    if(v.flames)v.flames.visible=!!on;
    v.look=(v.look||0)+1;
  }

  order.forEach(function(id){
    var g=defs[id];
    if(!c.weaponDefs[id])c.weaponDefs[id]={id:id,key:g.key,name:g.name,dmg:g.damage,range:g.range,rate:60/g.rpm,mag:g.mag,rl:g.reload,kick:g.kick,reserve:g.reserve};
    var w=c.weapons[id]||(c.weapons[id]={id:id,key:g.key});
    w.owned=false;
    reset(w);
  });

  // ---------- viewmodels ----------
  function emptyGun(g){
    var root=new T.Group(),rig=new T.Group();root.add(rig);
    var muzzle=new T.Object3D();muzzle.position.set(0,.03,-(g.model.length||.6)*.75);rig.add(muzzle);
    root.userData={v2gun:g.id,rig:rig,muzzle:muzzle};
    return {model:root,tint:[]};
  }
  function buildGun(g,scene){
    var root=new T.Group(),rig=new T.Group();root.add(rig);
    var s=scene.clone(true);
    // Modelz guns point along +X; turn them so the barrel faces -Z.
    s.rotation.y=Math.PI/2;
    var inner=new T.Group();inner.add(s);rig.add(inner);
    root.updateMatrixWorld(true);
    var bb=new T.Box3().setFromObject(inner),sz=bb.getSize(new T.Vector3());
    var len=g.model.length,k=sz.z>0?len/sz.z:1;
    inner.scale.setScalar(k);
    var ctr=bb.getCenter(new T.Vector3());
    inner.position.set(-ctr.x*k,-ctr.y*k+.02,-bb.max.z*k+len*.25);
    var tint=[],map=new Map(),flames=null;
    var fx=[];
    root.traverse(function(o){
      if(/^FlameFX/.test(o.name))fx.push(o);
      if(!o.isMesh||!o.material)return;
      o.frustumCulled=false;
      var cl=function(m){
        if(!map.has(m)){
          var n=m.clone();
          if(n.isMeshStandardMaterial){
            n.metalness=Math.min(n.metalness,.15);
            if(n.map&&!n.emissiveMap){n.emissive.setRGB(.4,.4,.4);n.emissiveMap=n.map;}
          }
          n.userData.base={map:n.map,em:n.emissiveMap,ec:n.emissive?n.emissive.clone():null};
          map.set(m,n);owned.mat.push(n);tint.push(n);
        }
        return map.get(m);
      };
      o.material=Array.isArray(o.material)?o.material.map(cl):cl(o.material);
    });
    root.updateMatrixWorld(true);
    var muzzle=new T.Object3D(),named=inner.getObjectByName('Muzzle');
    if(named)named.getWorldPosition(muzzle.position);else muzzle.position.set(0,.05,-len*.75);
    rig.add(muzzle);
    if(fx.length){
      flames=new T.Group();flames.visible=false;rig.add(flames);
      var fm=new T.SpriteMaterial({map:flameTex(),transparent:true,depthWrite:false,blending:T.AdditiveBlending});owned.mat.push(fm);
      fx.forEach(function(o,i){
        var sp=new T.Sprite(fm);o.getWorldPosition(sp.position);sp.position.y+=.03;
        sp.scale.set(.07,.1,1);sp.userData.ph=i*1.7;sp.frustumCulled=false;flames.add(sp);
      });
    }
    root.userData={v2gun:g.id,rig:rig,muzzle:muzzle,loaded:true};
    return {model:root,tint:tint,flames:flames};
  }
  var fTex=null;
  function flameTex(){
    if(fTex)return fTex;
    var cv=document.createElement('canvas');cv.width=64;cv.height=96;var x=cv.getContext('2d');
    var gr=x.createRadialGradient(32,66,2,32,60,40);
    gr.addColorStop(0,'rgba(235,248,255,1)');gr.addColorStop(.3,'rgba(90,170,255,.9)');gr.addColorStop(.7,'rgba(30,90,255,.35)');gr.addColorStop(1,'rgba(0,40,255,0)');
    x.fillStyle=gr;x.beginPath();x.moveTo(32,2);x.bezierCurveTo(44,30,62,50,56,74);x.bezierCurveTo(50,96,14,96,8,74);x.bezierCurveTo(2,50,20,30,32,2);x.fill();
    return fTex=new T.CanvasTexture(cv);
  }
  function swapIn(id,made){
    var v=c.viewmodels[id];if(!v)return;
    releaseMuzzle(v);
    v.holder.remove(v.model);
    v.model=made.model;v.tint=made.tint;v.flames=made.flames;
    v.holder.add(v.model);
    var w=c.weapons[id];setPapLook(w,w.packed);
    c.api.emit('gun:ready',{id:id,key:defs[id].key,viewmodel:v});
  }
  function releaseMuzzle(v){
    var m=v.model&&v.model.userData.muzzle;if(!m)return;
    while(m.children.length)m.remove(m.children[0]);
  }
  function ensureView(id){
    if(c.viewmodels[id])return c.viewmodels[id];
    var g=defs[id],holder=new T.Group();
    holder.name='glx-zombies-'+g.key;holder.visible=false;
    var made=emptyGun(g);
    holder.add(made.model);c.viewCamera.add(holder);
    var v=c.viewmodels[id]={holder:holder,model:made.model,custom:true,tint:made.tint};
    loadGlb(GUN_DIR+g.model.key+'.glb').then(function(scene){
      if(S.disposed||!scene)return;
      swapIn(id,buildGun(g,scene));
    });
    if(g.wonder)loadRayFx();
    return v;
  }
  function loadGlb(url){
    if(GLB_CACHE[url])return GLB_CACHE[url];
    if(!T.GLTFLoader)return Promise.resolve(null);
    var L=new T.GLTFLoader();
    if(W.MeshoptDecoder)L.setMeshoptDecoder(W.MeshoptDecoder);
    return GLB_CACHE[url]=new Promise(function(res){L.load(url+GUN_VERSION,function(x){res(x.scene);},undefined,function(){delete GLB_CACHE[url];res(null);});});
  }
  var rayFx=null;
  function loadRayFx(){
    if(rayFx)return;rayFx={};
    loadGlb(GUN_DIR+'raygun_bolt.glb').then(function(s){rayFx.bolt=s;});
    loadGlb(GUN_DIR+'raygun_bolt_pap.glb').then(function(s){rayFx.boltPap=s;});
    S.raySplash=[0,1].map(function(i){
      var t=new T.TextureLoader().load(GUN_DIR+(i?'raygun_splash_pap.png':'raygun_splash.png')+GUN_VERSION);
      var m=new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
      owned.mat.push(m);c.addCleanup(function(){t.dispose();});return m;
    });
  }

  // ---------- loadout ----------
  function capacity(){return DATA.RULES.slots+(S.mods.extraSlots||0);}
  function equip(id){
    id=resolve(id);
    if(id==null||!c.weapons[id]||!c.weapons[id].owned)return false;
    if(id===c.gunId&&c.weapons[id].owned&&c.viewmodels[id]&&(c.viewmodels[id].holder.visible||c.viewMode))return true;
    var old=c.weapons[c.gunId];
    if(old){old.reloadLeft=0;old.autoReload=0;}
    burstLeft=0;burstTimer=0;queued=0;
    c.gunId=id;ensureView(id);
    for(var k in c.viewmodels)c.viewmodels[k].holder.visible=(+k===id)&&!c.viewMode;
    S.refreshSpeed();
    c.api.emit('gun:equip',{id:id,weapon:api.snapshot(id)});
    emitChanged();
    return true;
  }
  function equipSlot(i){return slots[i]!=null?equip(slots[i]):false;}
  function removeFrom(i){
    var w=c.weapons[slots[i]];w.owned=false;reset(w);slots.splice(i,1);
  }
  // Gives a weapon. When every slot is full the held weapon is replaced.
  function give(id){
    id=resolve(id);if(id==null)return false;
    var w=c.weapons[id];
    if(w.owned){refillOne(w);equip(id);return true;}
    reset(w);w.owned=true;ensureView(id);
    if(slots.length<capacity())slots.push(id);
    else{
      var i=Math.max(0,slots.indexOf(c.gunId));
      var prev=c.weapons[slots[i]];prev.owned=false;reset(prev);
      slots[i]=id;
    }
    equip(id);
    return true;
  }
  function trim(){
    while(slots.length>capacity()){
      var i=slots.length-1;removeFrom(i);
    }
    if(slots.indexOf(c.gunId)<0&&slots.length)equip(slots[0]);
    emitChanged();
  }
  function emitChanged(){S.hudDirty=true;}

  // ---------- firing ----------
  function playing(){return c.api.state==='playing'&&!S.G.over;}
  function sound(id,kind){
    var g=defs[id],w=c.weapons[id],A=W.__glxZombiesAudio;
    // Per-gun override: gun_<key>_fire / gun_<key>_reload through the v2 sound hooks.
    if(kind!=='dry'&&S.sfx&&S.sfx('gun_'+g.key+'_'+kind,{id:id,key:g.key,packed:w.packed,duration:kind==='reload'?w.reloadTotal:0}))return;
    if(A&&kind==='fire'&&A.playGunFire){A.playGunFire(g.profile,{pap:w.packed});return;}
    if(A&&kind==='reload'&&A.playGunReload){A.playGunReload(g.profile,{duration:w.reloadTotal});return;}
    var Au=c.audio;if(!Au)return;
    if(kind==='dry'){Au.play('assets/guns/gun_dry.mp3?g1129',{volume:.9});return;}
    if(Au.cue('gun.'+kind,{id:g.profile,key:g.profile===212?'pistol':'rifle'}))return;
    if(kind==='fire')Au.play('assets/guns/gun_'+(g.profile===212?'pistol':'rifle')+'_shot.mp3?g1129',{volume:.85});
  }
  function reload(id){
    if(!playing())return false;
    id=resolve(id);var w=c.weapons[id];
    if(!w||id!==c.gunId||w.reloadLeft>0||w.ammo>=w.capacity||w.reserve<=0)return false;
    burstLeft=0;queued=0;
    w.reloadTotal=w.reloadDuration*(c.player.reloadMultiplier||1);
    w.reloadLeft=w.reloadTotal;w.autoReload=0;
    sound(id,'reload');
    c.api.emit('gun:reload',{id:id,weapon:api.snapshot(id)});
    return true;
  }
  function damageAt(w,dist){
    var f=w.def.falloff;
    if(dist<=f[0])return w.damage;
    if(dist>=f[1])return w.minDamage;
    return w.damage+(w.minDamage-w.damage)*(dist-f[0])/(f[1]-f[0]);
  }
  function headMul(w){return w.def.head*stats.head;}

  function fire(){
    if(!playing())return null;
    var w=c.weapons[c.gunId];
    if(w.reloadLeft>0||burstLeft>0)return null;
    if(w.cooldown>0){
      if(w.mode!=='auto'&&w.cooldown<.15)queued=.2;
      return null;
    }
    queued=0;
    if(w.ammo<=0)return dry(w);
    var r=shoot(w);
    if(w.def.mode==='burst'){
      burstLeft=Math.min(w.def.burst,w.ammo+1)-1;
      burstTimer=w.rate;
      w.cooldown=w.rate*w.def.burst+w.def.burstDelay/stats.rpm;
    }
    return r;
  }
  function dry(w){
    if(!reload(w.id)){sound(w.id,'dry');c.api.emit('gun:dry',{id:w.id});}
    w.cooldown=.25;return null;
  }

  function spreadDir(out,d,amount){
    if(amount<=0)return out.copy(d);
    var a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*amount;
    return out.copy(d).addScaledVector(right,Math.cos(a)*r).addScaledVector(up,Math.sin(a)*r).normalize();
  }

  // Finds every zombie along the ray up to a limit, nearest first, without allocating per sphere.
  function hits(o,d,range,max){
    var list=[],Z=S.G.zombies;
    var wall=c.map.rayDistance(o,d,range);
    for(var i=0;i<Z.length;i++){
      var e=Z[i];if(e.dead||e.v2hidden)continue;
      var p=e.root.position;
      var lx=p.x-o.x,lz=p.z-o.z;
      var along=lx*d.x+lz*d.z;
      if(along< -1.5||along>wall+1.5)continue;
      var t=S.minT(o,d,p,e);
      if(t<wall&&t<range)list.push({e:e,t:t,head:S.lastHead});
    }
    if(list.length>1)list.sort(function(a,b){return a.t-b.t;});
    if(list.length>max)list.length=max;
    return {list:list,wall:wall};
  }

  function shoot(w){
    var id=w.id,p=w.def;
    w.ammo--;
    // Carry over part of the overshoot so high fire rates hold their rhythm at low frame rates.
    w.cooldown=p.mode==='auto'?w.rate+Math.max(w.cooldownCarry||0,-w.rate*.5):w.rate;
    w.cooldownCarry=0;
    w.recoil=1;
    c.camera.updateMatrixWorld(true);
    if(c.viewMode){
      // Third-person views aim along the player's own look from eye height.
      var pp=c.player,cp=Math.cos(pp.pitch);
      tmpO.set(pp.position.x,pp.position.y+pp.eye,pp.position.z);
      tmpD.set(-Math.sin(pp.yaw)*cp,Math.sin(pp.pitch),-Math.cos(pp.yaw)*cp);
    }else{
      c.camera.getWorldPosition(tmpO);
      c.camera.getWorldDirection(tmpD).normalize();
    }
    right.crossVectors(tmpD,UP);if(right.lengthSq()<1e-6)right.set(1,0,0);right.normalize();
    up.crossVectors(right,tmpD).normalize();
    var aim=c.aimBlend||0;
    var spread=(p.spread+(p.adsSpread-p.spread)*aim)*stats.spread;
    var origin=tmpO.clone(),dir=spreadDir(new T.Vector3(),tmpD,p.pellets>1?0:spread);
    if(S.mods.assist&&p.pellets===1&&!p.projectile&&aim>.5)assist(origin,dir);
    var v=c.viewmodels[id];
    var res={id:id,key:defs[id].key,origin:origin,direction:dir,hit:null,entity:null,headshot:false,damage:0,
      packed:w.packed,muzzle:v&&v.model.userData.muzzle||null,v2:true,profile:defs[id].profile};
    var hitsOut=[];
    if(p.projectile){
      launch(w,origin,dir);
      res.projectile=true;
    }else{
      var totals=new Map();
      for(var i=0;i<p.pellets;i++){
        var d=p.pellets>1?spreadDir(ray,dir,spread):dir;
        var h=hits(origin,d,w.range,p.pierce||1);
        for(var j=0;j<h.list.length;j++){
          var q=h.list[j];
          var dmg=damageAt(w,q.t)*(q.head?headMul(w):1)*(j?Math.pow(.75,j):1);
          var acc=totals.get(q.e);
          if(!acc){acc={e:q.e,t:q.t,head:q.head,dmg:0,d:d.clone()};totals.set(q.e,acc);}
          acc.dmg+=dmg;if(q.head)acc.head=true;
        }
        if(i===0&&!h.list.length&&h.wall<w.range)res.hit=mkHit(origin,d,h.wall,null,false);
        if(p.blast){
          var dist=h.list.length?h.list[0].t:h.wall;
          if(h.list.length||h.wall<w.range)S.blast(origin.clone().addScaledVector(d,Math.max(0,dist-.05)),p.blast.radius,p.blast.damage*stats.damage,0,h.list[0]&&h.list[0].e,0xc77dff);
        }
      }
      totals.forEach(function(acc){
        var hit=mkHit(origin,acc.d,acc.t,acc.e,acc.head);
        var ev=Object.assign({},res,{hit:hit,entity:acc.e,headshot:acc.head,damage:acc.dmg});
        if(!res.entity){res.hit=hit;res.entity=acc.e;res.headshot=acc.head;res.damage=acc.dmg;}
        hitsOut.push(ev);
      });
    }
    c.player.pitch=Math.min(1.5,c.player.pitch+p.kick*.35*(p.mode==='auto'?.6:1));
    sound(id,'fire');
    if(w.ammo===0&&w.reserve>0)w.autoReload=.25;
    c.api.emit('gun:fire',res);
    if(res.hit)S.tracer(origin,dir,res.hit.point,w.packed);
    for(var k=0;k<hitsOut.length;k++){S.hitWithUpgrade=w.packed;c.api.emit('gun:hit',hitsOut[k]);}
    S.hitWithUpgrade=false;
    return res;
  }
  function mkHit(o,d,t,e,head){return {object:e?e.root:undefined,entity:e,headshot:head,distance:t,point:o.clone().addScaledVector(d,t)};}
  function assist(o,d){
    var Z=S.G.zombies,best=null,bd=S.mods.assist;
    for(var i=0;i<Z.length;i++){
      var e=Z[i];if(e.dead||e.v2hidden||e.kind==='crawler'||e.kind==='dog')continue;
      var p=e.root.position,hy=p.y+(e.kind==='brute'?2.0:1.65);
      ray.set(p.x-o.x,hy-o.y,p.z-o.z);var t=ray.dot(d);if(t<1||t>40)continue;
      var off=ray.addScaledVector(d,-t).length();
  
    }
    if(best){var q=best.root.position;d.set(q.x-o.x,q.y+(best.kind==='brute'?2.0:1.65)-o.y,q.z-o.z).normalize();}
  }

  // ---------- projectiles ----------
  var boltGeo=new T.SphereGeometry(1,8,6);owned.geo.push(boltGeo);
  var shaftGeo=new T.CylinderGeometry(.25,.25,7,5);shaftGeo.rotateX(Math.PI/2);owned.geo.push(shaftGeo);
  var boltMats={};
  function boltMat(col){
    if(!boltMats[col]){var m=new T.MeshBasicMaterial({color:col});boltMats[col]=m;owned.mat.push(m);}
    return boltMats[col];
  }
  var glowMat={},glowGeo=boltGeo;
  function halo(col){
    if(!glowMat[col]){var m=new T.MeshBasicMaterial({color:col,transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending});glowMat[col]=m;owned.mat.push(m);}
    return glowMat[col];
  }
  var hideMat=new T.MeshBasicMaterial({visible:false});owned.mat.push(hideMat);
  function launch(w,o,d){
    var P=w.def.projectile;
    var b=pool.pop();
    if(!b){
      var mesh=new T.Mesh(boltGeo,boltMat(P.color));var h=new T.Mesh(glowGeo,halo(P.color));h.scale.setScalar(2.2);mesh.add(h);
      b={mesh:mesh,halo:h,vel:new T.Vector3(),pos:new T.Vector3(),dir:new T.Vector3()};
    }
    b.mesh.geometry=P.kind==='energy'?boltGeo:shaftGeo;
    b.mesh.material=boltMat(P.color);b.halo.material=halo(P.color);b.halo.visible=P.kind==='energy'||P.kind==='firebolt';
    b.halo.scale.setScalar(P.kind==='firebolt'?1.8:2.2);
    b.mesh.scale.setScalar(P.size);
    var rs=P.kind==='energy'&&rayFx&&(w.packed?rayFx.boltPap:rayFx.bolt);
    if(b.rays)b.rays.forEach(function(r){if(r)r.visible=false;});
    b.ray=null;
    if(rs){
      b.rays=b.rays||[];var ri=w.packed?1:0;
      if(!b.rays[ri]){b.rays[ri]=rs.clone(true);b.rays[ri].rotation.y=-Math.PI/2;b.mesh.add(b.rays[ri]);}
      b.ray=b.rays[ri];b.ray.visible=true;b.ray.scale.setScalar(3/P.size);
      b.mesh.material=hideMat;b.halo.visible=false;
    }
    if(P.kind==='firebolt'){
      if(!b.fire){var fmat=new T.SpriteMaterial({map:flameTex(),transparent:true,depthWrite:false,blending:T.AdditiveBlending});owned.mat.push(fmat);b.fire=new T.Sprite(fmat);b.mesh.add(b.fire);}
      b.fire.visible=true;b.fire.scale.set(5,5,1);
    }else if(b.fire)b.fire.visible=false;
    b.pos.copy(o);b.vel.copy(d).multiplyScalar(P.speed);
    b.life=P.life;b.P=P;b.packed=w.packed;b.id=w.id;
    b.dmg=w.damage;b.head=headMul(w);b.scale=stats.damage;
    b.mesh.position.copy(o);
    b.mesh.visible=false;
    // Visual starts slightly low so the bolt leaves the muzzle, while collision follows the aim ray.
    b.offset=1;
    S.group.add(b.mesh);live.push(b);
    return b;
  }
  function endBolt(i){var b=live[i];S.group.remove(b.mesh);live.splice(i,1);pool.push(b);}
  function updateBolts(dt){
    for(var i=live.length-1;i>=0;i--){
      var b=live[i];
      b.life-=dt;
      if(b.life<=0){impact(b,null,false);endBolt(i);continue;}
      b.vel.y-=(b.P.drop||0)*dt;
      var sp=b.vel.length(),len=sp*dt;
      if(len<=0)continue;
      b.dir.copy(b.vel).multiplyScalar(1/sp);
      var h=hits(b.pos,b.dir,len,1);
      if(h.list.length||h.wall<len){
        var q=h.list[0],t=q?q.t:h.wall;
        b.pos.addScaledVector(b.dir,q?t:Math.max(0,t-.08));
        impact(b,q?q.e:null,q?q.head:false);endBolt(i);continue;
      }
      b.pos.addScaledVector(b.dir,len);
      var gy=c.map.groundAt(b.pos.x,b.pos.z,b.pos.y+.1);
      if(b.pos.y<=gy){b.pos.y=gy+.05;impact(b,null,false);endBolt(i);continue;}
      b.offset=Math.max(0,b.offset-dt*5);
      b.mesh.position.copy(b.pos);b.mesh.position.y-=.15*b.offset;
      b.mesh.visible=true;b.mesh.scale.setScalar(b.P.size*(1-.75*b.offset));
      if(b.P.kind!=='energy'||b.ray)b.mesh.lookAt(tmpO.copy(b.mesh.position).add(b.dir));
    }
  }
  function impact(b,e,head){
    var at=b.pos.clone();
    if(e){
      var ev={id:b.id,key:defs[b.id].key,origin:at,direction:b.dir.clone(),hit:mkHit(at,b.dir,0,e,head),entity:e,headshot:head,
        damage:b.dmg*(head?b.head:1),packed:b.packed,v2:true,profile:defs[b.id].profile};
      S.hitWithUpgrade=b.packed;c.api.emit('gun:hit',ev);S.hitWithUpgrade=false;
    }
    var sp=b.P.splash;
    if(sp){
      S.hitWithUpgrade=b.packed;
      S.blast(at,sp.radius,sp.damage*b.scale,sp.selfDamage,e,b.P.color,false,b.P.kind==='energy'&&S.raySplash?S.raySplash[b.packed?1:0]:null);
      S.hitWithUpgrade=false;
    }
    S.onImpact(b,e,at);
    c.api.emit('v2:impact',{id:b.id,at:at,radius:sp?sp.radius:0,color:b.P.color});
  }

  function pack(id){
    id=resolve(id);var w=c.weapons[id];
    if(!w)return false;
    var tier=papTier(w);
    if(tier>=(DATA.RULES.papMaxTier||5))return false;
    w.papTier=tier+1;w.packed=true;applyStats(w);refillOne(w);
    burstLeft=0;
    if(!defs[id].model.legacy)setPapLook(w,true);
    c.api.emit('gun:pack',{id:id,papTier:w.papTier,weapon:api.snapshot(id),viewmodel:c.viewmodels[id]});
    emitChanged();
    return true;
  }
  function refillOne(w){w.ammo=w.capacity;w.reserve=w.reserveMax;w.reloadLeft=0;w.autoReload=0;}

  function tickWeapon(w,dt){
    if(w.cooldown>0){w.cooldown-=dt;if(w.cooldown<=0){w.cooldownCarry=w.cooldown;w.cooldown=0;}}
    else w.cooldownCarry=0;
    if(w.reloadLeft>0){
      w.reloadLeft-=dt;
      if(w.reloadLeft<=0){
        var take=Math.min(w.capacity-w.ammo,w.reserve);
        w.ammo+=take;w.reserve-=take;w.reloadLeft=0;
        c.api.emit('gun:reloaded',{id:w.id,weapon:api.snapshot(w.id)});
      }
    }else if(w.autoReload>0){
      w.autoReload-=dt;
      if(w.autoReload<=0){w.autoReload=0;if(w.id===c.gunId)reload(w.id);}
    }
    w.recoil*=Math.exp(-dt*(defs[w.id].profile===212?12:7));
  }
  var legacyPending=true;

  var api={
    ids:base.ids,
    get current(){return c.gunId;},
    snapshot:function(id){
      var w=c.weapons[resolve(id)]||c.weapons[c.gunId];
      return Object.assign({},w,{reloading:w.reloadLeft>0,reloadProgress:w.reloadLeft>0?1-w.reloadLeft/w.reloadTotal:0});
    },
    all:function(){return slots.map(function(id){return api.snapshot(id);});},
    viewmodel:function(id){id=resolve(id);return id==null?base.viewmodel():ensureView(id);},
    setTargets:base.setTargets,addOccluder:base.addOccluder,removeOccluder:base.removeOccluder,
    equip:equip,equipSlot:equipSlot,
    toggle:function(){
      if(slots.length<2)return false;
      return equip(slots[(slots.indexOf(c.gunId)+1)%slots.length]);
    },
    reload:reload,fire:fire,pack:pack,give:give,
    refill:function(id){
      var ids=id==null?slots:[resolve(id)];
      for(var i=0;i<ids.length;i++)if(c.weapons[ids[i]])refillOne(c.weapons[ids[i]]);
      c.api.emit('gun:refill',{weapons:api.all()});
    },
    update:function(dt,animate){
      // Keep the host gun model loader running for 212/213.
      if(legacyPending){
        var C=W.__c322;
        if(!C){legacyPending=false;}
        else{
          base.update(0,false);
          legacyPending=!(c.viewmodels[212].model.userData.c322&&c.viewmodels[213].model.userData.c322);
        }
      }
      for(var i=0;i<slots.length;i++){
        var w=c.weapons[slots[i]];tickWeapon(w,dt);
        if(animate)api.animate(w.id);
      }
      var cur=c.weapons[c.gunId];
      if(burstLeft>0&&playing()){
        burstTimer-=dt;
        if(burstTimer<=0){
          if(cur.ammo<=0)burstLeft=0;
          else{
            var cd=cur.cooldown;shoot(cur);cur.cooldown=cd;
            burstLeft--;burstTimer+=cur.rate;
          }
        }
      }
      if(queued>0){queued-=dt;if(cur.cooldown<=0){queued=0;fire();}}
      // Extra ADS speed stacks onto the shell's own blend.
      if(stats.ads!==1&&dt>0){
        var target=c.input.aim?1:0,ab=c.aimBlend||0;
        if(ab!==target)c.aimBlend=ab+(target-ab)*(1-Math.exp(-18*(stats.ads-1)*dt));
      }
    },
    animate:function(id){
      var w=c.weapons[id],v=c.viewmodels[id];if(!w||!v)return;
      if(defs[id].model.legacy){base.animate(id);return;}
      var u=v.model.userData;if(!u.rig)return;
      var f=w.reloadLeft>0?1-w.reloadLeft/w.reloadTotal:0;
      var dip=w.reloadLeft>0?Math.sin(Math.min(1,f*1.15)*Math.PI):0;
      u.rig.position.set(0,-.12*dip,w.recoil*.06);
      u.rig.rotation.set(w.recoil*.3-.54*dip,0,.5*dip);
    },
    // v2 extensions
    def:function(id){return defs[resolve(id)];},
    resolve:resolve,
    slots:function(){return slots.slice();},
    capacity:capacity,
    trim:trim,
    damageAt:function(id,d){return damageAt(c.weapons[resolve(id)],d);},
    bolts:function(){return live.length;},
    lastBolt:function(){return live[live.length-1]||null;},
    firing:function(){return burstLeft>0;}
  };

  function refreshMods(){
    var m=S.mods;
    stats.rpm=m.rpm||1;stats.damage=m.damage||1;stats.head=m.head||1;stats.spread=m.spread||1;stats.ads=m.ads||1;
    for(var i=0;i<slots.length;i++)applyStats(c.weapons[slots[i]]);
  }

  // Sight-aligned ADS holder pose [x, y, z, rotX] per weapon ID from gun_sight_lines.json.
  var ADS_POSE={
    4001:[.00472,-.08871,-.28371,.035325],
    4002:[.00837,-.12748,-.26,.056915],
    4003:[.01052,-.15954,-.28,0],
    4004:[0,-.11593,-.33295,-.012078],
    4005:[0,-.17333,-.40824,0],
    4006:[0,-.09711,-.37457,.032481],
    4007:[0,-.13785,-.41882,.027454],
    4008:[.00832,-.16281,-.40835,0],
    4009:[.00481,-.11139,-.38901,.060406],
    4010:[0,-.09982,-.39656,.017436],
    4011:[0,-.13506,-.26,.093951],
    4012:[0,-.17672,-.25,.059882],
    4013:[.00533,-.08098,-.40243,0],
    4014:[0,-.09554,-.27139,.056531],
    4099:[.04022,-.11869,-.28,.075817]
  };

  // Places custom viewmodels and applies per-gun zoom after the shell's view pass.
  function viewPass(){
    var id=c.gunId,w=c.weapons[id],v=c.viewmodels[id],a=c.aimBlend||0;
    if(v&&v.custom){
      v.holder.visible=!c.viewMode;
      if(v.flames&&v.flames.visible){var tt=c.time||0;v.flames.children.forEach(function(sp){var f=1+Math.sin(tt*19+sp.userData.ph)*.25;sp.scale.set(.07*f,.11*f,1);});}
      var small=defs[id].profile===212;
      var hx=small?.27:.30,hy=small?-.145:-.18,hz=small?-.34:-.32;
      var m=c.meleeAnim>0?Math.sin((1-c.meleeAnim/.22)*Math.PI):0;
      var asp=c.viewCamera.aspect||1;
      if(asp<2.05)hx*=asp/2.05;
      var ap=ADS_POSE[id];
      var adsX=ap?ap[0]:0,adsY=ap?ap[1]:(small?-.045:-.135),adsZ=ap?ap[2]:hz,adsRx=ap?ap[3]:0;
      v.holder.position.set(hx*(1-a)+adsX*a-.08*m,hy+(adsY-hy)*a,hz+(adsZ-hz)*a);
      v.holder.rotation.set(adsRx*a-.35*m,(small?.28:.08)*(1-a),.45*m);
    }
    var z=w.def.zoom;
    if(z&&z!==52&&a>0){
      var b=c.baseFov||75,fov=b+(Math.min(b,z)-b)*a;
      if(Math.abs(c.camera.fov-fov)>.001){c.camera.fov=fov;c.camera.updateProjectionMatrix();}
    }
  }

  // Initial loadout.
  c.gunId=DATA.GUNS[0].id;
  DATA.RULES.startingGuns.forEach(function(k){
    var id=resolve(k);if(id==null)return;c.weapons[id].owned=true;slots.push(id);ensureView(id);
  });
  c.gunId=slots[0];
  for(var k in c.viewmodels)c.viewmodels[k].holder.visible=(+k===c.gunId);
  c.guns=api;

  return {
    api:api,defs:defs,order:order,hits:hits,refreshMods:refreshMods,
    update:function(dt){if(live.length)updateBolts(dt);viewPass();},
    dispose:function(){
      for(var i=live.length-1;i>=0;i--)endBolt(i);
      order.forEach(function(id){var v=c.viewmodels[id];if(v&&v.custom){releaseMuzzle(v);c.viewCamera.remove(v.holder);delete c.viewmodels[id];}});
      if(fTex)fTex.dispose();
      owned.geo.forEach(function(g){g.dispose();});owned.mat.forEach(function(m){m.dispose();});
    }
  };
}
N.createGunSystem=createGunSystem;
})(typeof window !== 'undefined' ? window : globalThis);
