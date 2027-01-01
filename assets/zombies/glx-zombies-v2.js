(function (W) {
'use strict';
var N = W.__glxZombiesV2Parts;
if (!N || !N.DATA || W.__glxZombiesV2) return;
var DATA = N.DATA, RULES = DATA.RULES;

// ---------- round curves (BO3 style) ----------
function zombieHealth(r){
  r=Math.max(1,r|0);
  if(r<=9)return 150+100*(r-1);
  var hp=950;for(var i=10;i<=r;i++)hp=Math.floor(hp+hp*.1);
  return hp;
}
function zombieCount(r,players){
  r=Math.max(1,r|0);players=players||1;
  // BO-style: 24 base plus 6 per player scaled by round.
  var mult=Math.max(r/5,1);
  if(r>=10)mult*=r*.15;
  var max=24+Math.floor((players===1?.5:players-1)*6*mult);
  var f=r===1?.25:r===2?.3:r===3?.5:r===4?.7:r===5?.9:1;
  var table=RULES.rounds.early;
  var n=table&&players===1&&table[r]?table[r]:Math.floor(max*f);
  return Math.min(RULES.rounds.countCap,n);
}
function spawnDelay(r){return Math.max(RULES.rounds.minDelay,2*Math.pow(.95,r-1));}
// Speed rating 0 walk, 1 jog, 2 run, 3 sprint, from BO3's round*8 + random roll.
function speedTier(r,roll){
  var v=r*8+Math.floor(1+roll*35);
  return v<=35?0:v<=70?1:v<=160?2:3;
}
var TIER_SPEED=[.82,1.38,2.65,3.8];
var KIND_HP={walker:1,runner:1,crawler:.8,brute:2.6,dog:1};

var S=null;
var hooks={models:N.models,icons:{},jingles:{},sounds:{}};
var overrides={milestoneBanner:null};

function enabled(){return !W.__noZombiesV2&&!(W.location&&/[?&]nozombiesv2(=1)?(&|$)/i.test(W.location.search));}

function clamp(v,a,b){return v<a?a:v>b?b:v;}

// =====================================================================
function attach(c,G,H){
  var T=c.THREE;
  var s=S={c:c,G:G,H:H,T:T,group:G.group,mods:{},disposed:false,hudDirty:true,subs:[],
    perf:{n:0,sum:0,max:0},perkBuys:{},perkTiers:{},perkLimit:RULES.perkLimit,dropCount:0,bag:[],
    barrierPts:0,burns:[],flames:[],fx:[],tracers:[],milestones:[],lastMs:0,
    webCd:0,invuln:0,quest:{step:0,count:0,done:{},complete:false},repairHold:0};
  G.v2=s;
  var pl=c.player;
  pl.maxHealth=RULES.health.base;pl.health=pl.maxHealth;
  s.baseSpeed=pl.speed;
  s.refreshSpeed=function(){
    var w=c.weapons[c.gunId],m=(w&&w.def&&w.def.moveScale)||1;
    pl.speed=s.baseSpeed*m*(s.mods.speed||1);
  };
  s.minT=function(o,d,p,e){
    var ry=e.root.rotation.y,best=Infinity,head=false,t;
    if(e.kind==='dog'){
      t=H.traceSphere(o,d,p.x,p.y+.62,p.z,.55);if(t<best){best=t;head=false;}
      t=H.traceSphere(o,d,p.x+Math.sin(ry)*.7,p.y+.85,p.z+Math.cos(ry)*.7,.28);if(t<best){best=t;head=true;}
    }else if(e.kind==='crawler'){
      t=H.traceSphere(o,d,p.x,p.y+.33,p.z,.43);if(t<best){best=t;head=false;}
      t=H.traceSphere(o,d,p.x+Math.sin(ry)*.5,p.y+.52,p.z+Math.cos(ry)*.5,.23);if(t<best){best=t;head=true;}
    }else{
      var k=e.kind==='brute'?1.21:1;
      t=H.traceSphere(o,d,p.x,p.y+.5*k,p.z,.39*k);if(t<best){best=t;head=false;}
      t=H.traceSphere(o,d,p.x,p.y+1.05*k,p.z,.43*k);if(t<best){best=t;head=false;}
      t=H.traceSphere(o,d,p.x,p.y+1.35*k,p.z,.38*k);if(t<best){best=t;head=false;}
      t=H.traceSphere(o,d,p.x,p.y+1.65*k,p.z,.235*k);if(t<best){best=t;head=true;}
    }
    s.lastHead=head;return best;
  };
  s.guns=N.createGunSystem(s);
  s.world=N.createWorld(s);
  var K=s.world.kit,guns=s.guns.api,Wd=s.world;
  G.windows=Wd.barriers;

  // Route board updates for the new breaches through the same models.setBoards call.
  var M=c.models,baseBoards=M.setBoards;
  function setBoards(id,n){
    var b=Wd.barriers[id];
    if(!b)return baseBoards.call(M,id,n);
    b.boards=clamp(n,0,RULES.barrier.boards);
    for(var i=0;i<b.planks.length;i++)b.planks[i].visible=i<b.boards;
  }
  M.setBoards=setBoards;

  // ---------- pooled effects ----------
  var blastGeo=K.geo(new T.SphereGeometry(1,10,6)),blastMats={};
  var splashes=[];
  function splashFx(at,radius,mat){
    var f=null;for(var i=0;i<splashes.length;i++)if(splashes[i].life<=0){f=splashes[i];break;}
    if(!f){if(splashes.length>=4)f=splashes[0];else{f={sp:new T.Sprite(mat),life:0};f.sp.frustumCulled=false;Wd.group.add(f.sp);splashes.push(f);}}
    f.sp.material=mat;f.sp.position.copy(at);f.sp.visible=true;f.life=.3;f.r=radius;f.sp.scale.setScalar(radius*.6);
  }
  function flash(at,radius,col){
    var f=null;
    for(var i=0;i<s.fx.length;i++)if(s.fx[i].life<=0){f=s.fx[i];break;}
    if(!f){
      if(s.fx.length>=6)f=s.fx[0];
      else{f={mesh:new T.Mesh(blastGeo,null),life:0};Wd.group.add(f.mesh);s.fx.push(f);}
    }
    if(!blastMats[col])blastMats[col]=K.mat(new T.MeshBasicMaterial({color:col,transparent:true,opacity:.45,depthWrite:false,blending:T.AdditiveBlending}));
    f.mesh.material=blastMats[col];f.mesh.position.copy(at);f.mesh.visible=true;
    f.life=.2;f.r=radius;f.mesh.scale.setScalar(radius*.3);
  }
  var trMats=[K.mat(new T.LineBasicMaterial({color:0xffd79a,transparent:true,opacity:.55})),K.mat(new T.LineBasicMaterial({color:0xd477ff,transparent:true,opacity:.65}))];
  s.tracer=function(o,d,pt,packed){
    var t=null;
    for(var i=0;i<s.tracers.length;i++)if(s.tracers[i].life<=0){t=s.tracers[i];break;}
    if(!t){
      if(s.tracers.length>=6)t=s.tracers[0];
      else{var g=K.geo(new T.BufferGeometry());g.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));
        var l=new T.Line(g,trMats[0]);l.frustumCulled=false;Wd.group.add(l);t={line:l,life:0};s.tracers.push(t);}
    }
    var a=t.line.geometry.attributes.position.array;
    a[0]=o.x+d.x*.6;a[1]=o.y+d.y*.6-.12;a[2]=o.z+d.z*.6;a[3]=pt.x;a[4]=pt.y;a[5]=pt.z;
    t.line.geometry.attributes.position.needsUpdate=true;
    t.line.material=trMats[packed?1:0];t.line.visible=true;t.life=.05;
  };
  function updateFx(dt){
    var i,f;
    for(i=0;i<s.fx.length;i++){f=s.fx[i];if(f.life>0){f.life-=dt;if(f.life<=0)f.mesh.visible=false;else f.mesh.scale.setScalar(f.r*(1-f.life*3.5));}}
    for(i=0;i<s.tracers.length;i++){f=s.tracers[i];if(f.life>0){f.life-=dt;if(f.life<=0)f.line.visible=false;}}
    for(i=0;i<splashes.length;i++){f=splashes[i];if(f.life>0){f.life-=dt;if(f.life<=0)f.sp.visible=false;else f.sp.scale.setScalar(f.r*(1.6-f.life*3));}}
  }

  // ---------- sound hooks ----------
  function sfx(id,data){
    if(!id)return false;
    var fn=hooks.sounds[id];
    if(fn){try{fn(data||{},c);}catch(e){console.warn('[Zombies v2] sound',id,e);}return true;}
    if(c.audio&&c.audio.cue('muzic.'+id,data||{}))return true;
    return false;
  }
  s.sfx=sfx;
  function jingle(P,tier){
    if(tier===2&&optionalSting('perk_tier2_upgrade',{id:P.id,tier:2}))return;
    if(tier===3&&optionalSting('perk_tier3_max_upgrade',{id:P.id,tier:3}))return;
    var fn=hooks.jingles[P.jingleId];
    if(fn){fn({id:P.id,jingleId:P.jingleId},c);return;}
    if(c.audio&&c.audio.cue('muzic.'+P.jingleId,{id:P.id}))return;
    H.cue('perk',{id:P.audio});
  }

  // ---------- damage ----------
  function damage(e,amount,head,src){
    if(!e||e.dead||G.over)return;
    if(G.instaTime>0)amount=e.hp;
    e.hp-=amount;e.flinch=.25;
    if(src!=='burn'&&src!=='blast')H.points(10,'hit');
    else if(src==='burn'&&Math.random()<.3)H.points(10,'hit');
    if(e.hp<=0)kill(e,head,s.hitWithUpgrade?'upgrade':src);
  }
  s.damage=damage;
  function kill(e,head,src){
    if(e.dead)return;
    e.dead=true;e.alive=false;e.hp=0;e.fall=0;
    c.game.kills++;if(head)c.game.headshots=(c.game.headshots||0)+1;
    if(src!=='nuke'&&src!=='trap')H.points(head?100:60,'kill');
    if(e.kind==='dog'){
      var a=W.__glxZombiesAudio;if(a&&a.playZombieDog)a.playZombieDog('death',{dist:Math.hypot(e.root.position.x-pl.position.x,e.root.position.z-pl.position.z),mob:e});
      if(c.game.dogRound&&G.toSpawn===0&&H.alive()===0&&!G.maxAmmoDropped){
        G.maxAmmoDropped=true;H.drop(e.root.position,'maxammo',true);H.restoreAtmosphere();
      }
    }
    if(src==='trap')questEvent('trapKills');
    if(src==='upgrade'||(src==='burn'&&e.v2burn&&e.v2burn.packed))questEvent('upgradeKills');
    if(src!=='nuke'&&!(c.game.dogRound)&&e.state==='hunt'&&s.dropCount<RULES.drops.perRound&&Math.random()<RULES.drops.chance){
      s.dropCount++;H.drop(e.root.position,nextDrop(),false);
    }
  }
  s.kill=kill;
  function nextDrop(){
    if(!s.bag.length){s.bag=Object.keys(DATA.POWERUPS);for(var i=s.bag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=s.bag[i];s.bag[i]=s.bag[j];s.bag[j]=t;}}
    return s.bag.pop();
  }

  s.blast=function(at,radius,dmg,self,skip,col,noFlash,splash){
    var Z=G.zombies;
    for(var i=0;i<Z.length;i++){
      var e=Z[i];if(e.dead||e===skip||e.v2hidden)continue;
      var q=e.root.position;if(Math.abs(q.y-at.y)>2.5)continue;
      var dx=q.x-at.x,dy=q.y+1-at.y,dz=q.z-at.z,dd=Math.sqrt(dx*dx+dy*dy+dz*dz);
      if(dd>radius)continue;
      if(dmg>0)damage(e,dmg*(1-.6*dd/radius),false,'blast');
      if(s.blastStun)e.stun=Math.max(e.stun||0,s.blastStun);
    }
    if(self>0&&!s.mods.blastImmune){
      var px=pl.position.x-at.x,py=pl.position.y+1-at.y,pz=pl.position.z-at.z,pd=Math.sqrt(px*px+py*py+pz*pz);
      if(pd<radius)hurt(Math.round(self*(1-pd/radius)),'blast');
    }
    if(splash)splashFx(at,radius,splash);else if(!noFlash)flash(at,radius,col);
    c.api.emit('v2:blast',{at:at,radius:radius,damage:dmg,self:self});
  };

  // ---------- burn ----------
  var flameCap=c.phone?RULES.burn.maxFlamesPhone:RULES.burn.maxFlamesDesktop;
  var flameTex=(function(){
    var cv=document.createElement('canvas');cv.width=64;cv.height=96;var x=cv.getContext('2d');
    var g=x.createRadialGradient(32,66,2,32,60,40);
    g.addColorStop(0,'rgba(235,248,255,1)');g.addColorStop(.3,'rgba(90,170,255,.9)');g.addColorStop(.7,'rgba(30,90,255,.35)');g.addColorStop(1,'rgba(0,40,255,0)');
    x.fillStyle=g;x.beginPath();x.moveTo(32,2);x.bezierCurveTo(44,30,62,50,56,74);x.bezierCurveTo(50,96,14,96,8,74);x.bezierCurveTo(2,50,20,30,32,2);x.fill();
    var t=new T.CanvasTexture(cv);c.addCleanup(function(){t.dispose();});return t;
  })();
  var flameMat=K.mat(new T.SpriteMaterial({map:flameTex,transparent:true,depthWrite:false}));
  function takeFlame(){
    for(var i=0;i<s.flames.length;i++)if(!s.flames[i].used){s.flames[i].used=true;s.flames[i].sp.visible=true;return s.flames[i];}
    if(s.flames.length>=flameCap)return null;
    var sp=new T.Sprite(flameMat);sp.frustumCulled=false;Wd.group.add(sp);
    var f={sp:sp,used:true,ph:Math.random()*6};s.flames.push(f);return f;
  }
  var burnLoopOn=false;
  function burnLoop(on,id){
    if(on===burnLoopOn||!id)return;
    burnLoopOn=on;
    sfx(id,{phase:on?'start':'stop'});
  }
  function ignite(e,B,depth,packed,snd){
    if(!e||e.dead||e.v2hidden||!B)return false;
    if(e.v2burn){e.v2burn.left=B.duration;return true;}
    if(s.burns.length>=RULES.burn.maxBurning)return false;
    var b={e:e,B:B,left:B.duration,tick:B.tick,depth:depth||0,packed:packed,flame:takeFlame(),snd:snd};
    e.v2burn=b;s.burns.push(b);
    if(snd&&snd.loop){s.burnSnd=snd.loop;burnLoop(true,snd.loop);}
    c.api.emit('v2:burn',{entity:e,depth:b.depth});
    return true;
  }
  s.ignite=ignite;
  s.onImpact=function(bolt,e,at){
    var P=bolt.P;
    if(P.sounds)sfx(P.sounds.impact,{at:at,entity:e,id:bolt.id,packed:bolt.packed});
    if(!P.burn)return;
    if(e&&!e.dead)ignite(e,P.burn,0,bolt.packed,P.sounds);
    if(P.burn.igniteSplash&&P.splash){
      var r=P.splash.radius;
      for(var i=0;i<G.zombies.length;i++){
        var z=G.zombies[i];if(z.dead||z===e)continue;var q=z.root.position;
        if(Math.abs(q.y-at.y)<2.5&&Math.hypot(q.x-at.x,q.z-at.z)<r)ignite(z,P.burn,0,bolt.packed,P.sounds);
      }
    }
  };
  function updateBurns(dt,t){
    for(var i=s.burns.length-1;i>=0;i--){
      var b=s.burns[i],e=b.e;b.left-=dt;b.tick-=dt;
      if(!e.dead&&b.tick<=0){
        b.tick+=b.B.tick;
        var keep=s.hitWithUpgrade;s.hitWithUpgrade=b.packed;
        damage(e,b.B.dps*b.B.tick*(s.mods.damage||1),false,'burn');s.hitWithUpgrade=keep;
        if(b.depth<b.B.spreadDepth&&Math.random()<b.B.spreadChance)spreadBurn(b);
      }
      if(e.dead||b.left<=0||!e.root.parent){
        if(b.flame){
          var heir=null;for(var hi=0;hi<s.burns.length;hi++){var hb=s.burns[hi];if(hb!==b&&!hb.flame&&!hb.e.dead&&hb.left>0){heir=hb;break;}}
          if(heir){heir.flame=b.flame;heir.flame.sp.position.copy(heir.e.root.position);heir.flame.sp.position.y+=1.05;}
          else{b.flame.used=false;b.flame.sp.visible=false;}
        }
        e.v2burn=null;s.burns.splice(i,1);continue;
      }
      if(b.flame){
        var q=e.root.position,f=b.flame,fl=1+Math.sin(t*17+f.ph)*.12;
        f.sp.position.set(q.x,q.y+(e.kind==='crawler'?.5:1.05),q.z);
        f.sp.scale.set(1.4*fl,2.1*fl,1);
      }
    }
    if(!s.burns.length)burnLoop(false,s.burnSnd);
  }
  function spreadBurn(b){
    var p=b.e.root.position,r=b.B.spreadRadius;
    for(var i=0;i<G.zombies.length;i++){
      var z=G.zombies[i];if(z.dead||z.v2burn||z.v2hidden)continue;var q=z.root.position;
      if(Math.abs(q.y-p.y)<1.5&&Math.hypot(q.x-p.x,q.z-p.z)<r){ignite(z,b.B,b.depth+1,b.packed,b.snd);return true;}
    }
    return false;
  }
  s.spreadBurn=spreadBurn;

  // ---------- player damage ----------
  function hurt(n,kind){
    if(G.over||G.invulnerable||n<=0)return;
    if(s.invuln>0)return;
    if(kind==='blast'&&s.mods.blastImmune)return;
    if(kind==='fall'&&s.mods.fallImmune)return;
    if(!kind)n=n*(RULES.health.enemyDamageScale||1);
    pl.health-=n;G.hurtTime=0;
    c.api.emit('player:damage',{intensity:Math.min(1,.45+n/Math.max(1,pl.maxHealth)*1.4)});
    if(pl.health<=0){
      if(tryRevive())return;
      pl.health=0;G.over=true;
      burnLoop(false,s.burnSnd);
      c.api.gameOver({round:c.game.round,kills:c.game.kills,points:c.game.points,headshots:c.game.headshots||0,time:c.time});
      return;
    }
    if(!kind&&s.mods.web&&s.webCd<=0){
      var w=s.mods.web;s.webCd=w.cooldown;shockRing(w.radius,0,w.stun,0xb4f1ff,true);
      c.api.emit('v2:web',{radius:w.radius});
    }
  }
  s.hurt=hurt;
  function tryRevive(){
    var perks=c.game.perks;
    for(var i=0;i<perks.length;i++){
      var P=DATA.PERKS[perks[i]];
      if(P&&P.effect.phoenix){
        var ph=perkTierEffect(P,tierOf(P.id)).phoenix;removePerk(P.id);pl.health=Math.round(pl.maxHealth*ph.restore);
        s.invuln=ph.invuln;shockRing(ph.radius,1e9,0,0xff7bd5,false);
        H.banner(P.name.toUpperCase(),'Risen again',2.5);c.api.emit('v2:revive',{perk:P.id});return true;
      }
    }
    for(i=0;i<perks.length;i++){
      P=DATA.PERKS[perks[i]];
      if(P&&P.effect.revive){
        // Second Wind clears the other perks, as the classic solo self-revive does.
        c.game.perks.length=0;s.perkTiers={};refreshMods();guns.trim();
        pl.health=pl.maxHealth;s.invuln=3;shockRing(6,0,3,0x62c9ff);
        H.banner(P.name.toUpperCase(),'Back on your feet',2.5);c.api.emit('v2:revive',{perk:P.id});return true;
      }
    }
    return false;
  }
  function shockRing(r,dmg,stun,col,slow){
    var p=pl.position,at=new T.Vector3(p.x,p.y+1,p.z);
    for(var i=0;i<G.zombies.length;i++){
      var e=G.zombies[i];if(e.dead||e.v2hidden)continue;var q=e.root.position;
      if(Math.abs(q.y-p.y)>2||Math.hypot(q.x-p.x,q.z-p.z)>r)continue;
      if(dmg>0)damage(e,dmg,false,'blast');
      if(e.dead)continue;
      if(slow)e.v2slow=stun;else if(stun>0)e.stun=Math.max(e.stun||0,stun);
    }
    flash(at,Math.min(r,4),col);
  }

  // ---------- perks ----------
  function has(id){return c.game.perks.indexOf(id)>=0;}
  // Perk tiers: 0 = not owned, 1..3. An owned perk without a recorded tier counts as Tier I.
  var PERK_MAX=DATA.PERK_MAX_TIER||3,ROMAN=['','I','II','III','IV','V'];
  function tierOf(id){return has(id)?(s.perkTiers[id]||1):0;}
  function perkTierEffect(P,tier){return DATA.perkTierEffect(P,Math.max(1,tier));}
  function refreshMods(){
    var m={regenDelay:RULES.health.regenDelay,regenScale:1},mh=RULES.health.base;
    c.game.perks.forEach(function(id){
      var E=DATA.PERKS[id]&&perkTierEffect(DATA.PERKS[id],tierOf(id));if(!E)return;
      for(var k in E){
        var v=E[k];
        if(k==='maxHealth')mh=Math.max(mh,v);
        else if(k==='regenDelay')m.regenDelay=Math.min(m.regenDelay,v);
        else m[k]=v;
      }
    });
    s.mods=m;
    var old=pl.maxHealth;pl.maxHealth=mh;
    if(mh>old)pl.health+=mh-old;
    pl.health=Math.min(pl.health,mh);
    pl.reloadMultiplier=m.reload||1;
    s.refreshSpeed();s.guns.refreshMods();
    s.hudDirty=true;
  }
  // Buys the perk at Tier I, or upgrades an owned perk to Tier II / Tier III.
  function grantPerk(id,free){
    var P=DATA.PERKS[id];
    if(!P)return false;
    var cur=tierOf(id),next=cur+1;
    if(next>PERK_MAX)return false;
    if(cur===0){
      if(c.game.perks.length>=s.perkLimit){deny('PERK LIMIT REACHED',s.perkLimit+' perks max');return false;}
      if(P.maxBuys&&(s.perkBuys[id]||0)>=P.maxBuys){deny('SOLD OUT',P.name);return false;}
    }
    if(!free&&!H.spend(DATA.perkTierCost(P,next)))return false;
    if(cur===0){s.perkBuys[id]=(s.perkBuys[id]||0)+1;c.game.perks.push(id);}
    s.perkTiers[id]=next;
    refreshMods();
    jingle(P,next);
    if(!free||next>1)H.banner(next===1?P.name.toUpperCase():P.name.toUpperCase()+' '+ROMAN[next],DATA.perkTierDesc(P,next),1.8);
    c.api.emit('v2:perk',{id:id,iconId:P.iconId,jingleId:P.jingleId,tier:next,free:!!free});
    s.hudDirty=true;
    return true;
  }
  function removePerk(id){
    var i=c.game.perks.indexOf(id);if(i<0)return;
    c.game.perks.splice(i,1);delete s.perkTiers[id];refreshMods();guns.trim();
  }
  function deny(a,b){H.cue('denied');H.banner(a,b,1.4);}
  s.grantPerk=grantPerk;s.removePerk=removePerk;

  // ---------- rounds and spawning ----------
  s.kindFor=function(r){
    var tier=speedTier(r,Math.random()),roll=Math.random();
    if(r>=5&&roll<.06)return 'brute';
    if(r>=3&&roll<.14)return 'crawler';
    return tier>=2?'runner':'walker';
  };
  s.tune=function(e,r){
    var hp=Math.round(zombieHealth(r)*(KIND_HP[e.kind]||1));
    e.hp=hp;e.maxHp=hp;
    var A=W.__glxZombiesAni;
    if(e.kind==='walker'||e.kind==='runner'){
      var t=speedTier(r,Math.random());
      t=e.kind==='runner'?Math.max(2,t):Math.min(1,t);
      e.v2tier=t;
      e.speed=TIER_SPEED[t]*(.92+Math.random()*.16)*(1+.12*(1-Math.exp(-(r-1)/9)));
      if(A&&A.setZombieSpeedTier&&A.enabled&&A.enabled())A.setZombieSpeedTier(e,t);
    }else e.v2tier=e.kind==='dog'?2:0;
  };
  s.spawnSpot=function(){
    var p=pl.position,best=null,bd=Infinity,list=Wd.barrierList;
    for(var i=0;i<list.length;i++){
      var b=list[i],d=b.data;if(!G.unlocked[d.zone]&&!s.anyBarrier)continue;
      var n=queued(b);if(n>=RULES.barrier.queue)continue;
      var dd=Math.hypot(d.x-p.x,d.z-p.z)+Math.abs(d.y-p.y)*2+n*6+Math.random()*8;
      if(dd<bd){bd=dd;best=b;}
    }
    if(!best&&!s.anyBarrier){
      // A reworked map without a breach in the start zone still must not spawn in the open.
      var any=false;for(i=0;i<list.length;i++)if(G.unlocked[list[i].data.zone])any=true;
      if(!any){s.anyBarrier=true;best=s.spawnSpot();s.anyBarrier=false;}
    }
    return best;
  };
  function queued(b){var n=0;for(var i=0;i<G.zombies.length;i++){var z=G.zombies[i];if(!z.dead&&z.window===b&&z.state==='barrier')n++;}return n;}
  s.hideSpawn=function(e){
    var b=e.window;if(!b)return;
    var d=b.data,k=0;
    for(var i=0;i<G.zombies.length;i++){var z=G.zombies[i];if(z!==e&&!z.dead&&z.window===b&&z.state==='barrier')k++;}
    var back=k*.7;
    e.root.position.set(d.outside[0]+d.nx*back,d.outside[1],d.outside[2]+d.nz*back);
    e.v2hidden=k>0||b.boards>2;
    e.v2slot=k;
    e.root.visible=!e.v2hidden;
  };
  // Called for each zombie waiting at a breach. Returns true when handled.
  s.barrierStep=function(e,dt){
    var b=e.window,d=b.data,pos=e.root.position;
    var leader=null;
    for(var i=0;i<G.zombies.length;i++){var z=G.zombies[i];if(!z.dead&&z.window===b&&z.state==='barrier'){leader=z;break;}}
    e.root.rotation.y=Math.atan2(-d.nx,-d.nz);e.moving=false;
    if(leader!==e){e.rippingBoard=false;e.v2hidden=true;return true;}
    pos.x=d.outside[0];pos.y=d.y;pos.z=d.outside[2];
    if(b.boards>0){
      e.rippingBoard=true;e.rip+=dt;
      var ZA=W.__glxZombiesAni;
      var tt=e.kind==='brute'?RULES.barrier.bruteTearTime:RULES.barrier.tearTime;
      if(ZA&&ZA.barrierRipDuration&&ZA.enabled&&ZA.enabled())tt=ZA.barrierRipDuration(e,c.game.round);
      e.ripProgress=Math.min(1,e.rip/tt);
      if(e.rip>=tt){e.rip=0;e.ripProgress=0;setBoards(d.id,b.boards-1);c.api.emit('v2:board',{id:d.id,boards:b.boards});}
      e.v2hidden=b.boards>3;
      return true;
    }
    e.v2hidden=false;e.rippingBoard=false;e.state='cross';e.cross=0;
    return true;
  };
  s.recover=function(e){
    // Lost zombies re-enter through a breach instead of appearing beside the player.
    if(e.kind==='dog')return false;
    var b=s.spawnSpot();
    if(b){e.window=b;e.state='barrier';e.rip=0;e.cross=0;e.stuck=0;e.path=null;s.hideSpawn(e);}
    else e.stuck=3;
    return true;
  };

  // Dogs arrive on a lightning strike.
  var boltMat=K.mat(new T.LineBasicMaterial({color:0xc8e6ff}));
  var strikes=[];
  function strike(pos){
    var st=null;for(var i=0;i<strikes.length;i++)if(strikes[i].life<=0){st=strikes[i];break;}
    if(!st){
      if(strikes.length>=4)st=strikes[0];
      else{var g=K.geo(new T.BufferGeometry());g.setAttribute('position',new T.BufferAttribute(new Float32Array(30),3));
        var l=new T.Line(g,boltMat);l.frustumCulled=false;Wd.group.add(l);st={line:l,life:0};strikes.push(st);}
    }
    var a=st.line.geometry.attributes.position.array;
    for(var k=0;k<10;k++){var h=(9-k)*.7;a[k*3]=pos.x+(k<9?(Math.random()-.5)*.6:0);a[k*3+1]=pos.y+h;a[k*3+2]=pos.z+(k<9?(Math.random()-.5)*.6:0);}
    st.line.geometry.attributes.position.needsUpdate=true;st.line.visible=true;st.life=RULES.dogs.strikeTime;
    flash(pos,.9,0xc8e6ff);
    s.strikes=(s.strikes||0)+1;
    sfx('lightning_strike',{at:pos.clone()});
    c.api.emit('v2:lightning',{at:pos.clone()});
  }
  s.strike=strike;

  s.spawnNext=function(){
    var e;
    if(c.game.dogRound){
      var spot=H.directSpot();if(!spot)return null;
      e=H.spawn('dog',[spot.x,spot.y,spot.z]);
      if(e){strike(e.root.position);e.stun=.35;}
      return e;
    }
    var b=s.spawnSpot();if(!b)return null;
    var kind=s.kindFor(c.game.round);
    e=H.spawn(kind,b.data.outside);
    if(!e)return null;
    e.window=b;e.state='barrier';
    s.hideSpawn(e);
    return e;
  };

  // ---------- interaction ----------
  var doors=(c.layout.doors||[]);
  if(Wd.anchors.route){
    // The reworked route is one open run; retire the old mall gates unless the map lists new ones.
    var keepDoors=c.layout.v2Doors||[];
    doors.forEach(function(d){if(keepDoors.indexOf(d.id)<0)c.map.openDoor(d.id);});
    doors=doors.filter(function(d){return keepDoors.indexOf(d.id)>=0;});
  }
  var papSpot=Wd.pap;
  var questSpots=[];
  var Q=DATA.QUEST;
  if(Q&&!W.__noZombiesV2Quest){
    Q.steps.forEach(function(st,si){
      (st.targets||[]).forEach(function(name){
        var p=Wd.anchors.place(name);if(!p)return;
        var g=new T.Group();g.position.set(p.x,p.y,p.z);g.rotation.y=p.ry;Wd.group.add(g);
        K.part(g,K.solid(0x44484e),.5,1.3,.35,0,.65,0);
        var on=K.flat(0x46ff8a),off=K.flat(0x992222);
        var lamp=K.part(g,off,.3,.18,.38,0,1.1,0);
        questSpots.push({type:'custom',id:'q_'+name,step:si,anchor:name,x:p.x,y:p.y,z:p.z,range:2.2,label:p.label,lamp:lamp,on:on});
      });
    });
  }
  function questEvent(type,spot){
    var q=s.quest;if(!Q||W.__noZombiesV2Quest||q.complete)return false;
    var st=Q.steps[q.step];if(!st||st.type!==type)return false;
    if(type==='interact'){
      if(!spot||spot.step!==q.step||spot.used)return false;
      if(st.ordered&&st.targets[q.count]!==spot.anchor)return false;
      spot.used=true;spot.lamp.material=spot.on;
    }
    q.count++;
    var need=st.count||(st.targets?st.targets.length:1);
    c.api.emit('v2:quest',{step:st.id,count:q.count,need:need});
    if(q.count<need){if(type==='interact')H.banner(Q.name.toUpperCase(),st.text+' ('+q.count+'/'+need+')',2);return true;}
    q.step++;q.count=0;
    var nx=Q.steps[q.step];
    if(nx){H.banner(Q.name.toUpperCase(),nx.text,3);return true;}
    q.complete=true;
    var R=Q.reward||{};
    if(R.points)H.points(R.points,'quest');
    if(R.maxAmmo)applyPower('maxammo');
    if(R.freePerks){var id=pickFreePerk();if(id&&c.game.perks.length<s.perkLimit)grantPerk(id,true);}
    showReward({kind:'quest',title:'QUEST COMPLETE',lines:[Q.name,'+'+(R.points||0)+' points']});
    c.api.emit('v2:questComplete',{id:Q.id});
    return true;
  }
  s.questEvent=questEvent;

  var interactables=[];
  Wd.walls.forEach(function(w){interactables.push(w);});
  Wd.perks.forEach(function(p){interactables.push(p);});
  questSpots.forEach(function(q){interactables.push(q);});
  if(Wd.trap)interactables.push(Wd.trap.spot);

  var promptPool=[{},{}],promptIdx=0;
  function findInteract(){
    var p=pl.position,bestD=Infinity,best=null,kind=null;
    function near(x,y,z,r,bias){
      if(Math.abs(p.y-y)>1.6)return -1;
      var dx=p.x-x,dz=p.z-z,d=dx*dx+dz*dz;
      if(d>r*r)return -1;
      d=Math.sqrt(d)+bias;return d<bestD?d:-1;
    }
    var i,d,o;
    for(i=0;i<doors.length;i++){
      o=doors[i];if(c.map.doors[o.id].open||Math.abs(p.y-o.y)>1.6)continue;
      var dd=H.distanceToDoor(p,o);if(dd>2.3)continue;
      dd-=.3;if(dd<bestD){bestD=dd;best=o;kind='door';}
    }
    var bp=c.models.props().box;
    if(G.box.state!=='moving'&&!(BX&&BX.away())&&(d=near(bp.data.x,bp.data.y,bp.data.z,2.6,0))>=0){bestD=d;best=bp.data;kind='box';}
    if((d=near(papSpot.x,papSpot.y,papSpot.z,2.5,0))>=0){bestD=d;best=papSpot;kind='pap';}
    for(i=0;i<interactables.length;i++){
      o=interactables[i];
      if(o.type==='perk'&&tierOf(o.id)>=PERK_MAX)continue;
      if(o.type==='custom'&&(o.used||o.step!==s.quest.step||s.quest.complete))continue;
      if((d=near(o.x,o.y,o.z,o.range,0))>=0){bestD=d;best=o;kind=o.type;}
    }
    for(i=0;i<Wd.barrierList.length;i++){
      o=Wd.barrierList[i];if(o.boards>=RULES.barrier.boards)continue;
      var in0=o.data.inside;
      if((d=near(in0[0],in0[1],in0[2],2.0,1.1))>=0){bestD=d;best=o;kind='barrier';}
    }
    if(!best)return null;
    // Two alternating prompt records keep identity checks valid between frames.
    var r=promptPool[promptIdx^=1];
    r.data=best;r.perk=undefined;r.weapon=undefined;r.state=undefined;r.subtitle=undefined;r.disabled=false;
    var w;
    switch(kind){
      case 'door':set(r,'door',best.id,best.cost,'Open '+best.name,openDoor);break;
      case 'box':
        var st=G.box.state;
        if(st==='rolling')st=s.boxBear?'teddy':'spinning';
        set(r,'mystery','box',st==='idle'?DATA.BOX.cost:null,st==='idle'?'Mystery Box':st==='spinning'?'Rolling\u2026':st==='teddy'?'Teddy Bear!':'Take '+s.guns.defs[G.box.weapon].name,useBox);
        r.state=st==='idle'?'idle':st==='offer'?'offer':'rolling';
        r.weapon=st==='offer'?String(G.box.weapon):String(s.boxCycle||213);
        if(st==='teddy'){r.disabled=true;}
        break;
      case 'pap':
        w=c.weapons[c.gunId];
        var pt=papTierOf(w),pmax=RULES.papMaxTier||5;
        if(pt>=pmax){set(r,'pap','pap',null,'Pack-a-Punch MAX TIER V',usePap);r.subtitle=w.name;r.disabled=true;}
        else{
          set(r,'pap','pap',RULES.papTiers[pt].cost,pt===0?'Pack-a-Punch':'Upgrade Pack-a-Punch '+ROMAN[pt+1],usePap);
          r.subtitle=(pt===0?'Upgrade to ':'Upgrade ')+s.guns.defs[w.id].pap.name+(pt===0?'':' '+ROMAN[pt+1]);
        }
        break;
      case 'wall':
        w=c.weapons[best.gun];var def=s.guns.defs[best.gun];r.weapon=String(best.gun);
        if(!w.owned){set(r,'wall',best.id,best.cost,'Buy '+def.name,useWall);r.subtitle=modeText(def);}
        else{
          var full=w.ammo===w.capacity&&w.reserve>=w.reserveMax;
          set(r,'wall',best.id,full?null:ammoCost(w),full?w.name+' (ammo full)':w.name+' ammo',useWall);
        }
        break;
      case 'perk':
        var P=best.def,cur=tierOf(P.id),next=cur+1;
        var lim=cur===0&&c.game.perks.length>=s.perkLimit,sold=cur===0&&P.maxBuys&&(s.perkBuys[P.id]||0)>=P.maxBuys;
        set(r,'perk',P.id,DATA.perkTierCost(P,next),sold?P.name+' (sold out)':cur===0?'Buy '+P.name:'Upgrade '+P.name+' '+ROMAN[next],usePerk);
        r.perk=P.hud;r.subtitle=lim?'Perk limit '+s.perkLimit+' reached':DATA.perkTierDesc(P,next);break;
      case 'trap':
        var tp=Wd.trap;
        set(r,'custom',best.id,tp.state==='ready'?tp.def.cost:null,tp.state==='ready'?'Activate '+tp.def.name:tp.state==='active'?tp.def.name+' active':tp.def.name+' recharging',useTrap);
        r.disabled=tp.state!=='ready';break;
      case 'custom':set(r,'custom',best.id,null,'Flip breaker',useQuest);r.subtitle=best.label;break;
      case 'barrier':set(r,'barrier',best.data.id,null,'Rebuild barrier',repairAction);break;
    }
    return r;
  }
  function set(r,t,id,cost,label,act){r.type=t;r.id=id;r.cost=cost;r.label=label;r.action=act;}
  function modeText(d){return d.mode==='burst'?d.burst+'-round burst':d.mode==='auto'?'Full auto':d.mode==='semi'?'Semi-auto':d.mode;}
  s.findInteract=findInteract;

  function openDoor(){
    var d=this.data;if(!H.spend(d.cost))return;
    c.map.openDoor(d.id);G.unlocked[d.zone]=true;
    c.game.doorsOpened=(c.game.doorsOpened||0)+1;
    H.banner(d.name.toUpperCase(),'New area unlocked',2);
    c.map.updateFlow(pl.position,c.time,true);
  }
  function ammoCost(w){return w.packed?RULES.papAmmoCost:s.guns.defs[w.id].ammo;}
  function useWall(){
    var d=this.data,w=c.weapons[d.gun];
    if(!w.owned){if(!H.spend(d.cost))return;guns.give(d.gun);H.banner(w.name.toUpperCase(),modeText(w.def),1.5);return;}
    if(w.ammo===w.capacity&&w.reserve>=w.reserveMax){H.cue('denied');return;}
    if(!H.spend(ammoCost(w)))return;
    guns.refill(d.gun);
  }
  function usePerk(){grantPerk(this.data.id,false);}
  function papTierOf(w){if(!w)return 0;var t=w.papTier|0;if(t>0)return Math.min(RULES.papMaxTier||5,t);return w.packed?1:0;}
  function usePap(){
    var w=c.weapons[c.gunId],pt=papTierOf(w);
    if(pt>=(RULES.papMaxTier||5)){H.cue('denied');return;}
    if(!H.spend(RULES.papTiers[pt].cost))return;
    guns.pack(w.id);c.game.packCount=(c.game.packCount||0)+1;
    var nt=papTierOf(w);
    H.cue('packAPunch',{phase:'jingle',tier:nt});
    H.banner('PACK-A-PUNCH '+ROMAN[nt],w.name,2.5);
    questEvent('pack');
  }
  // Optional studio stings (Muzic). Plays only when the audio loader has the file installed.
  function optionalSting(name,data){
    var A=W.__glxZombiesAudio;
    if(A&&A.playOptionalSting){try{return !!A.playOptionalSting(name,data);}catch(e){return false;}}
    return false;
  }
  function papTierSting(tier){return optionalSting('pap_tier'+tier+'_upgrade',{tier:tier});}
  function useTrap(){
    var t=Wd.trap;if(t.state!=='ready'){H.cue('denied');return;}
    if(!H.spend(t.def.cost))return;
    setTrap('active',t.def.active);
  }
  function setTrap(st,time){
    var t=Wd.trap;t.state=st;t.time=time;t.tick=0;
    t.arcs.visible=st==='active';t.lamp.material=t.lamps[st];t.lever.rotation.x=st==='active'?.8:0;
    if(st==='active')Wd.sparkArcs();
    c.api.emit('v2:trap',{state:st});
  }
  s.setTrap=setTrap;
  function useQuest(){questEvent('interact',this.data);}
  function repairAction(){repair(this.data);}
  function repair(b){
    if(b.boards>=RULES.barrier.boards)return;
    setBoards(b.data.id,b.boards+1);
    var cap=Math.min(RULES.barrier.roundCapMax,RULES.barrier.roundCapPerRound*c.game.round);
    if(s.barrierPts<cap){s.barrierPts+=RULES.barrier.points;H.points(RULES.barrier.points,'barrier');}
    c.api.emit('v2:repair',{id:b.data.id,boards:b.boards});
  }
  s.repair=repair;

  s.interact=function(phase,dt){
    if(G.over)return;
    var p=findInteract();
    if(phase==='press'){
      s.repairHold=0;
      if(p)p.action();
      refreshPrompt();
    }else if(phase==='hold'&&p&&p.type==='barrier'){
      s.repairHold+=dt;
      var need=RULES.barrier.repairTime*(s.mods.repair||1);
      if(s.repairHold>=need){s.repairHold=0;p.action();}
    }
  };
  var promptT=0;
  function refreshPrompt(){G.prompt=findInteract();c.game.prompt=G.prompt?G.prompt.label:'';}

  // ---------- mystery box ----------
  var boxIds=s.guns.order.slice(),cycleT=0;
  function pickBoxGun(){
    var tot=0,i,id;
    for(i=0;i<boxIds.length;i++){id=boxIds[i];if(!c.weapons[id].owned)tot+=s.guns.defs[id].boxWeight;}
    if(tot<=0)return boxIds[1];
    var r=Math.random()*tot;
    for(i=0;i<boxIds.length;i++){id=boxIds[i];if(c.weapons[id].owned)continue;r-=s.guns.defs[id].boxWeight;if(r<=0)return id;}
    return boxIds[boxIds.length-2];
  }
  function teddyChance(uses){
    var B=DATA.BOX;
    if(Wd.boxSpots.length<2||uses<B.teddyMinUses)return 0;
    if(uses>=B.teddyMaxUses)return 1;
    return Math.min(1,B.teddyBase+B.teddyStep*(uses-B.teddyMinUses));
  }
  s.pickBoxGun=pickBoxGun;s.teddyChance=teddyChance;
  var BX=W.__glxZombiesBox||null,boxSubs=[],warmT=0,warmI=0;
  var warmOrder=boxIds.filter(function(id){return s.guns.defs[id].wonder;}).concat(boxIds.filter(function(id){return !s.guns.defs[id].wonder&&!s.guns.defs[id].model.legacy;}).sort(function(){return Math.random()-.5;}));
  function warmGun(){while(warmI<warmOrder.length&&c.viewmodels[warmOrder[warmI]])warmI++;if(warmI<warmOrder.length)guns.viewmodel(warmOrder[warmI++]);}
  function destinations(){
    var cur=G.box.index,choices=[],all=[];
    for(var i=0;i<Wd.boxSpots.length;i++){if(i===cur)continue;all.push(i);if(G.unlocked[Wd.boxSpots[i].zone])choices.push(i);}
    return choices.length?choices:all;
  }
  function boxLanded(i){
    var bs=Wd.boxSpots[i],z=c.layout.zones[bs.zone];
    H.banner('THE MYSTERY BOX MOVED',bs.label||(z?z.name:''),3);
    c.api.emit('v2:boxMoved',{index:i});
  }
  if(BX){
    BX.attach({c:c,box:G.box,
      grantable:function(id){return !!s.guns.defs[id];},
      gunLen:function(id){var d=s.guns.defs[id];return d&&d.profile===212&&d.cls!=='smg'?.78:1.18;},
      choose:function(uses){var r=s.boxNext;s.boxNext=null;return r!=null?r:(Math.random()<teddyChance(uses)?'bear':pickBoxGun());},
      hasDestination:function(){return destinations().length>0;},
      chooseDestination:function(){var ch=destinations();if(!ch.length)return -1;G.box.uses=0;return ch[Math.floor(Math.random()*ch.length)];},
      move:function(i){G.box.index=i;c.models.moveBox(i);},
      landed:boxLanded,
      legacyMove:function(){moveBox();},
      legacySpin:function(){H.cue('mysteryBox',{phase:'spin'});}
    });
    BX.setCycleGuns(boxIds.slice().sort(function(){return Math.random()-.5;}));
    boxSubs.push(BX.on('cycleTick',function(d){if(d.weapon!=null)s.boxCycle=d.weapon;}));
    boxSubs.push(BX.on('offer',function(d){c.api.emit('v2:boxOffer',{id:d.result});}));
    boxSubs.push(BX.on('bear',function(){
      s.boxBear=true;c.game.points+=DATA.BOX.cost;
      H.banner('BYE BYE','The box is moving. Points refunded.',2.2);
      c.api.emit('v2:teddy',{});
    }));
    boxSubs.push(BX.on('close',function(){s.boxBear=false;}));
    boxSubs.push(BX.on('cancel',function(){s.boxBear=false;}));
  }
  function useBox(){
    var bx=G.box;
    if(bx.state==='offer'){
      var id=bx.weapon;guns.give(id);
      H.banner('MYSTERY BOX',s.guns.defs[id].name,1.8);
      if(BX&&BX.take(c))return;
      bx.state='idle';bx.time=0;return;
    }
    if(bx.state!=='idle')return;
    if(!H.spend(DATA.BOX.cost))return;
    bx.uses++;
    c.game.boxRolls=(c.game.boxRolls||0)+1;
    if(BX&&BX.enabled()){
      s.boxNext=Math.random()<teddyChance(bx.uses)?'bear':pickBoxGun();
      if(s.boxNext!=='bear')guns.viewmodel(s.boxNext);
      for(var k=0;k<2;k++)warmGun();
      if(BX.purchase(c))return;
    }
    bx.state='spinning';bx.time=DATA.BOX.spin;
    H.cue('mysteryBox',{phase:'spin'});
  }
  function updateBox(dt){
    var bx=G.box;
    if(BX){
      warmT-=dt;
      if(warmT<=0&&warmI<warmOrder.length){
        warmT=.6;
        var bd=c.models.props().box.data;
        if(Math.hypot(bd.x-pl.position.x,bd.z-pl.position.z)<14&&Math.abs(bd.y-pl.position.y)<2)warmGun();
      }
      s.boxOwned=BX.update(c,dt);
      if(s.boxOwned)return;
      if(bx.state==='rolling')bx.state='spinning';
    }
    if(bx.state==='idle')return;
    bx.time-=dt;
    if(bx.state==='spinning'){
      cycleT-=dt;
      if(cycleT<=0){cycleT=.18;s.boxCycle=boxIds[Math.floor(Math.random()*boxIds.length)];}
      if(bx.time<=0){
        if(Math.random()<teddyChance(bx.uses)){
          bx.state='teddy';bx.time=2.2;
          c.game.points+=DATA.BOX.cost;
          var bp=c.models.props().box.data;
          Wd.teddy.position.set(bp.x,bp.y+1,bp.z);Wd.teddy.visible=true;
          H.cue('mysteryBox',{phase:'laugh'});
          H.banner('BYE BYE','The box is moving. Points refunded.',2.2);
          c.api.emit('v2:teddy',{});
        }else{bx.state='offer';bx.time=DATA.BOX.offer;bx.weapon=pickBoxGun();c.api.emit('v2:boxOffer',{id:bx.weapon});}
      }
    }else if(bx.state==='offer'){if(bx.time<=0)bx.state='idle';}
    else if(bx.state==='teddy'){
      Wd.teddy.position.y+=dt*.8;Wd.teddy.rotation.y+=dt*3;
      if(bx.time<=0){Wd.teddy.visible=false;bx.state='idle';moveBox();}
    }
  }
  function moveBox(){
    var choices=destinations();
    G.box.uses=0;if(!choices.length)return;
    G.box.index=choices[Math.floor(Math.random()*choices.length)];
    c.models.moveBox(G.box.index);
    boxLanded(G.box.index);
  }
  s.moveBox=moveBox;

  // ---------- power-ups ----------
  var carpT=0;
  function applyPower(type){
    var P=DATA.POWERUPS[type];if(!P)return;
    if(type==='maxammo'){guns.refill();c.game.grenades={lethal:4,tactical:3};}
    else if(type==='instakill')G.instaTime=P.duration;
    else if(type==='double')G.doubleTime=P.duration;
    else if(type==='carpenter'){carpT=.01;}
    else if(type==='nuke'){
      for(var i=0;i<G.zombies.length;i++)if(!G.zombies[i].dead)kill(G.zombies[i],false,'nuke');
      H.points(P.points,'nuke');G.flashTime=1;
    }
    var U=W.__zombiesUI;
    if(U&&U.setPowerup)U.setPowerup(P.label,P.duration||3);
    c.api.emit('v2:powerup',{type:type});
  }
  s.applyPower=applyPower;
  s.collect=function(d){H.clearDrop(d);H.cue('powerup');H.banner(d.label,'',1.6);applyPower(d.kind);};

  // ---------- milestones ----------
  function pickFreePerk(){
    var o=DATA.MILESTONES.perkOrder;
    for(var i=0;i<o.length;i++){var P=DATA.PERKS[o[i]];if(P&&!has(P.id)&&!(P.maxBuys&&(s.perkBuys[P.id]||0)>=P.maxBuys))return P.id;}
    return null;
  }
  function milestone(r){
    var M=DATA.MILESTONES,ex=M.extras[r]||M.repeat||{},lines=[];
    var pts=M.pointsPerRound*r;H.points(pts,'milestone');lines.push('+'+pts+' points');
    var rec={round:r,points:pts,perks:[],slots:0,maxAmmo:false};
    if(ex.perkSlots&&s.perkLimit<M.maxPerkSlots){var add=Math.min(ex.perkSlots,M.maxPerkSlots-s.perkLimit);s.perkLimit+=add;rec.slots=add;lines.push('+'+add+' perk slot');}
    var n=1+(ex.freePerks||0);
    for(var i=0;i<n;i++){
      var id=pickFreePerk();
      if(id&&c.game.perks.length<s.perkLimit&&grantPerk(id,true)){rec.perks.push(id);lines.push('Free perk: '+DATA.PERKS[id].name);}
      else{H.points(M.fallbackPoints,'milestone');rec.points+=M.fallbackPoints;lines.push('+'+M.fallbackPoints+' bonus points');}
    }
    if(ex.maxAmmo){applyPower('maxammo');rec.maxAmmo=true;lines.push('Free Max Ammo');}
    s.milestones.push(rec);
    showReward({kind:'milestone',round:r,title:'ROUND '+r+' MILESTONE',lines:lines,reward:rec});
    c.api.emit('v2:milestone',rec);
  }
  s.milestone=milestone;

  // Reward banner: external hook first, then the built-in overlay.
  var rewardEl=document.createElement('div');rewardEl.id='glxV2Reward';rewardEl.hidden=true;
  rewardEl.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-60%);padding:10px 22px;text-align:center;pointer-events:none;background:rgba(20,12,4,.82);border:2px solid #ffc94d;border-radius:8px;color:#ffe9b0;font:700 13px Arial,sans-serif;z-index:5;max-width:70%';
  var rT=document.createElement('div');rT.style.cssText='font:900 28px Impact,Arial,sans-serif;color:#ffc94d;letter-spacing:.06em;margin-bottom:4px';
  var rB=document.createElement('div');rewardEl.appendChild(rT);rewardEl.appendChild(rB);c.hud.appendChild(rewardEl);
  var rewardTime=0;
  function showReward(info){
    info.title=info.title||'';
    var h=overrides.milestoneBanner||(W.__zombiesUI&&W.__zombiesUI.showRewardBanner);
    c.api.emit('v2:reward',info);
    if(h){try{if(h(info)!==false)return;}catch(e){console.warn('[Zombies v2] reward banner',e);}}
    rT.textContent=info.title;rB.textContent=(info.lines||[]).join('  \u2022  ');
    rewardEl.hidden=false;rewardTime=4.5;
  }
  s.showReward=showReward;

  // ---------- gun events ----------
  s.subs.push(c.api.on('gun:reload',function(ev){
    var sh=s.mods.reloadShock;if(!sh)return;
    var w=c.weapons[ev.id]||c.weapons[c.gunId];
    var empty=1-w.ammo/Math.max(1,w.capacity);
    shockRing(sh.radius,sh.damage*empty*(1+c.game.round*.1),sh.stun,0x5b8cff,false);
    c.api.emit('v2:reloadShock',{strength:empty});
  }));

  // ---------- HUD bridge ----------
  setupHud();
  function setupHud(){
    var U=W.__zombiesUI;if(!U)return;
    var saved={perks:{},guns:{}};
    if(U.registerPerk){
      Object.keys(DATA.PERKS).forEach(function(id){
        var P=DATA.PERKS[id];saved.perks[P.hud]=U.perks[P.hud];
        U.registerPerk(P.hud,{name:P.name,description:P.desc,color:P.color,cost:P.cost,icon:hooks.icons[P.iconId]||P.icon,iconId:P.iconId});
      });
    }
    if(U.registerPower)Object.keys(DATA.POWERUPS).forEach(function(k){var P=DATA.POWERUPS[k];if(P.color)U.registerPower(P.label,P.color);});
    if(U.guns)DATA.GUNS.forEach(function(g){
      saved.guns[g.id]=U.guns[g.id];
      U.guns[g.id]=Object.assign({},U.guns[g.id]||{},{id:g.id,key:g.profile===212?'pistol':'rifle',name:g.name,upgradedName:g.pap.name,mag:g.mag,reserve:g.reserve,reloadMs:g.reload*1000});
    });
    s.restoreHud=function(){
      for(var k in saved.perks){if(saved.perks[k])U.registerPerk(k,saved.perks[k]);}
      for(k in saved.guns){if(saved.guns[k])U.guns[k]=saved.guns[k];else delete U.guns[k];}
    };
  }
  c.v2hud={
    weapon:function(a){
      var d=s.guns.defs[a.id];
      return {id:a.id,name:d.name,upgradedName:d.pap.name,kind:d.profile===212?'pistol':'rifle',clip:a.ammo,reserve:a.reserve,mag:a.capacity,upgraded:a.packed,papTier:papTierOf(a),reloadMs:a.reloadTotal*1000};
    },
    perks:function(){return c.game.perks.map(function(id){return {id:DATA.PERKS[id]?DATA.PERKS[id].hud:id,tier:tierOf(id)};});},
    prompt:function(p,cfg){
      if(p.perk)cfg.perk=p.perk;
      if(p.weapon!==undefined){var d=s.guns.defs[p.weapon];if(d)cfg.weapon={id:d.id,name:d.name,kind:d.profile===212?'pistol':'rifle'};}
      if(p.state)cfg.state=p.state;
      if(p.subtitle)cfg.subtitle=p.subtitle;
      if(p.disabled)cfg.disabled=true;
      if(p.type==='barrier'){cfg.hold=true;cfg.holdMs=RULES.barrier.repairTime*1000*(s.mods.repair||1);}
      return cfg;
    },
    anim:function(id){var d=s.guns.defs[id];return d?d.profile:id;}
  };

  // ---------- frame ----------
  s.beginRound=function(r){
    s.dropCount=0;s.barrierPts=0;
    if(!c.game.dogRound){G.total=zombieCount(r);G.toSpawn=G.total;c.game.remaining=G.total;}
  };
  s.endRound=function(r){
    if(r>0&&r%DATA.MILESTONES.every===0&&s.lastMs!==r){s.lastMs=r;milestone(r);}
  };
  var fallFrom=null;
  s.update=function(dt,t){
    var t0=performance.now();
    if(G.over)return;
    var pos=pl.position;
    // Health regen scales with the current max.
    if(s.invuln>0)s.invuln-=dt;
    if(s.webCd>0)s.webCd-=dt;
    G.hurtTime+=dt;
    if(G.hurtTime>s.mods.regenDelay&&pl.health<pl.maxHealth)
      pl.health=Math.min(pl.maxHealth,pl.health+pl.maxHealth/RULES.health.regenFullTime*s.mods.regenScale*dt);
    // Sprint boost from Highland Stride.
    s.refreshSpeed();
    if(pl.sprinting&&s.mods.sprint)pl.speed*=s.mods.sprint;
    // Landing.
    if(!pl.grounded){if(fallFrom==null)fallFrom=pos.y;fallFrom=Math.max(fallFrom,pos.y);}
    else if(fallFrom!=null){
      var fall=fallFrom-pos.y;fallFrom=null;
      if(s.mods.landBlast&&fall>1.4)shockRing(s.mods.landBlast.radius,s.mods.landBlast.damage*(1+c.game.round*.15),0,0xc58cff,false);
      if(fall>5.8)hurt(Math.min(35,(fall-5.8)*5),'fall');
    }
    if(G.over)return;
    s.guns.update(dt);
    if(G.over)return;
    if(s.burns.length)updateBurns(dt,t);
    updateFx(dt);
    for(var i=0;i<strikes.length;i++){var k=strikes[i];if(k.life>0){k.life-=dt;k.line.visible=k.life>0&&Math.sin(k.life*60)>-.3;}}
    updateBox(dt);
    // Trap.
    var tp=Wd.trap;
    if(tp&&tp.state!=='ready'){
      tp.time-=dt;
      if(tp.state==='active'){
        tp.tick-=dt;
        if(tp.tick<=0){
          tp.tick=tp.def.tick;Wd.sparkArcs();
          for(i=0;i<G.zombies.length;i++){var z=G.zombies[i];if(!z.dead&&Wd.inTrap(z.root.position))kill(z,false,'trap');}
          if(Wd.inTrap(pos)&&(s.trapHitT||0)<=c.time){s.trapHitT=c.time+.8;hurt(tp.def.playerDamage,'trap');}
        }
        if(tp.time<=0)setTrap('cooldown',tp.def.cooldown);
      }else if(tp.time<=0)setTrap('ready',0);
    }
    // Carpenter rebuilds every breach board by board.
    if(carpT>0){
      carpT-=dt;
      if(carpT<=0){
        var more=false;
        for(i=0;i<Wd.barrierList.length;i++){var b=Wd.barrierList[i];if(b.boards<RULES.barrier.boards){setBoards(b.data.id,b.boards+1);if(b.boards<RULES.barrier.boards)more=true;}}
        if(more)carpT=.12;else{carpT=0;H.points(DATA.POWERUPS.carpenter.points,'carpenter');}
      }
    }
    promptT-=dt;
    if(promptT<=0){promptT=.1;refreshPrompt();}
    if(rewardTime>0){rewardTime-=dt;if(rewardTime<=0)rewardEl.hidden=true;}
    var ms=performance.now()-t0;
    s.perf.n++;s.perf.sum+=ms;if(ms>s.perf.max)s.perf.max=ms;
  };
  s.enemyPre=function(e,dt){
    if(e.v2slow>0){e.v2slow-=dt;if(e.v2slow<=0)e.v2slow=0;}
    if(e.v2hidden&&e.state!=='barrier')e.v2hidden=false;
  };
  s.snapshot=function(){
    return {perks:c.game.perks.slice(),perkTiers:Object.assign({},s.perkTiers),perkLimit:s.perkLimit,guns:guns.slots(),health:pl.health,maxHealth:pl.maxHealth,
      barriers:Wd.barrierList.map(function(b){return {id:b.data.id,boards:b.boards};}),
      walls:Wd.walls.map(function(w){return {id:w.id,gun:w.gun,x:w.x,y:w.y,z:w.z,zone:w.zone};}),
      trap:Wd.trap&&Wd.trap.state,box:{state:G.box.state,index:G.box.index,uses:G.box.uses,weapon:G.box.weapon},
      quest:Object.assign({},s.quest),milestones:s.milestones.slice(),burning:s.burns.length,
      perf:{avgMs:s.perf.n?s.perf.sum/s.perf.n:0,maxMs:s.perf.max,frames:s.perf.n}};
  };
  s.resetPerf=function(){s.perf.n=0;s.perf.sum=0;s.perf.max=0;};
  s.questSpots=questSpots;
  s.dispose=function(){
    boxSubs.forEach(function(f){if(f)f();});
    if(BX){BX.detach(c);BX.setCycleGuns(null);}
    burnLoop(false,s.burnSnd);
    s.disposed=true;
    s.subs.forEach(function(f){f();});
    s.guns.dispose();Wd.dispose();
    if(M.setBoards===setBoards)M.setBoards=baseBoards;
    if(s.restoreHud)s.restoreHud();
    rewardEl.remove();
    c.v2hud=null;G.v2=null;if(S===s)S=null;
  };
  refreshMods();
  pl.health=pl.maxHealth;
  c.gameplay.v2=s;
  return s;
}

W.__glxZombiesV2={
  version:'2.0.0',data:DATA,enabled:enabled,attach:attach,
  get session(){return S;},
  zombieHealth:zombieHealth,zombieCount:zombieCount,spawnDelay:spawnDelay,speedTier:speedTier,
  registerModel:function(key,src){N.models[key]=src;},
  registerIcon:function(id,svg){hooks.icons[id]=svg;},
  registerJingle:function(id,fn){hooks.jingles[id]=fn;},
  registerSound:function(id,fn){hooks.sounds[id]=fn;},
  setAnchors:function(map){N.anchorOverrides=Object.assign({},N.anchorOverrides||{},map);},
  setWallbuys:function(list){N.wallbuyOverride=list;},
  setBarriers:function(list){N.barrierOverride=list;},
  onRewardBanner:function(fn){overrides.milestoneBanner=fn;},
  animId:function(id){return S&&S.c.v2hud?S.c.v2hud.anim(id):id;}
};
})(typeof window !== 'undefined' ? window : globalThis);
