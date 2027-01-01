(function(W){
 'use strict';
 W.__glxZombiesIntegrated=true;
 function reg(n,m){if(W.__glxZombies&&W.__glxZombies.register)W.__glxZombies.register(n,m);else(W.__glxZombiesQueue=W.__glxZombiesQueue||[]).push([n,m]);}
 var animSubs=[];
 reg('animations',{
   init:function(c){
     var A=W.__glxZombiesAni;if(!A)return;
     A.setDedicated(true);
     animSubs=[
       c.api.on('gun:fire',function(e){A.triggerGunFire(c.v2hud?c.v2hud.anim(e.id):e.id);}),
       c.api.on('gun:reload',function(e){A.triggerGunReload(c.v2hud?c.v2hud.anim(e.id):e.id,e.weapon.reloadTotal*1000);}),
       c.api.on('gun:reloaded',function(){A.cancelGunReload();}),
       c.api.on('gun:equip',function(){A.cancelGunReload();})
     ];
   },
   play:function(e,name){return W.__glxZombiesAni&&W.__glxZombiesAni.setZombieState(e,name);},
   updateGun:function(c,dt){
     var A=W.__glxZombiesAni;
     var GA=W.__glxZombiesGunsAni;if(GA&&GA.attach)GA.attach(c);
     if(A&&A.playerFootAudio)A.playerFootAudio(c,dt);
     if(A&&A.syncBarrierRules)A.syncBarrierRules();
     var PA=W.__glxZombiesPropsAni;if(PA&&PA.attach)PA.attach(c);
     if(!A||!A.sampleGun){c.guns.animate(c.gunId);return;}
     var id=c.gunId,v=c.viewmodels[id],rig=v&&v.model.userData.rig;
     var prof=c.v2hud?c.v2hud.anim(id):id;
     var q=A.sampleGun(prof,Math.max(.001,dt),c.player.sprinting&&c.player.moving);
     if(rig){
       // Use weapon-specific recoil toward the camera and a clear reload motion.
       var w=c.weapons[id];
       rig.position.set(q.px,q.py,Math.max(0,Math.abs(q.pz)));
       rig.rotation.set(w.recoil*(prof===212?.22:.30)+(w.reloadLeft>0?-q.rx:0),q.ry,q.rz);
     }
   },
   dispose:function(){
     animSubs.forEach(function(f){f();});animSubs=[];
     var A=W.__glxZombiesAni;
     if(A){A.setDedicated(false);A.cancelGunReload();A.setActiveGun(0);}
   }
 });

 var C=null,subs=[],cache={},promptKey='';
 var perkMap={juggernog:'juggernaut',speedcola:'sleight',doubletap:'doubletap',quickrevive:'quickrevive'};
 function ui(){return W.__zombiesUI;}
 function on(name,fn){
   var h=function(e){if(C)fn(e.detail||{},e);};
   document.addEventListener('glencraft-zombies-'+name,h);
   subs.push(function(){document.removeEventListener('glencraft-zombies-'+name,h);});
 }
 function changed(k,v){if(cache[k]===v)return false;cache[k]=v;return true;}
 reg('dezign',{
   customHud:true,
   init:function(c){
     C=c;cache={};promptKey='';
     var U=ui();if(!U)throw new Error('Zombies HUD unavailable');
     U.enter({source:'shell',round:1,points:c.game.points,touch:c.phone,touchControls:true,controller:false,animate:false});
     U.setLoadout(c.guns.all().map(function(w){return c.v2hud?c.v2hud.weapon(w):{id:w.id,clip:w.ammo,reserve:w.reserve,mag:w.capacity};}),0);

     on('start',function(d,e){e.preventDefault();});
     on('weapon-swap',function(d,e){e.preventDefault();if(d.id)c.guns.equip(d.id);cache.weapon='';});
     on('reload',function(d,e){e.preventDefault();c.guns.reload();});
     on('interact',function(d){
       if(d.phase==='start'){c.hudRepair=true;c.api.interact('press');}
       else if(d.phase==='cancel'||d.phase==='end'){c.hudRepair=false;c.api.interact('release');}
       else if(d.phase==='complete'||d.phase==='take'){
         var p=c.gameplay&&c.gameplay.prompt;
         if(d.source==='pointer'&&p&&p.type==='barrier')return;
         c.api.interact('press');
       }
     });
     on('pause',function(d){
       if(d.paused&&c.api.state==='playing')c.api.pause();
       else if(!d.paused&&c.api.state==='paused')c.api.resume();
     });
     on('main-menu',function(d,e){e.preventDefault();c.api.exit();});
     on('replay',function(d,e){
       e.preventDefault();
       Promise.resolve(c.api.exit()).then(function(){return c.api.enter();});
     });
     c.baseFov=c.camera.fov;
     // Hide Dezign's duplicate round banner; the gameplay banner handles announcements.
     var root=document.getElementById('glx-zombies-root');
     var b=root&&root.querySelector('[data-gz="banner"]');if(b)b.style.display='none';
   },
   renderHud:function(c){
     var U=ui();if(!U||!C)return;
     var g=c.game,w=c.guns.snapshot();
     if(changed('round',g.round))U.setRound(g.round,{animate:false,remaining:g.remaining||0});
     if(changed('remaining',g.remaining))U.setRemaining(g.remaining||0);
     if(changed('points',g.points))U.setPoints(g.points);
     var key=[w.id,w.ammo,w.reserve,w.packed,w.papTier||0,w.reloadLeft>0].join('|');
     if(c.v2hud){if(c.gameplay.v2.hudDirty){c.gameplay.v2.hudDirty=false;cache.weapon='';var sl=c.guns.all();U.setLoadout(sl.map(c.v2hud.weapon),c.guns.slots().indexOf(w.id));}
       if(changed('weapon',key)){var hw=c.v2hud.weapon(w);hw.reloading=w.reloadLeft>0;U.setWeapon(hw);}}
     else if(changed('weapon',key)){
       c.guns.all().forEach(function(a){
         if(a.id!==w.id)U.setWeapon({id:a.id,clip:a.ammo,reserve:a.reserve,mag:a.capacity,upgraded:a.packed});
       });
       U.setWeapon({id:w.id,clip:w.ammo,reserve:w.reserve,mag:w.capacity,upgraded:w.packed,reloading:w.reloadLeft>0,reloadMs:w.reloadTotal*1000});
     }
     var health=Math.ceil(c.player.health)+'|'+c.player.maxHealth;
     if(changed('health',health))U.setHealth(Math.ceil(c.player.health),c.player.maxHealth);
     var perks=c.v2hud?c.v2hud.perks():g.perks.map(function(p){return perkMap[p];}).filter(Boolean);
     if(changed('perks',perks.map(function(p){return p&&typeof p==='object'?p.id+':'+p.tier:p;}).join(',')))U.setPerks(perks);
     var p=c.gameplay&&c.gameplay.prompt;
     var pk=p?[p.type,p.id,p.cost,p.label,p.state,p.subtitle,p.state==='rolling'?p.weapon:''].join('|'):'';
     if(pk!==promptKey){
       promptKey=pk;
       if(!p)U.setPrompt(null);
       else{
         var cfg={type:p.type,id:p.id,label:p.label,cost:p.cost,hold:false};
         if(p.type==='mystery'){
           cfg.state=p.label==='Rolling…'?'rolling':p.cost===null?'offer':'idle';
         }
         if(p.type==='barrier'){cfg.hold=true;cfg.holdMs=500;}
         if(c.v2hud)c.v2hud.prompt(p,cfg);
         U.setPrompt(cfg);
       }
     }
   },
   showPause:function(){if(ui())ui().setPaused(true);},
   hideOverlay:function(){if(ui())ui().setPaused(false);},
   showGameOver:function(c,s){if(ui())ui().showGameOver(s);},
   dispose:function(){
     subs.forEach(function(f){f();});subs=[];
     C=null;
     if(ui()&&ui().isActive())ui().exit({reason:'shell'});
   }
 });
 function directLaunch(){
   if(W.__glxZombies&&!W.__glxZombies.active)W.__glxZombies.enter();
 }
 W.addEventListener('glencraft-zombies-start',function(e){
   if(e.detail&&e.detail.lobby)return;
   if(!W.__glxZombies||!W.__glxZombies.active){
     e.preventDefault();
     directLaunch();
   }
 });
 if(/[?&]zombies=1(?:&|$)/.test(W.location.search)){
   W.addEventListener('load',function(){
     setTimeout(function(){
       if(/[?&]zombies=1(?:&|$)/.test(W.location.search))directLaunch();
     },500);
   },{once:true});
 }
})(window);
