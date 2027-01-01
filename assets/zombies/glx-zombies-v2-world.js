(function (W) {
'use strict';
var N = W.__glxZombiesV2Parts = W.__glxZombiesV2Parts || {};

// ---------- anchors ----------
function makeAnchors(S){
  var c=S.c,L=c.layout||{},DATA=N.DATA;
  var table={};
  var wins=L.windows||[];
  var route=!!L.v2Route||(wins.length===DATA.BARRIERS.length&&wins.every(function(x){return /^hole_/.test(x.id);}));
  var out={
    resolve:resolve,route:route,
    // Offset is [right, up, forward] in the anchor frame.
    place:function(name,offset,turn){
      var a=resolve(name);if(!a)return null;
      var o=offset||[0,0,0],ry=a.ry||0,fx=Math.sin(ry),fz=Math.cos(ry);
      var x=a.x+fz*o[0]+fx*o[2],z=a.z-fx*o[0]+fz*o[2],y=a.y+o[1];
      return {anchor:name,x:x,y:y,z:z,ry:ry+(turn||0),zone:zoneOf(a,x,y,z),label:a.label||name};
    }
  };
  function zoneOf(a,x,y,z){
    if(route&&a.zone)return a.zone;
    var fx=Math.sin(a.ry||0),fz=Math.cos(a.ry||0);
    var z0=c.map.zoneAt?c.map.zoneAt(x+fx,y,z+fz):a.zone;
    return (L.zones&&L.zones[z0])?z0:(a.zone||'start');
  }
  function shopAnchor(a){
    if(!a.shop||!L.units||!L.shops)return null;
    for(var i=0;i<L.units.length;i++){
      var u=L.units[i],sh=L.shops[u.shop];
      if(!sh||String(sh.n||sh.name||'').toLowerCase()!==a.shop.toLowerCase()||u.front==null)continue;
      var m=DATA.SHOP_MOUNT,dir=u.dir||1;
      return {label:a.label,x:u.front+dir*m.out,y:u.y||0,z:u.z+m.right,ry:dir>0?Math.PI/2:-Math.PI/2,zone:u.zone,shop:a.shop};
    }
    return null;
  }
  function resolve(name){
    if(table[name])return table[name];
    var ov=(N.anchorOverrides||{})[name]||(L.gameplayAnchors&&L.gameplayAnchors[name]);
    var baseA=(route&&DATA.ROUTE_ANCHORS[name])||DATA.ANCHORS[name];
    var a=ov?Object.assign({},baseA||{},ov):(baseA&&(shopAnchor(baseA)||baseA));
    if(!a){console.warn('[Zombies v2] missing anchor '+name);return null;}
    table[name]=Object.assign({},a,{x:a.x||0,y:a.y||0,z:a.z||0,ry:a.ry||0});
    return table[name];
  }
  return out;
}

function makeKit(S){
  var T=S.c.THREE,geos=[],mats=[],texs=[];
  var K={
    T:T,
    geo:function(g){geos.push(g);return g;},
    mat:function(m){mats.push(m);return m;},
    box:null,
    solid:function(col,em){return K.mat(new T.MeshStandardMaterial({color:col,roughness:.8,metalness:.1,emissive:em||0}));},
    flat:function(col,op){return K.mat(new T.MeshBasicMaterial({color:col,transparent:op!=null,opacity:op==null?1:op,depthWrite:op==null}));},
    part:function(parent,mat,w,h,d,x,y,z){var m=new T.Mesh(K.box,mat);m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;},
    label:function(lines,opts){
      opts=opts||{};
      var cv=document.createElement('canvas');cv.width=256;cv.height=opts.h||128;
      var x=cv.getContext('2d');
      x.fillStyle=opts.bg||'rgba(18,20,22,.78)';x.fillRect(0,0,cv.width,cv.height);
      x.strokeStyle=opts.color||'#eee8d8';x.lineWidth=5;x.strokeRect(3,3,cv.width-6,cv.height-6);
      x.fillStyle=x.strokeStyle;x.textAlign='center';x.textBaseline='middle';
      var n=lines.length;
      for(var i=0;i<n;i++){
        x.font=(i===0?'bold 26px ':'22px ')+'Arial';
        x.fillText(lines[i],128,cv.height*(i+.5)/n,236);
      }
      var t=new T.CanvasTexture(cv);texs.push(t);
      var m=K.mat(new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide}));
      var g=K.geo(new T.PlaneGeometry(opts.w||1.6,(opts.w||1.6)*cv.height/cv.width));
      return new T.Mesh(g,m);
    },
    dispose:function(){texs.forEach(function(t){t.dispose();});mats.forEach(function(m){m.dispose();});geos.forEach(function(g){g.dispose();});}
  };
  K.box=K.geo(new T.BoxGeometry(1,1,1));
  K.plane=K.geo(new T.PlaneGeometry(1,1));
  return K;
}

