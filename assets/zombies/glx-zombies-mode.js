(function(W){
 'use strict';
 // Multi-level Clyde Shopping Centre adaptation of the Bugz round engine.
 var G=null;
 function cue(name,data){if(G&&G.c.audio)G.c.audio.cue('muzic.'+name,data||{});}
 function audio(){return W.__glxZombiesAudio||null;}
 function dist(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
 function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
 function vec(a){return new G.T.Vector3(a[0],a[1],a[2]);}
 function banner(title,sub,seconds){
   if(!G)return;
   G.bannerTitle.textContent=title;G.bannerSub.textContent=sub||'';
   G.banner.hidden=false;G.bannerTime=seconds||3;
 }
 function points(n,reason){
   if(n>0){
     n=Math.round(n*(G.doubleTime>0?2:1));
     G.c.game.points+=n;
     G.c.game.totalPoints=(G.c.game.totalPoints||0)+n;
   }
 }
 function spend(n){
   if(G.c.game.points<n){cue('denied');banner('NOT ENOUGH POINTS',n+' points needed',1.4);return false;}
   G.c.game.points-=n;cue('buy');return true;
 }
 function alive(){var n=0;for(var i=0;i<G.zombies.length;i++)if(!G.zombies[i].dead)n++;return n;}

 function makeOverlay(c){
   var st=document.createElement('style');
   st.textContent='#clydeBanner{position:absolute;left:50%;top:15%;transform:translateX(-50%);width:90%;text-align:center;pointer-events:none;text-shadow:0 2px 8px #000,0 0 22px #a20;color:#ffddd0;font-family:Impact,Arial,sans-serif;z-index:2147483002}'+
    '#clydeBanner b{display:block;font-size:clamp(25px,5vw,52px);letter-spacing:.08em}#clydeBanner span{display:block;font:600 14px Arial,sans-serif;letter-spacing:.12em}'+
    '#clydeFlash{position:fixed;inset:0;background:radial-gradient(circle,rgba(255,130,50,.65),rgba(180,20,0,.35));opacity:0;pointer-events:none;z-index:2147483001}';
   c.hud.appendChild(st);
   var b=document.createElement('div');b.id='clydeBanner';b.hidden=true;
   var title=document.createElement('b'),sub=document.createElement('span');b.appendChild(title);b.appendChild(sub);c.hud.appendChild(b);
   var f=document.createElement('div');f.id='clydeFlash';c.hud.appendChild(f);
   G.banner=b;G.bannerTitle=title;G.bannerSub=sub;G.flash=f;
 }

 function restoreAtmosphere(){
   if(!G)return;
   var c=G.c,V=W.__glxZombiesVisuals;
   if(V)V.setFogDensity(G.baseFog);
   if(c.scene.fog&&G.fogColor)c.scene.fog.color.copy(G.fogColor);
   G.fogMix=0;G.flashTime=0;
   if(G.flash)G.flash.style.opacity='0';
   G.zombieLight.intensity=G.baseLight;
 }
 function beginRound(r){
   var c=G.c,g=c.game;
   g.round=r;g.dogRound=r>0&&r%5===0;
   G.intermission=0;G.spawnTimer=r===1?.7:.8;
   var counts=[0,8,11,16,22,28];
   G.total=g.dogRound?Math.min(16,6+Math.floor(r/5)*2):(r<=5?counts[r]:Math.min(60,24+(r-5)*4));
   G.toSpawn=G.total;g.remaining=G.total;
   G.maxAmmoDropped=false;
   if(G.v2)G.v2.beginRound(r);
   else Object.keys(G.windows).forEach(function(id){
     var w=G.windows[id];
     if(w.boards===0)c.models.setBoards(id,3);
   });
   if(g.dogRound){
     G.savedFog=c.scene.fog?c.scene.fog.color.clone():null;
     G.flashTime=1.1;
     banner('FETCH ME THEIR SOULS','DOG ROUND '+r,4);
     var a=audio();if(a)a.playDogRoundStart(r);
   }else{
     restoreAtmosphere();
     banner('ROUND '+r,r===1?'Singer entrance: along, then down escalators':'Hold out against the horde',3.4);
     cue('roundStart',{round:r});
   }
   c.api.emit('round:start',{round:r,dogRound:g.dogRound});
 }
 function endRound(){
   var c=G.c;
   G.intermission=5;
   if(c.game.dogRound){
     var a=audio();if(a)a.playDogRoundEnd(c.game.round);
     restoreAtmosphere();
   }else cue('roundEnd',{round:c.game.round});
   banner('ROUND '+c.game.round+' SURVIVED','Get ready for the next round',3);
   if(G.v2)G.v2.endRound(c.game.round);
 }

 function chooseWindow(){
   var c=G.c,p=c.player.position,list=[];
   Object.keys(G.windows).forEach(function(id){
     var w=G.windows[id],d=w.data;
     if(!G.unlocked[d.zone])return;
     var occupied=G.zombies.filter(function(z){return !z.dead&&z.window===w&&z.state!=='hunt';}).length;
     if(occupied>=2)return;
     var dd=Math.hypot(d.x-p.x,d.z-p.z)+Math.abs(d.y-p.y)*2;
     var ni=c.map.nearest(d.inside[0],d.inside[1],d.inside[2],2);
     if(ni<0)return;
     list.push({w:w,d:dd});
   });
   list.sort(function(a,b){return a.d-b.d;});
   if(!list.length)return null;
   return list[Math.floor(Math.random()*Math.min(4,list.length))].w;
 }
 function directSpot(){
   var c=G.c,p=c.player.position;
   for(var tries=0;tries<45;tries++){
     var a=Math.random()*Math.PI*2,r=7+Math.random()*9;
     var x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
     var y=c.map.groundAt(x,z,p.y+.1);
     if(Math.abs(y-p.y)>1.2||c.map.blocked(x,z,y,.45))continue;
     var zone=c.map.zoneAt(x,y,z);if(!G.unlocked[zone])continue;
     var id=c.map.nearest(x,y,z,1);if(id<0)continue;
     return new G.T.Vector3(x,y,z);
   }
   var w=chooseWindow();
   if(w)return vec(w.data.inside);
   return null;
 }
 function spawn(kind,position){
   var c=G.c,T=G.T,r=c.game.round;
   if(c.game.dogRound)kind='dog';
   var lookKind=null;
   if(kind==='waitress'||kind==='mechanic'||kind==='townsman'){lookKind=kind;kind='walker';}
   else if(kind==='female_runner'){lookKind=kind;kind='runner';}
   if(!kind||(!c.game.dogRound&&kind==='dog')){
     var roll=Math.random();
     kind=r>=5&&roll<.09?'brute':r>=3&&roll<.25?'crawler':r>=3&&roll<.62?'runner':roll<.15?'runner':'walker';
   }
   var w=null,pos=position?new T.Vector3(position[0],position[1],position[2]):null;
   if(!pos){
     if(kind==='dog')pos=directSpot();
     else{w=chooseWindow();if(w)pos=vec(w.data.outside);else return null;}
   }
   if(!pos)return null;
   var look=kind;
   if(kind!=='dog'&&c.models.hasLook){
     var faces=kind==='runner'?['female_runner','runner']:kind==='walker'?['waitress','mechanic','townsman','walker']:[];
     var ready=faces.filter(function(k){return k===kind||c.models.hasLook(k);});
     if(ready.length>1)look=ready[Math.floor(Math.random()*ready.length)];
   }
   if(lookKind)look=lookKind;
   // v1.2.416 Clydebank locals and location workers join the horde once their model has loaded.
   var rareLook=null;
   if(!lookKind&&kind!=='dog'&&kind!=='crawler'&&c.models.hasLook){
     var wid=w&&w.data&&w.data.id||'';
     var zonePool=wid==='hole_east_arm_north'?['loc_pub_barman','loc_gym_trainer','clydebank_trackie','clydebank_puffer']
       :wid==='hole_concourse_south'?['loc_chemist_medic','loc_ward_nurse','loc_shop_clerk','clydebank_shopper']
       :wid==='hole_arch_north'||wid==='hole_walkway_north'?['loc_transit_driver','loc_postie','clydebank_shipyard','clydebank_trackie','loc_garage_attendant']
       :['clydebank_trackie','clydebank_shipyard','clydebank_shopper','clydebank_puffer','loc_shop_clerk','loc_postie'];
     var zoneReady=zonePool.filter(function(k){return c.models.hasLook(k);});
     if(zoneReady.length&&Math.random()<.42)look=zoneReady[Math.floor(Math.random()*zoneReady.length)];
     var rarePick=r>=20&&Math.random()<.10?'rare_titan_juggernaut':r>=15&&Math.random()<.12?'rare_electro':r>=10&&Math.random()<.14?'rare_hazmat':null;
     if(rarePick&&c.models.hasLook(rarePick)){
       rareLook=rarePick;look=rarePick;
       if(rarePick==='rare_titan_juggernaut')kind='brute';
     }
   }
   var v=c.models.createZombie(c,kind,look);
   var root=v.root;root.position.copy(pos);G.group.add(root);
   var base=kind==='dog'?65:kind==='crawler'?65:kind==='runner'?80:kind==='brute'?260:100;
   var scale=r<=9?1+(r-1)*.45:4.6*Math.pow(1.1,r-9);
   var speed=kind==='dog'?Math.min(5.6,4.4+r*.06):kind==='runner'?Math.min(4.1,2.65+r*.1):kind==='crawler'?1.25:kind==='brute'?1.65:Math.min(2.5,1.35+r*.12);
   speed*=.92+Math.random()*.16;
   // v1.2.402: varieties are not just skins.
   if(look==='female_runner')speed*=1.12;
   else if(look==='waitress')speed*=1.05;
   else if(look==='mechanic'){base*=1.35;speed*=.92;}
   else if(look==='townsman'){base*=1.15;}
   if(rareLook==='rare_hazmat'){base*=1.6;speed*=.9;}
   else if(rareLook==='rare_electro'){base*=1.8;speed*=1.15;}
   else if(rareLook==='rare_titan_juggernaut'){base*=3.2;speed*=.85;root.scale.setScalar(1.12);}
   var e={id:++G.serial,kind:kind,g:root,root:root,v:v,hp:Math.round(base*scale),maxHp:Math.round(base*scale),
     dead:false,alive:true,speed:speed,runner:kind==='runner',state:w?'barrier':'hunt',window:w,
     rip:0,cross:0,attack:1,path:null,pathTime:Math.random()*.3,fall:0,moving:false,
     phase:Math.random()*6,lunge:0,lungeCd:1.5+Math.random(),stuck:0,age:0,rippingBoard:false,
     isCodZombie:kind!=='dog',head:null,look:look,rare:rareLook};
   // Bind the animation module to named pivots is not needed for the skinned rig.
   root.userData.glxZombie=e;
   G.zombies.push(e);
   if(G.v2)G.v2.tune(e,r);
   if(kind!=='dog'){
     // The dedicated animation adapter drives these skinned bones.
   }else{
     G.flashTime=Math.max(G.flashTime,.18);
   }
   return e;
 }
 function remove(e){
   if(W.__glxZombiesAni&&W.__glxZombiesAni.releaseMob)W.__glxZombiesAni.releaseMob(e);
   if(e.root.parent)e.root.parent.remove(e.root);
   e.root.traverse(function(o){if(o.isSkinnedMesh&&o.skeleton)o.skeleton.boneTexture&&o.skeleton.dispose&&o.skeleton.dispose();});
   var i=G.zombies.indexOf(e);if(i>=0)G.zombies.splice(i,1);
 }

 function damage(e,amount,head){
   if(G.v2)return G.v2.damage(e,amount,head);
   if(!e||e.dead||G.over)return;
   if(G.instaTime>0)amount=e.hp;
   e.hp-=amount;e.flinch=.25;
   points(10,'hit');
   if(e.hp<=0)kill(e,head);
 }
 function kill(e,head){
   if(G.v2)return G.v2.kill(e,head);
   if(e.dead)return;
   e.dead=true;e.alive=false;e.hp=0;e.fall=0;
   G.c.game.kills++;if(head)G.c.game.headshots=(G.c.game.headshots||0)+1;
   points(head?100:60,'kill');
   var c=G.c;
   if(e.kind==='dog'){
     var a=audio();if(a)a.playZombieDog('death',{dist:dist(e.root.position,c.player.position),mob:e});
     if(c.game.dogRound&&G.toSpawn===0&&alive()===0&&!G.maxAmmoDropped){
       G.maxAmmoDropped=true;drop(e.root.position,'maxammo',true);restoreAtmosphere();
     }
   }
   if(!(c.game.dogRound&&G.maxAmmoDropped&&e.kind==='dog')){
     if(Math.random()<.085){
       var kinds=['maxammo','instakill','double','carpenter','nuke'];
       drop(e.root.position,kinds[Math.floor(Math.random()*kinds.length)],false);
     }
   }
 }
 function drop(pos,kind,guaranteed){
   var T=G.T,group=new T.Group();
   var colors={maxammo:0xbce58b,instakill:0x72ff9b,double:0xffd54b,carpenter:0x75ceff,nuke:0xff7733};
   var labels={maxammo:'MAX AMMO',instakill:'INSTA-KILL',double:'DOUBLE POINTS',carpenter:'CARPENTER',nuke:'NUKE'};
   var c=document.createElement('canvas');c.width=256;c.height=128;var x=c.getContext('2d');
   x.fillStyle='rgba(15,25,12,.88)';x.fillRect(0,0,256,128);
   x.strokeStyle='#'+new T.Color(colors[kind]).getHexString();x.lineWidth=6;x.strokeRect(3,3,250,122);
   x.fillStyle=x.strokeStyle;x.textAlign='center';x.textBaseline='middle';
   if(kind==='maxammo'){
     for(var i=0;i<3;i++){x.fillRect(92+i*28,17,15,48);}
   }else{x.beginPath();x.arc(128,43,27,0,Math.PI*2);x.fill();}
   x.font='bold 30px Arial';x.fillText(labels[kind],128,96,240);
   var tex=new T.CanvasTexture(c);
   var mat=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false});
   var sprite=new T.Sprite(mat);sprite.scale.set(1.5,.75,1);group.add(sprite);
   group.position.set(pos.x,pos.y+.8,pos.z);G.group.add(group);
   G.drops.push({kind:kind,label:labels[kind],object:group,life:guaranteed?45:25,baseY:pos.y,guaranteed:!!guaranteed,tex:tex,mat:mat});
 }
 function clearDrop(d){
   G.group.remove(d.object);d.tex.dispose();d.mat.dispose();
   var i=G.drops.indexOf(d);if(i>=0)G.drops.splice(i,1);
 }
 function collect(d){
   if(G.v2)return G.v2.collect(d);
   var c=G.c,type=d.kind;clearDrop(d);cue('powerup');
   if(type==='maxammo'){c.guns.refill();c.game.grenades={lethal:4,tactical:3};}
   else if(type==='instakill')G.instaTime=25;
   else if(type==='double')G.doubleTime=25;
   else if(type==='carpenter'){
     Object.keys(G.windows).forEach(function(id){c.models.setBoards(id,6);});points(200);
   }else if(type==='nuke'){
     G.zombies.slice().forEach(function(z){if(!z.dead)kill(z,false);});
   }
   banner(d.label,'',1.8);
   var name={maxammo:'MAX AMMO',instakill:'INSTA-KILL',double:'DOUBLE POINTS',carpenter:'CARPENTER'}[type];
   if(name&&W.__zombiesUI)W.__zombiesUI.setPowerup(name,type==='instakill'||type==='double'?25:3);
 }
 function hurt(n){
   if(G.v2)return G.v2.hurt(n);
   if(!G||G.over||G.invulnerable)return;
   var p=G.c.player;
   p.health-=n;G.hurtTime=0;
   G.c.api.emit('player:damage',{intensity:Math.min(1,.45+n/70)});
   if(p.health<=0){
     var idx=G.c.game.perks.indexOf('quickrevive');
     if(idx>=0){
       G.c.game.perks.splice(idx,1);p.health=p.maxHealth;
       banner('QUICK REVIVE','Back on your feet',2);return;
     }
     p.health=0;G.over=true;
     G.c.api.gameOver({round:G.c.game.round,kills:G.c.game.kills,points:G.c.game.points,
       headshots:G.c.game.headshots||0,time:G.c.time});
   }
 }

 // ---------- Animation ----------
 var AX,tmpQ,parentQ,rootQ;
 function rotateBone(e,name,x,y,z){
   var list=e.v.bones&&e.v.bones[name];if(!list)return;
   var T=G.T;
   if(!AX){AX=new T.Vector3();tmpQ=new T.Quaternion();parentQ=new T.Quaternion();rootQ=new T.Quaternion();}
   for(var i=0;i<list.length;i++){
     var rec=list[i],b=rec.bone;
     b.quaternion.copy(rec.q);
     var angle=Math.abs(x)+Math.abs(y)+Math.abs(z);if(angle<.0001)continue;
     // Convert axes expressed in the character's root space into the parent bone space.
     b.parent.getWorldQuaternion(parentQ);e.root.getWorldQuaternion(rootQ);
     var inv=parentQ.invert().multiply(rootQ);
     var len=Math.hypot(x,y,z);
     AX.set(x/len,y/len,z/len).applyQuaternion(inv).normalize();
     tmpQ.setFromAxisAngle(AX,len);
     b.quaternion.premultiply(tmpQ);
     b.updateMatrixWorld(true);
   }
 }
 function animate(e,dt,t){
   var c=G.c,A=W.__glxZombiesAni;
   e.flinch=Math.max(0,(e.flinch||0)-dt);
   if(e.kind==='dog'){e.v.animate(e,dt,t,c.player.position);return;}
   var d=dist(e.root.position,c.player.position);
   c.models.updateLod(e.v,d);
   e.root.visible=d<75&&!e.v2hidden;
   if(d>55)return;
   if(A&&A.poseDedicated){
     if(!e.zgSpawnSeen){e.zgSpawnSeen=true;if(A.enabled()&&e.state==='hunt')A.triggerSpawn(e);}
     if(A.poseDedicated(e,c.player.position,dt))return;
   }
   e.root.updateMatrixWorld(true);
   if(A&&A.samplePose){
     var desired=e.rippingBoard?'rip_board':e.speed>2.3?'sprint':'walk';
     if(!e.dead&&e.animState!==desired){A.setZombieState(e,desired);e.animState=desired;}
     var q=A.samplePose(e,c.player.position,dt);
     if(q){
       if(!e.armSides){
         e.armSides={};
         ['L','R'].forEach(function(side){
           var list=e.v.bones['upper_arm'+side],fore=e.v.bones['forearm'+side];
           if(list&&fore){
             var a=e.root.worldToLocal(list[0].bone.getWorldPosition(new G.T.Vector3()));
             var b=e.root.worldToLocal(fore[0].bone.getWorldPosition(new G.T.Vector3()));
             var dir=b.sub(a).normalize();
             e.armSides[side]={x:dir.x,y:dir.y,z:dir.z};
           }
         });
       }
       if(e.dead){
         e.v.near.rotation.x=q.gx;e.v.far.rotation.x=q.gx;
         return;
       }
       // Bring the sculpted rig into a reaching pose, then apply the shared BO3 motion.
       ['L','R'].forEach(function(side){
         var arm=e.armSides[side];if(!arm)return;
         var sx=arm.x>=0?1:-1;
         var pose=e.kind==='crawler'?0:
           0;
         // Map the rest direction toward a forward-and-down reaching direction.
         var ax=side==='L'?q.alx:q.arx;
         var az=side==='L'?q.alz:q.arz;
         aimArm(e,side,new G.T.Vector3(sx*.20+az*.15,e.kind==='crawler'?-.25:-.48,1),ax);
       });
       if(e.kind==='crawler')return;
       rotateBone(e,'spine001',q.bx,0,q.gz*.5);
       rotateBone(e,'head',q.hx,q.hy,q.hz);
       // Negative X rotation swings a downward limb toward +Z.
       rotateBone(e,'thighR',q.lrx,0,q.lrz);
       rotateBone(e,'thighL',q.llx,0,0);
       rotateBone(e,'shinR',Math.max(0,q.lrx)*.7,0,0);
       rotateBone(e,'shinL',Math.max(0,q.llx)*.7,0,0);
     }
   }
 }
 function aimArm(e,side,target,swing){
   var T=G.T,up=e.v.bones['upper_arm'+side],fore=e.v.bones['forearm'+side];
   if(!up||!fore)return;
   var tx=target.x,ty=target.y+Math.sin(swing)*.55,tz=target.z;
   for(var i=0;i<up.length;i++){
     var rec=up[i],b=rec.bone,child=fore[i]&&fore[i].bone;
     b.quaternion.copy(rec.q);b.updateMatrixWorld(true);
     if(!child)continue;
     var origin=b.getWorldPosition(new T.Vector3());
     var current=child.getWorldPosition(new T.Vector3()).sub(origin).normalize();
     var want=new T.Vector3(tx,ty,tz).normalize().applyQuaternion(e.root.getWorldQuaternion(new T.Quaternion()));
     var delta=new T.Quaternion().setFromUnitVectors(current,want);
     var world=b.getWorldQuaternion(new T.Quaternion());
     var parent=b.parent.getWorldQuaternion(new T.Quaternion()).invert();
     b.quaternion.copy(parent.multiply(delta.multiply(world)));
     b.updateMatrixWorld(true);
   }
 }

 function stepTo(e,target,speed,dt){
   var c=G.c,p=e.root.position,dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
   if(d<.001){e.moving=false;return 0;}
   var step=Math.min(d,speed*dt),ox=p.x,oz=p.z;
   c.map.moveEntity(p,p.x+dx/d*step,p.z+dz/d*step,.25,false);
   var h=c.map.groundAt(p.x,p.z,p.y+.05);
   if(p.y-h>1){p.y=Math.max(h,p.y-9*dt);}else p.y=h;
   var moved=Math.hypot(p.x-ox,p.z-oz);
   e.moving=moved>.0001;
   if(!e.moving)e.stuck+=dt;else e.stuck=Math.max(0,e.stuck-dt);
   var a=Math.atan2(dx,dz),diff=Math.atan2(Math.sin(a-e.root.rotation.y),Math.cos(a-e.root.rotation.y));
   e.root.rotation.y+=diff*Math.min(1,dt*10);
   return moved;
 }
 function traceSphere(o,d,x,y,z,r){
   var lx=x-o.x,ly=y-o.y,lz=z-o.z,t=lx*d.x+ly*d.y+lz*d.z;
   if(t< -r)return Infinity;
   var dd=lx*lx+ly*ly+lz*lz-t*t;
   if(dd>r*r)return Infinity;
   return Math.max(0,t-Math.sqrt(r*r-dd));
 }
 function shootTrace(o,d,range){
   var c=G.c,best=c.map.rayDistance(o,d,range),hit=null;
   for(var i=0;i<G.zombies.length;i++){
     var e=G.zombies[i];if(e.dead)continue;
     var p=e.root.position;
     var circles;
     if(e.kind==='dog'){
       circles=[[0,.62,0,.55,false],[Math.sin(e.root.rotation.y)*.7,.85,Math.cos(e.root.rotation.y)*.7,.28,true]];
     }else if(e.kind==='crawler'){
       circles=[[0,.33,0,.43,false],[Math.sin(e.root.rotation.y)*.5,.52,Math.cos(e.root.rotation.y)*.5,.23,true]];
     }else{
       var s=e.kind==='brute'?1.21:1;
       circles=[[0,.5*s,0,.39*s,false],[0,1.05*s,0,.43*s,false],[0,1.35*s,0,.38*s,false],[0,1.65*s,0,.235*s,true]];
     }
     for(var k=0;k<circles.length;k++){
       var q=circles[k],t=traceSphere(o,d,p.x+q[0],p.y+q[1],p.z+q[2],q[3]);
       if(t<best){best=t;hit={entity:e,headshot:q[4],distance:t,point:o.clone().addScaledVector(d,t),object:e.root};}
     }
   }
   if(!hit&&best<range)hit={distance:best,point:o.clone().addScaledVector(d,best),entity:null,headshot:false};
   return hit;
 }

 function updateEnemy(e,dt){
   var c=G.c,p=c.player.position,pos=e.root.position;
   e.age+=dt;
   if(e.dead){e.fall+=dt;if(e.fall>1.5)remove(e);return;}
   e.attack-=dt;e.lungeCd-=dt;
   if(e.stun>0){
     if(W.__glxZombiesAni&&W.__glxZombiesAni.cancelMelee&&W.__glxZombiesAni.enabled&&W.__glxZombiesAni.enabled())W.__glxZombiesAni.cancelMelee(e);
     e.stun-=dt;e.moving=false;return;
   }
   var d=dist(pos,p),dy=Math.abs(p.y-pos.y);
   var ZA=W.__glxZombiesAni,fair=!!(ZA&&ZA.meleeStep&&ZA.enabled&&ZA.enabled());
   if(ZA&&ZA.speedStep)ZA.speedStep(e,c.game.round);
   if(e.v2slow>0)dt*=.3;
   if(e.state==='barrier'&&G.v2&&e.window.v2){G.v2.barrierStep(e,dt);return;}
   if(e.state==='barrier'){
     var w=e.window,inside=vec(w.data.inside),outside=vec(w.data.outside);
     e.root.rotation.y=Math.atan2(inside.x-outside.x,inside.z-outside.z);
     e.moving=false;
     if(w.boards>0){
       e.rippingBoard=true;e.rip+=dt;
       var zRipT=(ZA&&ZA.barrierRipDuration&&ZA.enabled&&ZA.enabled())?ZA.barrierRipDuration(e,c.game.round):(e.kind==='brute'?.25:.55);
       e.ripProgress=Math.min(1,e.rip/zRipT);
       if(e.rip>zRipT){
         e.rip=0;e.ripProgress=0;c.models.setBoards(w.data.id,w.boards-1);
       }
       return;
     }
     e.rippingBoard=false;e.state='cross';e.cross=0;
   }
   if(e.state==='cross'){
     e.cross=Math.min(1,e.cross+dt*e.speed/2.55);
     var a=vec(e.window.data.outside),b=vec(e.window.data.inside);
     pos.lerpVectors(a,b,e.cross);e.moving=true;
     // Finish crossing even if the player repairs the barrier behind the enemy.
     if(e.cross>=1){e.state='hunt';e.window=null;}
     return;
   }
   if(fair){
     if(e.lunge>0){e.lunge=0;var zl=e.v['wr'+'ap'];if(zl)zl.position.y=0;}
     var zr=ZA.meleeStep(e,p,dt,!G.over&&e.age>=.55);
     if(zr>=0){
       var zc=ZA.combat;
       if(zc.started&&e.kind==='dog'){var au=audio();if(au)au.playZombieDog('lunge',{dist:d,mob:e});}
       if(zc.leap>0){
         var ox=pos.x,oz=pos.z;
         c.map.moveEntity(pos,pos.x+Math.sin(zc.yaw)*zc.leap,pos.z+Math.cos(zc.yaw)*zc.leap,.25,false);
         var gh=c.map.groundAt(pos.x,pos.z,pos.y+.05);
         if(pos.y-gh>1)pos.y=Math.max(gh,pos.y-9*dt);else pos.y=gh;
         e.moving=Math.hypot(pos.x-ox,pos.z-oz)>.0001;
       }
       if(zc.contact){
         if(ZA.checkMelee(e,p)&&c.map.clearLine(pos,p,.05)){
           // A pack cannot land several separate strikes in the same instant.
           if(!(G.zgGraceUntil>G.c.time) || G.zgGraceUntil>G.c.time+.31){
             hurt(e.kind==='brute'?38:e.kind==='dog'?25:20);
             G.zgGraceUntil=G.c.time+.30;
           }
         }
       }
       if(zc.leap>0)return;
       if(zr===1||zr===2||zr===4){
         e.moving=false;
         if(zr===4||zr===1)e.root.rotation.y=zc.yaw;
         return;
       }
     }
   }
   var reach=e.kind==='dog'?1.35:e.kind==='brute'?1.8:1.45;
   if(!fair&&d<reach&&dy<1.35){
     e.moving=false;e.root.rotation.y=Math.atan2(p.x-pos.x,p.z-pos.z);
     e.lunge=0;
     if(e.attack<=0){
       e.attack=e.kind==='dog'?1.05:1.2;e.attackAnim=.45;
       if(W.__glxZombiesAni&&e.kind!=='dog')W.__glxZombiesAni.triggerSwipe(e);
       hurt(e.kind==='brute'?38:e.kind==='dog'?25:20);
     }
     return;
   }
   if(e.kind==='dog'&&!fair){
     if(e.lunge>0){
       e.lunge-=dt;
       stepTo(e,p,8.5,dt);
       pos.y=c.map.groundAt(pos.x,pos.z,pos.y+.1);
       e.v.wrap.position.y=Math.sin(Math.max(0,e.lunge)/.4*Math.PI)*.4;
       if(e.lunge<=0)e.v.wrap.position.y=0;
       return;
     }
     if(d<5.5&&d>1.7&&dy<1&&e.lungeCd<=0&&c.map.clearLine(pos,p,.25)){
       e.lunge=.4;e.lungeCd=2.8;
       var a2=audio();if(a2)a2.playZombieDog('lunge',{dist:d,mob:e});
       return;
     }
   }
   var target=p;
   // Check direct movement at intervals to avoid unnecessary collision sampling.
   e.pathTime-=dt;
   if(e.pathTime<=0){
     e.pathTime=.35+Math.random()*.3;
     e.direct=d<16&&dy<1.2&&c.map.clearLine(pos,p,.27);
     if(!e.direct)e.path=c.map.nextStep(pos);
   }
   if(!e.direct){
     if(e.path&&dist(pos,e.path)<.3){e.path=c.map.nextStep(pos);}
     if(e.path)target=e.path;
     else target=p;
   }
   // A direct-only approach should still stop enemies walking off balconies.
   stepTo(e,target,e.speed,dt);

   // Recover an enemy that has been stuck or left far behind.
   if(e.stuck>5||d>85){
     if(G.v2&&G.v2.recover(e))return;
     var spot=directSpot();
     if(spot){pos.copy(spot);e.stuck=0;e.path=null;}
     else e.stuck=3;
   }
 }

 function distanceToDoor(p,d){
   if(d.along==='x'){
     var x=clamp(p.x,d.x-d.width/2,d.x+d.width/2);
     return Math.hypot(p.x-x,p.z-d.z);
   }
   var z=clamp(p.z,d.z-d.width/2,d.z+d.width/2);
   return Math.hypot(p.x-d.x,p.z-z);
 }
 function findInteract(){
   if(G.v2)return G.v2.findInteract();
   var c=G.c,p=c.player.position,A=c.layout,best=null,bd=Infinity;
   function consider(type,id,d,cost,label,action,range){
     if(Math.abs(p.y-d.y)>1.6)return;
     var ds=type==='door'?distanceToDoor(p,d):Math.hypot(p.x-d.x,p.z-d.z);
     if(ds>(range||2.5))return;
     // Prefer purchases over nearby windows when both are available.
     var score=ds+(type==='barrier'?1.1:0);
     if(type==='door')score-=.3;
     if(score<bd){bd=score;best={type:type,id:id,cost:cost,label:label,action:action,data:d};}
   }
   A.doors.forEach(function(d){
     if(c.map.doors[d.id].open)return;
     consider('door',d.id,d,d.cost,'Open '+d.name,function(){
       if(!spend(d.cost))return;
       c.map.openDoor(d.id);G.unlocked[d.zone]=true;
       c.game.doorsOpened=(c.game.doorsOpened||0)+1;
       banner(d.name.toUpperCase(),'New area unlocked',2);
       c.map.updateFlow(c.player.position,c.time,true);
     },2.3);
   });
   A.perks.forEach(function(d){
     if(c.game.perks.indexOf(d.id)>=0)return;
     consider('perk',d.id,d,d.cost,d.name,function(){
       if(!spend(d.cost))return;
       c.game.perks.push(d.id);
       var pl=c.player;
       if(d.id==='juggernog'){pl.maxHealth=250;pl.health=250;}
       if(d.id==='speedcola')pl.reloadMultiplier=.5;
       if(d.id==='staminup')pl.speed=5.1;
       if(d.id==='doubletap'){
         [212,213,214].forEach(function(id){c.weapons[id].rate*=.65;c.weapons[id].damage*=1.5;});
       }
       cue('perk',{id:d.id});banner(d.name.toUpperCase(),'Perk acquired',1.8);
     },2.6);
   });
   var bp=c.models.props().box;
   consider('mystery','box',bp.data,G.box.state==='idle'?950:null,
     G.box.state==='idle'?'Mystery Box':G.box.state==='rolling'?'Rolling…':'Take '+c.weaponDefs[G.box.weapon].name,
     function(){
       if(G.box.state==='rolling')return;
       if(G.box.state==='offer'){
         takeBox();return;
       }
       if(!spend(950))return;
       G.box.state='rolling';G.box.time=2.2;G.box.uses++;
       c.game.boxRolls=(c.game.boxRolls||0)+1;
       cue('mysteryBox',{phase:'spin'});
     },2.6);
   var pap=A.packAPunch;
   consider('pap','pap',pap,c.weapons[c.gunId].packed?null:5000,
     c.weapons[c.gunId].packed?'Weapon already upgraded':'Pack-a-Punch',function(){
       var w=c.weapons[c.gunId];
       if(w.packed){cue('denied');return;}
       if(!spend(5000))return;
       c.guns.pack(w.id);c.game.packCount=(c.game.packCount||0)+1;
       cue('packAPunch',{phase:'jingle'});
       banner('PACK-A-PUNCH',c.weapons[w.id].name,2.5);
     },2.5);
   A.wallbuys.forEach(function(d){
     var w=c.weapons[d.gun],name=c.weaponDefs[d.gun].name;
     consider('wall',d.id,d,w.ammo===w.capacity&&w.reserve===c.weaponDefs[d.gun].reserve*(w.packed?2:1)?null:Math.floor(d.cost/2),
       name+' ammo',function(){
         var full=c.weaponDefs[d.gun].reserve*(w.packed?2:1);
         if(w.ammo===w.capacity&&w.reserve>=full){cue('denied');return;}
         if(!spend(Math.floor(d.cost/2)))return;
         c.guns.refill(d.gun);c.guns.equip(d.gun);
       },2.4);
   });
   Object.keys(G.windows).forEach(function(id){
     var w=G.windows[id];if(w.boards>=6)return;
     var d=w.data,near={x:d.inside[0],y:d.y,z:d.inside[2]};
     consider('barrier',id,near,null,'Rebuild barrier',function(){repair(w);},2.0);
   });
   return best;
 }
 function repair(w){
   if(w.boards>=6)return;
   G.c.models.setBoards(w.data.id,w.boards+1);points(10,'barrier');
 }
 function takeBox(){
   var c=G.c,id=G.box.weapon,w=c.weapons[id];
   w.owned=true;
   c.guns.refill(id);
   if(!w.mysteryBoost){w.mysteryBoost=true;w.damage*=1.5;}
   c.guns.equip(id);
   G.box.state='idle';G.box.time=0;
   banner('MYSTERY BOX','Boosted '+w.name,2);
   if(G.box.uses>=4)moveBox();
 }
 function moveBox(){
   var c=G.c,A=c.layout,choices=[];
   A.mysteryBoxes.forEach(function(b,i){if(i!==G.box.index&&G.unlocked[b.zone])choices.push(i);});
   G.box.uses=0;
   if(!choices.length)return;
   G.box.index=choices[Math.floor(Math.random()*choices.length)];
   c.models.moveBox(G.box.index);
   cue('mysteryBox',{phase:'laugh'});
   banner('THE MYSTERY BOX MOVED',A.zones[A.mysteryBoxes[G.box.index].zone].name,3);
 }


 // Melee and thrown equipment use the mode's existing frame update and damage rules.
 function combatSound(kind){
   var a=G&&G.c.audio,ac=a&&a.context;if(!ac||!a.sfx||ac.state==='closed')return;
   var len=Math.floor(ac.sampleRate*(kind==='lethal'?.8:kind==='tactical'?.35:.16));
   var buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);
   for(var i=0;i<len;i++){var t=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-t,kind==='lethal'?3:2);}
   var src=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();
   f.type='lowpass';f.frequency.value=kind==='lethal'?900:kind==='tactical'?3200:1400;
   g.gain.value=kind==='lethal'?.65:.28;
   src.buffer=buf;src.connect(f);f.connect(g);g.connect(a.sfx);
   src.onended=function(){src.disconnect();f.disconnect();g.disconnect();};
   src.start();
 }
 function combatReady(){return G&&!G.over&&G.c.api.state==='playing';}
 function melee(){
   if(!combatReady()||G.meleeCd>0)return false;
   var c=G.c,p=c.player,T=G.T;G.meleeCd=.55;c.meleeAnim=.22;
   var origin=c.camera.getWorldPosition(new T.Vector3());
   var best=null,score=Infinity;
   G.zombies.forEach(function(e){
     if(e.dead||e.state==='barrier'||e.state==='cross')return;
     var q=e.root.position,dx=q.x-p.position.x,dz=q.z-p.position.z,d=Math.hypot(dx,dz);
     if(d>2.65||Math.abs(q.y-p.position.y)>1.6)return;
     var facing=d>.01?(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/d:1;
     if(facing<.35)return;
     var target=new T.Vector3(q.x,q.y+(e.kind==='crawler'?.4:1),q.z),dir=target.clone().sub(origin),len=dir.length();
     dir.normalize();
     if(c.map.rayDistance(origin,dir,len)<len-.15)return;
     if(d<score){best=e;score=d;}
   });
   combatSound('melee');
   if(best){
     damage(best,(150+G.c.game.round*15)*(G.v2&&G.v2.mods.melee||1),false);
     best.stun=Math.max(best.stun||0,.35);
     if(W.__zombiesUI)W.__zombiesUI.triggerHitmarker(false);
   }
   return true;
 }
 function explode(gr){
   var c=G.c,T=G.T,pos=gr.object.position,radius=gr.kind==='lethal'?5.5:6.5;
   var start=pos.clone();start.y+=.18;
   G.zombies.slice().forEach(function(e){
     if(e.dead)return;
     var q=e.root.position,target=new T.Vector3(q.x,q.y+.8,q.z),dir=target.clone().sub(start),d=dir.length();
     if(d>radius)return;
     if(d>.01&&c.map.rayDistance(start,dir.normalize(),d)<d-.3)return;
     if(gr.kind==='lethal')damage(e,Math.max(900,e.hp+1)*(1-.65*d/radius),false);
     else e.stun=Math.max(e.stun||0,4.5);
   });
   if(gr.kind==='lethal'){
     var pd=c.player.position.distanceTo(pos);
     if(pd<2.2){if(G.v2)G.v2.hurt(Math.round(25*(1-pd/2.2)),'blast');else hurt(Math.round(25*(1-pd/2.2)));}
   }
   G.group.remove(gr.object);
   gr.object.geometry.dispose();gr.object.material.dispose();
   var fx=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({
     color:gr.kind==='lethal'?0xff9a35:0xbfeaff,transparent:true,opacity:.72,depthWrite:false,blending:T.AdditiveBlending}));
   fx.position.copy(pos);fx.scale.setScalar(radius*.65);G.group.add(fx);
   G.effects.push({object:fx,life:.28});
   combatSound(gr.kind);
 }
 function throwGrenade(kind){
   if(!combatReady()||G.throwCd>0)return false;
   var c=G.c,T=G.T,inv=c.game.grenades;
   if(!inv[kind]){cue('denied');return false;}
   inv[kind]--;G.throwCd=.65;
   var origin=c.camera.getWorldPosition(new T.Vector3());
   var dir=c.camera.getWorldDirection(new T.Vector3());
   var mesh=new T.Mesh(new T.SphereGeometry(.11,10,8),new T.MeshStandardMaterial({
     color:kind==='lethal'?0x4d5938:0x9aa5ac,roughness:.55,metalness:.35,
     emissive:kind==='tactical'?0x16465a:0x000000}));
   mesh.name=kind==='lethal'?'lethal-grenade':'tactical-grenade';
   var clear=c.map.rayDistance(origin,dir,.5);
   mesh.position.copy(origin).addScaledVector(dir,Math.max(0,Math.min(.35,clear-.1)));
   G.group.add(mesh);
   var velocity=dir.multiplyScalar(13);velocity.y+=3;
   G.grenades.push({kind:kind,object:mesh,velocity:velocity,fuse:kind==='lethal'?1.35:1.0});
   return true;
 }
 function updateCombat(dt){
   var c=G.c,T=G.T;
   G.meleeCd=Math.max(0,(G.meleeCd||0)-dt);
   G.throwCd=Math.max(0,(G.throwCd||0)-dt);
   for(var i=G.grenades.length-1;i>=0;i--){
     var gr=G.grenades[i],pos=gr.object.position,v=gr.velocity;
     gr.fuse-=dt;v.y-=15*dt;
     var step=v.clone().multiplyScalar(dt),len=step.length();
     if(len>0){
       var dir=step.clone().divideScalar(len),hit=c.map.rayDistance(pos,dir,len);
       if(hit<len){pos.addScaledVector(dir,Math.max(0,hit-.05));v.x*=-.25;v.z*=-.25;v.y*=.2;}
       else pos.add(step);
     }
     var ground=c.map.groundAt(pos.x,pos.z,pos.y+.1)+.1;
     if(pos.y<ground){pos.y=ground;v.y=Math.abs(v.y)>.8?Math.abs(v.y)*.25:0;v.x*=.65;v.z*=.65;}
     gr.object.rotation.x+=dt*8;
     if(gr.fuse<=0){G.grenades.splice(i,1);explode(gr);}
   }
 }
 var mod={
  init:function(c){
   var T=c.THREE,group=new T.Group();group.name='glx-zombies-gameplay';c.scene.add(group);
   G={c:c,T:T,group:group,zombies:[],windows:c.models.windows(),drops:[],unlocked:(W.__glxZombies402&&W.__glxZombies402.oldMap)?{start:true}:{start:true,upper:true},
     toSpawn:0,total:0,intermission:0,spawnTimer:1,serial:0,hurtTime:10,instaTime:0,doubleTime:0,
     box:{state:'idle',time:0,index:0,uses:0,weapon:213},repairTime:0,soundTime:2,
     baseFog:.0105,fogMix:0,flashTime:0,subs:[],effects:[]};
   c.game.zombies=G.zombies;
   c.weapons[212].damage=35;c.weapons[213].damage=105;
   if(!(W.__glxZombies402&&W.__glxZombies402.oldMap)&&c.map.openDoor)c.map.openDoor('upper_south'); // Singer route down escalators is open from spawn
   c.weapons[212].autoFire=true;c.weapons[213].autoFire=true;
   c.traceCustom=shootTrace;
   makeOverlay(c);
   G.grenades=[];c.game.grenades={lethal:4,tactical:3};

   // Supplemental fill keeps the white mall architecture readable under the volcanic sky.
   G.zombieLight=new T.HemisphereLight(0xffe3c2,0x8b5140,.95);
   G.zombieLight.userData.clydeFill=true;group.add(G.zombieLight);G.baseLight=.85;
   G.localLight=new T.PointLight(0xffd9b0,1.05,24,1.3);group.add(G.localLight);

   G.fogColor=c.scene.fog?c.scene.fog.color.clone():new T.Color(0x392b31);

   // Chalk-style wall weapon markers.
   if(!(W.__glxZombiesV2&&W.__glxZombiesV2.enabled()))c.layout.wallbuys.forEach(function(d){
     var cv=document.createElement('canvas');cv.width=256;cv.height=128;var x=cv.getContext('2d');
     x.fillStyle='rgba(20,22,24,.75)';x.fillRect(0,0,256,128);
     x.strokeStyle='#eee8d8';x.lineWidth=5;x.strokeRect(3,3,250,122);
     x.fillStyle='#eee8d8';x.textAlign='center';x.font='bold 27px Arial';
     x.fillText(d.gun===212?'PISTOL AMMO':'RIFLE AMMO',128,55);
     x.font='23px Arial';x.fillText(Math.floor(d.cost/2)+' POINTS',128,94);
     var tex=new T.CanvasTexture(cv),mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});
     var geo=new T.PlaneGeometry(1.5,.75),mesh=new T.Mesh(geo,mat);
     mesh.position.set(d.x,d.y+1.5,d.z);mesh.rotation.y=d.ry;group.add(mesh);
     c.addCleanup(function(){tex.dispose();mat.dispose();geo.dispose();});
   });

   G.subs.push(c.api.on('gun:hit',function(ev){
     damage(ev.entity,ev.damage,ev.headshot);
     if(ev.entity&&W.__glxZombiesAni&&W.__glxZombiesAni.triggerZoneHit&&W.__glxZombiesAni.enabled&&W.__glxZombiesAni.enabled())W.__glxZombiesAni.triggerZoneHit(ev.entity,ev);
     if(W.__zombiesUI)W.__zombiesUI.triggerHitmarker(ev.headshot);
   }));
   G.subs.push(c.api.on('gun:fire',function(ev){
     if(ev.id===214){
       // Clyde Ray Gun: green energy bolt, red when Pack-a-Punched, splash on impact.
       var T2=G.T,col=ev.packed?0xff2a18:0x2dff5e;
       var end=ev.hit?ev.hit.point:ev.origin.clone().addScaledVector(ev.direction,ev.range||60);
       var bolt=new T2.Mesh(new T2.SphereGeometry(.09,10,8),
         new T2.MeshBasicMaterial({color:col,transparent:true,opacity:.95,blending:T2.AdditiveBlending,depthWrite:false}));
       bolt.scale.set(1,1,3.2);bolt.position.copy(end);
       bolt.lookAt(end.clone().add(ev.direction));G.group.add(bolt);
       G.effects.push({object:bolt,life:.16});
       var ring=new T2.Mesh(new T2.TorusGeometry(.42,.05,8,24),
         new T2.MeshBasicMaterial({color:col,transparent:true,opacity:.9,blending:T2.AdditiveBlending,depthWrite:false}));
       ring.position.copy(end);ring.lookAt(end.clone().sub(ev.direction));G.group.add(ring);
       G.effects.push({object:ring,life:.3});
       var splash=ev.packed?170:95,radius=ev.packed?3.1:2.5;
       G.zombies.slice().forEach(function(e){
         if(e.dead||(ev.entity&&e===ev.entity))return;
         var q=e.root.position.clone();q.y+=.8;
         var d=q.distanceTo(end);
         if(d<=radius)damage(e,Math.round(splash*(1-.55*d/radius)),false);
       });
       return;
     }
     if(!ev.hit)return;
     if(!ev.hit||ev.v2)return;
     var T=G.T,geo=new T.BufferGeometry();
     var start=ev.origin.clone().addScaledVector(ev.direction,.6);
     start.y-=.12;
     geo.setAttribute('position',new T.Float32BufferAttribute([start.x,start.y,start.z,ev.hit.point.x,ev.hit.point.y,ev.hit.point.z],3));
     var mat=new T.LineBasicMaterial({color:ev.packed?0xd477ff:0xffd79a,transparent:true,opacity:.75});
     var line=new T.Line(geo,mat);line.frustumCulled=false;G.group.add(line);
     G.effects.push({object:line,life:.07});
   }));

   c.gameplay={
     state:function(){return {round:c.game.round,dogRound:!!c.game.dogRound,toSpawn:G.toSpawn,alive:alive(),
       points:c.game.points,kills:c.game.kills,intermission:G.intermission,unlocked:Object.keys(G.unlocked),
       drops:G.drops.map(function(d){return {kind:d.kind,x:d.object.position.x,y:d.baseY,z:d.object.position.z};}),
       zombies:G.zombies.map(function(e){return {kind:e.kind,dead:e.dead,state:e.state,hp:e.hp,x:e.root.position.x,y:e.root.position.y,z:e.root.position.z};})};},
     startRound:function(r){
       G.zombies.slice().forEach(remove);
       beginRound(Math.max(1,r|0));
     },
     startDogRound:function(){this.startRound(5);},
     killAll:function(){G.zombies.slice().forEach(function(e){if(!e.dead)kill(e,false);});},
     setInvulnerable:function(v){G.invulnerable=!!v;},
     spawnZombie:function(kind,pos){return spawn(kind,pos);},
     melee:melee,throwGrenade:throwGrenade,
     addPoints:function(n){c.game.points+=n;},
     collectAll:function(){G.drops.slice().forEach(collect);},
     get prompt(){return G.prompt;}
   };
   if(W.__glxZombiesV2&&W.__glxZombiesV2.enabled())W.__glxZombiesV2.attach(c,G,{cue:cue,banner:banner,points:points,spend:spend,alive:alive,
     spawn:spawn,directSpot:directSpot,drop:drop,clearDrop:clearDrop,restoreAtmosphere:restoreAtmosphere,traceSphere:traceSphere,distanceToDoor:distanceToDoor});
  },
  start:function(c){
   var V=W.__glxZombiesVisuals;
   if(V){
     V.setFogDensity(G.baseFog);
   }
   if(V){
     c.layout.streetlamps.forEach(function(l,i){
       if(i%2===0)V.placeStreetlamp(l.x+(l.x>0?-.8:.8),l.y,l.z,l.x>0?Math.PI/2:-Math.PI/2,{height:5.5});
     });
     V.placeLavaPool( -32,-4.98,57,2.6);
     V.placeLavaPool(36,-4.98,55,2.4);
     V.placeLavaPool(57,-4.98,-4,2.2);
     V.placeLavaPool(-57,-4.98,0,2.2);
     V.placeNeonSign('packapunch',0,c.layout.packAPunch.y+2.7,c.layout.packAPunch.z-.6,0,.5);
   }
   G.fogColor=c.scene.fog?c.scene.fog.color.clone():new c.THREE.Color(0x392b31);
   beginRound(1);
   c.map.updateFlow(c.player.position,c.time,true);
  },
  interact:function(c,phase,dt){
   if(!G||G.over)return;
   if(G.v2)return G.v2.interact(phase,dt);
   var p=findInteract();
   if(phase==='press'){
     G.repairTime=0;
     if(p)p.action();
   }else if(phase==='hold'&&p&&p.type==='barrier'){
     G.repairTime+=dt;
     if(G.repairTime>=.45){G.repairTime=0;p.action();}
   }
  },
  update:function(c,dt,t){
   if(!G||G.over)return;
   var p=c.player,pos=p.position;
   G.instaTime=Math.max(0,G.instaTime-dt);G.doubleTime=Math.max(0,G.doubleTime-dt);
   updateCombat(dt);
   if(G.over)return;
   if(!G.v2){
   G.hurtTime+=dt;
   if(G.hurtTime>4&&p.health<p.maxHealth)p.health=Math.min(p.maxHealth,p.health+35*dt);
   }

   // Softened tactical-drop damage.
   if(G.v2){G.fallFrom=null;}
   else if(!p.grounded){
     if(G.fallFrom==null)G.fallFrom=pos.y;
     G.fallFrom=Math.max(G.fallFrom,pos.y);
   }else if(G.fallFrom!=null){
     var fall=G.fallFrom-pos.y;G.fallFrom=null;
     if(fall>5.8)hurt(Math.min(35,(fall-5.8)*5));
   }

   if(G.intermission>0){
     G.intermission-=dt;
     if(G.intermission<=0)beginRound(c.game.round+1);
   }else{
     G.spawnTimer-=dt;
     var max=c.phone?10:16;
     if(G.v2){
       var vr=W.__glxZombiesV2.data.RULES.rounds;max=c.phone?vr.activePhone:vr.activeDesktop;
       if(G.toSpawn>0&&G.spawnTimer<=0&&alive()<max){
         if(G.v2.spawnNext())G.toSpawn--;
         G.spawnTimer=c.game.dogRound?W.__glxZombiesV2.data.RULES.dogs.delay:W.__glxZombiesV2.spawnDelay(c.game.round);
       }
     }else if(G.toSpawn>0&&G.spawnTimer<=0&&alive()<max){
       G.forceDirect=false;
       var e=spawn(c.game.dogRound?'dog':null);
       if(e){G.toSpawn--;}
       G.spawnTimer=c.game.dogRound?.65:Math.max(.85,2.3-c.game.round*.15);
     }
   }
   if(G.zombies.some(function(e){return !e.dead&&e.state==='hunt';}))c.map.updateFlow(pos,t,false);
   if(G.v2)for(var vi=0;vi<G.zombies.length;vi++)G.v2.enemyPre(G.zombies[vi],dt);
   G.zombies.slice().forEach(function(e){updateEnemy(e,dt);if(e.root.parent)animate(e,dt,t);});

   if(G.intermission<=0&&G.toSpawn===0&&alive()===0)endRound();
   c.game.remaining=G.toSpawn+alive();

   G.soundTime-=dt;
   if(G.soundTime<=0){
     G.soundTime=1.5+Math.random()*2;
     var living=G.zombies.filter(function(e){return !e.dead;});
     if(living.length){
       var z=living[Math.floor(Math.random()*living.length)],a=audio();
       if(z.kind==='dog'){if(a)a.playZombieDog(Math.random()<.5?'bark':'snarl',{dist:dist(z.root.position,pos),mob:z});}
       else cue('zombie',{kind:z.kind==='brute'?'brute':z.kind==='crawler'?'crawler':z.kind==='runner'?(Math.random()<.65?'shriek':'sprint'):'groan',dist:dist(z.root.position,pos),mob:z});
     }
   }

   G.drops.slice().forEach(function(d){
     d.life-=dt;
     d.object.position.y=d.baseY+.85+Math.sin(t*3)*.12;
     if(Math.hypot(d.object.position.x-pos.x,d.object.position.z-pos.z)<1.8&&Math.abs(d.baseY-pos.y)<1.8)collect(d);
     else if(d.life<=0)clearDrop(d);
   });

   var bp=c.models.props().box;
   if(G.v2){}
   else if(G.box.state==='rolling'){
     G.box.time-=dt;
     if(G.box.time<=0){G.box.state='offer';G.box.time=10;var roll=Math.random();G.box.weapon=roll<.32?214:roll<.66?212:213;}
   }else if(G.box.state==='offer'&&!G.v2){
     G.box.time-=dt;
     if(G.box.time<=0){G.box.state='idle';if(G.box.uses>=4)moveBox();}
   }
   if(!bp.lid)bp.lid=bp.object.getObjectByName('Lid')||null;
   if(bp.lid&&!(G.v2&&G.v2.boxOwned))bp.lid.rotation.x+=((G.box.state==='idle'?0:-1.35)-bp.lid.rotation.x)*Math.min(1,dt*6);
   var pap=c.models.props().pap.object;
   if(!pap.userData.gears)pap.userData.gears=[pap.getObjectByName('Gear_L'),pap.getObjectByName('Gear_R')];
   var PA=W.__glxZombiesPropsAni;
   if(!(PA&&PA.enabled&&PA.enabled()&&PA.info&&PA.info().pap))pap.userData.gears.forEach(function(g,i){if(g)g.rotation.z+=dt*(i?1:-1)*1.5;});

   if(G.v2){G.v2.update(dt,t);if(G.over)return;G.promptTime=1;}
   G.promptTime=(G.promptTime||0)-dt;
   if(G.promptTime<=0){
     G.promptTime=.1;G.prompt=findInteract();
     c.game.prompt=G.prompt?G.prompt.label:'';
   }
   c.game.zone=c.layout.zones[c.map.zoneAt(pos.x,pos.y,pos.z)].name;

   G.localLight.position.set(pos.x,pos.y+3.2,pos.z);
   c.lavaProximity=0;

   var dogFog=c.game.dogRound&&!G.maxAmmoDropped;
   G.fogMix+=((dogFog?1:0)-G.fogMix)*Math.min(1,dt*2);
   if(W.__glxZombiesVisuals&&(G.fogMix>.001||G.hadFogMix)){
     W.__glxZombiesVisuals.setFogDensity(G.baseFog+G.fogMix*.014);
   }
   G.hadFogMix=G.fogMix>.001;
   G.flashTime=Math.max(0,G.flashTime-dt);
   var fl=G.flashTime>0?(Math.sin(G.flashTime*19)>.1?G.flashTime:.15*G.flashTime):0;
   G.flash.style.opacity=String(Math.min(.8,fl));
   G.zombieLight.intensity=G.baseLight+fl*1.8;

   if(G.bannerTime>0){G.bannerTime-=dt;if(G.bannerTime<=0)G.banner.hidden=true;}
   G.effects=G.effects.filter(function(f){
     f.life-=dt;if(f.life>0)return true;
     G.group.remove(f.object);f.object.geometry.dispose();f.object.material.dispose();return false;
   });
  },
  dispose:function(c){
   if(!G)return;
   if(G.v2)G.v2.dispose();
   G.subs.forEach(function(f){f();});
   G.zombies.slice().forEach(remove);
   G.drops.slice().forEach(clearDrop);
   G.effects.concat(G.grenades).forEach(function(f){f.object.geometry.dispose();f.object.material.dispose();});
   if(G.group.parent)G.group.parent.remove(G.group);
   c.gameplay=null;c.traceCustom=null;G=null;
  }
 };
 if(W.__glxZombies&&W.__glxZombies.register)W.__glxZombies.register('bugz',mod);
 else(W.__glxZombiesQueue=W.__glxZombiesQueue||[]).push(['bugz',mod]);
})(window);
