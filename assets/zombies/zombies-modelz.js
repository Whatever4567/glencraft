(function(W){
 'use strict';
 var S=null;
 function clone(T,o){return T.SkeletonUtils.clone(o);}
 function prep(T,root){
   root.traverse(function(o){
     if(!o.isMesh)return;
     o.frustumCulled=false;
     [].concat(o.material||[]).forEach(function(m){
       if(!m||m.userData.clydePrepared)return;
       m.userData.clydePrepared=true;
       if(m.isMeshStandardMaterial){
         m.metalness=Math.min(m.metalness==null?0:m.metalness,.2);
         m.roughness=Math.max(.55,m.roughness==null?.7:m.roughness);
         if(m.map&&m.emissive&&!m.emissiveMap){
           m.emissive.setRGB(.16,.16,.16);m.emissiveMap=m.map;
         }
       }
     });
   });
 }
 var mod={
  async init(ctx){
   var T=ctx.THREE;
   if(!T.GLTFLoader)throw new Error('Model loader unavailable');
   var loader=new T.GLTFLoader();
   if(W.MeshoptDecoder){await W.MeshoptDecoder.ready;loader.setMeshoptDecoder(W.MeshoptDecoder);}
   S={ctx:ctx,T:T,assets:{},ownedMats:[],ownedTex:[],ownedGeo:[],group:new T.Group()};
   var st=S;
   st.group.name='glx-zombies-modelz';ctx.scene.add(st.group);
   function load(url){return new Promise(function(resolve,reject){loader.load(url,resolve,undefined,function(e){reject(new Error('Could not load '+url));});});}
   var jobs=[];
   ['mystery_box','pack_a_punch','perk_machine','window_barricade'].forEach(function(k){
     jobs.push(load('assets/zombies/models/'+k+'.glb?v=1.2.404').then(function(g){st.assets[k]=g;prep(T,g.scene);}));
   });
   ['walker','runner','crawler','brute'].forEach(function(k){
     var base='assets/zombies/models/';
     jobs.push(Promise.all([
       load(base+'zombie_'+k+'.glb?v=1.2.404'),
       load(base+'lod/zombie_'+k+'_near.glb?v=1.2.404'),
       load(base+'lod/zombie_'+k+'_far.glb?v=1.2.404')
     ]).then(function(gs){
       prep(T,gs[0].scene);
       var mats={};
       gs[0].scene.traverse(function(o){if(o.isMesh)[].concat(o.material).forEach(function(m){mats[m.name]=m;});});
       gs.slice(1).forEach(function(g){g.scene.traverse(function(o){
         if(o.isMesh){
           var replace=function(m){var found=mats[m.name];if(found){m.dispose();return found;}return m;};
           o.material=Array.isArray(o.material)?o.material.map(replace):replace(o.material);
         }
       });});
       st.assets[k]={near:gs[1].scene,far:gs[2].scene,full:gs[0].scene};
     }));
   });
   jobs.push(load('assets/models/hound.glb?v=1.2.398').then(function(g){st.assets.dog=g;}));
   await Promise.all(jobs);
   // Variety faces load after the match is ready so start-up stays the same speed.
   st.varietyPending={};
   ['waitress','female_runner','mechanic','townsman'].forEach(function(k){
     st.varietyPending[k]=load('assets/zombies/models/zombie_'+k+'.glb?v=1.2.404').then(function(g){
       if(!S||S!==st)return;
       prep(T,g.scene);
       st.assets[k]={near:g.scene,far:g.scene,full:g.scene,variety:true};
     }).catch(function(){});
   });
   // v1.2.416: 15 Clydebank, location and rare-round zombies load one at a time in the background,
   // after the match is ready, so start-up speed and phone memory stay the same.
   st.clydePending={};
   (function(){
     var queue=['loc_pub_barman','clydebank_trackie','loc_shop_clerk','clydebank_shopper','loc_transit_driver','clydebank_puffer',
       'loc_chemist_medic','clydebank_shipyard','loc_postie','loc_gym_trainer','loc_garage_attendant','loc_ward_nurse',
       'rare_hazmat','rare_electro','rare_titan_juggernaut'];
     var i=0;
     function step(){
       if(!S||S!==st||i>=queue.length)return;
       var k=queue[i++];
       st.clydePending[k]=load('assets/zombies/models/zombie_'+k+'.glb?v=1.2.416').then(function(g){
         if(!S||S!==st)return;
         prep(T,g.scene);
         st.assets[k]={near:g.scene,far:g.scene,full:g.scene,variety:true,clyde:true};
       }).catch(function(){}).then(function(){setTimeout(step,120);});
     }
     setTimeout(step,1500);
   })();
   if(ctx.signal.aborted){mod.dispose(ctx);return;}
   makeDogMaterial(st);
   ctx.models=mod;
   st.windows={};st.props={};

   var A=ctx.layout;
   function place(kind,d,id){
     var obj=mod.createProp(ctx,kind);
     obj.position.set(d.x,d.y,d.z);obj.rotation.y=d.ry||0;
     st.group.add(obj);st.props[id]={object:obj,data:d,kind:kind};
     st.props[id].collider=addPropCollider(ctx,obj,d);
     return obj;
   }
   place('pack_a_punch',A.packAPunch,'pap');
   A.perks.forEach(function(d){place('perk_machine',d,d.id);});
   A.mysteryBoxes.forEach(function(d,i){
     // One physical box moves between the four locations.
     if(i===0)place('mystery_box',d,'box');
   });
   A.windows.forEach(function(d){
     var obj=mod.createProp(ctx,'window_barricade');
     obj.position.set(d.x,d.y,d.z);
     obj.rotation.y=Math.atan2(-d.nx,-d.nz);
     obj.scale.set(1.33,1.25,1);
     var fr=obj.getObjectByName('Frame');
     if(fr&&fr.isMesh){st.noFrame=st.noFrame||new T.MeshBasicMaterial({visible:false});fr.material=st.noFrame;}
     st.group.add(obj);
     var planks=[];
     obj.traverse(function(o){if(/^Plank_?[1-6]$/.test(o.name))planks.push(o);});
     planks.sort(function(a,b){return a.name.localeCompare(b.name);});
     st.windows[d.id]={data:d,object:obj,planks:planks,boards:6};
   });
   // Load the first-person hands without holding up the start of a match.
   var G=W.__glxZombiesGunsAni;
   if(G&&G.bindFpHands&&ctx.viewScene&&!(G.enabled&&!G.enabled())){
     G.attach(ctx);
     function discardHands(r){
       if(!r)return;
       if(r.parent)r.parent.remove(r);
       var geos=new Set(),mats=new Set(),texs=new Set();
       r.traverse(function(o){
         if(o.geometry)geos.add(o.geometry);
         if(o.material)[].concat(o.material).forEach(function(m){mats.add(m);});
         if(o.isSkinnedMesh&&o.skeleton&&o.skeleton.boneTexture)o.skeleton.dispose();
       });
       mats.forEach(function(m){
         Object.keys(m).forEach(function(k){if(m[k]&&m[k].isTexture)texs.add(m[k]);});
         m.dispose();
       });
       texs.forEach(function(t){t.dispose();});geos.forEach(function(g){g.dispose();});
     }
     st.discardHands=discardHands;
     var anchorPath='assets/zombies/models/fp-hands/grip_anchors.json?v=1.2.414';
     var anchorJob=W.fetch(anchorPath).then(function(r){
       if(!r.ok)throw new Error('Could not load grip anchors');
       return r.json();
     });
     // The animation module includes the grip anchors for offline play.
     anchorJob=anchorJob.catch(function(){return null;});
     Promise.all([load('assets/zombies/models/fp-hands/fp_hands_4k.glb?v=1.2.414'),anchorJob]).then(function(res){
       var hands=res[0].scene;
       if(S!==st||ctx.signal.aborted){discardHands(hands);return;}
       var current=G.fpHandsInfo();
       if(current&&current.bound){discardHands(hands);return;}
       hands.traverse(function(o){if(o.isMesh)o.frustumCulled=false;});
       if(!G.bindFpHands(hands,res[1])){discardHands(hands);return;}
       st.fpHands=hands;
       ctx.viewScene.add(hands);
     }).catch(function(err){if(S===st&&!ctx.signal.aborted)console.warn('[Zombies] First-person hands unavailable',err);});
   }
   st.glow=null;
  },
  createProp(ctx,kind){
   var aliases={box:'mystery_box',pap:'pack_a_punch',perk:'perk_machine',barricade:'window_barricade'};
   kind=aliases[kind]||kind;
   var g=S.assets[kind];if(!g)throw new Error('Unknown prop '+kind);
   var root=new S.T.Group();root.add(g.scene.clone(true));root.name='glx-'+kind;
   return root;
  },
  createZombie(ctx,variant,look){
   var T=S.T,st=S,root=new T.Group();
   if(variant==='dog')return createDog(st);
   var key=(look&&st.assets[look])?look:variant;
   var a=st.assets[key]||st.assets[variant]||st.assets.walker;
   var near=clone(T,a.near),far=clone(T,a.far);
   root.add(near);root.add(far);far.visible=false;
   root.name='glx-zombie-'+(a&&a.variety?key:variant);
   root.userData.variety=a&&a.variety?key:variant;
   if(a&&a.clyde)root.userData.archetype='zombie_'+key;
   var bones={};
   root.traverse(function(o){if(o.isBone){
     var list=bones[o.name]||(bones[o.name]=[]);
     list.push({bone:o,q:o.quaternion.clone()});
   }});
   return {root:root,near:near,far:far,bones:bones};
  },
  hasLook(look){return !!(S&&S.assets[look]&&S.assets[look].variety);},
  updateLod(v,d){
   if(!v||!v.far)return;
   v.near.visible=d<18;v.far.visible=d>=18;
  },
  windows:function(){return S&&S.windows;},
  props:function(){return S&&S.props;},
  setBoards(id,n){
   var w=S.windows[id];if(!w)return;
   w.boards=Math.max(0,Math.min(6,n));
   w.planks.forEach(function(p,i){p.visible=i<w.boards;});
   var c=S.ctx.map.colliders;
   for(var i=0;i<c.length;i++)if(c[i].barricade===id){c[i].disabled=w.boards===0;break;}
  },
  moveBox(i){
   var p=S.props.box,d=S.ctx.layout.mysteryBoxes[i];
   p.data=d;p.object.position.set(d.x,d.y,d.z);p.object.rotation.y=d.ry||0;
   S.props.box.collider.minX=d.x-.85;S.props.box.collider.maxX=d.x+.85;
   S.props.box.collider.minZ=d.z-.5;S.props.box.collider.maxZ=d.z+.5;
   var sideways=Math.abs(Math.sin(d.ry||0))>.5;
   var hx=sideways?.4:.9,hz=sideways?.9:.4;
   Object.assign(p.collider,{minX:d.x-hx,maxX:d.x+hx,minZ:d.z-hz,maxZ:d.z+hz,minY:d.y,maxY:d.y+.8});
   S.ctx.map.reindex(p.collider);
  },
  dispose(ctx){
   if(!S)return;var st=S;S=null;
   if(st.fpHands){
     var HG=W.__glxZombiesGunsAni;
     if(HG&&HG.bindFpHands)HG.bindFpHands(null);
     st.discardHands(st.fpHands);st.fpHands=null;
   }
   if(st.group.parent)st.group.parent.remove(st.group);
   var geos=new Set(),mats=new Set(),texs=new Set();
   Object.keys(st.assets).forEach(function(k){
     var a=st.assets[k],roots=a.scene?[a.scene]:[a.near,a.far,a.full];
     roots.forEach(function(r){if(r)r.traverse(function(o){
       if(o.geometry)geos.add(o.geometry);
       if(o.material)[].concat(o.material).forEach(function(m){mats.add(m);});
     });});
   });
   st.ownedMats.forEach(function(m){mats.add(m);});
   st.ownedTex.forEach(function(t){texs.add(t);});
   st.ownedGeo.forEach(function(g){geos.add(g);});
   mats.forEach(function(m){Object.keys(m).forEach(function(k){if(m[k]&&m[k].isTexture)texs.add(m[k]);});m.dispose();});
   texs.forEach(function(t){t.dispose();});geos.forEach(function(g){g.dispose();});
   ctx.models=null;
  }
 };
 function addPropCollider(ctx,obj,d){
   var b=new ctx.THREE.Box3().setFromObject(obj);
   var c={type:'box',minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z,minY:d.y,maxY:b.max.y};
   ctx.map.addCollider(c);
   return c;
 }

 function makeDogMaterial(st){
   var T=st.T,g=st.assets.dog;
   var c=document.createElement('canvas');c.width=c.height=512;
   var x=c.getContext('2d');x.fillStyle='#302b2b';x.fillRect(0,0,512,512);
   var seed=71;function r(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
   for(var i=0;i<7000;i++){
     var v=25+Math.floor(r()*48);x.fillStyle='rgb('+(v+5)+','+v+','+v+')';
     x.fillRect(r()*512,r()*512,2+r()*8,2+r()*4);
   }
   var e=document.createElement('canvas');e.width=e.height=512;
   var ex=e.getContext('2d');ex.fillStyle='#000';ex.fillRect(0,0,512,512);
   for(var k=0;k<28;k++){
     var px=r()*512,py=r()*512;
     x.beginPath();ex.beginPath();x.moveTo(px,py);ex.moveTo(px,py);
     for(var j=0;j<5;j++){px+=(r()-.5)*55;py+=(r()-.35)*40;x.lineTo(px,py);ex.lineTo(px,py);}
     x.strokeStyle='#8e1720';x.lineWidth=3+r()*5;x.stroke();
     ex.strokeStyle=k%3===0?'#b83c08':'#420806';ex.lineWidth=2;ex.stroke();
   }
   var map=new T.CanvasTexture(c),em=new T.CanvasTexture(e);
   [map,em].forEach(function(t){if(T.SRGBColorSpace)t.colorSpace=T.SRGBColorSpace;else t.encoding=T.sRGBEncoding;st.ownedTex.push(t);});
   st.dogMat=new T.MeshStandardMaterial({map:map,color:0xffffff,roughness:.82,metalness:0,emissive:0xff5a20,emissiveMap:em,emissiveIntensity:.8});
   st.eyeMat=new T.MeshBasicMaterial({color:0xffc21a});
   st.ownedMats.push(st.dogMat,st.eyeMat);

   var glow=document.createElement('canvas');glow.width=glow.height=64;
   var gg=glow.getContext('2d'),gr=gg.createRadialGradient(32,32,0,32,32,32);
   gr.addColorStop(0,'rgba(255,150,40,.9)');gr.addColorStop(.35,'rgba(255,70,10,.35)');gr.addColorStop(1,'rgba(255,30,0,0)');
   gg.fillStyle=gr;gg.fillRect(0,0,64,64);
   st.glowTex=new T.CanvasTexture(glow);st.ownedTex.push(st.glowTex);
   st.auraMat=new T.SpriteMaterial({map:st.glowTex,transparent:true,opacity:.32,blending:T.AdditiveBlending,depthWrite:false});
   st.ownedMats.push(st.auraMat);

   // Normalize the existing Glencraft Comet Collie in a wrapper.
   g.scene.updateMatrixWorld(true);
   var box=new T.Box3().setFromObject(g.scene),size=box.getSize(new T.Vector3());
   st.dogScale=1.05/Math.max(.001,size.y);
   st.dogBox=box;
 }
 function createDog(st){
   var T=st.T,root=new T.Group(),g=st.assets.dog;
   var model=clone(T,g.scene),wrap=new T.Group();
   model.traverse(function(o){if(o.isMesh){o.material=st.dogMat;o.frustumCulled=false;}});
   var box=st.dogBox,center=box.getCenter(new T.Vector3());
   wrap.scale.setScalar(st.dogScale);
   model.position.set(-center.x,-box.min.y,-center.z);
   wrap.add(model);root.add(wrap);
   root.updateMatrixWorld(true);

   var head=null,tailEnd=null;
   model.traverse(function(o){
     if(o.name==='Head')head=o;
     if(o.name==='Tail_end')tailEnd=o;
   });
   // Face the model's forward axis toward local +Z.
   var hp=new T.Vector3(),tp=new T.Vector3();
   if(head&&tailEnd){
     head.getWorldPosition(hp);tailEnd.getWorldPosition(tp);
     var angle=Math.atan2(hp.x-tp.x,hp.z-tp.z);
     wrap.rotation.y=-angle;
   }
   root.updateMatrixWorld(true);
   if(head){
     head.getWorldPosition(hp);
     var end=model.getObjectByName('Head_end');
     var ep=hp.clone();if(end)end.getWorldPosition(ep);
     var eyeGeo=st.eyeGeo;
     if(!eyeGeo){eyeGeo=st.eyeGeo=new T.SphereGeometry(.045,10,8);st.ownedGeo.push(eyeGeo);}
     [-1,1].forEach(function(s){
       var eye=new T.Mesh(eyeGeo,st.eyeMat);
       var p=hp.clone().lerp(ep,.48);
       p.x+=s*.13;p.y+=.07;
       root.worldToLocal(p);
       // Attach to the animated head while preserving the model's world placement.
       root.add(eye);eye.position.copy(p);root.updateMatrixWorld(true);head.attach(eye);
     });
   }
   var aura=new T.Sprite(st.auraMat);aura.position.set(0,.65,0);aura.scale.set(1.8,1.5,1);root.add(aura);
   var pts=[],N=14;
   for(var i=0;i<N;i++)pts.push(0,0,0);
   var pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pts,3));st.ownedGeo.push(pg);
   if(!st.emberMat){st.emberMat=new T.PointsMaterial({color:0xff8a25,size:.09,map:st.glowTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false});st.ownedMats.push(st.emberMat);}
   var embers=new T.Points(pg,st.emberMat);embers.frustumCulled=false;root.add(embers);
   var dogRest=[];
   model.traverse(function(o){if(o.isBone)dogRest.push({bone:o,q:o.quaternion.clone()});});
   var mixer=new T.AnimationMixer(model),actions={};
   g.animations.forEach(function(c){actions[c.name]=mixer.clipAction(c);});
   var current=null;
   function play(name){
     if(current===name||!actions[name])return;
     var next=actions[name];next.reset().setEffectiveWeight(1).play();
     if(current&&actions[current])next.crossFadeFrom(actions[current],.15,false);
     current=name;
   }
   play('run');
   root.name='glx-zombie-dog-comet-collie';
   root.userData.sourceMob='nm28';
   root.userData.dogRest=dogRest;
   return {root:root,wrap:wrap,dog:true,animate:function(e,dt,t){
     var playerPos=arguments[3];
     var AN=W.__glxZombiesAni,custom=false;
     if(AN&&AN.poseDedicated&&playerPos){
       if(!e.zgSpawnSeen&&AN.enabled()){e.zgSpawnSeen=true;AN.triggerSpawn(e);}
       custom=AN.poseDedicated(e,playerPos,dt);
     }
     if(e.dead){
       aura.visible=false;embers.visible=false;
       if(custom)return;
       root.children[0].rotation.z=Math.min(Math.PI/2,root.children[0].rotation.z+dt*5);mixer.stopAllAction();return;
     }
     if(!custom){
       play(e.lunge>0?'attack':(e.moving?'run':'idle'));
       mixer.update(dt*(e.moving?1.25:1));
     }
     var a=pg.attributes.position;
     for(var i=0;i<N;i++){
       var f=(t*1.3+i/N)%1,ang=i*2.399+t*2;
       a.setXYZ(i,Math.cos(ang)*.35,.2+f*1.2,Math.sin(ang)*.65);
     }
     a.needsUpdate=true;
   }};
 }
 if(W.__glxZombies&&W.__glxZombies.register)W.__glxZombies.register('modelz',mod);
 else(W.__glxZombiesQueue=W.__glxZombiesQueue||[]).push(['modelz',mod]);
})(window);
