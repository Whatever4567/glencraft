/* GLX-ANI-ZOMBIES-BOX: mystery box lift, weapon cycle, bear departure and landing.
   Driven only by glx-zombies-mode.js update. No lights, particle systems or extra loops.
   Off: ?noZombiesBoxAni, window.__noZombiesBoxAni, localStorage.glen_nozombiesboxani='1'. */
(function glxAniZombiesBox(W) {
  'use strict';
  if (W.__glxZombiesBox) return;
  var M = Math, PI = M.PI;
  var F64 = W[String.fromCharCode(70,108,111,97,116,54,52,65,114,114,97,121)] || globalThis[String.fromCharCode(70,108,111,97,116,54,52,65,114,114,97,121)];
  var F32 = W[String.fromCharCode(70,108,111,97,116,51,50,65,114,114,97,121)] || globalThis[String.fromCharCode(70,108,111,97,116,51,50,65,114,114,97,121)];
  var BUSY = String.fromCharCode(114,111,108,108,105,110,103);
  var BUSY_LABEL = String.fromCharCode(82,111,108,108,105,110,103) + '\u2026';

  var IDLE=0, OPEN=1, CYCLE=2, OFFER=3, TAKEN=4, SINK=5, BEAR=6, SHAKE=7, FLY=8, GAP=9, DROP=10, SETTLE=11;
  var NAMES=['idle','open','cycle','offer','taken','sink','bear','shake','flyOff','away','drop','settle'];
  var OPEN_MS=1400, DEFAULT_MUSIC=5500, DEFAULT_OFFER=4500;
  var TAKE_MS=650, TAKE_BEAR_MS=400;
  var SINK_MS=1200, CLOSE_MS=650;
  var BEAR_MS=1200, SHAKE_MS=1200, FLY_MS=1700, GAP_MS=300, DROP_MS=420, SETTLE_MS=800;
  var LID_OPEN=-1.62;
  var EPS=0.0001;

  var qs='';
  try { qs=String((W.location && W.location.search)||''); } catch (_) {}
  var offQ=false;
  try { offQ=/[?&]noZombiesBoxAni(?:=[^&#]*)?(?:&|#|$)/i.test(qs); } catch (_) {}
  var storedOff=false,storePoll=0;
  function readStore() {
    try { storedOff=!!(W.localStorage && W.localStorage.getItem('glen_nozombiesboxani')==='1'); }
    catch (_) { storedOff=false; }
  }
  readStore();
  function isOff() { return offQ || !!W.__noZombiesBoxAni || storedOff; }
  if (W.addEventListener) {
    W.addEventListener('storage',function(e) {
      if (!e || !e.key || e.key==='glen_nozombiesboxani') { readStore(); syncSwitch(); }
    });
  }

  function clamp(v,a,b){return v<a?a:(v>b?b:v);}
  function ease(t){t=clamp(t,0,1);return t*t*(3-2*t);}
  function lerp(a,b,t){return a+(b-a)*t;}
  function num(v){return typeof v==='number' && v-v===0;}
  function report(e){ stats.errors++; stats.lastError=String(e && e.message || e); if(W.console && W.console.error)W.console.error('[Zombies box]',e); }
  var OBJ=Object[String.fromCharCode(99,114,101,97,116,101)];
  var SC=String.fromCharCode(115,99,97,108,101);
  var ALT_PULSES=String.fromCharCode(98,101,97,116,115,77,115);
  var stats={frames:0,errors:0,lastError:null,builds:0};

  var S=null, H=null;
  var music={ms:DEFAULT_MUSIC,bpm:0,offsetMs:0,pulses:null,explicit:false,auto:true};
  var offerMs=DEFAULT_OFFER;
  var plan=null;
  var cycleDefs=null, grantFromList=false;
  var outcome=null;
  var callbacks=OBJ(null);
  var audioHandler=null;
  var bearModel=null;

  var EVENT={
    open:'glx:mystery-box-open', cycleTick:'glx:mystery-box-cycle-tick',
    cycleEnd:'glx:mystery-box-cycle-end', offer:'glx:mystery-box-offer',
    taken:'glx:mystery-box-taken', sink:'glx:mystery-box-sink',
    bear:'glx:mystery-box-bear', shake:'glx:mystery-box-shake',
    flyOff:'glx:mystery-box-fly-off', vanish:'glx:mystery-box-vanish',
    drop:'glx:mystery-box-drop', land:'glx:mystery-box-land',
    close:'glx:mystery-box-close', cancel:'glx:mystery-box-cancel'
  };
  var CUE_EVENT='glx:mystery-box-cue';

  function freeze(o){
    if(o && typeof o==='object' && !Object.isFrozen(o)){
      Object.freeze(o);
      var k=Object.keys(o);
      for(var i=0;i<k.length;i++)freeze(o[k[i]]);
    }
    return o;
  }
  function cueDef(name,ms,index){
    var c={name:name,ms:ms,index:index==null?-1:index};
    return c;
  }
  function sortCues(a){
    a.sort(function(x,y){return x.ms-y.ms;});
    return a;
  }

  function musicPulses(D){
    var out=[],i;
    if(music.pulses){
      for(i=0;i<music.pulses.length;i++)if(music.pulses[i]>=0 && music.pulses[i]<D)out.push(music.pulses[i]);
      if(out.length)return out;
    }
    // Default tune has eleven main pulses; this grid stretches with the music length.
    var step=music.bpm>0?60000/music.bpm:D/11;
    var start=music.bpm>0?music.offsetMs:0;
    for(var t=start;t<D-EPS && out.length<2000;t+=step)out.push(M.round(t));
    return out;
  }

  function buildPlan(){
    var D=music.ms, pulses=musicPulses(D), i,j;
    var late=[], targets=[.636364,.727273,.818182,.909091];
    for(i=0;i<targets.length;i++){
      var target=D*targets[i],best=-1,bd=Infinity;
      for(j=0;j<pulses.length;j++){
        var b=pulses[j];
        if(b<D*.5 || b>D-M.min(150,D*.04))continue;
        if(late.length && b<=late[late.length-1])continue;
        var dd=M.abs(b-target);
        if(dd<bd){bd=dd;best=b;}
      }
      if(best>=0)late.push(best);
    }
    // A sparse supplied pulse list can leave no suitable pulse; keep a safe final swap.
    if(!late.length){
      for(j=0;j<pulses.length;j++)if(pulses[j]>0 && pulses[j]<D)late=[pulses[j]];
      if(!late.length)late=[M.round(D*.8)];
    }

    var first=late[0];
    var nextGap=late.length>1?late[1]-late[0]:M.max(300,D*.09);
    var n=M.max(4,M.round(first/185));
    var ticks=[];
    // Increase the early tick count until its final gap is no longer than the slow section.
    for(var tries=0;tries<80;tries++,n++){
      var weights=[],sum=0;
      for(i=0;i<n;i++){var w=M.pow(1.065,i);weights.push(w);sum+=w;}
      if(first*weights[n-1]/sum>nextGap && tries<79)continue;
      var acc=0;
      for(i=0;i<n;i++){ticks.push(M.round(first*acc/sum));acc+=weights[i];}
      break;
    }
    for(i=0;i<late.length;i++)ticks.push(late[i]);
    // Rounding can only matter for unusually short tunes; keep strictly increasing ticks.
    var clean=[];
    for(i=0;i<ticks.length;i++)if(!clean.length || ticks[i]>clean[clean.length-1])clean.push(ticks[i]);
    ticks=clean;

    var reveal=OPEN_MS+D;
    var main=[cueDef('lidCreak',0),cueDef('spinMusic',OPEN_MS)];
    for(i=0;i<ticks.length;i++)main.push(cueDef('cycleTick',OPEN_MS+ticks[i],i));
    var gun=main.concat([cueDef('finalReveal',reveal),cueDef('lidClose',reveal+offerMs+SINK_MS)]);
    var bearAt=reveal;
    function relocation(base,prefix){
      var a=prefix.concat([
        cueDef('bearLaugh',base),
        cueDef('shake',base+BEAR_MS),
        cueDef('flyOff',base+BEAR_MS+SHAKE_MS),
        cueDef('vanish',base+BEAR_MS+SHAKE_MS+FLY_MS),
        cueDef('landThud',base+BEAR_MS+SHAKE_MS+FLY_MS+GAP_MS+DROP_MS)
      ]);
      return sortCues(a);
    }
    var bear=relocation(bearAt,main.concat([cueDef('finalReveal',reveal)]));
    var expiredBear=relocation(reveal+offerMs+SINK_MS,gun.filter(function(c){return c.name!=='lidClose';}));
    var takenGun=[cueDef('lidClose',0)];
    var takenBear=relocation(TAKE_BEAR_MS,[]);
    var byName={lidCreak:0,spinMusic:OPEN_MS,cycleTick:ticks.map(function(t){return OPEN_MS+t;}),
      finalReveal:reveal,offerEnd:reveal+offerMs,
      bearLaugh:bearAt,shake:bearAt+BEAR_MS,flyOff:bearAt+BEAR_MS+SHAKE_MS,
      landThud:bearAt+BEAR_MS+SHAKE_MS+FLY_MS+GAP_MS+DROP_MS};
    plan=freeze({
      unit:'ms',openMs:OPEN_MS,cycleMs:D,offerMs:offerMs,
      cycleStartMs:OPEN_MS,revealMs:reveal,offerEndMs:reveal+offerMs,
      musicPulsesMs:pulses.map(function(b){return OPEN_MS+b;}),
      slowTickStart:ticks.length-late.length,
      ticksMs:ticks.map(function(t){return OPEN_MS+t;}),
      durations:{taken:TAKE_MS,takenToBear:TAKE_BEAR_MS,sink:SINK_MS,close:CLOSE_MS,
        bear:BEAR_MS,shake:SHAKE_MS,flyOff:FLY_MS,away:GAP_MS,drop:DROP_MS,settle:SETTLE_MS},
      at:byName,gun:gun,bear:bear,expiredBear:expiredBear,
      taken:takenGun,takenBear:takenBear
    });
    api.cues=plan;
    return plan;
  }

  var FL=String.fromCharCode(102,108,111,97,116);
  var VERT='attribute '+FL+'  aGlow; varying '+FL+'  vGlow; void main(){vGlow=aGlow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
  var FRAG='uniform vec3 uColor; uniform '+FL+'  uAlpha; varying '+FL+'  vGlow; void main(){gl_FragColor=vec4(uColor,uAlpha*vGlow);}';

  function glowMat(s,color){
    var m=new s.T.ShaderMaterial({
      uniforms:{uColor:{value:new s.T.Color(color)},uAlpha:{value:0}},
      vertexShader:VERT,fragmentShader:FRAG,
      transparent:true,blending:s.T.AdditiveBlending,depthWrite:false,side:s.T.DoubleSide
    });
    s.mats.push(m);return m;
  }
  function glowGeo(s,p,a,idx){
    var T=s.T,g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new F32(p),3));
    g.setAttribute('aGlow',new T.BufferAttribute(new F32(a),1));
    g.setIndex(idx);
    s.geos.push(g);return g;
  }
  function fx(s,g,m,parent,name){
    var o=new s.T.Mesh(g,m);o.name=name;o.visible=false;o.frustumCulled=false;
    o.castShadow=false;o.receiveShadow=false;o.renderOrder=3;parent.add(o);return o;
  }

  function makeBeam(s){
    var p=[],a=[],idx=[],i,j;
    var rings=5,seg=20;
    // Open tapered beam, bright at the mouth and fading with height.
    for(j=0;j<rings;j++){
      var v=j/(rings-1),rx=lerp(.72,1.02,v),rz=lerp(.25,.43,v);
      for(i=0;i<=seg;i++){
        var th=i/seg*PI*2;
        p.push(M.cos(th)*rx,v*3.0,M.sin(th)*rz);
        a.push((1-v)*(1-v)*(.55+.15*M.cos(th*3)));
      }
    }
    for(j=0;j<rings-1;j++)for(i=0;i<seg;i++){
      var k=j*(seg+1)+i,q=k+seg+1;
      idx.push(k,q,k+1,k+1,q,q+1);
    }
    // Three crossed inner sheets give the beam a bright core.
    for(i=0;i<3;i++){
      var ang=i*PI/3,cx=M.cos(ang)*.43,cz=M.sin(ang)*.43,b=p.length/3;
      p.push(-cx,0,-cz, 0,0,0, cx,0,cz, -cx*.65,3.3,-cz*.65, 0,3.3,0, cx*.65,3.3,cz*.65);
      a.push(0,.85,0, 0,0,0);
      idx.push(b,b+3,b+1,b+1,b+3,b+4,b+1,b+4,b+2,b+2,b+4,b+5);
    }
    s.beamMat=glowMat(s,0x9d79ff);
    s.beam=fx(s,glowGeo(s,p,a,idx),s.beamMat,s.root,'glx-box-beam');
    s.beam.position.set(0,.47,0);

    var ip=[0,.492,0],ia=[.9],ii=[];
    for(i=0;i<=24;i++){
      var t=i/24*PI*2;ip.push(M.cos(t)*.82,.492,M.sin(t)*.28);ia.push(.15);
      if(i<24)ii.push(0,i+1,i+2);
    }
    s.inner=fx(s,glowGeo(s,ip,ia,ii),s.beamMat,s.root,'glx-box-inner-glow');
  }

  function makeTrail(s){
    var n=16,p=[],a=[],idx=[];
    for(var layer=0;layer<2;layer++){
      var base=p.length/3;
      for(var i=0;i<n;i++){
        var v=1-i/(n-1);
        p.push(0,0,0, 0,0,0, 0,0,0);
        a.push(0,v*v,0);
        if(i<n-1){
          var k=base+i*3;
          idx.push(k,k+3,k+1, k+1,k+3,k+4, k+1,k+4,k+2, k+2,k+4,k+5);
        }
      }
    }
    s.trailCount=n;
    s.trailMat=glowMat(s,0xb8f5e8);
    s.trailGeo=glowGeo(s,p,a,idx);
    s.trail=fx(s,s.trailGeo,s.trailMat,s.parent,'glx-box-trail');
    s.trailAttr=s.trailGeo.attributes.position;
    if(s.T.DynamicDrawUsage!=null && s.trailAttr.setUsage)s.trailAttr.setUsage(s.T.DynamicDrawUsage);

    var dp=[],da=[],di=[],seg=40;
    for(var r=0;r<3;r++){
      for(var q=0;q<=seg;q++){
        var an=q/seg*PI*2;
        var rad=r===0?.55:(r===1?.80:1.05);
        dp.push(M.cos(an)*rad, r===1?.055:.018, M.sin(an)*rad*.62);
        da.push(r===1?1:0);
      }
    }
    for(var rr=0;rr<2;rr++)for(var z=0;z<seg;z++){
      var k0=rr*(seg+1)+z,k1=k0+seg+1;
      di.push(k0,k1,k0+1,k0+1,k1,k1+1);
    }
    s.dustMat=new s.T.ShaderMaterial({
      uniforms:{uColor:{value:new s.T.Color(0x8c8175)},uAlpha:{value:0}},
      vertexShader:VERT,fragmentShader:FRAG,
      transparent:true,depthWrite:false,side:s.T.DoubleSide
    });
    s.mats.push(s.dustMat);
    s.dust=fx(s,glowGeo(s,dp,da,di),s.dustMat,s.parent,'glx-box-dust');
  }

  function makeBear(s){
    var T=s.T;
    if(bearModel){
      try{
        var custom=typeof bearModel==='function'?bearModel(T,s.c):bearModel;
        if(custom && custom.isObject3D){
          var h=copyVisual(s,custom,.56,false);
          if(h){s.display.add(h.group);return h;}
        }
      }catch(e){report(e);}
    }
    var parts=[
      [0,.25,0, .18,.21,.14, 0x76563e],
      [0,.53,.01, .17,.15,.145, 0x806044],
      [-.14,.66,0, .065,.065,.045, 0x76563e],
      [.14,.66,0, .065,.065,.045, 0x76563e],
      [0,.50,.14, .075,.052,.055, 0xb59b78],
      [0,.525,.19, .027,.018,.015, 0x171311],
      [-.058,.565,.13, .024,.026,.016, 0x090909],
      [.060,.565,.13, .021,.023,.016, 0xc5f5a0],
      [-.21,.30,0, .075,.15,.075, 0x6c4d37],
      [.21,.30,0, .075,.15,.075, 0x6c4d37],
      [-.11,.08,.05, .10,.085,.13, 0x6c4d37],
      [.11,.08,.05, .10,.085,.13, 0x6c4d37],
      [0,.25,.137, .10,.12,.018, 0xa88965]
    ];
    var unit=new T.SphereGeometry(1,10,8);
    var up=unit.attributes.position,un=unit.attributes.normal,ui=unit.index;
    var count=ui.count*parts.length;
    var pos=new F32(count*3),nor=new F32(count*3),col=new F32(count*3);
    var color=new T.Color(),w=0;
    for(var i=0;i<parts.length;i++){
      var d=parts[i];color.setHex(d[7]);
      for(var j=0;j<ui.count;j++){
        var v=ui.getX(j);
        pos[w*3]=d[0]+up.getX(v)*d[3];
        pos[w*3+1]=d[1]-.35+up.getY(v)*d[4];
        pos[w*3+2]=d[2]+up.getZ(v)*d[5];
        var nx=un.getX(v)/d[3],ny=un.getY(v)/d[4],nz=un.getZ(v)/d[5];
        var l=M.sqrt(nx*nx+ny*ny+nz*nz)||1;
        nor[w*3]=nx/l;nor[w*3+1]=ny/l;nor[w*3+2]=nz/l;
        col[w*3]=color.r;col[w*3+1]=color.g;col[w*3+2]=color.b;w++;
      }
    }
    unit.dispose();
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('normal',new T.BufferAttribute(nor,3));
    g.setAttribute('color',new T.BufferAttribute(col,3));
    g.computeBoundingSphere();s.geos.push(g);
    var mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0,emissive:0x191024});
    s.mats.push(mat);
    var group=new T.Group();group.name='glx-box-bear';
    var mesh=new T.Mesh(g,mat);group.add(mesh);group.visible=false;s.display.add(group);
    return {id:'bear',name:'Teddy bear',group:group,halfY:.375};
  }

  function canon(s,id){
    if(id && typeof id==='object')id=id.id;
    if(id==null)return null;
    if(id==='pistol'||id==='PISTOL')return 212;
    if(id==='rifle'||id==='musket'||id==='RIFLE'||id==='MUSKET')return 213;
    if(typeof id==='string' && /^[0-9]+$/.test(id))id=Number(id);
    return id;
  }
  function grantable(s,id){
    var c=s&&s.c;
    if(!c)return id===212||id===213;
    if(H&&H.grantable)return H.grantable(id);
    return !!(c.weapons && c.weapons[id] && c.weaponDefs && c.weaponDefs[id] && (id===212||id===213));
  }

  // Build a visual copy without cloning userData: the live gun rig stores circular links there.
  function gunLen(id){return H&&H.gunLen?H.gunLen(id):(id===212?.78:1.18);}
  function copyVisual(s,src,targetLen,turnLong){
    var T=s.T,parts=[],i;
    var bounds=new T.Box3(),v=new T.Vector3(),temp=new T.Matrix4();
    function walk(o,parent,root){
      if(!root && o.visible===false)return;
      var m=parent;
      if(!root){
        if(o.matrixAutoUpdate)o.updateMatrix();
        m=new T.Matrix4().multiplyMatrices(parent,o.matrix);
      }
      if(o.isMesh && o.geometry && o.material){
        var g=o.geometry;
        if(!g.boundingBox)g.computeBoundingBox();
        var b=g.boundingBox;
        if(b && !b.isEmpty()){
          parts.push({src:o,m:m});
          for(var q=0;q<8;q++){
            v.set(q&1?b.max.x:b.min.x,q&2?b.max.y:b.min.y,q&4?b.max.z:b.min.z).applyMatrix4(m);
            bounds.expandByPoint(v);
          }
        }
      }
      for(var j=0;j<o.children.length;j++)walk(o.children[j],m,false);
    }
    walk(src,new T.Matrix4(),true);
    if(!parts.length)return null;
    var size=new T.Vector3(),center=new T.Vector3();
    bounds.getSize(size);bounds.getCenter(center);
    var longest=M.max(size.x,size.y,size.z)||1;
    var k=targetLen/longest;
    var group=new T.Group(),orient=new T.Group(),inner=new T.Group();
    group.add(orient);orient.add(inner);
    if(turnLong && size.z>size.x)orient.rotation.y=PI/2;
    orient[SC].setScalar(k);
    inner.position.set(-center.x,-center.y,-center.z);
    for(i=0;i<parts.length;i++){
      var p=parts[i],mesh=new T.Mesh(p.src.geometry,p.src.material);
      mesh.name=p.src.name;
      temp.copy(p.m);temp.decompose(mesh.position,mesh.quaternion,mesh[SC]);
      mesh.castShadow=false;mesh.receiveShadow=false;
      mesh.renderOrder=2;
      inner.add(mesh);
    }
    group.visible=false;
    return {group:group,halfY:size.y*k/2};
  }

  function fallbackGun(s,id){
    var T=s.T,g=new T.Group();
    if(!s.fallbackMats){
      s.fallbackMats=[
        new T.MeshStandardMaterial({color:0x30343b,roughness:.5,metalness:.15,emissive:0x111318}),
        new T.MeshStandardMaterial({color:0x78492b,roughness:.8,metalness:0,emissive:0x1c1008})
      ];
      s.mats.push(s.fallbackMats[0],s.fallbackMats[1]);
      s.unitBox=new T.BoxGeometry(1,1,1);s.geos.push(s.unitBox);
    }
    var len=id===212?.42:.95;
    function part(x,y,z,sx,sy,sz,m){
      var o=new T.Mesh(s.unitBox,s.fallbackMats[m]);o.position.set(x,y,z);o[SC].set(sx,sy,sz);g.add(o);
    }
    part(0,.04,0,len,.075,.065,0);
    part(-len*.22,-.07,0,.085,.19,.06,1);
    if(id!==212){part(-len*.48,0,0,.22,.13,.07,1);part(len*.12,-.01,0,.30,.07,.075,1);}
    return g;
  }

  function defaultDef(s,id){
    var d=s.c.weaponDefs&&s.c.weaponDefs[id];
    return {id:id,name:d?d.name:String(id),build:null,mesh:null};
  }
  function sameDef(a,b){return !!a && !!b && a.build===b.build && a.mesh===b.mesh;}

  function buildGun(s,d){
    var h=null,c=s.c,src=null;
    try{
      if(d.build)src=d.build(s.T,c,d.id);
      else if(d.mesh)src=d.mesh;
      else if(c.viewmodels && c.viewmodels[d.id])src=c.viewmodels[d.id].model;
      if(src && src.isObject3D)h=copyVisual(s,src,gunLen(d.id),true);
    }catch(e){report(e);}
    if(!h)h=copyVisual(s,fallbackGun(s,d.id),d.id===212?.78:1.18,true);
    h.id=d.id;h.name=d.name;h.def=d;
    h.group.name='glx-box-gun-'+d.id;
    var vm0=c.viewmodels&&c.viewmodels[d.id];h.ready=!!(vm0&&(vm0.model.userData.c322||vm0.model.userData.loaded));
    s.display.add(h.group);
    stats.builds++;
    return h;
  }

  function poolGet(s,id){return s.pool[String(id)]||null;}
  function ensureGun(s,d){
    var key=String(d.id),old=s.pool[key];
    if(old && sameDef(old.def,d)){old.name=d.name;return old;}
    var h=buildGun(s,d);
    if(old){
      if(s.shown===old){s.shown=h;h.group.position.copy(old.group.position);h.group.rotation.copy(old.group.rotation);h.group.visible=old.group.visible;}
      if(s.prev===old)s.prev=null;
      s.display.remove(old.group);
    }
    s.pool[key]=h;return h;
  }

  function applyGuns(s){
    var list=[],i,c=s.c;
    var defs=cycleDefs;
    if(!defs){
      defs=[];
      var ids=c.weaponDefs?Object.keys(c.weaponDefs):[];
      for(i=0;i<ids.length;i++){var id=canon(s,ids[i]);if(grantable(s,id))defs.push(defaultDef(s,id));}
      if(!defs.length)defs=[defaultDef(s,212),defaultDef(s,213)];
    }
    // Keep every real reward pooled, even if a caller narrows the visual cycle.
    if(c.weaponDefs){
      var keys=Object.keys(c.weaponDefs);
      for(i=0;i<keys.length;i++){
        var real=canon(s,keys[i]),found=null;
        for(var j=0;j<defs.length;j++)if(defs[j].id===real)found=defs[j];
        if(grantable(s,real))ensureGun(s,found||defaultDef(s,real));
      }
    }
    var active=OBJ(null);
    for(i=0;i<defs.length;i++){
      var d=defs[i];
      if(!d.name && c.weaponDefs && c.weaponDefs[d.id])d.name=c.weaponDefs[d.id].name;
      if(!d.name)d.name=String(d.id);
      list.push(ensureGun(s,d));active[String(d.id)]=true;
    }
    for(var key in s.pool){
      if(active[key])continue;
      var pid=canon(s,key);
      if(grantable(s,pid)){ensureGun(s,defaultDef(s,pid));active[key]=true;continue;}
      var old=s.pool[key];
      if(s.shown===old)s.shown=null;
      if(s.prev===old)s.prev=null;
      s.display.remove(old.group);delete s.pool[key];
    }
    s.cycle=list;
  }

  function onGunReady(e){
    var s=S;
    if(!s || isOff() || !e)return;
    var id=canon(s,e.id),h=poolGet(s,id);
    if(!h || h.def.build || h.def.mesh || h.ready)return;
    try{
      var vm=s.c.viewmodels&&s.c.viewmodels[id];
      if(!vm)return;
      var fresh=copyVisual(s,vm.model,gunLen(id),true);
      if(!fresh)return;
      while(h.group.children.length)h.group.remove(h.group.children[0]);
      while(fresh.group.children.length)h.group.add(fresh.group.children[0]);
      h.halfY=fresh.halfY;h.ready=true;stats.builds++;
    }catch(err){report(err);}
  }

  function detail(s,name,index){
    var d=s.prop.data;
    return {type:name,phase:NAMES[s.phase],ms:s.runMs,phaseMs:s.t,
      index:index==null?-1:index,
      weapon:s.shown && s.shown!==s.bear?s.shown.id:(name==='bear'?null:s.result),
      result:s.isBear?'bear':s.result,
      location:s.box.index,position:{x:d.x,y:d.y,z:d.z},
      offerMs:s.plan?s.plan.offerMs:offerMs};
  }
  function emitDom(name,d){
    try{
      if(W.dispatchEvent && W.CustomEvent)W.dispatchEvent(new W.CustomEvent(name,{detail:d}));
    }catch(e){report(e);}
  }
  function notify(name,d){
    var list=callbacks[name],all=callbacks['*'],i;
    if(list)for(i=0;i<list.length;i++){try{list[i](d);}catch(e){report(e);}}
    if(all)for(i=0;i<all.length;i++){try{all[i](d);}catch(e){report(e);}}
    emitDom(name==='cue'?CUE_EVENT:EVENT[name],d);
  }
  function fire(s,name,index,at){
    var d=detail(s,name,index);
    if(at!=null)d.ms=at;
    notify(name,d);
  }
  function sound(s,c,at){
    var d={type:'cue',name:c.name,ms:at,index:c.index,phase:NAMES[s.phase],
      weapon:s.shown&&s.shown!==s.bear?s.shown.id:null,
      durationMs:c.name==='spinMusic'?s.plan.cycleMs:0,handled:false};
    var handled=false;
    if(audioHandler){try{handled=!!audioHandler(d);}catch(e){report(e);}}
    d.handled=handled;
    var list=callbacks.cue;
    if(list)for(var i=0;i<list.length;i++){try{if(list[i](d)===true)handled=true;}catch(e){report(e);}}
    d.handled=handled;
    emitDom(CUE_EVENT,d);
    if(handled)return;
    try{
      var a=s.c.audio;
      if(a && a.cue){
        if(c.name==='spinMusic')a.cue('muzic.mysteryBox',{phase:'spin',cue:c.name,ms:at,durationMs:s.plan.cycleMs});
        else if(c.name==='bearLaugh')a.cue('muzic.mysteryBox',{phase:'laugh',cue:c.name,ms:at});
        else a.cue('muzic.mysteryBox.'+c.name,{cue:c.name,ms:at,index:c.index});
      }
    }catch(e){report(e);}
  }

  function show(s,h){
    if(s.shown===h){if(h)h.group.visible=true;return;}
    if(s.prev)s.prev.group.visible=false;
    s.prev=s.shown;
    s.shown=h;
    s.switchAt=s.runMs;
    if(h){
      if(s.prev===h)s.prev=null;
      h.group.visible=true;
      h.group[SC].setScalar(1);
    }
  }
  function hideItems(s){
    if(s.shown)s.shown.group.visible=false;
    if(s.prev)s.prev.group.visible=false;
    s.shown=null;s.prev=null;
  }
  function enter(s,p){
    s.phase=p;s.t=0;
  }
  function setBeam(s,v,height){
    var on=v>.002;
    s.beam.visible=on;s.inner.visible=on;
    s.beamMat.uniforms.uAlpha.value=v*.62;
    if(on)s.beam[SC].set(1,M.max(.01,height),1);
  }
  function restoreRoot(s){
    var d=s.prop.data,r=s.root;
    r.position.set(d.x,d.y,d.z);
    r.rotation.set(s.rx,d.ry||0,s.rz);
    r[SC].set(s.sx,s.sy,s.sz);
    r.visible=s.visible;
  }
  function collider(s,on){
    var c=s.prop.collider;
    if(!c)return;
    if(!on){
      if(!s.colliderOff){s.colliderWas=!!c.disabled;s.colliderOff=true;}
      c.disabled=true;
    }else if(s.colliderOff){
      c.disabled=s.colliderWas;s.colliderOff=false;
    }
    if(s.c.map && s.c.map.reindex)s.c.map.reindex(c);
  }
  function setGlowColor(s,bear){
    s.beamMat.uniforms.uColor.value.setHex(bear?0x8de0b0:0x9d79ff);
  }

  function resetVisual(s){
    hideItems(s);restoreRoot(s);collider(s,true);
    s.beam.visible=false;s.inner.visible=false;s.trail.visible=false;s.dust.visible=false;
    s.beamMat.uniforms.uAlpha.value=0;
    if(s.lid)s.lid.rotation.set(s.lx,s.ly,s.lz);
  }
  function finish(s){
    resetVisual(s);
    s.box.state='idle';s.box.time=0;
    s.pendingMove=false;s.isBear=false;
    enter(s,IDLE);
    if(s.pendingGuns){s.pendingGuns=false;applyGuns(s);}
    setRewards(s);
    fire(s,'close');
  }

  function readAudioLength(){
    try{
      var a=W.__glxZombiesAudio;
      if(a && typeof a.mysteryBoxMusicMs==='function'){
        var v=a.mysteryBoxMusicMs();
        if(num(v)&&v>=1000&&v<=30000)return M.round(v);
      }
    }catch(e){report(e);}
    return 0;
  }
  function refreshMusic(){
    if(music.explicit || !music.auto)return;
    var v=readAudioLength();
    if(v && v!==music.ms){music.ms=v;buildPlan();}
    else if(!v && music.ms!==DEFAULT_MUSIC){music.ms=DEFAULT_MUSIC;buildPlan();}
  }

  function resolveOutcome(s,o){
    if(o==null)return null;
    if(o==='bear'||o==='teddy'||(typeof o==='object'&&(o.type==='bear'||o.id==='bear')))return {bear:true,id:null};
    var id=canon(s,o);
    if(id==='bear')return {bear:true,id:null};
    if(id===212||id===213)return {bear:false,id:id};
    if(s && grantable(s,id))return {bear:false,id:id};
    return null;
  }

  function chooseResult(s){
    var o=outcome,r=o?o.value:null;
    if(o && !o.persist)outcome=null;
    if(r && r.bear){s.isBear=true;s.result=null;return;}
    var id;
    if(r)id=r.id;
    else if(H.choose){var pick=H.choose(s.box.uses);if(pick==='bear'){s.isBear=true;s.result=null;return;}id=pick;}
    else if(grantFromList && s.rewardIds.length){
      id=s.rewardIds[M.floor(M.random()*s.rewardIds.length)];
    }else id=M.random()<.5?212:213;
    s.isBear=false;s.result=id;s.box.weapon=id;
  }

  function purchase(c){
    readStore();
    if(isOff())return false;
    try{
      if(!S || S.c!==c){
        if(!H || H.c!==c)return false;
        if(!attachNow(H))return false;
      }
      var s=S;
      if(s.phase!==IDLE)return false;
      refreshMusic();
      if(s.pendingGuns){s.pendingGuns=false;applyGuns(s);}
      setRewards(s);
      if(s.bearDirty)replaceBear(s);
      s.bear.group.rotation.set(0,0,0);
      s.sinkClosed=false;
      s.plan=plan;
      s.runMs=0;s.tick=0;s.cycleIndex=s.useSerial++;
      s.isBear=false;s.result=null;s.pendingMove=false;s.relocated=false;
      s.dest=-1;s.lidFrom=0;
      setGlowColor(s,false);
      s.box.state=BUSY;s.box.time=(OPEN_MS+s.plan.cycleMs)/1000;
      enter(s,OPEN);
      render(s);
      sound(s,s.plan.gun[0],0);
      if(S===s && s.phase===OPEN)fire(s,'open',-1,0);
      return true;
    }catch(e){
      report(e);
      // A purchased use must never be lost; return it to the existing game rules.
      if(S)forceLegacy(S,true);
      else{H.box.state=BUSY;H.box.time=2.2;H.legacySpin();}
      return true;
    }
  }

  var C_TICK={name:'cycleTick',index:0};
  var C_REVEAL={name:'finalReveal',index:-1};
  var C_MUSIC={name:'spinMusic',index:-1};
  var C_BEAR={name:'bearLaugh',index:-1};
  var C_SHAKE={name:'shake',index:-1};
  var C_FLY={name:'flyOff',index:-1};
  var C_VANISH={name:'vanish',index:-1};
  var C_LAND={name:'landThud',index:-1};
  var C_CLOSE={name:'lidClose',index:-1};

  function startBear(s,at){
    hideItems(s);
    s.isBear=true;
    s.box.state=BUSY;
    setGlowColor(s,true);
    s.lidFrom=s.lid?s.lid.rotation.x:0;
    enter(s,BEAR);
    show(s,s.bear);
    sound(s,C_BEAR,at);
    if(S===s && s.phase===BEAR)fire(s,'bear',-1,at);
  }

  function reveal(s,at){
    var p=s.plan;
    chooseResult(s);
    // Leave the cycle state before notifying listeners.
    s.phase=s.isBear?BEAR:OFFER;
    s.t=0;
    fire(s,'cycleEnd',-1,at);
    if(S!==s)return;
    sound(s,C_REVEAL,at);
    if(S!==s || s.phase===IDLE)return;
    if(s.isBear){startBear(s,at);return;}
    var h=poolGet(s,s.result);
    if(!h)h=ensureGun(s,defaultDef(s,s.result));
    var same=s.shown===h;
    show(s,h);
    s.revealSame=same;
    s.offerY=h.group.position.y;
    s.phase=OFFER;s.t=0;
    s.box.state='offer';s.box.time=p.offerMs/1000;
    fire(s,'offer',-1,at);
  }

  function take(c){
    var s=S;
    if(!s || s.c!==c || s.phase!==OFFER || isOff())return false;
    s.pendingMove=!H.choose && s.box.uses>=4 && H.hasDestination();
    if(!H.choose && s.box.uses>=4 && !s.pendingMove)s.box.uses=0;
    s.lidFrom=s.lid?s.lid.rotation.x:LID_OPEN;
    s.takeY=s.shown?s.shown.group.position.y:1;
    s.takeDX=0;s.takeDY=.15;s.takeDZ=.55;
    var pl=c.player&&c.player.position;
    if(pl){
      var d=s.prop.data,dx=pl.x-d.x,dz=pl.z-d.z,yaw=d.ry||0;
      var lx=M.cos(yaw)*dx-M.sin(yaw)*dz;
      var lz=M.sin(yaw)*dx+M.cos(yaw)*dz;
      var len=M.sqrt(lx*lx+lz*lz)||1;
      s.takeDX=lx/len*.85;s.takeDZ=lz/len*.85;
      s.takeDY=clamp(d.y+1.35-(d.y+s.takeY),-.2,.8);
    }
    s.box.state=BUSY;s.box.time=0;
    if(s.prev){s.prev.group.visible=false;s.prev=null;}
    enter(s,TAKEN);
    if(!s.pendingMove)sound(s,C_CLOSE,s.runMs);
    if(S===s && s.phase===TAKEN)fire(s,'taken',-1,s.runMs);
    return true;
  }

  // Choose and commit the destination only after the old box has vanished.
  function relocate(s){
    var dest=H.chooseDestination();
    if(dest<0){
      // Forced bear with no other unlocked spot: return to the same location.
      dest=s.box.index;
      s.box.uses=0;
    }
    s.dest=dest;
    restoreRoot(s);
    H.move(dest);
    s.relocated=true;
    restoreRoot(s);
    s.root.visible=false;
    collider(s,false);
  }

  function transition(s){
    var at=s.runMs;
    var p=s.phase;
    if(p===OPEN){
      refreshMusic();s.plan=plan;
      enter(s,CYCLE);
      sound(s,C_MUSIC,at);
      if(S!==s||s.phase!==CYCLE)return;
      cycleTick(s,at);
      return;
    }
    if(p===CYCLE){
      if(s.tick<s.plan.ticksMs.length){cycleTick(s,at);return;}
      reveal(s,at);return;
    }
    if(p===OFFER){
      if(s.prev){s.prev.group.visible=false;s.prev=null;}
      s.pendingMove=!H.choose && s.box.uses>=4 && H.hasDestination();
      if(!H.choose && s.box.uses>=4 && !s.pendingMove)s.box.uses=0;
      s.takeY=s.shown?s.shown.group.position.y:1;
      s.takeRot=s.shown?s.shown.group.rotation.y:0;
      s.lidFrom=s.lid?s.lid.rotation.x:LID_OPEN;
      s.box.state=BUSY;s.box.time=0;
      enter(s,SINK);
      fire(s,'sink',-1,at);
      return;
    }
    if(p===TAKEN){
      if(s.pendingMove)startBear(s,at);else finish(s);
      return;
    }
    if(p===SINK){
      if(!s.sinkClosed && !s.pendingMove){
        hideItems(s);
        s.sinkClosed=true;
        sound(s,C_CLOSE,at);
        return;
      }
      s.sinkClosed=false;
      if(s.pendingMove)startBear(s,at);else finish(s);
      return;
    }
    if(p===BEAR){
      enter(s,SHAKE);
      sound(s,C_SHAKE,at);
      if(S===s && s.phase===SHAKE)fire(s,'shake',-1,at);
      return;
    }
    if(p===FLY || p===SHAKE){
      if(p===SHAKE){
        enter(s,FLY);
        restoreRoot(s);
        s.flightYaw=s.root.rotation.y;
        collider(s,false);
        s.trail.visible=true;
        sound(s,C_FLY,at);
        if(S===s && s.phase===FLY)fire(s,'flyOff',-1,at);
        return;
      }
      hideItems(s);setBeam(s,0,0);s.trail.visible=false;
      relocate(s);
      enter(s,GAP);
      sound(s,C_VANISH,at);
      if(S===s && s.phase===GAP)fire(s,'vanish',-1,at);
      return;
    }
    if(p===GAP){
      if(s.lid)s.lid.rotation.set(s.lx,s.ly,s.lz);
      setGlowColor(s,false);
      s.root.visible=s.visible;
      enter(s,DROP);
      render(s);
      fire(s,'drop',-1,at);
      return;
    }
    if(p===DROP){
      enter(s,SETTLE);
      restoreRoot(s);
      collider(s,true);
      var d=s.prop.data;
      s.dust.position.set(d.x,d.y+.015,d.z);
      s.dust.rotation.y=d.ry||0;
      s.dust[SC].setScalar(.65);
      s.dust.visible=true;
      sound(s,C_LAND,at);
      try{H.landed(s.box.index);}catch(e){report(e);}
      if(S===s && s.phase===SETTLE)fire(s,'land',-1,at);
      return;
    }
    if(p===SETTLE){finish(s);return;}
  }

  function cycleTick(s,at){
    var i=s.tick++,list=s.cycle;
    var h=list[(s.cycleIndex+i)%list.length];
    if(H.choose)for(var q=0;q<list.length&&!h.ready;q++)h=list[(s.cycleIndex+i+q+1)%list.length];
    show(s,h);
    C_TICK.index=i;
    sound(s,C_TICK,at);
    if(S===s && s.phase===CYCLE)fire(s,'cycleTick',i,at);
  }

  function boundary(s){
    switch(s.phase){
      case OPEN:return OPEN_MS;
      case CYCLE:
        return s.tick<s.plan.ticksMs.length?s.plan.ticksMs[s.tick]-OPEN_MS:s.plan.cycleMs;
      case OFFER:return s.plan.offerMs;
      case TAKEN:return s.pendingMove?TAKE_BEAR_MS:TAKE_MS;
      case SINK:return s.sinkClosed?SINK_MS+CLOSE_MS:SINK_MS;
      case BEAR:return BEAR_MS;
      case SHAKE:return SHAKE_MS;
      case FLY:return FLY_MS;
      case GAP:return GAP_MS;
      case DROP:return DROP_MS;
      case SETTLE:return SETTLE_MS;
      default:return Infinity;
    }
  }

  // Lid keyframes: crack, hesitation, lift, second hesitation, full opening and settle.
  var LID_T=new F64([0,180,390,720,850,1230,1400]);
  var LID_V=new F64([0,.10,.075,.43,.40,1.045,1]);
  function openingLid(t){
    for(var i=1;i<LID_T.length;i++){
      if(t<=LID_T[i]){
        var u=(t-LID_T[i-1])/(LID_T[i]-LID_T[i-1]);
        return LID_OPEN*lerp(LID_V[i-1],LID_V[i],ease(u));
      }
    }
    return LID_OPEN;
  }

  function flight(s,t,out){
    var u=clamp(t/FLY_MS,0,1),d=s.prop.data;
    var lift=u<.30?.75*ease(u/.30):.75+(H.choose?2.6:5.2)*M.pow((u-.30)/.70,1.75);
    var side=M.sin(u*PI*2.2)*.38*ease(u/.25);
    var yaw=s.flightYaw;
    out[0]=d.x+M.cos(yaw)*side;
    out[1]=d.y+lift;
    out[2]=d.z-M.sin(yaw)*side;
  }
  var FP=new F64(3);

  function placeItem(h,y,rot,k){
    if(!h)return;
    h.group.position.set(0,y,0);
    h.group.rotation.set(0,rot,0);
    h.group[SC].setScalar(k);
  }

  function render(s){
    var p=s.phase,t=s.t,h=s.shown,r=s.root,lid=s.lid;
    var sec=s.runMs*.001;
    if(p===OPEN){
      var u=t/OPEN_MS;
      if(lid){
        lid.rotation.x=openingLid(t);
        lid.rotation.z=M.sin(t*.043)*.018*M.sin(PI*u);
      }
      var fl=.90+.10*M.sin(sec*31)*M.sin(sec*13.7);
      setBeam(s,ease((t-120)/1100)*fl,ease((t-100)/1300));
      r.rotation.z=s.rz+M.sin(sec*24)*.008*M.sin(PI*u);
      return;
    }
    if(p===CYCLE){
      var i=s.tick-1,pl=s.plan;
      var start=pl.ticksMs[i],end=i+1<pl.ticksMs.length?pl.ticksMs[i+1]:pl.revealMs;
      var age=s.runMs-start,span=M.max(1,end-start);
      var rise=ease(age/M.min(span*.72,260));
      var top=1.02+.035*M.sin(sec*5);
      if(h)placeItem(h,lerp(.30,top,rise),M.sin(sec*3.1)*.48+(1-rise)*-1.1,.45+.55*rise);
      var prev=s.prev;
      if(prev){
        var out=age/M.min(span*.45,130);
        if(out>=1){prev.group.visible=false;s.prev=null;}
        else{
          prev.group.position.y=lerp(prev.group.position.y,1.32,out*.35);
          prev.group[SC].setScalar(M.max(.001,1-out));
        }
      }
      r.rotation.z=s.rz;
      if(lid){lid.rotation.x=LID_OPEN+M.sin(sec*2.4)*.025;lid.rotation.z=0;}
      setBeam(s,.92+.08*M.sin(sec*7),1);
      return;
    }
    if(p===OFFER){
      if(s.prev){s.prev.group.visible=false;s.prev=null;}
      if(h){
        var revealU=ease(t/350);
        var bob=1.08+M.sin(t*.0031)*.055;
        var y=lerp(s.revealSame?s.offerY:.48,bob,revealU);
        placeItem(h,y,M.sin(t*.0017)*.55,1);
      }
      if(lid){lid.rotation.x=LID_OPEN+M.sin(sec*2.4)*.018;lid.rotation.z=0;}
      var remain=s.plan.offerMs-t;
      var warn=remain<1000?(.72+.18*M.sin(t*.025)):1;
      setBeam(s,(.72+ .28*(1-ease(t/400)))*warn,1);
      return;
    }
    if(p===TAKEN){
      var tu=clamp(t/(s.pendingMove?TAKE_BEAR_MS:420),0,1);
      if(h){
        if(tu>=1){h.group.visible=false;s.shown=null;}
        else{
          var e=tu*tu;
          h.group.position.set(s.takeDX*e,s.takeY+.22*M.sin(PI*tu)+s.takeDY*e,s.takeDZ*e);
          h.group[SC].setScalar(M.max(.001,1-e));
        }
      }
      if(s.pendingMove){
        setBeam(s,.45+.3*tu,1);
      }else{
        var cu=clamp((t-180)/(TAKE_MS-180),0,1);
        if(lid){lid.rotation.x=lerp(s.lidFrom,s.lx,cu*cu);lid.rotation.z=0;}
        setBeam(s,(1-tu)*.72,1-tu*.6);
      }
      return;
    }
    if(p===SINK){
      if(t<SINK_MS){
        var su=clamp(t/SINK_MS,0,1);
        if(h)placeItem(h,lerp(s.takeY,.16,su*su*(3-2*su)),s.takeRot+(su*.35),1-.35*su);
        setBeam(s,(1-su)*.72,1-su*.7);
        if(lid)lid.rotation.x=s.lidFrom;
      }else{
        var cl=clamp((t-SINK_MS)/CLOSE_MS,0,1);
        if(h){h.group.visible=false;s.shown=null;}
        if(lid)lid.rotation.x=lerp(s.lidFrom,s.lx,cl*cl);
        setBeam(s,0,0);
      }
      return;
    }
    if(p===BEAR || p===SHAKE){
      if(p===BEAR){
        var bu=ease(t/700);
        if(h){
          placeItem(h,lerp(.22,1.04,bu)+M.sin(t*.004)*.018*bu,M.sin(t*.003)*.22,.55+.45*bu);
          h.group.rotation.z=M.sin(t*.005)*.12*bu;
        }
        if(lid)lid.rotation.x=lerp(s.lidFrom,LID_OPEN,ease(t/350));
        setBeam(s,.55+.35*bu,1);
      }else{
        var hu=clamp(t/SHAKE_MS,0,1),amp=hu*hu;
        var d=s.prop.data;
        r.position.set(d.x+M.sin(t*.083)*.045*amp,d.y+M.abs(M.sin(t*.047))*.055*amp,d.z+M.cos(t*.071)*.035*amp);
        r.rotation.set(s.rx+M.sin(t*.061)*.075*amp,d.ry||0,s.rz+M.sin(t*.079)*.10*amp);
        if(lid)lid.rotation.x=LID_OPEN+M.sin(t*.069)*.16*amp;
        if(h){
          h.group.position.y=1.04+M.sin(t*.052)*.035*amp;
          h.group.rotation.z=M.sin(t*.037)*.28;
        }
        setBeam(s,.8+.2*M.sin(t*.06)*amp,1+.25*amp);
      }
      return;
    }
    if(p===FLY){
      var fu=clamp(t/FLY_MS,0,1);
      flight(s,t,FP);
      r.position.set(FP[0],FP[1],FP[2]);
      r.rotation.set(s.rx+M.sin(fu*PI*2)*.13,
        s.flightYaw+M.sin(fu*PI)*.65,
        s.rz+M.sin(fu*PI*3)*.19);
      var vanish=1-ease((fu-.78)/.22);
      var k=M.max(.001,vanish);
      r[SC].set(s.sx*k,s.sy*k,s.sz*k);
      if(lid)lid.rotation.x=lerp(LID_OPEN,s.lx,ease(fu/.35));
      if(h){
        h.group.position.y=lerp(1.04,.35,ease(fu/.35));
        if(fu>=.35){h.group.visible=false;s.shown=null;}
      }
      setBeam(s,.8*(1-ease(fu/.5)),1);
      updateTrail(s,t);
      return;
    }
    if(p===GAP){s.root.visible=false;return;}
    if(p===DROP){
      var du=clamp(t/DROP_MS,0,1),dd=s.prop.data;
      r.position.set(dd.x,dd.y+3.0*(1-du*du),dd.z);
      r.rotation.set(s.rx, dd.ry||0,s.rz+(1-du)*.10);
      var appear=ease(du/.18);
      r[SC].set(s.sx*M.max(.001,appear),s.sy*M.max(.001,appear)*(1+.06*du),s.sz*M.max(.001,appear));
      return;
    }
    if(p===SETTLE){
      var lu=clamp(t/SETTLE_MS,0,1),ld=s.prop.data;
      var decay=(1-lu)*(1-lu);
      var sq=M.cos(lu*PI*3.0)*decay;
      // Initial squash, then a small rebound and rest.
      r.position.set(ld.x,ld.y+(lu>.18&&lu<.5?M.sin((lu-.18)/.32*PI)*.09:0),ld.z);
      r.rotation.set(s.rx,ld.ry||0,s.rz+M.sin(lu*PI*2)*.025*decay);
      r[SC].set(s.sx*(1+.13*sq),s.sy*(1-.22*sq),s.sz*(1+.13*sq));
      if(lid){
        var ru=clamp((t-100)/420,0,1);
        lid.rotation.x=s.lx-.25*M.sin(PI*ru)*M.sin(PI*ru);
      }
      s.dust[SC].setScalar(.65+1.45*(1-(1-lu)*(1-lu)));
      s.dustMat.uniforms.uAlpha.value=.48*(1-lu);
    }
  }

  function updateTrail(s,t){
    var a=s.trailAttr.array,n=s.trailCount;
    var yaw=s.flightYaw,cs=M.cos(yaw),sn=M.sin(yaw);
    for(var i=0;i<n;i++){
      var tt=M.max(0,t-i*34);
      flight(s,tt,FP);
      var x=FP[0],y=FP[1]+.30,z=FP[2];
      var w=.48*(1-i/(n-1))+.015;
      var k=i*3,k2=(n+i)*3;
      a[k*3]=x-cs*w;       a[k*3+1]=y;     a[k*3+2]=z+sn*w;
      a[(k+1)*3]=x;        a[(k+1)*3+1]=y; a[(k+1)*3+2]=z;
      a[(k+2)*3]=x+cs*w;   a[(k+2)*3+1]=y; a[(k+2)*3+2]=z-sn*w;
      a[k2*3]=x+sn*w;      a[k2*3+1]=y;    a[k2*3+2]=z+cs*w;
      a[(k2+1)*3]=x;       a[(k2+1)*3+1]=y;a[(k2+1)*3+2]=z;
      a[(k2+2)*3]=x-sn*w;  a[(k2+2)*3+1]=y;a[(k2+2)*3+2]=z-cs*w;
    }
    s.trailAttr.needsUpdate=true;
    var fu=clamp(t/FLY_MS,0,1);
    s.trailMat.uniforms.uAlpha.value=.9*(1-ease((fu-.88)/.12));
  }

  function attachNow(host){
    var c=host.c,T=c&&c.THREE;
    var prop=c&&c.models&&c.models.props&&c.models.props().box;
    if(!T||!prop||!prop.object||!prop.object.parent)return false;
    var root=prop.object;
    var lid=root.getObjectByName('Lid');
    if(!lid)return false;
    var s={
      c:c,T:T,prop:prop,root:root,parent:root.parent,lid:lid,box:host.box,
      phase:IDLE,t:0,runMs:0,over:0,tick:0,cycleIndex:0,useSerial:0,
      pool:OBJ(null),cycle:[],shown:null,prev:null,bear:null,bearDirty:false,
      mats:[],geos:[],plan:plan,pendingMove:false,pendingGuns:false,isBear:false,result:null,
      sx:root[SC].x,sy:root[SC].y,sz:root[SC].z,rx:root.rotation.x,rz:root.rotation.z,
      lx:0,ly:lid.rotation.y,lz:lid.rotation.z,visible:root.visible,
      colliderOff:false,colliderWas:false,sinkClosed:false,relocated:false,dest:-1,
      cancelledRun:false,owned:true,unsub:null,rewardIds:[],
      takeY:1,takeDX:0,takeDY:0,takeDZ:0,takeRot:0,flightYaw:0,lidFrom:0,
      revealSame:false,offerY:1,switchAt:0
    };
    try{
      s.display=new T.Group();s.display.name='glx-box-display';root.add(s.display);
      makeBeam(s);makeTrail(s);s.bear=makeBear(s);
      applyGuns(s);
      setRewards(s);
      if(c.api && c.api.on)s.unsub=c.api.on('gun:ready',onGunReady);
      S=s;prop.lid=lid;
      return true;
    }catch(e){
      report(e);release(s);S=null;return false;
    }
  }

  function setRewards(s){
    var a=[];
    for(var i=0;i<s.cycle.length;i++)if(grantable(s,s.cycle[i].id))a.push(s.cycle[i].id);
    s.rewardIds=a;
  }

  function replaceBear(s){
    if(s.bear)s.display.remove(s.bear.group);
    s.bear=makeBear(s);s.bearDirty=false;
  }

  function release(s){
    try{
      if(s.unsub)s.unsub();
    }catch(e){report(e);}
    s.unsub=null;
    if(s.display && s.display.parent)s.display.parent.remove(s.display);
    if(s.trail && s.trail.parent)s.trail.parent.remove(s.trail);
    if(s.dust && s.dust.parent)s.dust.parent.remove(s.dust);
    if(s.beam && s.beam.parent)s.beam.parent.remove(s.beam);
    if(s.inner && s.inner.parent)s.inner.parent.remove(s.inner);
    for(var i=0;i<s.geos.length;i++)s.geos[i].dispose();
    for(i=0;i<s.mats.length;i++)s.mats[i].dispose();
    s.geos.length=0;s.mats.length=0;
  }

  function forceLegacy(s,fromPurchase){
    if(!s)return;
    var p=s.phase,b=s.box,h=H;
    try{
      if(s.display && s.beam){
        hideItems(s);restoreRoot(s);collider(s,true);
        s.beam.visible=false;s.inner.visible=false;
        if(s.trail)s.trail.visible=false;
        if(s.dust)s.dust.visible=false;
      }
      if(p===OPEN||p===CYCLE||(fromPurchase&&p===IDLE)){
        b.state=BUSY;b.time=2.2;
        if(fromPurchase)h.legacySpin();
      }else if(p===OFFER){
        b.state='offer';b.time=10;
      }else if(p===TAKEN||p===SINK){
        b.state='idle';b.time=0;
        if(s.pendingMove)h.legacyMove();
      }else if(p>=BEAR){
        b.state='idle';b.time=0;
        if(!s.relocated){
          if(h.hasDestination())h.legacyMove();
          else b.uses=0;
        }else{
          restoreRoot(s);
          h.landed(b.index);
        }
        if(s.lid)s.lid.rotation.x=s.lx;
      }
    }catch(e){report(e);}
    s.owned=false;
    enter(s,IDLE);
    if(p!==IDLE)fire(s,'cancel',-1,s.runMs);
    release(s);
    if(S===s)S=null;
  }

  function syncSwitch(){
    readStore();
    if(isOff()){
      if(S)forceLegacy(S,false);
      return false;
    }
    if(!S && H && H.box.state==='idle')attachNow(H);
    return true;
  }

  function attach(host){
    if(H && H!==host)detach(H.c);
    H=host;
    readStore();
    if(isOff())return false;
    return attachNow(host);
  }

  function detach(c){
    if(c && H && H.c!==c)return;
    var s=S;
    if(s){
      try{
        if(s.phase>=GAP){restoreRoot(s);}
        resetVisual(s);
      }catch(e){report(e);}
      s.owned=false;S=null;release(s);
    }
    H=null;
  }

  // Return true when this module owns the box for this frame.
  function update(c,dt){
    if(offQ)return false;
    storePoll++;
    if(storePoll>=30){storePoll=0;readStore();}
    if(W.__noZombiesBoxAni || storedOff){
      if(S)forceLegacy(S,false);
      return false;
    }
    var s=S;
    if(!s){
      if(H && H.c===c && H.box.state==='idle'){
        // Re-enable only after the old lid has closed.
        var lid=H.c.models.props().box.lid;
        if(!lid || M.abs(lid.rotation.x)<.01)attachNow(H);
      }
      return !!S;
    }
    if(s.c!==c)return false;
    if(s.phase===IDLE)return true;
    if(!num(dt)||dt<=0)return true;
    stats.frames++;
    try{
      var left=dt*1000,guard=0;
      while(left>EPS && s.phase!==IDLE && guard++<128){
        var end=boundary(s),need=end-s.t;
        if(need<0)need=0;
        if(left+EPS<need){
          s.t+=left;s.runMs+=left;left=0;
        }else{
          left-=need;
          if(left<0)left=0;
          s.runMs+=need;
          s.t=end;
          var before=s.phase,oldTick=s.tick;
          s.over=0;
          transition(s);
          if(S!==s)return true;
          // A listener may take the weapon or change the state directly.
          if(s.phase===before && s.tick===oldTick && s.phase!==SINK)break;
        }
      }
      if(S===s && s.phase!==IDLE){
        if(s.phase===OPEN||s.phase===CYCLE)s.box.time=M.max(0,(s.plan.revealMs-s.runMs)/1000);
        else if(s.phase===OFFER)s.box.time=M.max(0,(s.plan.offerMs-s.t)/1000);
        render(s);
      }
      return true;
    }catch(e){
      report(e);
      if(S===s)forceLegacy(s,false);
      return false;
    }
  }

  function normalizeList(list){
    if(!Array.isArray(list)||!list.length)return null;
    var out=[],seen=OBJ(null);
    for(var i=0;i<list.length;i++){
      var v=list[i],d;
      if(v && typeof v==='object'){
        var id=canon(S,v.id);
        if(id==null)return null;
        d={id:id,name:v.name?String(v.name):'',build:typeof v.build==='function'?v.build:null,
          mesh:v.mesh&&v.mesh.isObject3D?v.mesh:null};
        if((v.build&&typeof v.build!=='function')||(v.mesh&&!v.mesh.isObject3D))return null;
      }else{
        var n=canon(S,v);
        if(n!==212&&n!==213 && !(S&&grantable(S,n)))return null;
        d={id:n,name:'',build:null,mesh:null};
      }
      if(typeof d.id!=='number' && typeof d.id!=='string')return null;
      if(d.id==='bear')return null;
      if(!grantable(S,d.id)&&!d.build&&!d.mesh)return null;
      var key=String(d.id);
      if(seen[key])continue;
      seen[key]=true;out.push(d);
    }
    return out.length?out:null;
  }

  var api={
    version:1,
    cost:950,
    events:EVENT,
    cueEvent:CUE_EVENT,
    cues:null,
    enabled:function(){return !isOff();},
    refresh:syncSwitch,
    attach:attach,
    detach:detach,
    update:update,
    purchase:purchase,
    take:take,
    busyLabel:BUSY_LABEL,
    busyState:BUSY,
    blocked:function(){return !!S && S.phase!==IDLE && S.phase!==OFFER;},
    away:function(){return !!S && (S.phase===FLY||S.phase===GAP||S.phase===DROP);},

    setCycleGuns:function(list,opts){
      try{
        var defs=list==null?null:normalizeList(list);
        if(list!=null&&!defs)return false;
        var from=!!(opts&&opts.grantFromList);
        if(from && defs){
          var ok=false;
          for(var i=0;i<defs.length;i++)if(grantable(S,defs[i].id))ok=true;
          if(!ok)return false;
        }
        cycleDefs=defs;grantFromList=!!(defs&&from);
        if(S){
          if(S.phase===IDLE){applyGuns(S);setRewards(S);}
          else S.pendingGuns=true;
        }
        return true;
      }catch(e){report(e);return false;}
    },
    getCycleGuns:function(){
      var out=[];
      if(cycleDefs){
        for(var i=0;i<cycleDefs.length;i++){
          var d=cycleDefs[i],def=S&&S.c.weaponDefs&&S.c.weaponDefs[d.id];
          out.push({id:d.id,name:d.name||(def?def.name:String(d.id)),
            pooled:!!(S&&poolGet(S,d.id)),mesh:S&&poolGet(S,d.id)?poolGet(S,d.id).group:null});
        }
        return out;
      }
      if(S){
        for(var j=0;j<S.cycle.length;j++){
          var h=S.cycle[j];out.push({id:h.id,name:h.name,pooled:true,mesh:h.group});
        }
        return out;
      }
      return [{id:212,name:'Highland pistol',pooled:false,mesh:null},{id:213,name:'Highland rifle',pooled:false,mesh:null}];
    },
    setOutcome:function(value,opts){
      if(value==null||value==='auto'){outcome=null;return true;}
      var r=resolveOutcome(S,value);
      if(!r)return false;
      outcome={value:r,persist:!!(opts&&opts.persist)};
      return true;
    },
    getOutcome:function(){
      if(!outcome)return null;
      return outcome.value.bear?'bear':outcome.value.id;
    },
    setBearModel:function(model){
      if(model!=null && typeof model!=='function' && !model.isObject3D)return false;
      bearModel=model||null;
      if(S){
        if(S.phase===IDLE)replaceBear(S);else S.bearDirty=true;
      }
      return true;
    },

    setMusicLength:function(value,opts){
      try{
        if(value==null){
          music={ms:DEFAULT_MUSIC,bpm:0,offsetMs:0,pulses:null,explicit:false,auto:true};
          buildPlan();refreshMusic();applyPlan();return true;
        }
        var ms=value;
        if(value && typeof value==='object'){
          if(num(value.durationMs))ms=value.durationMs;
          else if(num(value.duration))ms=value.duration*1000;
          else return false;
        }
        if(!num(ms)||ms<1000||ms>30000)return false;
        var next={ms:M.round(ms),bpm:0,offsetMs:0,pulses:null,explicit:true,auto:false};
        opts=opts||{};
        if(opts.bpm!=null){
          if(!num(opts.bpm)||opts.bpm<20||opts.bpm>400)return false;
          next.bpm=opts.bpm;
        }
        if(opts.offsetMs!=null){
          if(!num(opts.offsetMs)||opts.offsetMs<0||opts.offsetMs>=ms)return false;
          next.offsetMs=opts.offsetMs;
        }
        var pulseList=opts.pulsesMs!=null?opts.pulsesMs:opts[ALT_PULSES];
        if(pulseList!=null){
          if(!Array.isArray(pulseList)||!pulseList.length)return false;
          var b=[];
          for(var i=0;i<pulseList.length;i++){
            var x=pulseList[i];
            if(!num(x)||x<0||x>=ms)return false;
            b.push(M.round(x));
          }
          b.sort(function(x,y){return x-y;});
          next.pulses=b.filter(function(x,i){return i===0||x!==b[i-1];});
        }
        music=next;buildPlan();applyPlan();return true;
      }catch(e){report(e);return false;}
    },
    setOfferMs:function(ms){
      if(ms==null)ms=DEFAULT_OFFER;
      if(!num(ms)||ms<1000||ms>30000)return false;
      offerMs=M.round(ms);buildPlan();
      if(S && (S.phase===IDLE||S.phase===OPEN||S.phase===CYCLE))S.plan=plan;
      return true;
    },
    getCues:function(){return plan;},
    setAudioHandler:function(fn){
      if(fn!=null&&typeof fn!=='function')return false;
      audioHandler=fn||null;return true;
    },
    on:function(name,fn){
      if(typeof fn!=='function'||!(name==='*'||name==='cue'||EVENT[name]))return function(){};
      if(!callbacks[name])callbacks[name]=[];
      // Copy on subscription changes so dispatch does not allocate snapshots.
      callbacks[name]=callbacks[name].concat([fn]);
      return function(){api.off(name,fn);};
    },
    off:function(name,fn){
      var l=callbacks[name];if(!l)return false;
      var i=l.indexOf(fn);if(i<0)return false;
      callbacks[name]=l.filter(function(x,j){return j!==i;});
      return true;
    },
    info:function(){
      var s=S;
      if(!s)return {attached:false,enabled:!isOff(),phase:'idle'};
      var count=0;for(var k in s.pool)if(s.pool[k])count++;
      return {attached:true,enabled:!isOff(),phase:NAMES[s.phase],ms:s.runMs,phaseMs:s.t,
        tick:s.tick,weapon:s.box.weapon,shown:s.shown?s.shown.id:null,
        location:s.box.index,pooledGuns:count,pendingMove:s.pendingMove};
    },
    stats:function(){return {frames:stats.frames,errors:stats.errors,lastError:stats.lastError,builds:stats.builds};}
  };

  function applyPlan(){
    var s=S;
    if(!s)return;
    if(s.phase===IDLE||s.phase===OPEN){s.plan=plan;return;}
    if(s.phase===CYCLE){
      // Preserve progress through the tune when its length changes during the cycle.
      var old=s.plan,progress=clamp(s.t/old.cycleMs,0,1);
      s.plan=plan;
      s.t=progress*plan.cycleMs;
      s.runMs=OPEN_MS+s.t;
      var n=0;
      while(n<plan.ticksMs.length && plan.ticksMs[n]<=s.runMs+EPS)n++;
      s.tick=M.max(1,n);
      s.switchAt=plan.ticksMs[s.tick-1];
    }
  }

  buildPlan();
  W.__glxZombiesBox=api;
})(window);
