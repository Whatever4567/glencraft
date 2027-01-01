(function (W) {
'use strict';
// Glencraft Zombies v2 content tables. Pure data: tuning a gun or moving an anchor needs no code change.
var N = W.__glxZombiesV2Parts = W.__glxZombiesV2Parts || {};

// Units: rpm = rounds per minute, falloff = [fullDamageRange, minDamageRange] in metres, reload in seconds.
// model.key is the Modelz hook (assets/zombies/models/guns/<key>.glb once registered).
// profile picks the existing 212/213 audio and animation family.
// Each pap block overrides fields of the base gun.
function gun(o) {
  o.pellets = o.pellets || 1;
  o.spread = o.spread == null ? .012 : o.spread;
  o.adsSpread = o.adsSpread == null ? o.spread / 4 : o.adsSpread;
  o.head = o.head || 3;
  o.pierce = o.pierce || 1;
  o.kick = o.kick || .03;
  o.range = o.range || 70;
  o.moveScale = o.moveScale || 1;
  o.zoom = o.zoom || 52;
  o.boxWeight = o.boxWeight == null ? 10 : o.boxWeight;
  o.model = o.model || {key: o.key, shape: o.cls, scale: 1};
  return o;
}

var GUNS = [
  gun({id:212, key:'highland_pistol', legacy:'pistol', cls:'pistol', profile:212, name:'Highland Pistol',
    mode:'semi', rpm:400, damage:45, minDamage:25, falloff:[8,22], range:45, mag:8, reserve:80, reload:1.6,
    head:3.5, kick:.035, wall:500, ammo:250, boxWeight:4,
    model:{key:'pistol', legacy:true},
    pap:{name:'Highland Handcannon', damage:180, minDamage:110, mag:16, reserve:128, reload:1.3,
      blast:{radius:1.6, damage:160}}}),
  gun({id:213, key:'highland_rifle', legacy:'rifle', cls:'rifle', profile:213, name:'Highland Rifle',
    mode:'auto', rpm:450, damage:110, minDamage:80, falloff:[25,55], range:80, mag:20, reserve:160, reload:2.4,
    head:3.5, pierce:2, kick:.03, spread:.01, wall:750, ammo:375, boxWeight:6,
    model:{key:'rifle', legacy:true},
    pap:{name:'Highland Thunderstick', damage:230, minDamage:170, mag:32, reserve:256, rpm:550, reload:1.9, pierce:3}}),

  // SMGs
  gun({id:4001, key:'smg_dalmuir', cls:'smg', profile:212, name:'Dalmuir Kestrel',
    mode:'auto', rpm:850, damage:80, minDamage:50, falloff:[10,24], range:50, mag:30, reserve:180, reload:2.1,
    spread:.018, kick:.016, wall:1000, ammo:500,
    pap:{name:'Kestrel Tempest', rpm:950, damage:160, minDamage:110, mag:45, reserve:270, reload:1.8}}),
  gun({id:4002, key:'smg_mountblow', cls:'smg', profile:212, name:'Mountblow Hornet',
    mode:'auto', rpm:1000, damage:70, minDamage:42, falloff:[8,20], range:45, mag:32, reserve:192, reload:2.0,
    spread:.022, kick:.014, wall:1200, ammo:600,
    pap:{name:'Hornet Swarm', rpm:1150, damage:145, minDamage:95, mag:48, reserve:288, reload:1.7}}),

  // Assault rifles
  gun({id:4003, key:'ar_duntocher', cls:'ar', profile:213, name:'Duntocher AR',
    mode:'auto', rpm:720, damage:120, minDamage:85, falloff:[18,40], mag:30, reserve:240, reload:2.3,
    spread:.012, kick:.022, wall:1400, ammo:700,
    pap:{name:'Duntocher Reckoning', rpm:780, damage:240, minDamage:180, mag:45, reserve:315, reload:2.0, pierce:2}}),
  gun({id:4004, key:'ar_faifley', cls:'ar', profile:213, name:'Faifley Warden',
    mode:'auto', rpm:620, damage:145, minDamage:105, falloff:[20,45], mag:30, reserve:210, reload:2.4,
    spread:.011, kick:.028, wall:1500, ammo:750,
    pap:{name:'Warden of the Glen', rpm:680, damage:290, minDamage:220, mag:45, reserve:270, reload:2.05, pierce:2}}),

  // LMG
  gun({id:4005, key:'lmg_ironworks', cls:'lmg', profile:213, name:'Ironworks Heavy',
    mode:'auto', rpm:650, damage:140, minDamage:100, falloff:[20,45], mag:100, reserve:300, reload:4.2,
    spread:.02, kick:.026, pierce:2, moveScale:.9, wall:1750, ammo:900, boxWeight:8,
    pap:{name:'Furnace Breaker', rpm:720, damage:270, minDamage:200, mag:150, reserve:450, reload:3.6, pierce:3}}),

  // Shotguns
  gun({id:4006, key:'sg_coachman', cls:'shotgun', profile:213, name:'Coachman Breach',
    mode:'semi', rpm:70, pellets:8, damage:95, minDamage:18, falloff:[4,13], range:28, mag:8, reserve:48, reload:2.8,
    spread:.06, adsSpread:.045, head:2, kick:.09, wall:1000, ammo:500,
    pap:{name:'Coachman Quake', rpm:90, pellets:10, damage:180, minDamage:40, falloff:[6,17], mag:12, reserve:72, reload:2.4}}),
  gun({id:4007, key:'sg_clydeside', cls:'shotgun', profile:213, name:'Clydeside Thunder',
    mode:'auto', rpm:260, pellets:7, damage:70, minDamage:14, falloff:[4,12], range:26, mag:10, reserve:60, reload:2.6,
    spread:.065, adsSpread:.05, head:2, kick:.06, wall:null, ammo:null, boxWeight:8,
    pap:{name:'Clydeside Maelstrom', rpm:320, pellets:9, damage:140, minDamage:32, falloff:[6,16], mag:16, reserve:96, reload:2.2}}),

  // Sniper
  gun({id:4008, key:'sn_kilpatrick', cls:'sniper', profile:213, name:'Kilpatrick Longshot',
    mode:'semi', rpm:50, damage:900, minDamage:800, falloff:[40,80], range:110, mag:5, reserve:40, reload:3.0,
    spread:.05, adsSpread:.0005, head:4, pierce:4, kick:.1, zoom:24, wall:1750, ammo:875, boxWeight:6,
    pap:{name:'Kilpatrick Voideye', rpm:65, damage:2200, minDamage:1900, mag:10, reserve:70, reload:2.5, pierce:6}}),

  // Second Modelz wave
  gun({id:4009, key:'br_hardgate', cls:'ar', profile:213, name:'Hardgate Triad',
    mode:'burst', burst:3, rpm:1050, burstDelay:.28, damage:150, minDamage:110, falloff:[20,45],
    mag:30, reserve:240, reload:2.3, spread:.01, kick:.024, wall:1400, ammo:700,
    pap:{name:'Hardgate Judgement', burst:4, rpm:1150, burstDelay:.22, damage:300, minDamage:230, mag:44, reserve:308, reload:2.0, pierce:2}}),
  gun({id:4010, key:'lmg_boghead', cls:'lmg', profile:213, name:'Boghead Siege',
    mode:'auto', rpm:800, damage:125, minDamage:90, falloff:[18,40], mag:80, reserve:320, reload:3.9,
    spread:.022, kick:.022, pierce:2, moveScale:.92, wall:null, ammo:null, boxWeight:6,
   
    pap:{name:'Siege Engine Prime', rpm:880, damage:250, minDamage:190, mag:120, reserve:480, reload:3.3, pierce:3}}),
  gun({id:4011, key:'rv_benlomond', cls:'revolver', profile:212, name:'Ben Lomond Six',
    mode:'semi', rpm:200, damage:400, minDamage:260, falloff:[12,35], range:60, mag:6, reserve:48, reload:2.6,
    head:3.5, pierce:2, kick:.08, wall:1100, ammo:550, boxWeight:7,
    pap:{name:'Lomond Wrath', rpm:260, damage:1000, minDamage:700, mag:8, reserve:64, reload:2.1, pierce:3}}),
  gun({id:4012, key:'mp_rampage', cls:'machinepistol', profile:212, name:'Wee Rampage',
    mode:'auto', rpm:1100, damage:65, minDamage:38, falloff:[7,18], range:40, mag:20, reserve:140, reload:1.8,
    spread:.024, kick:.018, moveScale:1.04, wall:900, ammo:450,
   
    pap:{name:'Full Rampage', rpm:1250, damage:140, minDamage:90, mag:32, reserve:224, reload:1.5}}),
  gun({id:4013, key:'mr_sylvania', cls:'marksman', profile:213, name:'Sylvania Marksman',
    mode:'semi', rpm:320, damage:300, minDamage:240, falloff:[30,60], range:95, mag:12, reserve:96, reload:2.4,
    spread:.02, adsSpread:.001, head:4, pierce:2, kick:.05, zoom:38, wall:1600, ammo:800, boxWeight:7,
    pap:{name:'Sylvania Sentinel', rpm:380, damage:650, minDamage:520, mag:20, reserve:140, reload:2.0, pierce:3}}),
  gun({id:4014, key:'xb_banishment', cls:'crossbow', profile:213, name:'Reiver Crossbow',
    mode:'semi', rpm:90, damage:750, minDamage:750, falloff:[60,80], range:70, mag:4, reserve:24, reload:2.5,
    head:2, spread:.002, kick:.04, wall:null, ammo:null, boxWeight:4,
    projectile:{kind:'bolt', speed:42, life:2.2, drop:1.5, color:0xd8c9a0, size:.06, sounds:{impact:'arrow_impact'},
      splash:{radius:2.6, damage:900, selfDamage:30}},
    pap:{name:'Reiver Cataclysm', rpm:130, damage:1600, minDamage:1600, mag:6, reserve:36, reload:2.0,
      projectile:{kind:'firebolt', speed:50, life:2.2, drop:1.0, color:0x3d8bff, size:.07,
        splash:{radius:2.2, damage:900, selfDamage:0},
        burn:{dps:450, duration:5, tick:.5, color:0x3d8bff, spreadChance:.15, spreadRadius:2.6, spreadDepth:2, igniteSplash:true},
        sounds:{impact:'arrow_impact', loop:'fire_burn_loop'}}}}),

  // Wonder weapon: Mystery Box only.
  gun({id:4099, key:'raygun', cls:'wonder', profile:212, name:'Ray Gun', wonder:true,
    mode:'auto', rpm:180, damage:1000, minDamage:1000, falloff:[60,80], range:60, mag:10, reserve:80, reload:2.4,
    head:2, spread:.004, adsSpread:.002, kick:.03, wall:null, ammo:null, boxWeight:1.5,
    projectile:{kind:'energy', speed:26, life:2.6, drop:0, color:0x39ff6a, size:.13,
      splash:{radius:2.4, damage:800, selfDamage:35}},
    
    pap:{name:'Clyde Ray Gun X2', rpm:240, damage:2400, minDamage:2400, mag:15, reserve:120, reload:2.0,
      projectile:{kind:'energy', speed:28, life:2.6, drop:0, color:0xff2a2a, size:.16,
        splash:{radius:3.8, damage:2000, selfDamage:30}}}})
];

var GUN_MODELS = {
  smg_dalmuir:{file:'smg_corrie_rattler', length:0.52, pap:['pap_a_dc4603a067.jpg','pap_e_593875a78e.jpg']},
  smg_mountblow:{file:'smg_wee_bairn', length:0.46, pap:['pap_a_b8b4f53092.jpg','pap_e_57c37527af.jpg']},
  ar_duntocher:{file:'ar_cairngorm', length:0.66, pap:['pap_a_689fdb313c.jpg','pap_e_6ed54fff37.jpg']},
  ar_faifley:{file:'ar_thistle', length:0.68, pap:['pap_a_c062c98497.jpg','pap_e_0f5c23ce61.jpg']},
  lmg_ironworks:{file:'lmg_ben_nevis', length:0.78, pap:['pap_a_b25fffff92.jpg','pap_e_5b1f09f011.jpg']},
  sg_coachman:{file:'shotgun_stag_pump', length:0.7, pap:['pap_a_3ddba40f69.jpg','pap_e_2b26f0eee4.jpg']},
  sg_clydeside:{file:'shotgun_twa_barrel', length:0.7, pap:['pap_a_714b6ea349.jpg','pap_e_dd5821272c.jpg']},
  sn_kilpatrick:{file:'sniper_loch_watcher', length:0.82, pap:['pap_a_a5d478901f.jpg','pap_e_4a52cdecb5.jpg']},
  br_hardgate:{file:'burst_skye', length:0.66, pap:['pap_a_07a484d295.jpg','pap_e_896fadac9d.jpg']},
  lmg_boghead:{file:'lmg_braemar', length:0.78, pap:['pap_a_cb8c36cc72.jpg','pap_e_f706e837af.jpg']},
  rv_benlomond:{file:'revolver_auld_six', length:0.32, pap:['pap_a_41aa35c57f.jpg','pap_e_f6c2cc4c03.jpg']},
  mp_rampage:{file:'mpistol_midge', length:0.36, pap:['pap_a_e87897f0c6.jpg','pap_e_6846ebfb27.jpg']},
  mr_sylvania:{file:'marksman_monarch', length:0.76, pap:['pap_a_4ed4dad770.jpg','pap_e_0a7147b2d2.jpg']},
  xb_banishment:{file:'crossbow_wildcat', length:0.62, pap:['pap_a_9949e30df6.jpg','pap_e_c4bde983c4.jpg']},
  raygun:{file:'raygun', length:0.36, pap:['pap_a_53808b0a7d.jpg','pap_e_54308c9b07.jpg']}
};
GUNS.forEach(function(g){var m=GUN_MODELS[g.key];if(m)g.model={key:m.file,length:m.length,pap:m.pap};});

// Perks. legacyId matches the five machines Clyde already places; others stand on their anchor.
// jingleId is the Muzic hook; audio is the fallback sound until that jingle exists.
// iconId is the HUD icon hook; icon is the built-in 48x48 SVG fallback.
var ST='fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"';
function perk(id,o){o.id=id;o.iconId='perk_'+id;o.jingleId='perk_'+id;return o;}
var PERK_LIST=[
 perk('ironbark',{name:'Irn-Brawn', legacyId:'juggernog', hud:'juggernaut', audio:'ironheart', cost:2500, color:'#ff5148',
   desc:'Much more health', effect:{maxHealth:400, regenDelay:2.0},
   tiers:[{cost:4000, desc:'More health still', effect:{maxHealth:500, regenDelay:1.8}},
          {cost:6500, desc:'Maximum health', effect:{maxHealth:600, regenDelay:1.5}}],
   icon:'<path d="m24 5 15 7-2 21-13 10-13-10-2-21Z" '+ST+'/><path d="M21 14h6v7h7v6h-7v9h-6v-9h-7v-6h7Z" fill="currentColor"/>'}),
 perk('secondwind',{name:'Lazarus Fizz', legacyId:'quickrevive', hud:'quickrevive', audio:'revive', cost:500, color:'#62c9ff',
   desc:'Get back up once, heal faster', maxBuys:3, effect:{regenDelay:1.4, regenScale:1.4, revive:true},
   tiers:[{cost:1000, desc:'Get back up once, heal much faster', effect:{regenDelay:1.0, regenScale:1.9, revive:true}},
          {cost:1500, desc:'Get back up once, heal at top speed', effect:{regenDelay:.7, regenScale:2.5, revive:true}}],
   icon:'<path d="M20 5h8v15h15v8H28v15h-8V28H5v-8h15Z" fill="currentColor"/>'}),
 perk('slickhands',{name:'Quick-Flick Cola', legacyId:'speedcola', hud:'sleight', audio:'quickhand', cost:3000, color:'#55d98b',
   desc:'Reload twice as fast, rebuild faster', effect:{reload:.5, repair:.5},
   tiers:[{cost:5000, desc:'Reload and rebuild even faster', effect:{reload:.4, repair:.4}},
          {cost:8000, desc:'Fastest reloads and rebuilds', effect:{reload:.3, repair:.3}}],
   icon:'<path d="M38 20A15 15 0 0 0 11 14L7 20m0-11v12h12M10 29a15 15 0 0 0 27 5l4-6m0 11V27H29" '+ST+'/>'}),
 perk('hairtrigger',{name:'Double-Barrel Draft', legacyId:'doubletap', hud:'doubletap', audio:'doublefire', cost:2000, color:'#ffc94d',
   desc:'Faster fire and harder hits', effect:{rpm:1.33, damage:1.75},
   tiers:[{cost:3500, desc:'Faster fire and much harder hits', effect:{rpm:1.5, damage:2.1}},
          {cost:5500, desc:'Fastest fire and the hardest hits', effect:{rpm:1.7, damage:2.5}}],
   icon:'<path d="m17 5-9 21h9l-3 17 17-25h-10l5-13Zm17 2-5 15h7l-8 19 16-23h-9l6-11Z" fill="currentColor"/>'}),
 perk('highlandstride',{name:'Highland Rush', legacyId:'staminup', audio:'highlandstride', cost:2000, color:'#ff9a3c',
   desc:'Run faster and longer', effect:{speed:1.1, sprint:1.12},
   tiers:[{cost:3500, desc:'Run faster and longer still', effect:{speed:1.16, sprint:1.2}},
          {cost:5500, desc:'Top running speed and stamina', effect:{speed:1.22, sprint:1.28}}],
   icon:'<path d="M12 40h18l6-8-10-4-2-16h-8l-2 16Z" '+ST+'/><path d="M3 18h8M1 26h9" '+ST+'/>'}),
 perk('shockproof',{name:'Flak-Jacket Fizz', anchor:'perk_shockproof', audio:'twinshot', cost:2000, color:'#c58cff',
   desc:'Immune to blasts and falls, landing shockwave', effect:{blastImmune:true, fallImmune:true, landBlast:{radius:5, damage:400}},
   tiers:[{cost:3500, desc:'Immune to blasts and falls, bigger landing shockwave', effect:{blastImmune:true, fallImmune:true, landBlast:{radius:6.5, damage:650}}},
          {cost:5500, desc:'Immune to blasts and falls, huge landing shockwave', effect:{blastImmune:true, fallImmune:true, landBlast:{radius:8, damage:950}}}],
   icon:'<circle cx="24" cy="26" r="10" '+ST+'/><path d="M24 5v7M9 12l5 5M39 12l-5 5M4 27h6M38 27h6" '+ST+'/>'}),
 perk('packhorse',{name:'Bandolier Brew', anchor:'perk_packhorse', audio:'ironclad', cost:4000, color:'#9bc53d',
   desc:'Carry a third weapon', effect:{extraSlots:1},
   tiers:[{cost:7000, desc:'Carry a fourth weapon', effect:{extraSlots:2}},
          {cost:11000, desc:'Carry a fifth weapon', effect:{extraSlots:3}}],
   icon:'<path d="M6 14h30M6 24h36M6 34h30M8 10v8M8 20v8M8 30v8" '+ST+'/>'}),
 perk('bareknuckle',{name:'Brawler\'s Bitter', anchor:'perk_bareknuckle', audio:'ironheart', cost:1500, color:'#e07b5a',
   desc:'Crushing melee hits', effect:{melee:4},
   tiers:[{cost:2500, desc:'Devastating melee hits', effect:{melee:6}},
          {cost:4000, desc:'Maximum melee power', effect:{melee:8}}],
   icon:'<path d="M12 22v-6h6v-4h6v2h6v4h6v14c0 6-4 10-10 10H16c-3 0-4-3-4-6Z" '+ST+'/>'}),
 perk('hawkeye',{name:'Bullseye Bourbon', anchor:'perk_hawkeye', audio:'doublefire', cost:1500, color:'#f2f2f2',
   desc:'Deadly headshots, steadier aim', effect:{head:1.6, spread:.6, assist:.9},
   tiers:[{cost:2500, desc:'Deadlier headshots, steadier aim', effect:{head:2.0, spread:.45, assist:1.2}},
          {cost:4000, desc:'Deadliest headshots, steadiest aim', effect:{head:2.5, spread:.3, assist:1.5}}],
   icon:'<path d="M4 24s8-12 20-12 20 12 20 12-8 12-20 12S4 24 4 24Z" '+ST+'/><circle cx="24" cy="24" r="5" fill="currentColor"/>'}),
 perk('staticflux',{name:'Kilowatt Kola', anchor:'perk_staticflux', audio:'twinshot', cost:2000, color:'#5b8cff',
   desc:'Reloading shocks nearby zombies', effect:{reloadShock:{radius:6, damage:350, stun:2}},
   tiers:[{cost:3500, desc:'Reloading shocks a wider area harder', effect:{reloadShock:{radius:8, damage:600, stun:3}}},
          {cost:5500, desc:'Reloading shocks the whole horde nearby', effect:{reloadShock:{radius:10, damage:900, stun:4}}}],
   icon:'<path d="M26 4 12 28h10l-4 16 18-26H25Z" '+ST+'/>'}),
 perk('frostweb',{name:'Black-Ice Tonic', anchor:'perk_frostweb', audio:'quickhand', cost:4000, color:'#b4f1ff',
   desc:'Being hit traps and slows the horde', effect:{web:{radius:6, stun:3.5, cooldown:8}},
   tiers:[{cost:7000, desc:'Being hit traps and slows a wider horde for longer', effect:{web:{radius:8, stun:5, cooldown:6}}},
          {cost:11000, desc:'Being hit traps and slows the horde hardest', effect:{web:{radius:10, stun:6.5, cooldown:4.5}}}],
   icon:'<path d="M24 4v40M4 24h40M10 10l28 28M38 10 10 38" '+ST+'/><circle cx="24" cy="24" r="11" '+ST+'/>'}),
 perk('everafter',{name:'Ember-Rise Rum', anchor:'perk_everafter', audio:'revive', cost:2500, color:'#ff7bd5',
   desc:'Rise again in a burst of fire and keep your perks', maxBuys:2, effect:{phoenix:{radius:10, invuln:4, restore:.6}},
   tiers:[{cost:4500, desc:'Rise again in a bigger burst of fire and keep your perks', effect:{phoenix:{radius:13, invuln:6, restore:.8}}},
          {cost:7000, desc:'Rise again in a huge burst of fire, fully healed, and keep your perks', effect:{phoenix:{radius:16, invuln:8, restore:1}}}],
   icon:'<path d="M24 42c-10 0-14-8-12-15 2-5 6-6 7-12 4 3 5 6 5 9 3-4 6-10 4-19 8 6 13 14 11 23-2 8-7 14-15 14Z" '+ST+'/>'})
];
// 3-tier perk upgrades: tier 1 is the perk's own cost/effect/desc; tiers[0] and tiers[1] are Tier II and Tier III.
var PERK_MAX_TIER=3;
function perkTierCost(p,tier){return tier<=1?p.cost:p.tiers[tier-2].cost;}
function perkTierEffect(p,tier){return tier<=1||!p.tiers?p.effect:p.tiers[tier-2].effect;}
function perkTierDesc(p,tier){return tier<=1||!p.tiers?p.desc:p.tiers[tier-2].desc;}
var PERKS={};PERK_LIST.forEach(function(p){p.hud=p.hud||p.id;PERKS[p.id]=p;});

var POWERUPS = {
  maxammo:{label:'MAX AMMO'},
  instakill:{label:'INSTA-KILL', duration:30},
  double:{label:'DOUBLE POINTS', duration:30},
  nuke:{label:'NUKE', points:400, color:'#ff7733'},
  carpenter:{label:'CARPENTER', points:200}
};

var BOX = {cost:950, spin:2.4, offer:10, teddyMinUses:4, teddyMaxUses:8, teddyBase:.15, teddyStep:.15, wonderPity:0};

// ---------------------------------------------------------------- Clyde anchors
// Anchors are named spots on the map. ry is the facing of the front of whatever stands there
// (0 faces +Z, PI faces -Z, PI/2 faces +X, -PI/2 faces -X).
// The reworked map can publish its own coordinates in layout.gameplayAnchors[name].
var PI = Math.PI;
var ANCHORS = {
  arch:            {label:'Clyde Arch',            x:-7.5, y:0, z:22.75, ry:0,      zone:'start'},
  arch_east:       {label:'Clyde Arch',            x:8.5,  y:0, z:22.75, ry:0,      zone:'start'},
  hallway_west:    {label:'Entrance Hallway',      x:-12,  y:0, z:21.2,  ry:PI,     zone:'start'},
  hallway_east:    {label:'Entrance Hallway',      x:9,    y:0, z:21.2,  ry:PI,     zone:'start'},
  hallway_north:   {label:'Entrance Hallway',      x:9.5,  y:0, z:1.0,   ry:0,      zone:'start'},
  escalator_foot:  {label:'Escalators',            x:-14.6,y:0, z:8.2,   ry:PI/2,   zone:'start'},
  escalator_head:  {label:'Upper Landing',         x:-14.8,y:5, z:8.0,   ry:PI/2,   zone:'upper'},
  upper_west:      {label:'Upper Mezzanine',       x:-20,  y:5, z:-49.1, ry:0,      zone:'upper'},
  upper_east:      {label:'Upper Mezzanine',       x:24,   y:5, z:-49.1, ry:0,      zone:'upper'},
  atrium_west:     {label:'Sylvania Atrium',       x:-9,   y:0, z:-1.0,  ry:PI,     zone:'atrium'},
  atrium_east:     {label:'Sylvania Atrium',       x:9,    y:0, z:-1.0,  ry:PI,     zone:'atrium'},
  atrium_north:    {label:'Sylvania Atrium',       x:-8,   y:0, z:-32,   ry:0,      zone:'atrium'},
  west_wing:       {label:'West Wing',             x:-39,  y:0, z:-8.3,  ry:PI,     zone:'west'},
  west_lane:       {label:'West Wing',             x:-41,  y:0, z:-24,   ry:PI/2,   zone:'west'},
  east_wing:       {label:'East Wing',             x:39,   y:0, z:-8.3,  ry:PI,     zone:'east'},
  east_lane:       {label:'East Wing',             x:41,   y:0, z:-24,   ry:-PI/2,  zone:'east'},
  lower_mall:      {label:'Lower Mall',            x:0,    y:0, z:-46,   ry:PI,     zone:'north'},
  subway:          {label:'Subway', shop:'Subway', x:-24,  y:0, z:-49,   ry:0,      zone:'north'},
  farmfoods:       {label:'Farmfoods', shop:'Farmfoods', x:24, y:0, z:-49, ry:0,   zone:'north'},
  wilko:           {label:'Wilko', shop:'Wilko',   x:-4.5, y:0, z:-49,   ry:0,      zone:'north'},
  trap_hall:       {label:'Atrium Walkway',        x:0,    y:0, z:-27,   ry:0,      zone:'atrium'},
  trap_switch:     {label:'Atrium Walkway',        x:-9.5, y:0, z:-27,   ry:-PI/2,  zone:'atrium'},
  // Fallbacks for the five classic machines; Clyde's own perk pads win when present.
  perk_ironbark:   {label:'Entrance Hallway',      x:13.8, y:0, z:20.6,  ry:PI,     zone:'start'},
  perk_secondwind: {label:'Upper Mezzanine',       x:-12.5,y:5, z:-47,   ry:0,      zone:'upper'},
  perk_slickhands:  {label:'East Wing',             x:39,   y:0, z:-14,   ry:0,      zone:'east'},
  perk_hairtrigger:  {label:'West Wing',             x:-39,  y:0, z:-14,   ry:0,      zone:'west'},
  perk_highlandstride:  {label:'Lower Mall',            x:12,   y:0, z:-48.5, ry:0,      zone:'north'},
  perk_shockproof: {label:'West Wing',             x:-38.5,y:0, z:-1,    ry:0,      zone:'west'},
  perk_packhorse:  {label:'East Wing',             x:38.5, y:0, z:-1,    ry:0,      zone:'east'},
  perk_bareknuckle:{label:'West Wing',             x:-31.5,y:0, z:-12,   ry:PI/2,   zone:'west'},
  perk_hawkeye:    {label:'Upper Mezzanine',       x:-12,  y:5, z:19.5,  ry:PI,     zone:'upper'},
  perk_staticflux: {label:'East Wing',             x:31.5, y:0, z:-12,   ry:-PI/2,  zone:'east'},
  perk_frostweb:   {label:'Lower Mall',            x:-16,  y:0, z:-45,   ry:0,      zone:'north'},
  perk_everafter:  {label:'Lower Mall',            x:17,   y:0, z:-45,   ry:0,      zone:'north'},
  breaker_a:       {label:'East Wing Breaker',     x:38.5, y:0, z:8,     ry:0,      zone:'east'},
  breaker_b:       {label:'Upper Breaker',         x:6,    y:5, z:-47,   ry:0,      zone:'upper'},
  breaker_c:       {label:'Market Breaker',        x:-34,  y:0, z:-46,   ry:0,      zone:'north'}
};

// Anchor set used when the reworked hallway -> escalators -> lower mall route is present.
var ROUTE_ANCHORS = {
  arch:{label:'Entrance Hallway', x:-6.15, y:0, z:19.5, ry:1.5708, zone:'start'},
  arch_east:{label:'Entrance Hallway', x:6.15, y:0, z:19.5, ry:-1.5708, zone:'start'},
  hallway_west:{label:'Entrance Hallway', x:-6.15, y:0, z:17, ry:1.5708, zone:'start'},
  hallway_east:{label:'Entrance Hallway', x:6.15, y:0, z:17, ry:-1.5708, zone:'start'},
  hallway_north:{label:'Entrance Hallway', x:6.15, y:0, z:10, ry:-1.5708, zone:'start'},
  escalator_foot:{label:'Escalators', x:-6.15, y:0, z:10.5, ry:1.5708, zone:'start'},
  escalator_head:{label:'Escalator Foot', x:0, y:-5, z:-6, ry:3.14159, zone:'start'},
  lower_mall:{label:'Lower Mall', x:0, y:-5, z:-14, ry:3.14159, zone:'start'},
  subway:{label:'Subway', x:-8.75, y:-5, z:-6.5, ry:1.5708, zone:'start'},
  atrium_west:{label:'Subway', x:-8.75, y:-5, z:-10.5, ry:1.5708, zone:'start'},
  wilko:{label:'Wilko', x:-8.75, y:-5, z:-13.5, ry:1.5708, zone:'start'},
  west_lane:{label:'Wilko', x:-8.75, y:-5, z:-17.5, ry:1.5708, zone:'start'},
  farmfoods:{label:'Farmfoods', x:-8.75, y:-5, z:-20.5, ry:1.5708, zone:'start'},
  west_wing:{label:'Farmfoods', x:-8.75, y:-5, z:-24.5, ry:1.5708, zone:'start'},
  atrium_east:{label:'Home Bargains', x:8.75, y:-5, z:-6.5, ry:-1.5708, zone:'start'},
  atrium_north:{label:'Home Bargains', x:8.75, y:-5, z:-10.5, ry:-1.5708, zone:'start'},
  east_lane:{label:'Primark', x:8.75, y:-5, z:-13.5, ry:-1.5708, zone:'start'},
  east_wing:{label:'Boots', x:8.75, y:-5, z:-20.5, ry:-1.5708, zone:'start'},
  upper_west:{label:'Lower Mall', x:-8.75, y:-5, z:-32.5, ry:1.5708, zone:'start'},
  upper_east:{label:'Lower Mall', x:8.75, y:-5, z:-32.5, ry:-1.5708, zone:'start'},
  trap_hall:{label:'Lower Mall Walkway', x:0, y:-5, z:-24, ry:0, zone:'start'},
  trap_switch:{label:'Lower Mall Walkway', x:-5.5, y:-5, z:-21.5, ry:0, zone:'start'},
  box_west:{label:'Lower Mall', x:-8.3, y:-5, z:-36, ry:1.5708, zone:'start'},
  box_east:{label:'Lower Mall', x:8.3, y:-5, z:-17, ry:-1.5708, zone:'start'},
  box_north:{label:'Lower Mall', x:0, y:-5, z:-40, ry:0, zone:'start'},
  pap_route:{label:'Lower Mall', x:0, y:-5, z:-48.7, ry:0, zone:'start'},
  perk_ironbark:{label:'Escalator Foot', x:-6, y:-5, z:-5.3, ry:3.14159, zone:'start'},
  perk_secondwind:{label:'Escalator Foot', x:6, y:-5, z:-5.3, ry:3.14159, zone:'start'},
  perk_slickhands:{label:'Entrance Hallway', x:5.6, y:0, z:8, ry:-1.5708, zone:'start'},
  perk_hairtrigger:{label:'Lower Mall', x:8.3, y:-5, z:-8.5, ry:-1.5708, zone:'start'},
  perk_highlandstride:{label:'Lower Mall', x:8.3, y:-5, z:-23.5, ry:-1.5708, zone:'start'},
  perk_shockproof:{label:'Lower Mall', x:-8.3, y:-5, z:-40, ry:1.5708, zone:'start'},
  perk_packhorse:{label:'Lower Mall', x:8.3, y:-5, z:-36, ry:-1.5708, zone:'start'},
  perk_bareknuckle:{label:'Lower Mall', x:8.3, y:-5, z:-40, ry:-1.5708, zone:'start'},
  perk_hawkeye:{label:'Lower Mall', x:-4, y:-5, z:-48.8, ry:0, zone:'start'},
  perk_staticflux:{label:'Lower Mall', x:4, y:-5, z:-48.8, ry:0, zone:'start'},
  perk_frostweb:{label:'Lower Mall', x:-7, y:-5, z:-48.8, ry:0, zone:'start'},
  perk_everafter:{label:'Lower Mall', x:7, y:-5, z:-48.8, ry:0, zone:'start'},
  breaker_a:{label:'Subway Breaker', x:-8.5, y:-5, z:-8.5, ry:1.5708, zone:'start'},
  breaker_b:{label:'Farmfoods Breaker', x:-8.5, y:-5, z:-22.5, ry:1.5708, zone:'start'},
  breaker_c:{label:'Wilko Breaker', x:-8.5, y:-5, z:-15.5, ry:1.5708, zone:'start'}
};

// Wall-buy placement list. offset is [right, up, forward] in the anchor's own frame.
var WALLBUYS = [
  {id:'wb_pistol', gun:'highland_pistol', anchor:'arch'},
  {id:'wb_rifle', gun:'highland_rifle', anchor:'hallway_west'},
  {id:'wb_smg1', gun:'smg_dalmuir', anchor:'hallway_north'},
  {id:'wb_sg1', gun:'sg_coachman', anchor:'escalator_foot'},
  {id:'wb_mp', gun:'mp_rampage', anchor:'arch_east'},
  {id:'wb_smg2', gun:'smg_mountblow', anchor:'atrium_west'},
  {id:'wb_ar1', gun:'ar_duntocher', anchor:'atrium_east'},
  {id:'wb_burst', gun:'br_hardgate', anchor:'west_wing'},
  {id:'wb_rv', gun:'rv_benlomond', anchor:'west_lane'},
  {id:'wb_ar2', gun:'ar_faifley', anchor:'east_wing'},
  {id:'wb_mr', gun:'mr_sylvania', anchor:'east_lane'},
  {id:'wb_lmg', gun:'lmg_ironworks', anchor:'subway'},
  {id:'wb_sniper', gun:'sn_kilpatrick', anchor:'upper_west'},
  {id:'wb_ar1b', gun:'ar_duntocher', anchor:'farmfoods'}
];

// Shop anchors follow a unit whose shop has that name when the reworked map adds one.
var SHOP_MOUNT = {right:2.6, out:.7};

// Mystery box spots. leave empty / null to use the map's own mysteryBoxes list.
var BOXSPOTS = null;
var ROUTE_BOXSPOTS = [
  {id:'route_box_west', anchor:'box_west'},
  {id:'route_box_east', anchor:'box_east'},
  {id:'route_box_north', anchor:'box_north'}
];
var ROUTE_PAP = {anchor:'pap_route'};
var ROUTE_TRAP = {width:12};

var TRAP = {id:'trap_mall', name:'Electric Trap', anchor:'trap_hall', switchAnchor:'trap_switch',
  width:16, depth:3, cost:1000, active:25, cooldown:35, playerDamage:30, tick:.25};

var QUEST = {
  id:'clyde_blackout', name:'Blackout at Clyde',
  steps:[
    {id:'breakers', type:'interact', text:'Flip the three breakers',
      targets:['breaker_a','breaker_b','breaker_c'], ordered:false},
    {id:'overcharge', type:'trapKills', text:'Overcharge the trap: electrocute 8 zombies', count:8},
    {id:'forge', type:'pack', text:'Forge a weapon in Pack-a-Punch', count:1},
    {id:'conduit', type:'upgradeKills', text:'Charge the conduit with an upgraded weapon', count:15}
  ],
  reward:{points:5000, freePerks:true, maxAmmo:true}
};


// The only four ways in: boarded smashed holes in the walls.
// nx,nz point outward from the hole toward the hidden spawn side.
var BARRIERS = [
  {id:'breach_hallway', x:-16, y:0, z:10.34,  nx:-1, nz:0,  zone:'start',  width:2.4, inside:1.25, outside:1.6},
  {id:'breach_atrium',  x:16,  y:0, z:-17.34, nx:1,  nz:0,  zone:'atrium', width:2.4, inside:1.25, outside:1.6},
  {id:'breach_mall',    x:-16, y:0, z:-39.66, nx:-1, nz:0,  zone:'north',  width:2.4, inside:1.25, outside:1.6},
  {id:'breach_upper',   x:16,  y:5, z:-35.34, nx:1,  nz:0,  zone:'upper',  width:2.4, inside:1.25, outside:1.6}
];

// Milestones are paid when a multiple of 'every' rounds is survived.
var MILESTONES = {
  every:5,
  pointsPerRound:400,
  perkOrder:['ironbark','hairtrigger','slickhands','packhorse','highlandstride','shockproof','staticflux','frostweb','hawkeye','bareknuckle','secondwind','everafter'],
  fallbackPoints:2500,
  extras:{
    5:{maxAmmo:true},
    10:{maxAmmo:true},
    15:{perkSlots:2, maxAmmo:true},
    20:{maxAmmo:true, freePerks:1},
    25:{perkSlots:2, maxAmmo:true}
  },
  repeat:{maxAmmo:true},
  maxPerkSlots:8
};

var RULES = {
  health:{base:200, regenDelay:2.5, regenFullTime:2.5, enemyDamageScale:1},
  startingGuns:['highland_pistol'],
  slots:2,
  perkLimit:4,
  burn:{maxFlamesPhone:6, maxFlamesDesktop:12, maxBurning:16},
  papCost:5000,
  papAmmoCost:4500,
  // 5-tier Pack-a-Punch. Tier I is the gun's own pap block; higher tiers scale from those Tier I stats.
  papMaxTier:5,
  papTiers:[
    {cost:5000, damage:1, ammo:1, rpm:1, reload:1},
    {cost:10000, damage:1.25, ammo:1.15, rpm:1.05, reload:.95},
    {cost:17500, damage:1.5, ammo:1.3, rpm:1.1, reload:.9},
    {cost:27500, damage:1.8, ammo:1.45, rpm:1.15, reload:.85},
    {cost:40000, damage:2.2, ammo:1.6, rpm:1.2, reload:.8}
  ],
  barrier:{boards:6, tearTime:.9, bruteTearTime:.5, repairTime:.6, points:10, roundCapPerRound:50, roundCapMax:500, queue:4, sealLegacy:true},
  dogs:{strikeTime:.6, delay:1.2},
  drops:{chance:.04, perRound:4, life:30},
  rounds:{early:[0,6,8,13,18,24], countCap:120, activePhone:10, activeDesktop:16, minDelay:.35}
};

N.DATA = {GUNS:GUNS, PERKS:PERKS, PERK_MAX_TIER:PERK_MAX_TIER, perkTierCost:perkTierCost, perkTierEffect:perkTierEffect, perkTierDesc:perkTierDesc, POWERUPS:POWERUPS, BOX:BOX, ANCHORS:ANCHORS, WALLBUYS:WALLBUYS,
  SHOP_MOUNT:SHOP_MOUNT, ROUTE_ANCHORS:ROUTE_ANCHORS, BOXSPOTS:BOXSPOTS, ROUTE_BOXSPOTS:ROUTE_BOXSPOTS, ROUTE_PAP:ROUTE_PAP, ROUTE_TRAP:ROUTE_TRAP, TRAP:TRAP, QUEST:QUEST, RULES:RULES, BARRIERS:BARRIERS, MILESTONES:MILESTONES};
})(typeof window !== 'undefined' ? window : globalThis);