function createWorld(S){
  var c=S.c,T=c.THREE,DATA=N.DATA,L=c.layout||{};
  var A=makeAnchors(S),K=makeKit(S),G=S.G;
  var group=new T.Group();group.name='glx-zombies-v2';S.group.add(group);
  var colliders=[],hiddenLegacy=[];
  var o=new T.Vector3(),d=new T.Vector3();

  function collider(b){c.map.addCollider(b);colliders.push(b);return b;}

  // Slide a wall marker back onto the nearest wall behind it.
  function mountOnWall(p){
    if(p.snap===false)return p;
    var fx=Math.sin(p.ry),fz=Math.cos(p.ry);
    // Step out until the standing spot in front is free.
    var sx=p.x+fx,sz=p.z+fz,k=0;
    while(c.map.blocked(sx,sz,p.y,.3)&&k++<8){p.x+=fx*.25;p.z+=fz*.25;sx=p.x+fx;sz=p.z+fz;}
    o.set(sx,p.y+1.5,sz);d.set(-fx,0,-fz);
    var t=c.map.rayDistance(o,d,3);
    if(t<3){p.x=sx-fx*Math.max(0,t-.3);p.z=sz-fz*Math.max(0,t-.3);p.onWall=true;}
    return p;
  }

  // ---------- wall buys ----------
  var wallList=L.v2Wallbuys||N.wallbuyOverride||DATA.WALLBUYS;
  var walls=[];
  var markMat=K.flat(0xeee8d8),postMat=K.solid(0x333333);
  wallList.forEach(function(w){
    var id=S.guns.api.resolve(w.gun);if(id==null)return;
    var def=S.guns.defs[id];if(def.wall==null||def.wonder)return;
    var p=w.anchor?A.place(w.anchor,w.offset,w.turn):Object.assign({ry:0},w);
    if(!p)return;
    p.snap=w.snap!=null?w.snap:(A.route?false:undefined);mountOnWall(p);
    if(A.route&&!L.v2Wallbuys&&!N.wallbuyOverride&&p.z>-40&&Math.abs(p.x)>5)p.onWall=true;
    var g=new T.Group();g.position.set(p.x,p.y,p.z);g.rotation.y=p.ry;g.name='glx-v2-wallbuy-'+w.id;
    var lab=K.label([def.name.toUpperCase(),(w.cost||def.wall)+' PTS',def.mode.toUpperCase()],{h:150,w:1.4,bg:'rgba(30,28,24,.7)'});
    lab.position.set(0,1.55,0);g.add(lab);
    K.part(g,markMat,1.0,.05,.02,0,1.05,0);
    K.part(g,markMat,.08,.2,.02,-.28,.94,0);
    if(!p.onWall)K.part(g,postMat,.08,1.4,.08,0,.7,-.06);
    group.add(g);
    var rec={type:'wall',id:w.id,gun:id,cost:w.cost||def.wall,x:p.x,y:p.y,z:p.z,ry:p.ry,zone:p.zone,anchor:w.anchor,object:g,range:2.4};
    walls.push(rec);
  });

  // ---------- perks ----------
  var props=c.models.props();
  var perks=[];
  var legacy={};(L.perks||[]).forEach(function(p){legacy[p.id]=p;});
  var perkSpots=L.v2Perks||N.perkSpots||{};
  Object.keys(DATA.PERKS).forEach(function(id){
    var P=DATA.PERKS[id],spot=perkSpots[id]||(A.route&&DATA.ROUTE_ANCHORS['perk_'+id]?'perk_'+id:null),prop=null,pos=null;
    if(spot){
      pos=typeof spot==='string'?A.place(spot):Object.assign({},spot);
      var old=P.legacyId&&props[P.legacyId];
      if(old&&pos){old.object.visible=false;hiddenLegacy.push(old.object);if(old.collider)old.collider.disabled=true;}
    }
    else if(P.legacyId&&props[P.legacyId]){prop=props[P.legacyId];pos=prop.data;}
    else if(P.anchor)pos=A.place(P.anchor);
    else if(P.legacyId&&DATA.ANCHORS['perk_'+id])pos=A.place('perk_'+id);
    if(!pos)return;
    if(!prop){
      if(!A.route)pos=freeSpot(pos,1.0);
      var obj=c.models.createProp?c.models.createProp(c,'perk_machine'):fallbackMachine(P.color);
      obj.position.set(pos.x,pos.y,pos.z);obj.rotation.y=pos.ry||0;group.add(obj);
      obj.updateMatrixWorld(true);
      var bb=new T.Box3().setFromObject(obj);
      if(bb.max.y-bb.min.y>.2)collider({type:'box',minX:bb.min.x,maxX:bb.max.x,minZ:bb.min.z,maxZ:bb.max.z,minY:pos.y,maxY:bb.max.y});
      prop={object:obj,data:pos};
    }
    var sign=K.label([P.name.toUpperCase()],{h:48,w:1.2,color:P.color,bg:'rgba(10,10,12,.85)'});
    sign.position.set(pos.x,pos.y+2.75,pos.z);sign.rotation.y=pos.ry||0;group.add(sign);
    var pip=K.part(group,K.flat(P.color),.5,.08,.5,pos.x,pos.y+2.55,pos.z);
    perks.push({type:'perk',id:id,def:P,x:pos.x,y:pos.y,z:pos.z,zone:pos.zone,object:prop.object,range:2.6,signal:pip});
  });
  function fallbackMachine(col){var g=new T.Group();K.part(g,K.solid(0x222222),.9,2.2,.7,0,1.1,0);K.part(g,K.flat(col),.6,.8,.02,0,1.5,.36);return g;}
  function freeSpot(p,r){
    if(!c.map.blocked(p.x,p.z,p.y,r))return p;
    for(var ring=.5;ring<=3;ring+=.5)for(var i=0;i<12;i++){
      var a=i/12*Math.PI*2,x=p.x+Math.cos(a)*ring,z=p.z+Math.sin(a)*ring;
      if(!c.map.blocked(x,z,p.y,r)&&Math.abs(c.map.groundAt(x,z,p.y+.1)-p.y)<.3)
        return Object.assign({},p,{x:x,z:z});
    }
    return p;
  }

  // ---------- barriers ----------
  var legacyWins=G.windows||{};
  // When the map already ships exactly the four wall holes, use those.
  var adoptMap=!L.v2Barriers&&!N.barrierOverride&&A.route&&L.windows&&L.windows.length;
  var bdefs=adoptMap?L.windows.map(function(x){return {id:x.id,x:x.x,y:x.y,z:x.z,nx:x.nx,nz:x.nz,zone:x.zone,width:x.width,
    inside:Math.hypot(x.inside[0]-x.x,x.inside[2]-x.z),outside:Math.hypot(x.outside[0]-x.x,x.outside[2]-x.z),adopt:true};})
    :(L.v2Barriers||N.barrierOverride||DATA.BARRIERS);
  var barriers={},barrierList=[];
  var rubble=K.solid(0x4a4540),wood=K.solid(0x6a4a2e),wood2=K.solid(0x553a24);
  var nBoards=DATA.RULES.barrier.boards,queueMax=DATA.RULES.barrier.queue;
  var plankLayout=[[-.2,.35],[-.18,-.4],[.15,.15],[-.1,-.2],[.22,.45],[0,-.05]];
  bdefs.forEach(function(b){
    var at=b.anchor?A.place(b.anchor,b.offset,b.turn):b;
    var x=at.x,y=at.y||0,z=at.z;
    var nx=b.nx!=null?b.nx:-Math.sin(at.ry||0),nz=b.nz!=null?b.nz:-Math.cos(at.ry||0);
    var ins=b.inside||1.25,outs=b.outside||1.6,wd=b.width||2.4;
    var data={id:b.id,zone:b.zone||at.zone||'start',x:x,y:y,z:z,nx:nx,nz:nz,width:wd,
      outside:[x+nx*outs,y,z+nz*outs],inside:[x-nx*ins,y,z-nz*ins]};
    var g=new T.Group();g.position.set(x,y,z);g.rotation.y=Math.atan2(-nx,-nz);g.name='glx-v2-breach-'+b.id;group.add(g);
    var lw=b.adopt&&legacyWins[b.id];
    var keep=!!(lw&&lw.planks&&lw.planks.length>=nBoards);
    if(lw&&lw.object&&!keep){lw.object.visible=false;hiddenLegacy.push(lw.object);}
    // Jagged smashed masonry around a dark breach.
    // Dark alcove behind the breach keeps waiting zombies out of sight.
    var depth=outs+queueMax*.7+1.2, veil=K.void||(K.void=K.mat(new T.MeshBasicMaterial({color:0x040404,side:T.BackSide})));
    K.part(g,veil,wd+.6,3.2,depth,0,1.6,-depth/2-.1);
    var edge=[[-.5,.25,.5,.5,.2],[-.52,1.0,.45,.9,-.3],[-.48,1.9,.5,.8,.35],[.5,.4,.45,.8,-.25],[.52,1.3,.5,.7,.3],[.47,2.1,.55,.6,-.4],
      [-.25,2.65,.9,.4,.15],[.25,2.7,.8,.45,-.2],[0,2.85,.8,.3,.05]];
    for(var i=0;i<(keep?0:edge.length);i++){
      var e=edge[i];var m=K.part(g,rubble,e[2],e[3],.5,e[0]*(wd+.3),e[1],0);m.rotation.z=e[4];
    }
    var planks=keep?lw.planks.slice(0,nBoards):[];
    if(keep)planks.forEach(function(pk){pk.visible=true;});
    for(var k=0;k<(keep?0:nBoards);k++){
      var pl=plankLayout[k%plankLayout.length];
      var pk=K.part(g,k%2?wood:wood2,wd+.2,.24,.07,pl[0]*.4,.35+k*(2.0/nBoards),.28+k*.012);
      pk.rotation.z=pl[1];planks.push(pk);
    }
    var hw=Math.abs(nx)>.5?.15:wd/2,hd=Math.abs(nx)>.5?wd/2:.15;
    var col=collider({type:'box',minX:x-hw,maxX:x+hw,minZ:z-hd,maxZ:z+hd,minY:y,maxY:y+3,v2Barrier:b.id});
    var rec={data:data,object:keep?lw.object:g,planks:planks,boards:nBoards,collider:col,queue:[],v2:true,adopted:!!b.adopt};
    barriers[b.id]=rec;barrierList.push(rec);
  });
  // Retire the legacy window barricades so these breaches are the only openings in play.
  var seal=K.solid(0x2a2b2e);
  if(DATA.RULES.barrier.sealLegacy&&!adoptMap){
    var keys=Object.keys(legacyWins),fills=[];
    keys.forEach(function(id){
      var w=legacyWins[id];if(!w||!w.object)return;
      w.object.visible=false;hiddenLegacy.push(w.object);
      var dd=w.data,near=barrierList.some(function(b){return Math.abs(b.data.y-dd.y)<1&&Math.hypot(b.data.x-dd.x,b.data.z-dd.z)<2.5;});
      if(!near)fills.push(dd);
    });
    if(fills.length){
      var im=new T.InstancedMesh(K.box,seal,fills.length),mt=new T.Matrix4(),q=new T.Quaternion(),sc=new T.Vector3(),ps=new T.Vector3(),ax=new T.Vector3(0,1,0);
      fills.forEach(function(f,i){
        q.setFromAxisAngle(ax,Math.atan2(f.nx,f.nz));sc.set((f.width||2.4)+.2,3,.2);ps.set(f.x,f.y+1.5,f.z);
        im.setMatrixAt(i,mt.compose(ps,q,sc));
      });
      im.frustumCulled=false;im.name='glx-v2-sealed';group.add(im);
      c.addCleanup(function(){if(im.dispose)im.dispose();});
    }
    c.map.colliders.forEach(function(cl){if(cl.barricade)cl.disabled=false;});
  }

  // ---------- trap ----------
  var TD=L.v2Trap||(A.route?Object.assign({},DATA.TRAP,DATA.ROUTE_TRAP):DATA.TRAP),trap=null;
  var tp=A.place(TD.anchor,TD.offset,TD.turn),sp=A.place(TD.switchAnchor,TD.switchOffset,TD.switchTurn);
  if(tp&&sp){
    var tg=new T.Group();tg.position.set(tp.x,tp.y,tp.z);tg.rotation.y=tp.ry;group.add(tg);
    var metal=K.solid(0x3c4046);
    K.part(tg,metal,TD.width,.04,TD.depth,0,.02,0);
    var warn=K.flat(0xd8b020);
    K.part(tg,warn,TD.width,.05,.12,0,.03,TD.depth/2);K.part(tg,warn,TD.width,.05,.12,0,.03,-TD.depth/2);
    K.part(tg,metal,.4,2.4,.4,-TD.width/2,1.2,0);K.part(tg,metal,.4,2.4,.4,TD.width/2,1.2,0);
    var arcMat=K.mat(new T.LineBasicMaterial({color:0x8fd8ff,transparent:true,opacity:.9}));
    var arcPos=new Float32Array(6*12*3);
    var arcGeo=K.geo(new T.BufferGeometry());arcGeo.setAttribute('position',new T.BufferAttribute(arcPos,3));
    var arcs=new T.LineSegments(arcGeo,arcMat);arcs.visible=false;arcs.frustumCulled=false;tg.add(arcs);
    var sw=new T.Group();sw.position.set(sp.x,sp.y,sp.z);sw.rotation.y=sp.ry;group.add(sw);
    K.part(sw,metal,.3,1.1,.3,0,.55,0);
    var lampOff=K.flat(0x55ff77),lampOn=K.flat(0xff3322),lampCd=K.flat(0xffaa22);
    var lamp=K.part(sw,lampOff,.34,.14,.34,0,1.17,0);
    var lever=K.part(sw,metal,.06,.4,.06,0,1.35,.1);
    var tl=K.label(['ELECTRIC TRAP',TD.cost+' PTS'],{w:1.1,color:'#8fd8ff'});tl.position.y=1.9;sw.add(tl);
    trap={def:TD,x:tp.x,y:tp.y,z:tp.z,cos:Math.cos(tp.ry),sin:Math.sin(tp.ry),state:'ready',time:0,tick:0,
      arcs:arcs,arcPos:arcPos,arcGeo:arcGeo,lever:lever,lamp:lamp,lamps:{ready:lampOff,active:lampOn,cooldown:lampCd},
      spot:{type:'trap',id:TD.id,x:sp.x,y:sp.y,z:sp.z,zone:sp.zone,range:2.2}};
  }
  function inTrap(p){
    if(!trap||Math.abs(p.y-trap.y)>1.4)return false;
    var dx=p.x-trap.x,dz=p.z-trap.z;
    var lx=dx*trap.cos-dz*trap.sin,lz=dx*trap.sin+dz*trap.cos;
    return Math.abs(lx)<=trap.def.width/2&&Math.abs(lz)<=trap.def.depth/2;
  }
  function sparkArcs(){
    var a=trap.arcPos,w=trap.def.width,j=0;
    for(var l=0;l<3;l++)for(var s=0;s<12;s++){
      for(var e=0;e<2;e++){
        var f=(s+e)/12;a[j++]=-w/2+w*f;a[j++]=.4+l*.75+(Math.random()-.5)*.5;a[j++]=(Math.random()-.5)*trap.def.depth*.8;
      }
    }
    trap.arcGeo.attributes.position.needsUpdate=true;
  }

  // ---------- mystery box spots ----------
  var spotList=L.v2BoxSpots||DATA.BOXSPOTS||(A.route?DATA.ROUTE_BOXSPOTS:null);
  var boxSpots,prevSpots=L.mysteryBoxes;
  if(spotList&&spotList.length){
    boxSpots=spotList.map(function(b,i){var p=b.anchor?A.place(b.anchor,b.offset,b.turn):Object.assign({},b);p.id=b.id||('box_'+i);return p;});
    L.mysteryBoxes=boxSpots;
    c.models.moveBox(0);
  }else boxSpots=L.mysteryBoxes;

  var papProp=props.pap;
  var papDef=L.v2Pap||(A.route?DATA.ROUTE_PAP:null),papPrev=papProp&&papProp.data;
  if(papProp&&papDef){
    var pq=papDef.anchor?A.place(papDef.anchor,papDef.offset,papDef.turn):papDef;
    papProp.object.position.set(pq.x,pq.y,pq.z);papProp.object.rotation.y=pq.ry||0;
    papProp.object.updateMatrixWorld(true);
    var pb=papProp.collider,bb2=new T.Box3().setFromObject(papProp.object);
    if(pb){Object.assign(pb,{minX:bb2.min.x,maxX:bb2.max.x,minZ:bb2.min.z,maxZ:bb2.max.z,minY:pq.y,maxY:bb2.max.y});c.map.reindex(pb);}
    papProp.data=pq;
  }

  // ---------- teddy ----------
  var teddy=new T.Group(),fur=K.solid(0x7a5230),fg=K.geo(new T.SphereGeometry(1,8,6));
  [[0,0,0,.22],[0,.32,0,.17],[-.13,.46,0,.07],[.13,.46,0,.07],[-.2,.02,0,.08],[.2,.02,0,.08]].forEach(function(s){
    var m=new T.Mesh(fg,fur);m.position.set(s[0],s[1],s[2]);m.scale.setScalar(s[3]);teddy.add(m);
  });
  teddy.visible=false;group.add(teddy);

  return {pap:papProp&&papProp.data||L.packAPunch,group:group,anchors:A,kit:K,walls:walls,perks:perks,barriers:barriers,barrierList:barrierList,
    trap:trap,inTrap:inTrap,sparkArcs:sparkArcs,boxSpots:boxSpots,teddy:teddy,collider:collider,
    dispose:function(){
      hiddenLegacy.forEach(function(o2){o2.visible=true;});
      colliders.forEach(function(cl){cl.disabled=true;});
      if(spotList&&spotList.length)L.mysteryBoxes=prevSpots;
      if(papPrev)papProp.data=papPrev;
      S.group.remove(group);K.dispose();
    }};
}
N.createWorld=createWorld;
})(typeof window !== 'undefined' ? window : globalThis);
