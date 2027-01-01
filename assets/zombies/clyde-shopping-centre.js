(function (W) {
  'use strict';
  var A = W.__glxZombiesTownAnchors;
  var S = 0, PI = Math.PI;

  function createWorld(ctx) {
    var T=ctx.THREE, root=new T.Group();
    root.name='glx-zombies-clyde-shopping-centre';
    root.userData.smoothTown=true;
    var seed=398;
    function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
    function between(a,b){return a+(b-a)*rnd();}
    var materials=Object.assign({},ctx.textures.materials);
    var ownMaterials=[],ownTextures=[],geometries=[];
    function plain(name,color,metal,rough,emissive,ei){
      var m=new T.MeshStandardMaterial({color:color,metalness:metal||0,roughness:rough==null?.75:rough,
        vertexColors:true,emissive:emissive||0,emissiveIntensity:ei==null?1:ei});
      m.name=name;materials[name]=m;ownMaterials.push(m);return m;
    }
    plain('tint',0xffffff,0,.78);
    plain('white',0xe4e5e2,.05,.62);
    plain('silver',0xc5cbd0,.55,.34,0x292d31,.45);
    plain('iron',0x42464a,.4,.5);
    plain('dark',0x202326,.25,.55);
    plain('rubber',0x171719,0,.92);
    plain('blue',0x123aa5,.15,.4,0x092477,.7);
    plain('warm',0xffcf8a,0,.4,0xffc27c,1.6);
    plain('cool',0xe0f5ff,0,.4,0xc6e5ff,1.5);
    plain('redlight',0xff4b32,0,.4,0xff3018,1.8);
    plain('glass',0x83c7c8,.2,.15);
    materials.shopglass=new T.MeshBasicMaterial({color:0xdfe8e4,transparent:true,opacity:.08,depthWrite:false,side:T.DoubleSide});materials.shopglass.name='shopglass';ownMaterials.push(materials.shopglass);
    plain('water',0x162d38,.35,.18);
    (function(){var m=materials.glass;m.transparent=true;m.opacity=.25;m.depthWrite=false;m.side=T.DoubleSide;})();

    function canvasTex(c){
      var t=new T.CanvasTexture(c);
      if(T.SRGBColorSpace)t.colorSpace=T.SRGBColorSpace;else t.encoding=T.sRGBEncoding;
      t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;ownTextures.push(t);return t;
    }
    function tiles(name,light,dark){
      var c=document.createElement('canvas');c.width=c.height=1024;
      var g=c.getContext('2d');
      for(var y=0;y<4;y++)for(var x=0;x<4;x++){
        var v=Math.floor(between(-8,8)),base=light?[177,178,174]:[48,51,55];
        g.fillStyle='rgb('+base.map(function(q){return q+v;}).join(',')+')';
        g.fillRect(x*256,y*256,256,256);
      }
      for(var n=0;n<18000;n++){
        var bright=rnd()>.45;
        g.fillStyle=light?(bright?'rgba(245,245,238,.65)':'rgba(40,43,46,.48)'):(bright?'rgba(145,149,150,.35)':'rgba(15,17,19,.45)');
        var sz=between(.7,light?3.8:2.4);
        g.fillRect(rnd()*1024,rnd()*1024,sz*between(1,3),sz);
      }
      if(light)for(var q=0;q<18;q++){
        g.strokeStyle='rgba(70,72,73,.22)';g.lineWidth=between(1,4);g.beginPath();
        var xx=rnd()*1024,yy=rnd()*1024;g.moveTo(xx,yy);
        for(var k=0;k<5;k++){xx+=between(-45,70);yy+=between(10,65);g.lineTo(xx,yy);}g.stroke();
      }
      g.fillStyle=light?'rgba(87,88,86,.8)':'rgba(105,108,108,.65)';
      for(var a=0;a<4;a++){g.fillRect(a*256,0,2,1024);g.fillRect(0,a*256,1024,2);}
      var tx=canvasTex(c);
      var m=plain(name,0xffffff,.05,.38);m.map=tx;m.bumpMap=tx;m.bumpScale=.012;
    }
    tiles('lighttile',true);
    tiles('darktile',false);

    var lavaMat=new T.ShaderMaterial({
      uniforms:{time:{value:0}},
      vertexShader:'varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform float time;varying vec3 vP;void main(){vec2 p=vP.xz;float a=sin(p.x*1.7+time*.7+sin(p.y*1.3-time*.4));float b=sin(p.y*2.1-time*.5+sin(p.x*1.1+time*.3));float c=sin((p.x+p.y)*3.7+time+a*1.8);float n=.5+.22*a+.18*b+.1*c;float crust=smoothstep(.35,.8,n);vec3 col=mix(vec3(1.8,.62,.08),vec3(.65,.09,.018),crust);gl_FragColor=vec4(col,1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}',
      side:T.DoubleSide
    });
    materials.lava=lavaMat;ownMaterials.push(lavaMat);

    var signs=A.shops.slice(0,112).map(function(s){return {n:s.n,bg:s.bg,fg:s.fg};});
    ['SYLVANIA WAY','BRITANNIA WAY','CARINTHIA WAY','CLYDE MARKET HALL','UPPER FLOOR','CAR PARK','EMERGENCY EXIT','CLYDE SHOPPING CENTRE','PACK-A-PUNCH','EVACUATION POINT','CLOSED','WEST WING','EAST WING','TO UPPER FLOOR','INFORMATION'].forEach(function(n){signs.push({n:n,bg:'#123b9c',fg:'#ffffff'});});
    var atlas=document.createElement('canvas');atlas.width=2048;atlas.height=2048;
    var ag=atlas.getContext('2d');
    signs.forEach(function(s,i){
      var x=(i%4)*512,y=Math.floor(i/4)*64;
      ag.fillStyle=s.bg;ag.fillRect(x,y,512,64);
      ag.fillStyle='rgba(255,255,255,.10)';ag.fillRect(x,y,512,3);
      ag.fillStyle=s.fg;ag.textAlign='center';ag.textBaseline='middle';
      ag.font='bold 40px Arial, sans-serif';ag.fillText(s.n,x+256,y+34,480);
      for(var k=0;k<18;k++){ag.fillStyle='rgba(0,0,0,'+between(.05,.25)+')';ag.fillRect(x+rnd()*512,y+rnd()*64,between(2,30),between(1,5));}
    });
    var atlasTex=canvasTex(atlas);atlasTex.wrapS=atlasTex.wrapT=T.ClampToEdgeWrapping;
    materials.signs=new T.MeshStandardMaterial({map:atlasTex,emissive:0xffffff,emissiveMap:atlasTex,emissiveIntensity:.7,roughness:.55,vertexColors:true});
    ownMaterials.push(materials.signs);

    var M={asphalt:'asphalt_scorched',cracks:'asphalt_lava_cracks',brick:'brick_weathered_soot',
      concrete:'concrete_ruined_plaster',metal:'metal_rusted_shutter',wood:'wood_charred_boards'};
    var buckets=new Map(), current=root;
    var colliders=[], floors=[], ceilings=[];
    var baseMatrix=new T.Matrix4(), stack=[];
    var dummy=new T.Object3D();
    var colorTmp=new T.Color();

    function frame(x,y,z,ry,fn){
      var prev=baseMatrix.clone();
      var m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),ry||0),new T.Vector3(1,1,1));
      baseMatrix.multiply(m);
      fn();
      baseMatrix=prev;
    }
    function worldPoint(x,y,z){return new T.Vector3(x,y,z).applyMatrix4(baseMatrix);}

    function add(mat,geo,x,y,z,o){
      o=o||{};
      dummy.position.set(x||0,y||0,z||0);
      dummy.rotation.set(o.rx||0,o.ry||0,o.rz||0,o.order||'XYZ');
      var sc=o.scale||[1,1,1];
      dummy.scale.set(sc[0],sc[1],sc[2]);
      dummy.updateMatrix();
      var matrix=new T.Matrix4().multiplyMatrices(baseMatrix,dummy.matrix);
      var g=geo.index?geo.toNonIndexed():geo;
      g.applyMatrix4(matrix);
      if(!g.attributes.normal)g.computeVertexNormals();
      var p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
      var center=worldPoint(x||0,y||0,z||0);
      var chunk=current===root?Math.floor((center.x+80)/53)+'_'+Math.floor((center.z+80)/53):'dyn';
      var key=current.uuid+'|'+chunk+'|'+mat;
      var b=buckets.get(key);
      if(!b){b={parent:current,mat:mat,p:[],n:[],uv:[],c:[]};buckets.set(key,b);}
      colorTmp.set(o.color==null?0xffffff:o.color);
      var tile=o.tile||(mat===M.brick?3:mat===M.wood?2.5:4);
      for(var i=0;i<p.count;i++){
        var X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),NX=n.getX(i),NY=n.getY(i),NZ=n.getZ(i);
        b.p.push(X,Y+S,Z);b.n.push(NX,NY,NZ);
        var u,v;
        if(o.project||!uv){
          var ax=Math.abs(NX),ay=Math.abs(NY),az=Math.abs(NZ);
          if(ay>=ax&&ay>=az){u=X/tile;v=-Z/tile;}
          else if(ax>=az){u=(NX>0?-Z:Z)/tile;v=Y/tile;}
          else{u=(NZ>0?X:-X)/tile;v=Y/tile;}
        }else{u=uv.getX(i)*(o.uvScale?o.uvScale[0]:1);v=uv.getY(i)*(o.uvScale?o.uvScale[1]:1);}
        b.uv.push(u,v);
        b.c.push(colorTmp.r,colorTmp.g,colorTmp.b);
      }
      if(g!==geo)g.dispose();
      geo.dispose();
    }

    // Architectural slabs, trim and furniture use continuous textured surfaces.
    function slab(mat,x,y,z,sx,sy,sz,o){
      o=Object.assign({project:true},o||{});
      var geo;
      if(o.bevel && Math.min(sx,sy,sz)>.08){
        var bv=Math.min(o.bevel,sx*.2,sy*.2,sz*.2);
        var sh=new T.Shape();
        sh.moveTo(-sx/2+bv,-sy/2+bv);sh.lineTo(sx/2-bv,-sy/2+bv);
        sh.lineTo(sx/2-bv,sy/2-bv);sh.lineTo(-sx/2+bv,sy/2-bv);sh.closePath();
        geo=new T.ExtrudeGeometry(sh,{depth:Math.max(.001,sz-2*bv),steps:1,bevelEnabled:true,
          bevelThickness:bv,bevelSize:bv,bevelSegments:1,curveSegments:1});
        geo.translate(0,0,-sz/2+bv);
        // Extrude bevel expands the outer dimensions; compensate to retain requested size.
        geo.scale(1,1,1);
      }else geo=new T.BoxGeometry(sx,sy,sz);
      add(mat,geo,x,y,z,o);
    }
    function cyl(mat,x,y,z,rt,rb,h,o){
      o=o||{};add(mat,new T.CylinderGeometry(rt,rb,h,o.seg||16,1,!!o.open),x,y,z,o);
    }
    function ball(mat,x,y,z,rx,ry,rz,o){
      o=Object.assign({},o||{});o.scale=[rx,ry,rz];
      add(mat,new T.SphereGeometry(1,o.seg||14,o.seg2||10),x,y,z,o);
    }
    function beam(mat,a,b,r,o){
      o=Object.assign({},o||{});
      var A0=new T.Vector3(a[0],a[1],a[2]),B0=new T.Vector3(b[0],b[1],b[2]);
      var d=B0.clone().sub(A0),len=d.length();
      var geo=new T.CylinderGeometry(o.r2||r,r,len,o.seg||10);
      geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())));
      delete o.r2;delete o.seg;
      add(mat,geo,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,o);
    }
    function tube(mat,pts,r,o){
      var curve=new T.CatmullRomCurve3(pts.map(function(p){return new T.Vector3(p[0],p[1],p[2]);}));
      add(mat,new T.TubeGeometry(curve,Math.max(8,pts.length*5),r,7,false),0,0,0,o);
    }

    // Collision volumes are separate from rendering and use continuous coordinates.
    function solid(x0,z0,x1,z1,y0,y1,extra){
      var pts=[worldPoint(x0,y0,z0),worldPoint(x1,y0,z0),worldPoint(x0,y0,z1),worldPoint(x1,y0,z1)];
      var xs=pts.map(function(p){return p.x;}),zs=pts.map(function(p){return p.z;});
      var c=Object.assign({type:'box',minX:Math.min.apply(null,xs),maxX:Math.max.apply(null,xs),
        minZ:Math.min.apply(null,zs),maxZ:Math.max.apply(null,zs),minY:pts[0].y+S,maxY:pts[0].y+S+(y1-y0)},extra||{});
      colliders.push(c);return c;
    }
    function roundSolid(x,z,r,y0,y1){
      var p=worldPoint(x,y0,z);
      var c={type:'circle',x:p.x,z:p.z,r:r,minX:p.x-r,maxX:p.x+r,minZ:p.z-r,maxZ:p.z+r,minY:p.y+S,maxY:p.y+S+y1-y0};
      colliders.push(c);return c;
    }
    function block(mat,x0,x1,y0,y1,z0,z1,o){
      if(x1-x0<=.001||y1-y0<=.001||z1-z0<=.001)return;
      slab(mat,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,o);
      if(!o||o.collide!==false)solid(x0,z0,x1,z1,y0,y1);
    }
    function panel(mat,x,y,z,w,h,ry,o){
      o=Object.assign({},o||{});o.ry=ry||0;
      add(mat,new T.PlaneGeometry(w,h),x,y,z,o);
    }
    function flush(parent){
      buckets.forEach(function(b,key){
        if(parent&&b.parent!==parent)return;
        var g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
        g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
        g.computeBoundingBox();g.computeBoundingSphere();
        var mesh=new T.Mesh(g,materials[b.mat]);
        if(!mesh.material)throw new Error('Missing town material '+b.mat);
        mesh.name='smooth-town-'+b.mat;
        mesh.matrixAutoUpdate=false;mesh.updateMatrix();
        mesh.userData.townSurface=true;
        b.parent.add(mesh);geometries.push(g);buckets.delete(key);
      });
    }

    function flat(mat,x0,x1,z0,z1,y,o){
      if(x1-x0<.001||z1-z0<.001)return;
      var g=new T.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-PI/2);
      add(mat,g,(x0+x1)/2,y,(z0+z1)/2,Object.assign({project:true},o||{}));
    }
    function floor(x0,x1,z0,z1,y){
      var f={x0:Math.min(x0,x1),x1:Math.max(x0,x1),z0:Math.min(z0,z1),z1:Math.max(z0,z1),y:y};
      floors.push(f);return f;
    }
    function quad(mat,pts,o){
      // pts: bottom-left, bottom-right, top-right, top-left, when viewed from front.
      var g=new T.BufferGeometry();
      var ps=[];[0,1,2,0,2,3].forEach(function(i){ps.push(pts[i][0],pts[i][1],pts[i][2]);});
      g.setAttribute('position',new T.Float32BufferAttribute(ps,3));
      g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
      g.computeVertexNormals();add(mat,g,0,0,0,o||{});
    }
    function tri(mat,a,b,c,o){
      var g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(a.concat(b,c),3));
      g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2));
      g.computeVertexNormals();add(mat,g,0,0,0,o||{});
    }
    function sign(label,x,y,z,w,h,ry){
      var i=typeof label==='number'?label:signs.findIndex(function(s){return s.n===label;});
      if(i<0)i=signs.length-1;
      var geo=new T.PlaneGeometry(w,h),uv=geo.attributes.uv;
      var col=i%4,row=Math.floor(i/4);
      for(var k=0;k<uv.count;k++)uv.setXY(k,(col+uv.getX(k))/4,1-(row+1-uv.getY(k))/32);
      add('signs',geo,x,y,z,{ry:ry||0});
    }
    function railMetal(a,b,solidRail){
      var dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
      if(len<.05)return;
      var n=Math.max(1,Math.ceil(len/2.8));
      for(var i=0;i<=n;i++){
        var t=i/n,x=a[0]+dx*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+dz*t;
        beam('silver',[x,y-.15,z],[x,y+1.12,z],.035,{seg:6});
      }
      for(var k=0;k<6;k++){
        var hh=.24+k*.16;
        beam('silver',[a[0],a[1]+hh,a[2]],[b[0],b[1]+hh,b[2]],k===5?.045:.018,{seg:5});
      }
      if(solidRail!==false){
        // Store sloped rails as a collision volume spanning their height range.
        var lo=Math.min(a[1],b[1]),hi=Math.max(a[1],b[1]);
        var c=solid(Math.min(a[0],b[0])-.06,Math.min(a[2],b[2])-.06,Math.max(a[0],b[0])+.06,Math.max(a[2],b[2])+.06,lo,hi+1.1);
        if(Math.abs(a[1]-b[1])>.1)c.rail={a:worldPoint(a[0],a[1],a[2]),b:worldPoint(b[0],b[1],b[2])};
      }
    }

    function glassRail(a,b,noSolid){
      var len=Math.hypot(b[0]-a[0],b[2]-a[2]);if(len<.05)return;
      var n=Math.max(1,Math.ceil(len/2.4));
      for(var i=0;i<n;i++){
        var t0=i/n,t1=(i+1)/n;
        var p=[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0,a[2]+(b[2]-a[2])*t0];
        var q=[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1,a[2]+(b[2]-a[2])*t1];
        quad('glass',[[p[0],p[1]+.12,p[2]],[q[0],q[1]+.12,q[2]],[q[0],q[1]+1.02,q[2]],[p[0],p[1]+1.02,p[2]]]);
        beam('silver',[p[0],p[1],p[2]],[p[0],p[1]+1.05,p[2]],.035,{seg:6});
      }
      beam('silver',[a[0],a[1]+1.06,a[2]],[b[0],b[1]+1.06,b[2]],.048,{seg:8});
      beam('silver',[a[0],a[1]+.06,a[2]],[b[0],b[1]+.06,b[2]],.035,{seg:6});
      if(!noSolid)solid(Math.min(a[0],b[0])-.06,Math.min(a[2],b[2])-.06,Math.max(a[0],b[0])+.06,Math.max(a[2],b[2])+.06,Math.min(a[1],b[1]),Math.max(a[1],b[1])+1.1);
    }

    // ================= v1.2.405 real Clyde Shopping Centre interior =================
    // Strictly inside the centre: upper west entrance arch -> long open upper walkway ->
    // escalators down beside Subway -> main north-south concourse under the glazed barrel vault.
    function grime(name,base,dark){
      var c=document.createElement('canvas');c.width=c.height=512;var g=c.getContext('2d');
      g.fillStyle=base;g.fillRect(0,0,512,512);
      for(var i=0;i<9000;i++){g.fillStyle=rnd()>.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';g.fillRect(rnd()*512,rnd()*512,between(1,4),between(1,4));}
      for(var k=0;k<26;k++){
        var x=rnd()*512,y=rnd()*512,r=between(20,90),gr=g.createRadialGradient(x,y,0,x,y,r);
        gr.addColorStop(0,dark);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);
      }
      var t=canvasTex(c),m=plain(name,0xffffff,0,.85);m.map=t;m.side=T.DoubleSide;
    }
    grime('plaster','#f1efe9','rgba(90,86,78,.08)');
    materials.plaster.emissive.setHex(0xe8e4dc);materials.plaster.emissiveIntensity=.42;
    grime('ceil','#eceae4','rgba(80,76,70,.08)');
    materials.ceil.emissive.setHex(0xe4e0d8);materials.ceil.emissiveIntensity=.35;
    plain('blood',0x5c0b0b,0,.28,0x1a0000,.6);
    plain('tinsel',0xd4b04a,.45,.35,0x3a2a08,.6);
    plain('tinselRed',0xb3202a,.4,.35,0x2a0505,.6);
    plain('fairy',0xffd27a,0,.4,0xffb84a,2.2);
    plain('fairyRed',0xff4a3a,0,.4,0xff2a1a,2);
    plain('flicker',0xe0f5ff,0,.4,0xc6e5ff,1.5);
    plain('shard',0xa9c9cc,.2,.15,0x1a2a2c,.6);
    materials.shard.side=T.DoubleSide;
    plain('goldglow',0xffc24a,.3,.3,0xffa826,2.4);
    plain('goldwire',0xf0b43c,.55,.3,0xff9a1e,1.7);
    plain('spiralblue',0x3f6fd8,.3,.3,0x2a55c8,1.6);
    plain('spine',0x3a3d42,.25,.55,0x34383e,.55);
    materials.spine=new T.MeshBasicMaterial({color:0x3c4046});materials.spine.name='spine';ownMaterials.push(materials.spine);
    plain('charcoal',0x2c2f33,.2,.55);
    plain('pillar',0xf1f1ee,.02,.35);
    materials.soffit=new T.MeshBasicMaterial({color:0xf6f4ee});materials.soffit.name='soffit';ownMaterials.push(materials.soffit);
    materials.downlight=new T.MeshBasicMaterial({color:0xfff3d8});materials.downlight.name='downlight';ownMaterials.push(materials.downlight);
    materials.skylight=new T.MeshBasicMaterial({color:0x5e8cc9,transparent:true,opacity:.58,depthWrite:false,side:T.DoubleSide});materials.skylight.name='skylight';ownMaterials.push(materials.skylight);
    materials.endglass=new T.MeshBasicMaterial({color:0x5e8cc9,side:T.DoubleSide});materials.endglass.name='skylight';ownMaterials.push(materials.endglass);
    var skyMat=new T.MeshBasicMaterial({color:0x2c4f92,side:T.BackSide,fog:false});ownMaterials.push(skyMat);materials.nightsky=skyMat;
    var doorObjects={};
    var logoMat=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,color:0xffffff});
    ownMaterials.push(logoMat);

    // ---------- floor textures ----------
    (function terrazzoTex(){
      // Crisp cream speckled terrazzo-marble bays framed by dark charcoal tile border strips.
      var c=document.createElement('canvas');c.width=c.height=1024;var g=c.getContext('2d');
      var bay=512,band=64,tile=32;
      g.fillStyle='#3b3e43';g.fillRect(0,0,1024,1024);
      // charcoal border strips built from square tiles with fine grout
      for(var ty=0;ty<1024;ty+=tile)for(var tx=0;tx<1024;tx+=tile){
        var inBandX=(tx%bay)<band/2||(tx%bay)>=bay-band/2;
        var inBandY=(ty%bay)<band/2||(ty%bay)>=bay-band/2;
        if(!inBandX&&!inBandY)continue;
        var v=Math.floor(between(-5,5));
        g.fillStyle='rgb('+(60+v)+','+(63+v)+','+(68+v)+')';
        g.fillRect(tx+1,ty+1,tile-2,tile-2);
        for(var q=0;q<26;q++){g.fillStyle=rnd()>.5?'rgba(120,124,128,.22)':'rgba(24,26,28,.28)';g.fillRect(tx+2+rnd()*(tile-4),ty+2+rnd()*(tile-4),between(1,3),between(1,2));}
      }
      for(var by=0;by<2;by++)for(var bx=0;bx<2;bx++){
        var x0=bx*bay+band/2,y0=by*bay+band/2,s=bay-band;
        g.fillStyle='#ebe6db';g.fillRect(x0,y0,s,s);
        // marble chips: grey, charcoal, warm beige and white flecks
        for(var n=0;n<5200;n++){
          var t=rnd();
          g.fillStyle=t<.30?'rgba(128,126,120,.62)':t<.58?'rgba(168,164,154,.6)':t<.76?'rgba(74,74,78,.62)':t<.9?'rgba(196,188,172,.6)':'rgba(252,250,244,.9)';
          var sz=between(1.6,7.5);
          g.save();g.translate(x0+rnd()*s,y0+rnd()*s);g.rotate(rnd()*3);
          g.beginPath();g.moveTo(0,0);g.lineTo(sz*between(.6,1.7),sz*.25);g.lineTo(sz*between(.3,.8),sz*between(.6,1.4));g.closePath();g.fill();g.restore();
        }
        // faint large tile joints inside the cream bays
        g.strokeStyle='rgba(150,146,136,.35)';g.lineWidth=1.5;
        for(var k=1;k<4;k++){
          g.beginPath();g.moveTo(x0+s*k/4,y0);g.lineTo(x0+s*k/4,y0+s);g.stroke();
          g.beginPath();g.moveTo(x0,y0+s*k/4);g.lineTo(x0+s,y0+s*k/4);g.stroke();
        }
      }
      var t2=canvasTex(c),m=plain('terrazzo',0xffffff,.04,.22);m.map=t2;
    })();
    (function greyTileTex(){
      var c=document.createElement('canvas');c.width=c.height=512;var g=c.getContext('2d');
      g.fillStyle='#3d3f43';g.fillRect(0,0,512,512);
      for(var y=0;y<4;y++)for(var x=0;x<4;x++){
        var v=Math.floor(between(-7,7));
        g.fillStyle='rgb('+(62+v)+','+(64+v)+','+(68+v)+')';g.fillRect(x*128+2,y*128+2,124,124);
        for(var n=0;n<260;n++){g.fillStyle=rnd()>.5?'rgba(150,152,155,.25)':'rgba(30,31,33,.3)';g.fillRect(x*128+rnd()*124,y*128+rnd()*124,between(1,4),between(1,3));}
      }
      var t=canvasTex(c),m=plain('greytile',0xffffff,.05,.4);m.map=t;
    })();

    // ---------- shop sign textures ----------
    var signMats={};
    function signMat(name,bg,fg,style){
      var key='sign:'+name+'|'+style;
      if(signMats[key])return key;
      var c=document.createElement('canvas');c.width=1024;c.height=192;var g=c.getContext('2d');
      g.fillStyle=bg;g.fillRect(0,0,1024,192);
      g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
      if(style==='greggs'){
        g.fillStyle='#00539f';g.fillRect(0,0,1024,192);
        for(var q=0;q<4;q++){g.fillStyle='#fdb913';g.fillRect(150+(q%2)*62,44+Math.floor(q/2)*62,52,52);}
        g.fillStyle='#ffffff';g.font='900 120px Arial, sans-serif';g.textAlign='left';g.fillText('GREGGS',300,100);
      }else if(style==='celtic'){
        g.fillStyle='#111111';g.fillRect(0,0,1024,192);
        g.fillStyle='#1f9a3c';g.beginPath();g.arc(300,96,70,0,PI*2);g.fill();
        g.fillStyle='#ffffff';g.beginPath();g.arc(300,96,50,0,PI*2);g.fill();
        g.fillStyle='#1f9a3c';g.fillRect(292,50,16,92);g.fillRect(254,88,92,16);
        g.fillStyle='#ffffff';g.font='900 118px Arial, sans-serif';g.textAlign='left';g.fillText('Celtic',400,100);
      }else if(style==='subway'){
        g.fillStyle='#0b6b34';g.fillRect(0,0,1024,192);
        g.font='italic 900 130px Arial, sans-serif';g.fillStyle='#ffc600';g.fillText('SUBWAY',512,100,900);
      }else if(style==='farmfoods'){
        g.fillStyle='#1f7a3a';g.fillRect(0,0,1024,192);
        g.fillStyle='#f28c1e';g.fillRect(0,150,1024,42);
        g.fillStyle='#ffffff';g.font='900 112px Arial, sans-serif';g.fillText('Farmfoods',512,78,900);
        g.fillStyle='#1d1d1d';g.font='800 30px Arial, sans-serif';g.fillText('BIG ON QUALITY  BIG ON VALUE',512,171,900);
      }else if(style==='barber'){
        g.fillStyle='#0d0d0d';g.fillRect(0,0,1024,192);
        g.fillStyle='#d8b25a';g.font='900 78px Arial, sans-serif';g.fillText('ALAN BARBER SHOP',512,72,960);
        g.fillStyle='#f0f0f0';g.font='700 50px Arial, sans-serif';g.fillText('TURKISH STYLE',512,146,900);
      }else if(style==='jd'){
        g.fillStyle='#0b0b0b';g.fillRect(0,0,1024,192);
        g.fillStyle='#ffd200';g.font='900 130px Arial, sans-serif';g.fillText('JD',330,100);
        g.fillStyle='#ffffff';g.font='900 110px Arial, sans-serif';g.fillText('SPORTS',610,100);
      }else if(style==='boots'){
        g.fillStyle='#0a2a6b';g.fillRect(0,0,1024,192);
        g.fillStyle='#ffffff';g.font='italic 700 124px Georgia, serif';g.fillText('Boots',512,100);
      }else if(style==='supercuts'){
        g.fillStyle='#1d5fb8';g.fillRect(0,0,1024,192);
        g.fillStyle='#ffffff';g.font='900 124px Arial, sans-serif';g.fillText('supercuts',512,100,940);
      }else if(style==='bakery'){
        g.fillStyle='#f3e3c3';g.fillRect(0,0,1024,192);
        g.fillStyle='#6b3a1e';g.fillRect(0,0,1024,10);g.fillRect(0,182,1024,10);
        g.font='700 128px Georgia, serif';g.fillText('Bakery',512,100,900);
      }else if(style==='florist'){
        g.fillStyle='#2f5d3a';g.fillRect(0,0,1024,192);
        g.fillStyle='#f6efe2';g.font='italic 700 104px Georgia, serif';g.fillText('Abidaisy Flowers',512,100,940);
      }else if(style==='scotts'){
        g.fillStyle='#1d1b1e';g.fillRect(0,0,1024,192);
        g.fillStyle='#ffffff';g.font='600 92px Georgia, serif';g.fillText('Scotts Brows & Beauty',512,100,940);
      }else if(style==='skills'){
        g.fillStyle='#1f4f9a';g.fillRect(0,0,1024,192);
        g.fillStyle='#ffffff';g.font='800 112px Arial, sans-serif';g.fillText('Skills Scotland',512,100,940);
      }else if(style==='info'){
        g.fillStyle='#111214';g.fillRect(0,0,1024,192);
        g.fillStyle='#ffffff';g.beginPath();g.arc(512,96,80,0,PI*2);g.fill();
        g.fillStyle='#111214';g.font='italic 700 130px Georgia, serif';g.fillText('i',512,104);
      }else{
        var fs=name.length>16?84:name.length>11?104:128;
        g.font='800 '+fs+'px Arial, sans-serif';g.fillText(name,512,100,960);
      }
      var t=canvasTex(c);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
      var m=new T.MeshBasicMaterial({map:t,side:T.FrontSide});
      materials[key]=m;ownMaterials.push(m);signMats[key]=true;return key;
    }

    // ---------- layout constants ----------
    var UP=5, LO=0;
    var ARCH_X=-52, ESC_TOP=-29.5, ESC_BOT=-8;
    var NW_Z0=-5.5, NW_Z1=5.5;
    var CX0=0.4, CX1=11.6, CC=(CX0+CX1)/2;
    var CZ1=104;
    var EAST_END=36;
    var SHOP_H=3.4, GLASS_TOP=2.9;
    function terrazzo(x0,x1,z0,z1,y){flat('terrazzo',x0,x1,z0,z1,y+.004,{tile:8.4});}

    // ---------- floors ----------
    floor(ARCH_X,ESC_TOP+.05,NW_Z0,NW_Z1,UP);
    flat('greytile',ARCH_X,ESC_TOP,NW_Z0,NW_Z0+2.2,UP+.003,{tile:2.0});
    terrazzo(ARCH_X,ESC_TOP,NW_Z0+2.2,NW_Z1-2.6,UP);
    // Alan Barber Shop side walkway: dark charcoal square tiles
    flat('greytile',ARCH_X,ESC_TOP,NW_Z1-2.6,NW_Z1,UP+.003,{tile:2.0});
    floor(ESC_BOT-.05,EAST_END,NW_Z0,NW_Z1,LO);
    terrazzo(ESC_BOT,EAST_END,NW_Z0,NW_Z1,LO);
    floor(ESC_TOP-1,CX0,NW_Z1,NW_Z1+4.2,LO);
    terrazzo(ESC_TOP-1,CX0,NW_Z1,NW_Z1+4.2,LO);
    floor(CX0,CX1,NW_Z1,CZ1,LO);
    terrazzo(CX0,CX1,NW_Z1,CZ1,LO);
    // dark alcove floors behind the four smashed barriers
    A.windows.forEach(function(w){
      if(w.nz===-1)floor(w.x-1.6,w.x+1.6,w.z-3.2,w.z,w.y);
      else if(w.nz===1)floor(w.x-1.6,w.x+1.6,w.z,w.z+3.2,w.y);
      else floor(w.x,w.x+3.2,w.z-1.6,w.z+1.6,w.y);
    });

    // ---------- escalators (pair, descending eastward) ----------
    var ESC_LANES=[-1.55,1.55], ESC_W=1.5;
    ESC_LANES.forEach(function(zc){
      var len=ESC_TOP-ESC_BOT,steps=44;
      floors.push({x0:ESC_TOP,x1:ESC_BOT,z0:zc-ESC_W/2,z1:zc+ESC_W/2,axis:'x',a0:ESC_BOT,a1:ESC_TOP,y0:LO,y1:UP,escalator:true});
      for(var i=0;i<steps;i++){
        var x=ESC_BOT+len*(i+.5)/steps,y=LO+(UP-LO)*(i+1)/steps;
        slab('silver',x,y-.09,zc,len/steps+.02,.18,ESC_W,{color:0x9a9ea3});
        slab('dark',x-len/steps*.42,y-.005,zc,.03,.02,ESC_W-.16);
        for(var gr=-3;gr<=3;gr++)slab('iron',x,y+.004,zc+gr*.18,len/steps*.8,.012,.025);
        [-1,1].forEach(function(s){slab('tint',x,y+.008,zc+s*(ESC_W/2-.06),len/steps,.018,.08,{color:0xd5b64c});});
      }
      [-1,1].forEach(function(s){
        var zz=zc+s*(ESC_W/2+.12);
        quad('silver',[[ESC_BOT,LO-.1,zz],[ESC_BOT,LO+.12,zz],[ESC_TOP,UP+.12,zz],[ESC_TOP,UP-.35,zz]]);
        quad('glass',[[ESC_BOT,LO+.2,zz],[ESC_BOT,LO+1.05,zz],[ESC_TOP,UP+1.05,zz],[ESC_TOP,UP+.2,zz]]);
        beam('rubber',[ESC_BOT-.6,LO+1.0,zz],[ESC_BOT,LO+1.08,zz],.06,{seg:6});
        beam('rubber',[ESC_BOT,LO+1.08,zz],[ESC_TOP,UP+1.08,zz],.065,{seg:6,color:0x0c0c0e});
        beam('rubber',[ESC_TOP,UP+1.08,zz],[ESC_TOP+.6,UP+1.0,zz],.06,{seg:6});
        var c=solid(ESC_BOT,zz-.08,ESC_TOP,zz+.08,LO,UP+1.1);
        c.rail={a:new T.Vector3(ESC_BOT,LO,zz),b:new T.Vector3(ESC_TOP,UP,zz)};
        c.escalatorSide=true;
      });
      slab('silver',ESC_BOT-.8,LO+.018,zc,1.6,.035,ESC_W+.25);
      slab('silver',ESC_TOP+.8,UP+.018,zc,1.6,.035,ESC_W+.25);
    });
    (function(){
      var z0=-1.55+ESC_W/2+.2,z1=1.55-ESC_W/2-.2;
      quad('white',[[ESC_BOT,LO,z0],[ESC_BOT,LO,z1],[ESC_TOP,UP,z1],[ESC_TOP,UP,z0]]);
      [-1,1].forEach(function(sd){
        var zz=sd<0?z0-.005:z1+.005;
        quad('white',[[ESC_BOT,LO,zz],[ESC_BOT,LO+.95,zz],[ESC_TOP,UP+.95,zz],[ESC_TOP,UP,zz]]);
        beam('silver',[ESC_BOT,LO+.97,zz],[ESC_TOP,UP+.97,zz],.035,{seg:6});
      });
      var lg=new T.Mesh(new T.PlaneGeometry(1.9,.95),logoMat);
      lg.position.set((ESC_TOP+ESC_BOT)/2,(UP+LO)/2+.5,z1+.012);lg.name='clyde-escalator-divider-logo';
      root.add(lg);
    })();
    // Sloped steel skirts between and beside the escalators (walkable, nobody drops into the well).
    [[NW_Z0,-1.55-ESC_W/2-.2],[-1.55+ESC_W/2+.2,1.55-ESC_W/2-.2],[1.55+ESC_W/2+.2,NW_Z1]].forEach(function(gp){
      quad('silver',[[ESC_BOT,LO,gp[0]],[ESC_BOT,LO,gp[1]],[ESC_TOP,UP,gp[1]],[ESC_TOP,UP,gp[0]]]);
      floors.push({x0:ESC_TOP,x1:ESC_BOT,z0:gp[0],z1:gp[1],axis:'x',a0:ESC_BOT,a1:ESC_TOP,y0:LO,y1:UP});
    });
    // Upper gallery glass balustrade on the south side beside the escalators, looking down to Subway.
    (function(){
      var a=[ESC_TOP,UP,NW_Z1-.08],b=[ESC_BOT,LO,NW_Z1-.08];
      var n=10;
      for(var i=0;i<n;i++){
        var t0=i/n,t1=(i+1)/n;
        var p=[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0,a[2]];
        var q=[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1,a[2]];
        quad('glass',[[p[0],p[1]+.1,p[2]],[q[0],q[1]+.1,q[2]],[q[0],q[1]+1.05,q[2]],[p[0],p[1]+1.05,p[2]]]);
        beam('silver',[p[0],p[1],p[2]],[p[0],p[1]+1.08,p[2]],.03,{seg:6});
      }
      beam('silver',[a[0],a[1]+1.08,a[2]],[b[0],b[1]+1.08,b[2]],.045,{seg:8});
      var c=solid(ESC_BOT,NW_Z1-.16,ESC_TOP,NW_Z1,LO,UP+1.1);
      c.rail={a:new T.Vector3(ESC_BOT,LO,NW_Z1-.08),b:new T.Vector3(ESC_TOP,UP,NW_Z1-.08)};
    })();
    // Close the sides of the lower Subway pocket under the upper walkway edge.
    block('plaster',ESC_TOP-1.3,ESC_TOP-1,LO,UP,NW_Z1,NW_Z1+4.5);
    block('plaster',ESC_TOP-1.3,CX0,LO,UP,NW_Z1+4.2,NW_Z1+4.5);

    // ---------- walls with smashed barrier holes ----------
    function wallRun(axis,at,a0,a1,y0,y1,holes,mat){
      mat=mat||'plaster';var thick=.3;
      var hs=(holes||[]).slice().sort(function(p,q){return p-q;});
      function seg(s0,s1,ya,yb){
        if(s1-s0<.01||yb-ya<.01)return;
        if(axis==='x')block(mat,s0,s1,ya,yb,at-thick/2,at+thick/2);
        else block(mat,at-thick/2,at+thick/2,ya,yb,s0,s1);
      }
      var cur=a0;
      hs.forEach(function(hc){
        seg(cur,hc-1.2,y0,y1);
        seg(hc-1.2,hc+1.2,y0+2.7,y1);
        cur=hc+1.2;
      });
      seg(cur,a1,y0,y1);
    }
    var holesNU=A.windows.filter(function(w){return w.nz===-1&&w.y===UP;}).map(function(w){return w.x;});
    var holesNL=A.windows.filter(function(w){return w.nz===-1&&w.y===LO;}).map(function(w){return w.x;});
    var holesE=A.windows.filter(function(w){return w.nx===1;}).map(function(w){return w.z;});

    // ---------- debris helpers ----------
    function shards(x,y,z,count,spread){
      for(var i=0;i<count;i++){
        var xx=x+between(-spread,spread),zz=z+between(-spread,spread),s=between(.05,.25),an=rnd()*PI*2;
        tri('shard',[xx,y+.03,zz],[xx+Math.cos(an)*s,y+.035,zz+Math.sin(an)*s],[xx+Math.cos(an+1.3)*s*.8,y+.05,zz+Math.sin(an+1.3)*s*.8]);
      }
    }
    function bloodPool(x,y,z,r){
      var sh=new T.Shape(),n=14;
      for(var i=0;i<=n;i++){
        var an=i/n*PI*2,rr=r*(.7+.35*Math.sin(an*3+x)+.15*rnd());
        var px=Math.cos(an)*rr,py=Math.sin(an)*rr*.8;
        if(!i)sh.moveTo(px,py);else sh.lineTo(px,py);
      }
      var g=new T.ShapeGeometry(sh);g.rotateX(-PI/2);add('blood',g,x,y+.03,z);
      for(var k=0;k<7;k++){
        var d=new T.CircleGeometry(between(.03,.14),8);d.rotateX(-PI/2);
        add('blood',d,x+between(-1.8,1.8)*r,y+.03,z+between(-1.8,1.8)*r);
      }
    }
    function bloodTrail(x0,z0,x1,z1,y){
      var n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.35);
      for(var i=0;i<n;i++){
        var t=i/n,d=new T.CircleGeometry(between(.08,.22)*(1-t*.6),8);d.rotateX(-PI/2);
        add('blood',d,x0+(x1-x0)*t+between(-.1,.1),y+.03,z0+(z1-z0)*t+between(-.1,.1));
      }
    }
    function bloodSmear(x,y,z,ry,w,h){
      frame(x,y,z,ry,function(){
        for(var i=0;i<9;i++){
          var g=new T.CircleGeometry(between(.08,.3)*w,10);
          add('blood',g,between(-w/2,w/2),between(-h/2,h/2),.01,{scale:[1,between(.6,1.4),1]});
        }
      });
    }
    function rubblePile(x,y,z,n,spread){
      for(var i=0;i<n;i++){
        var s=between(.08,.35);
        slab(rnd()<.5?M.concrete:'tint',x+between(-spread,spread),y+s*.3,z+between(-spread,spread),s,s*.6,s*.8,{ry:rnd()*PI,rz:between(-.4,.4),color:rnd()<.5?0x8a847a:0x6d675f});
      }
    }
    function litter(x,y,z,n,spread){
      for(var i=0;i<n;i++)slab('tint',x+between(-spread,spread),y+.025,z+between(-spread,spread),between(.15,.35),.01,between(.2,.3),{ry:rnd()*PI,color:[0xd8d2c0,0xa89f8c,0x7a2a2a,0x2f4f7a][i%4]});
    }

    function displayTex(){
      var c=document.createElement('canvas');c.width=512;c.height=512;var g=c.getContext('2d');
      g.fillStyle='#f3e2c4';g.fillRect(0,0,512,512);
      var cols=['#c4473a','#2f5f9a','#d8a23a','#3d7a4a','#8a4d78','#e8e0d2','#b5653a','#1f3d66'];
      for(var row=0;row<4;row++){
        var y=40+row*112;
        g.fillStyle='#6b5340';g.fillRect(16,y+78,480,10);
        for(var col=0;col<8;col++){
          g.fillStyle=cols[(row*3+col)%cols.length];
          g.fillRect(28+col*60,y+18,42,58);
          g.fillStyle='rgba(255,255,255,.28)';g.fillRect(32+col*60,y+22,10,50);
        }
      }
      var t=canvasTex(c);return t;
    }
    var displayMap=displayTex();
    materials.display=new T.MeshBasicMaterial({map:displayMap,color:0xeae4da});
    materials.display.name='display';materials.display.side=T.DoubleSide;ownMaterials.push(materials.display);

    // ---------- shopfronts ----------
    var shopSerial=0;
    // axis 'x': front runs along X at z=at, face=+1 faces +Z. axis 'z': front runs along Z at x=at, face=+1 faces +X.
    function shopfront(axis,face,at,a0,a1,y,name,style,bg,fg,opt){
      opt=opt||{};shopSerial++;
      var w=a1-a0,mid=(a0+a1)/2,ry,depth=opt.depth||3.2;
      if(axis==='x')ry=face>0?0:PI;else ry=face>0?PI/2:-PI/2;
      function B(al0,al1,h0,h1,o0,o1,mat,o){
        if(al1-al0<.005||h1-h0<.005)return;
        var p0=at+face*o0,p1=at+face*o1,lo=Math.min(p0,p1),hi=Math.max(p0,p1);
        o=o||{collide:false};
        if(axis==='x')block(mat,al0,al1,y+h0,y+h1,lo,hi,o);
        else block(mat,lo,hi,y+h0,y+h1,al0,al1,o);
      }
      function P(along,h,out){return axis==='x'?[along,y+h,at+face*out]:[at+face*out,y+h,along];}
      function Q(mat,al0,al1,h0,h1,out){
        var pts=[P(al0,h0,out),P(al1,h0,out),P(al1,h1,out),P(al0,h1,out)];
        quad(mat,pts);
      }
      // interior shell
      B(a0,a1,0,SHOP_H,-depth,-depth+.15,'tint',{collide:false,color:0xd8cbb4});
      B(a0,a0+.15,0,SHOP_H,-depth,0,'tint',{collide:false,color:0xbdb8ae});
      B(a1-.15,a1,0,SHOP_H,-depth,0,'tint',{collide:false,color:0xbdb8ae});
      B(a0,a1,SHOP_H-.1,SHOP_H,-depth,0,'ceil',{collide:false});
      B(mid-.8,mid+.8,SHOP_H-.16,SHOP_H-.12,-depth/2-.3,-depth/2+.3,shopSerial%4!==1?'warm':'dark',{collide:false});
      if(style==='greggs'||style==='subway'||style==='farmfoods'){
        B(a0+.6,a1-.6,.95,1.05,-2.0,-1.2,'tint',{collide:false,color:style==='subway'?0xd8b23a:0x6b5138});
        B(a0+.6,a1-.6,0,.95,-1.9,-1.25,'dark',{collide:false});
        B(a0+.5,a1-.5,1.5,2.6,-depth+.2,-depth+.6,'tint',{collide:false,color:0x3a2c22});
      }else if(style==='barber'){
        for(var bq=0;bq<3;bq++){
          var bx=a0+.9+bq*(w-1.8)/2;
          B(bx-.3,bx+.3,.45,.95,-2.0,-1.4,'dark',{collide:false});
          B(bx-.4,bx+.4,1.2,2.4,-depth+.2,-depth+.3,'silver',{collide:false});
        }
        B(a0+.2,a1-.2,0,3.3,-depth+.16,-depth+.18,'tint',{collide:false,color:0xc9b08a});
      }else{
        B(a0+.4,a1-.4,.2,2.3,-depth+.2,-depth+.7,'tint',{collide:false,color:0x5a4a3c});
        for(var sh=0;sh<3;sh++)B(a0+.5,a1-.5,.6+sh*.55,.66+sh*.55,-depth+.7,-depth+.3,'tint',{collide:false,color:[0x8d3434,0x263c61,0xb7aa91,0x3d5148][(shopSerial+sh)%4]});
      }
      if(opt.shutter){
        B(a0+.12,a1-.12,.1,GLASS_TOP,-.06,.02,M.metal,{collide:false,tile:2});
        for(var k=0;k<9;k++)B(a0+.12,a1-.12,.35+k*.28,.38+k*.28,.02,.04,'iron',{collide:false});
        if(shopSerial%3===0){
          var sm=P(mid,1.3,.05);
          bloodSmear(sm[0],sm[1],sm[2],ry,1.2,.8);
        }
      }else{
        Q('shopglass',a0+.12,a1-.12,.25,GLASS_TOP,.0);
        Q('display',a0+.22,a1-.22,.32,GLASS_TOP-.15,-.48);
        var n=Math.max(1,Math.round(w/2.2));
        for(var m2=0;m2<=n;m2++){var mx=a0+.12+(w-.24)*m2/n;B(mx-.05,mx+.05,.1,GLASS_TOP,-.06,.08,'charcoal',{collide:false});}
        B(a0+.1,a1-.1,0,.25,-.08,.1,'charcoal',{collide:false});
        if(opt.smashed){var sp2=P(mid,0,.9);shards(sp2[0],y,sp2[2],26,1.3);}
      }
      B(a0,a1,GLASS_TOP,SHOP_H,-.12,.22,'charcoal',{collide:false});
      if(style==='supercuts'&&!opt.shutter)B(a0+.1,a1-.1,.25,1.05,.005,.03,'tint',{collide:false,color:0xf2c230});
      if(name){
        var key=signMat(name,bg||'#333333',fg||'#ffffff',style||'plain');
        var sw=Math.min(w-.6,name.length>14?6.2:4.8);
        if(style==='greggs'||style==='jd'||style==='celtic')sw=Math.min(w-.6,4.2);
        var shh=Math.min(Math.max(.36,sw*192/1024),SHOP_H-GLASS_TOP-.04);
        var sp=P(mid,(GLASS_TOP+SHOP_H)/2,.235);
        add(key,new T.PlaneGeometry(sw,shh),sp[0],sp[1],sp[2],{ry:ry});
      }
      // locked shopfront collision (front plus shallow interior)
      if(axis==='x')solid(a0,Math.min(at,at-face*depth),a1,Math.max(at,at-face*depth),y,y+SHOP_H+1.2);
      else solid(Math.min(at,at-face*depth),a0,Math.max(at,at-face*depth),a1,y,y+SHOP_H+1.2);
    }

    // Northern walkway north side z=-5.5, fronts face +Z (south).
    // Keep the upper wall above the Level 1 shopfronts so the shop glass and displays stay visible.
    wallRun('x',NW_Z0-.15,ARCH_X,ESC_BOT,UP+SHOP_H,UP+9.0,[]);
    wallRun('x',NW_Z0-.15,ESC_BOT,EAST_END,LO,LO+9.0,holesNL);
    // v1.2.406 Level 1 entrance walkway, north side: the real Level 1 units from the UK Mapper Level 1 plan.
    shopfront('x',1,NW_Z0,ARCH_X,-46.7,UP,'Bakery','bakery','#f3e3c3','#6b3a1e',{depth:3});
    shopfront('x',1,NW_Z0,-44.3,-40.3,UP,'Abidaisy Flowers','florist','#2f5d3a','#f6efe2',{depth:3});
    shopfront('x',1,NW_Z0,-40.3,-36.2,UP,'Scotts Brows & Beauty','scotts','#1d1b1e','#f2c6d4',{depth:3});
    shopfront('x',1,NW_Z0,-33.8,-31.0,UP,'Supercuts','supercuts','#1d5fb8','#ffffff',{depth:3});
    shopfront('x',1,NW_Z0,-31.0,ESC_BOT,UP,'Closed Unit','plain','#4a4d52','#cfd2d6',{depth:3,shutter:true});
    shopfront('x',1,NW_Z0,ESC_BOT,12.0,LO,'Primark','plain','#1aa7d9','#ffffff',{depth:3});
    shopfront('x',1,NW_Z0,12.0,22.8,LO,'Home Bargains','plain','#e2231a','#ffffff',{depth:3,shutter:true});
    shopfront('x',1,NW_Z0,25.2,EAST_END,LO,'PureGym','plain','#111111','#00b5e2',{depth:3});

    // Upper walkway south side z=+5.5 before the escalators: Alan Barber Shop, front faces north (-Z).
    wallRun('x',NW_Z1+.15,ARCH_X,ESC_TOP,UP+SHOP_H,UP+9.0,[]);
    // v1.2.406 Level 1 entrance walkway, south side: Alan Barber Shop then Skills Scotland (UK Mapper Level 1).
    shopfront('x',-1,NW_Z1,ARCH_X+1,-41.0,UP,'Alan Barber Shop','barber','#0d0d0d','#d8b25a',{depth:3});
    shopfront('x',-1,NW_Z1,-41.0,ESC_TOP,UP,'Skills Scotland','skills','#1f4f9a','#ffffff',{depth:3});

    // Lower pocket south side beside the escalators: Subway, front faces north.
    shopfront('x',-1,NW_Z1+4.2,ESC_TOP-1,-19.0,LO,'Subway','subway','#0b6b34','#ffc600',{depth:3});
    shopfront('x',-1,NW_Z1+4.2,-19.0,CX0,LO,'Greggs','greggs','#00539f','#ffffff',{depth:3});

    // East arm south side and east end wall.
    wallRun('x',NW_Z1+.15,CX1,EAST_END,LO,LO+9.0,[]);
    shopfront('x',-1,NW_Z1,CX1,20.0,LO,'FIKA 89','plain','#3b2a22','#f0e6d2',{depth:3,shutter:true});
    shopfront('x',-1,NW_Z1,20.0,27.0,LO,'Max Spielmann','plain','#00264d','#ffffff',{depth:3});
    shopfront('x',-1,NW_Z1,27.0,EAST_END,LO,'Timpson','plain','#00264d','#ffffff',{depth:3,shutter:true});
    // v1.2.423 Clyde Shopping Centre east concourse glazed entrance & atrium back wall (replaces bare plaster slab)
    (function eastAtriumWall(){
      var ex = EAST_END;
      // Solid backing behind the glass and perimeter framing
      block('charcoal', ex+.18, ex+.42, LO, LO+3.85, NW_Z0-.3, NW_Z1+.3, {collide:true});
      // Flanking white architectural pilasters
      [-5.35, -2.35, 2.35, 5.35].forEach(function(pz){
        block('pillar', ex-.22, ex+.16, LO, LO+3.85, pz-.22, pz+.22, {collide:false});
        block('charcoal', ex-.24, ex+.18, LO, LO+.18, pz-.25, pz+.25, {collide:false});
      });
      // Sleek charcoal kickplate & transom fascia beam
      block('charcoal', ex-.12, ex+.16, LO, LO+.22, NW_Z0, NW_Z1, {collide:false});
      block('charcoal', ex-.16, ex+.18, LO+3.05, LO+3.85, NW_Z0-.15, NW_Z1+.15, {collide:false});
      block('blue', ex-.18, ex-.12, LO+3.08, LO+3.22, NW_Z0, NW_Z1, {collide:false});
      // Glazed double sliding doors + sidelights with crisp mullions & silver push bars
      quad('shopglass', [[ex-.04,LO+.22,NW_Z0+.2],[ex-.04,LO+.22,NW_Z1-.2],[ex-.04,LO+3.05,NW_Z1-.2],[ex-.04,LO+3.05,NW_Z0+.2]]);
      [-3.85, -1.1, 0, 1.1, 3.85].forEach(function(mz){
        block('charcoal', ex-.09, ex+.06, LO+.2, LO+3.06, mz-.045, mz+.045, {collide:false});
      });
      // Brushed silver door push bars
      [-1.1, 1.1].forEach(function(dz){
        block('silver', ex-.11, ex-.05, LO+1.02, LO+1.10, dz-.85, dz+.85, {collide:false});
      });
      // Illuminated Clyde Shopping Centre fascia sign facing west (-X)
      var esKey = signMat('CLYDE SHOPPING CENTRE · BRITANNIA WAY', '#10243d', '#ffffff', 'plain');
      add(esKey, new T.PlaneGeometry(7.2, 0.56), ex-.19, LO+3.52, 0, {ry: -PI/2});
      // Arched glazed fanlight above transom matching barrel vault with white glazing mullions & twilight sky
      var fanR = 5.3, fanSp = LO+3.85;
      for(var fi=0; fi<18; fi++){
        var ft0=fi/18*PI, ft1=(fi+1)/18*PI;
        var fa=[ex-.02, fanSp+Math.sin(ft0)*fanR*.78, Math.cos(ft0)*fanR];
        var fb=[ex-.02, fanSp+Math.sin(ft1)*fanR*.78, Math.cos(ft1)*fanR];
        quad('endglass', [[fa[0],fanSp,fa[2]],[fa[0],fa[1],fa[2]],[fb[0],fb[1],fb[2]],[fb[0],fanSp,fb[2]]]);
      }
      var fpts=[];
      for(var fk=0; fk<=28; fk++){var ft=fk/28*PI; fpts.push([ex-.10, fanSp+Math.sin(ft)*fanR*.78, Math.cos(ft)*fanR]);}
      tube('white', fpts, .13);
      [-3.85, -2.35, -1.1, 0, 1.1, 2.35, 3.85].forEach(function(vz){
        var u = Math.max(-1, Math.min(1, vz / fanR));
        var topY = fanSp + Math.sqrt(Math.max(0, 1 - u*u)) * fanR * .78;
        beam('white', [ex-.08, fanSp, vz], [ex-.08, topY, vz], .04, {seg:5});
      });
      // Horizontal glazing bar across mid fanlight
      beam('white', [ex-.08, fanSp+1.95, -4.55], [ex-.08, fanSp+1.95, 4.55], .04, {seg:5});
    })();

    // Main concourse west side x=CX0, fronts face east (+X). Order from the north junction southward.
    var westShops=[
      ['Greggs','greggs','#00539f','#ffffff',5.6],
      ['Jupiter Beds','plain','#3a3d42','#f1efe9',11.6],
      ['Boots Opticians','plain','#0b2d6b','#ffffff',6.0],
      ['PANDORA','plain','#111111','#ffffff',5.8],
      ['Celtic','celtic','#111111','#ffffff',5.4],
      ['Warren James','plain','#f4f2ee','#1b1b1b',6.0],
      ['Trespass','plain','#1a1a1a','#ffffff',8.0],
      ['Barrhead Travel','plain','#00205b','#ffffff',5.6],
      ['The Fragrance Shop','plain','#111111','#ffffff',4.9],
      ['Closed Unit','plain','#4a4d52','#cfd2d6',8.5,'shutter'],
      ['JD Sports','jd','#0b0b0b','#ffffff',17.1],
      ['Ramsdens','plain','#5b2c83','#ffffff',4.5],
      ['Closed Unit','plain','#4a4d52','#cfd2d6',6.0,'shutter']
    ];
    var eastShops=[
      ['B&M','plain','#4b2b7f','#ffffff',7.6],
      ['New Look','plain','#111111','#ffffff',16.2],
      ['Boots','boots','#0a2a6b','#ffffff',7.6],
      ['Card Factory','plain','#e4007c','#ffffff',17.8],
      ['Deichmann','plain','#e2001a','#ffffff',7.3],
      ['Officers Club','plain','#1a1a1a','#ffffff',6.6],
      ['C&C Jewelry','plain','#2f4a3a','#ffffff',5.7],
      ['News & Magz','plain','#3a4a6a','#ffffff',5.7],
      ['Costa','plain','#6b1d2a','#ffffff',6.3],
      ['SemiChem','plain','#d71920','#ffffff',6.3],
      ['Closed Unit','plain','#4a4d52','#cfd2d6',6.0,'shutter']
    ];
    function row(list,axis,face,at,start,y){
      var cur=start;
      list.forEach(function(s,i){
        var len=s[4];
        shopfront(axis,face,at,cur,cur+len,y,s[0],s[1],s[2],s[3],{shutter:s[5]==='shutter',smashed:i%5===3,depth:3.4});
        cur+=len;
      });
      return cur;
    }
    var westEnd=row(westShops,'z',1,CX0,NW_Z1+4.2,LO);
    var eastEnd=row(eastShops,'z',-1,CX1,NW_Z0,LO);
    // Backing walls behind the concourse shop rows and the south end wall.
    block('plaster',CX0-3.8,CX0-3.5,LO,LO+9.0,NW_Z1+4.2,CZ1+.3);
    block('plaster',CX1+3.5,CX1+3.8,LO,LO+9.0,NW_Z0-.3,CZ1+.3);
    wallRun('x',CZ1+.15,CX0-3.8,CX1+3.8,LO,LO+9.0,[8.6]);
    // South end shopfronts facing north.
    shopfront('x',-1,CZ1,CX0,CC,LO,'Holland & Barrett','plain','#006241','#ffffff',{depth:2.6});
    shopfront('x',-1,CZ1,CC,7.4,LO,'CeX','plain','#e2231a','#ffffff',{depth:2.6,shutter:true});
    shopfront('x',-1,CZ1,9.8,CX1,LO,'Closed Unit','plain','#4a4d52','#cfd2d6',{depth:2.6,shutter:true});
    // East concourse wall holes: the east shop row is the wall; cut barrier later by placing hole in front? 
    // The barrier sits on the east shopfront line, so open a smashed gap through that shopfront.
    // West side of junction: close the corner between Subway pocket and west concourse row.
    block('plaster',ESC_TOP-1.3,CX0,LO,UP+4.0,NW_Z1+4.2,NW_Z1+4.5);

    // East row ends before the south wall: fill with shuttered units.
    shopfront('z',-1,CX1,87.6,96.0,LO,'Closed Unit','plain','#4a4d52','#cfd2d6',{depth:3.4,shutter:true});
    shopfront('z',-1,CX1,96.0,CZ1,LO,'Savers','plain','#e5007e','#ffffff',{depth:3.4,smashed:true});
    // South end barrier gap is left in the south shopfronts (x 7.4..9.8); wall behind has the hole.
    // ---------- barrel-vault glass sky roof ----------
    // Heights are relative to the floor beneath: springing 4.65 m, crown 8.0 m, span 6.6 m.
    var SPRING=4.65, CROWN=8.0, SOFFIT=3.4, VR=(CX1-CX0)>0?3.3:3.3;
    function roofBase(x){
      // northern walkway: upper level west of the escalators, lower level east of them
      if(x<=ESC_TOP)return UP;
      if(x>=ESC_BOT)return LO;
      return LO+(UP-LO)*(ESC_BOT-x)/(ESC_BOT-ESC_TOP);
    }
    // Twilight sky shell above everything, seen through the glass.
    (function(){
      var g=new T.SphereGeometry(260,24,12,0,PI*2,0,PI/2);
      add('nightsky',g,0,-20,30);
    })();

    // Vault strip. dir 'x': ridge runs along X, arc spans Z about centre cz. dir 'z': ridge runs along Z, arc spans X about cx.
    function vaultStrip(dir,a0,a1,c,baseFn,opt){
      opt=opt||{};
      var segs=Math.max(2,Math.round((a1-a0)/2.0));
      function pt(t,along,base){
        var off=Math.cos(t)*VR, y=base+SPRING+Math.sin(t)*(CROWN-SPRING);
        return dir==='x'?[along,y,c+off]:[c+off,y,along];
      }
      for(var j=0;j<segs;j++){
        var p0=a0+(a1-a0)*j/segs,p1=a0+(a1-a0)*(j+1)/segs;
        var b0=baseFn(p0),b1=baseFn(p1);
        for(var i=0;i<14;i++){
          var t0=i/14*PI,t1=(i+1)/14*PI;
          
          quad('skylight',[pt(t0,p0,b0),pt(t1,p0,b0),pt(t1,p1,b1),pt(t0,p1,b1)]);
        }
      }
      // glazing bars running along the ridge
      for(var l=1;l<7;l++){
        var tt=l/7*PI;
        if(Math.abs(tt-PI/2)<.2)continue;
        var n2=Math.max(2,Math.round((a1-a0)/6));
        for(var s=0;s<n2;s++){
          var q0=a0+(a1-a0)*s/n2,q1=a0+(a1-a0)*(s+1)/n2;
          beam('white',pt(tt,q0,baseFn(q0)),pt(tt,q1,baseFn(q1)),.035,{seg:5});
        }
      }
      // v1.2.423 smooth continuous sloped central spine beam (eliminates stepped dark slabs over escalators)
      var n3=Math.max(2,Math.round((a1-a0)/3));
      for(var s2=0;s2<n3;s2++){
        var r0=a0+(a1-a0)*s2/n3,r1=a0+(a1-a0)*(s2+1)/n3;
        var m0=pt(PI/2,r0,baseFn(r0)),m1=pt(PI/2,r1,baseFn(r1));
        var hw=0.22, hd=0.22;
        if(dir==='x'){
          var y0b=m0[1]-hd, y1b=m1[1]-hd, y0t=m0[1]+.04, y1t=m1[1]+.04;
          quad('white',[[r0,y0b,c-hw],[r1,y1b,c-hw],[r1,y1b,c+hw],[r0,y0b,c+hw]]);
          quad('spine',[[r0,y0b,c-hw],[r0,y0t,c-hw],[r1,y1t,c-hw],[r1,y1b,c-hw]]);
          quad('spine',[[r0,y0b,c+hw],[r1,y1b,c+hw],[r1,y1t,c+hw],[r0,y0t,c+hw]]);
        }else{
          var z0b=m0[1]-hd, z1b=m1[1]-hd, z0t=m0[1]+.04, z1t=m1[1]+.04;
          quad('white',[[c-hw,z0b,r0],[c+hw,z0b,r0],[c+hw,z1b,r1],[c-hw,z1b,r1]]);
          quad('spine',[[c-hw,z0b,r0],[c-hw,z0t,r0],[c-hw,z1t,r1],[c-hw,z1b,r1]]);
          quad('spine',[[c+hw,z0b,r0],[c+hw,z1b,r1],[c+hw,z1t,r1],[c+hw,z0t,r0]]);
        }
      }
      // perforated white steel arch ribs
      var ribs=Math.max(1,Math.round((a1-a0)/4.0));
      for(var r=0;r<=ribs;r++){
        var along=a0+(a1-a0)*r/ribs,base=baseFn(along);
        var pts=[];
        for(var k=0;k<=28;k++)pts.push(pt(k/28*PI,along,base));
        tube('white',pts,.11);
        for(var h=2;h<26;h+=2){
          var hp=pt(h/28*PI,along,base);
          var hg=new T.CircleGeometry(.055,8);
          if(dir==='x')hg.rotateY(PI/2);
          add('spine',hg,hp[0],hp[1]-.125,hp[2],{});
        }
      }
      // v1.2.423 smooth sloped white side soffits & cove walls (no stair-stepped floating boxes over escalators)
      [-1,1].forEach(function(sd){
        var inner=c+sd*VR, outer=c+sd*(opt.half||5.5);
        var lo=Math.min(inner,outer),hi=Math.max(inner,outer);
        var n4=Math.max(2,Math.round((a1-a0)/2.5));
        for(var s3=0;s3<n4;s3++){
          var u0=a0+(a1-a0)*s3/n4,u1=a0+(a1-a0)*(s3+1)/n4;
          var b0=baseFn(u0), b1=baseFn(u1), bb=(b0+b1)/2;
          if(dir==='x'){
            // Smooth sloped soffit underside + vertical inner fascia up to vault springing
            quad('soffit',[[u0,b0+SOFFIT,lo],[u1,b1+SOFFIT,lo],[u1,b1+SOFFIT,hi],[u0,b0+SOFFIT,hi]]);
            quad('soffit',[[u0,b0+SOFFIT,inner],[u1,b1+SOFFIT,inner],[u1,b1+SPRING,inner],[u0,b0+SPRING,inner]]);
            quad('soffit',[[u0,b0+SHOP_H,outer-sd*.06],[u1,b1+SHOP_H,outer-sd*.06],[u1,b1+SPRING,outer-sd*.06],[u0,b0+SPRING,outer-sd*.06]]);
            var dl=s3%3===1?'flicker':'downlight';
            var cz2=(lo+hi)/2;
            cyl(dl,(u0+u1)/2,bb+SOFFIT-.02,cz2,.16,.16,.03,{seg:10});
          }else{
            quad('soffit',[[lo,b0+SOFFIT,u0],[hi,b0+SOFFIT,u0],[hi,b1+SOFFIT,u1],[lo,b1+SOFFIT,u1]]);
            quad('soffit',[[inner,b0+SOFFIT,u0],[inner,b1+SOFFIT,u1],[inner,b1+SPRING,u1],[inner,b0+SPRING,u0]]);
            quad('soffit',[[outer-sd*.06,b0+SHOP_H,u0],[outer-sd*.06,b1+SHOP_H,u1],[outer-sd*.06,b1+SPRING,u1],[outer-sd*.06,b0+SPRING,u0]]);
            var dl2=s3%4===2?'flicker':'downlight';
            cyl(dl2,(lo+hi)/2,bb+SOFFIT-.02,(u0+u1)/2,.16,.16,.03,{seg:10});
          }
        }
      });
    }
    // Northern walkway vault (east-west), roof follows the floor level.
    vaultStrip('x',ARCH_X,EAST_END,0,roofBase,{half:5.5,broken:true});
    // Main concourse vault (north-south) from the junction southwards, up to Franconia Square.
    var FQ_Z=88;
    vaultStrip('z',NW_Z1,FQ_Z,CC,function(){return LO;},{half:(CX1-CX0)/2,broken:true});
    (function franconiaRoof(){
      var eave=LO+4.35, rise=2.55, z0=FQ_Z, z1=CZ1+.15;
      function prof(t){
        var u=t*2-1; return [CX0+(CX1-CX0)*t, eave+rise*(1-u*u)];
      }
      var N=12, rows=Math.max(2,Math.round((z1-z0)/2.0));
      for(var j=0;j<rows;j++){
        var za=z0+(z1-z0)*j/rows, zb=z0+(z1-z0)*(j+1)/rows;
        for(var i=0;i<N;i++){
          var a=prof(i/N), b=prof((i+1)/N);
          quad('skylight',[[a[0],a[1],za],[b[0],b[1],za],[b[0],b[1],zb],[a[0],a[1],zb]]);
        }
      }
      for(var g=1;g<N;g++){
        var q=prof(g/N);
        beam('white',[q[0],q[1]+.03,z0],[q[0],q[1]+.03,z1],.03,{seg:4});
      }
      var ribs=Math.max(1,Math.round((z1-z0)/3.2));
      for(var r=0;r<=ribs;r++){
        var zr=z0+(z1-z0)*r/ribs, pts=[];
        for(var k=0;k<=N*2;k++){var pp=prof(k/(N*2));pts.push([pp[0],pp[1]+.06,zr]);}
        tube('white',pts,.09);
      }
      [-1,1].forEach(function(sd){
        var x=sd<0?CX0:CX1;
        block('soffit',x-sd*.12,x,LO+SOFFIT,eave,z0,z1,{collide:false});
      });
      var vL=CC-VR, vR=CC+VR;
      quad('soffit',[[CX0,LO+SPRING,z0],[vL,LO+SPRING,z0],[vL,eave+rise,z0],[CX0,eave,z0]]);
      quad('soffit',[[vR,LO+SPRING,z0],[CX1,LO+SPRING,z0],[CX1,eave,z0],[vR,eave+rise,z0]]);
      // Close the south end above the lowered shopfronts with glazed panels + crisp architectural mullions & signage.
      quad('endglass',[[CX1,LO+SHOP_H,CZ1-.03],[CX0,LO+SHOP_H,CZ1-.03],[CX0,LO+9.0,CZ1-.03],[CX1,LO+9.0,CZ1-.03]]);
      for(var sm=1; sm<6; sm++){
        var sx = CX0 + (CX1 - CX0) * sm / 6;
        var sp0 = prof(sm / 6);
        beam('white', [sx, LO+SHOP_H, CZ1-.08], [sx, sp0[1], CZ1-.08], .045, {seg:5});
      }
      beam('white', [CX0, LO+SHOP_H+1.25, CZ1-.08], [CX1, LO+SHOP_H+1.25, CZ1-.08], .045, {seg:5});
      var ssKey = signMat('FRANCONIA SQUARE · CLYDE SHOPPING CENTRE', '#10243d', '#ffffff', 'plain');
      add(ssKey, new T.PlaneGeometry(6.8, 0.52), CC, LO+SHOP_H+.34, CZ1-.12, {ry: PI});
    })();
    // Opaque ceiling over the Subway pocket beside the escalators.
    block('ceil',ESC_TOP-1.3,CX0,LO+SHOP_H,LO+SHOP_H+.2,NW_Z1,NW_Z1+4.5,{collide:false});

    // ---------- round white columns along the shopfronts ----------
    function pillar(x,z,y,h){
      cyl('pillar',x,y+h/2,z,.19,.19,h,{seg:14});
      cyl('charcoal',x,y+.06,z,.22,.22,.12,{seg:14});
      roundSolid(x,z,.22,y,y+h);
    }
    var holeXs=A.windows.filter(function(w){return w.nz===-1;}).map(function(w){return w.x;});
    // Level 1 columns sit on the shop divisions so they do not cover the shop signs.
    [-46.7,-44.3,-40.3,-36.2,-33.8,-31.0,-29.5,-12.0].forEach(function(px){
      if(px<ESC_BOT-0.2 && !holeXs.some(function(hx){return Math.abs(hx-px)<1.6;}))pillar(px,NW_Z0+.35,UP,SHOP_H);
    });
    [-51.0,-41.0,ESC_TOP].forEach(function(px){pillar(px,NW_Z1-.35,UP,SHOP_H);});
    for(var pz=NW_Z1+6;pz<CZ1-2;pz+=4.0){pillar(CX0+.35,pz,LO,SHOP_H);pillar(CX1-.35,pz,LO,SHOP_H);}
    for(var pe=CX1+3;pe<EAST_END-1;pe+=4.0){pillar(pe,NW_Z1-.35,LO,SHOP_H);if(!holeXs.some(function(hx){return Math.abs(hx-pe)<2.0;}))pillar(pe,NW_Z0+.35,LO,SHOP_H);}

    // ---------- entrance arch (west, upper level), damaged and flickering ----------
    (function(){
      var x=ARCH_X;
      if(W.__glxClydebankDoorUfo&&!W.__glxClydebankDoorUfo.disabled()&&A.doors.some(function(d){return d.id===W.__glxClydebankDoorUfo.id;})){
        // Clear passage through the west entrance wall: 4.2 m wide, 3.05 m high.
        block('plaster',x-.4,x,UP,UP+9.2,NW_Z0-.3,-2.1);
        block('plaster',x-.4,x,UP,UP+9.2,2.1,NW_Z1+.3);
        block('plaster',x-.4,x,UP+3.05,UP+9.2,-2.1,2.1);
      }else block('plaster',x-.4,x,UP,UP+9.2,NW_Z0-.3,NW_Z1+.3);
      // glazed arch fan above the doors
      for(var i=0;i<18;i++){
        var t0=i/18*PI,t1=(i+1)/18*PI;
        var R=5.2,sp=UP+3.2;
        var a=[x+.05,sp+Math.sin(t0)*R*.62,Math.cos(t0)*R],b=[x+.05,sp+Math.sin(t1)*R*.62,Math.cos(t1)*R];
        if(i===4||i===11)continue; // smashed panes
        quad('skylight',[[a[0],UP+3.2,a[2]],[a[0],a[1],a[2]],[b[0],b[1],b[2]],[b[0],UP+3.2,b[2]]]);
      }
      var pts=[];
      for(var k=0;k<=28;k++){var t=k/28*PI;pts.push([x-.1,UP+3.2+Math.sin(t)*3.3,Math.cos(t)*5.3]);}
      tube('white',pts,.16);
      // sliding doors pushed aside, smashed
      [-1,1].forEach(function(s){
        block('charcoal',x-.05,x+.08,UP,UP+3.1,s*3.2-1.1,s*3.2+1.1,{collide:false});
        quad('shopglass',[[x+.1,UP+.1,s*3.2-1.0],[x+.1,UP+.1,s*3.2+1.0],[x+.1,UP+3.0,s*3.2+1.0],[x+.1,UP+3.0,s*3.2-1.0]]);
      });
      block('blue',x-.02,x+.12,UP+3.05,UP+3.35,NW_Z0,NW_Z1,{collide:false});
      shards(x+1.6,UP,0,40,2.2);
      // curtain lights
      for(var c1=-4.5;c1<=4.5;c1+=.6){
        var top=UP+3.2+Math.sqrt(Math.max(0,1-c1*c1/28))*3.0;
        beam('fairy',[x+.2,top,c1],[x+.2,UP+3.3,c1],.012,{seg:4});
      }
    })();
    new T.TextureLoader().load('assets/zombies/textures/clyde_logo.png',function(src){
      var t=canvasTex(src.image);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;logoMat.map=t;logoMat.needsUpdate=true;
      var mesh=new T.Mesh(new T.PlaneGeometry(5.2,2.6),logoMat);
      mesh.position.set(ARCH_X+.2,UP+5.0,0);mesh.rotation.y=PI/2;mesh.name='clyde-arch-logo';
      root.add(mesh);
    });

    // ---------- smashed barrier holes ----------
    A.windows.forEach(function(w){
      var ry=Math.atan2(w.nx,w.nz); // local -Z points outward? we'll build in frame facing outward
      frame(w.x,w.y,w.z,Math.atan2(-w.nx,-w.nz),function(){
        var hw=w.width/2,dep=3.0;
        slab('void',0,1.6,-dep,w.width+.8,3.2,.1);
        [-1,1].forEach(function(k){slab('void',k*(hw+.35),1.6,-dep/2-.1,.1,3.2,dep);});
        slab('void',0,3.2,-dep/2-.1,w.width+.8,.1,dep);
        slab('void',0,-.05,-dep/2-.1,w.width+.8,.1,dep);
        for(var i=0;i<16;i++){
          var t=i/15,side=i%2?1:-1,yy=.15+t*2.5;
          slab(M.concrete,side*(hw+between(-.05,.12)),yy,.02,between(.25,.5),between(.2,.45),.3,{rz:between(-.6,.6),color:0xbdb8ae});
        }
        for(var j=0;j<7;j++)slab(M.concrete,-hw+j*w.width/6,2.72+between(-.12,.08),.02,between(.3,.55),between(.2,.35),.3,{rz:between(-.5,.5),color:0xb0aba2});
        rubblePile(0,0,.7,14,1.1);
        bloodPool(.3,0,1.0,.55);
      });
    });

    // ---------- kiosks and info totems ----------
    function kiosk(x,z,ry){
      frame(x,LO,z,ry,function(){
        slab('tint',0,.5,0,3.2,1.0,1.6,{color:0x2a2a2c,bevel:.03});
        slab('tint',0,1.03,0,3.4,.08,1.8,{color:0x111214});
        [-1,1].forEach(function(s){beam('silver',[s*1.5,1.05,.7],[s*1.5,2.5,.7],.03,{seg:6});beam('silver',[s*1.5,1.05,-.7],[s*1.5,2.5,-.7],.03,{seg:6});});
        slab('tint',0,2.55,0,3.5,.12,1.9,{color:0x1b1b1d});
        for(var i=0;i<10;i++)slab('tint',between(-1.4,1.4),1.15,between(-.6,.6),.28,.18,.22,{color:[0xc0392b,0x2c3e50,0xd4ac4a,0x1e8449][i%4],ry:rnd()});
      });
      solid(x-1.7,z-.95,x+1.7,z+.95,LO,LO+1.1);
    }
    kiosk(CC,24,0);
    kiosk(CC,47,.1);
    kiosk(CC-1.2,72,0);
    (function(){
      var key='sign:bbs';
      if(!materials[key]){
        var c=document.createElement('canvas');c.width=1024;c.height=192;var g=c.getContext('2d');
        g.fillStyle='#0d0d0d';g.fillRect(0,0,1024,192);
        g.fillStyle='#f06aa8';g.textAlign='center';g.textBaseline='middle';
        g.font='italic 800 104px Arial, sans-serif';g.fillText("bb's coffee muffins",512,100,940);
        var t=canvasTex(c);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
        var m=new T.MeshBasicMaterial({map:t,side:T.DoubleSide});materials[key]=m;ownMaterials.push(m);
      }
      [-1,1].forEach(function(sd){add(key,new T.PlaneGeometry(3.1,.5),CC-1.2,LO+2.3,72+sd*.97,{ry:sd<0?PI:0});});
    })();
    function totem(x,z,y){
      slab('charcoal',x,y+1.15,z,.62,2.3,.28,{bevel:.04});
      var key=signMat('info','#111214','#ffffff','info');
      add(key,new T.PlaneGeometry(.46,.46),x,y+1.75,z+.15);
      add(key,new T.PlaneGeometry(.46,.46),x,y+1.75,z-.15,{ry:PI});
      solid(x-.31,z-.14,x+.31,z+.14,y,y+2.3);
    }
    totem(CX0+1.0,12,LO);
    totem(CX1-1.0,40,LO);
    totem(-40,NW_Z1-1.0,UP);

    // ---------- Christmas decorations ----------
    function reindeer(x,y,z,ry){
      // glowing warm-gold wire-frame leaping reindeer, side view in local XY, leaping toward +X
      frame(x,y,z,ry,function(){
        var m='goldwire';
        var body=[[-.9,.1],[-.5,.32],[.3,.34],[.75,.2],[.7,-.12],[.1,-.2],[-.6,-.16],[-.9,.1]];
        for(var i=0;i<body.length-1;i++)beam(m,[body[i][0],body[i][1],0],[body[i+1][0],body[i+1][1],0],.055,{seg:5});
        // neck and head
        beam(m,[.62,.22],[1.0,.75,.0],.06,{seg:5});
        beam(m,[1.0,.75],[1.38,.66,0],.06,{seg:5});
        beam(m,[1.38,.66],[1.05,.55,0],.05,{seg:5});
        beam(m,[1.05,.55],[.62,.22,0],.05,{seg:5});
        // antlers
        beam(m,[1.0,.8],[.9,1.35,0],.042,{seg:4});
        beam(m,[.93,1.1],[.7,1.3,0],.038,{seg:4});
        beam(m,[.92,1.22],[1.12,1.42,0],.038,{seg:4});
        beam(m,[1.08,.8],[1.2,1.3,0],.042,{seg:4});
        beam(m,[1.16,1.08],[1.38,1.2,0],.038,{seg:4});
        // front legs stretched forward
        beam(m,[.6,-.05],[1.05,-.3,0],.05,{seg:4});
        beam(m,[1.05,-.3],[1.45,-.22,0],.045,{seg:4});
        beam(m,[.55,-.12],[.95,-.48,0],.05,{seg:4});
        beam(m,[.95,-.48],[1.35,-.42,0],.045,{seg:4});
        // back legs stretched back
        beam(m,[-.7,-.05],[-1.15,-.35,0],.05,{seg:4});
        beam(m,[-1.15,-.35],[-1.6,-.28,0],.045,{seg:4});
        beam(m,[-.6,-.14],[-1.0,-.52,0],.05,{seg:4});
        beam(m,[-1.0,-.52],[-1.45,-.5,0],.045,{seg:4});
        // tail
        beam(m,[-.9,.15],[-1.1,.35,0],.042,{seg:4});
        // inner glow strands
        beam('goldglow',[-.5,.08],[.4,.08,0],.012,{seg:4});
        beam('silver',[0,.34,0],[0,1.6,0],.01,{seg:4});
      });
    }
    function orb(x,y,z,r){
      ball('goldglow',x,y,z,r,r,r,{seg:12,seg2:8});
      beam('silver',[x,y+r,z],[x,y+r+1.2,z],.01,{seg:4});
      for(var k=0;k<3;k++){
        var g=new T.TorusGeometry(r*1.02,.012,4,16);
        add('goldwire',g,x,y,z,{rx:k*1.1,ry:k*.7});
      }
    }
    function spiral(x,y,z,len){
      var pts=[],n=Math.round(len*8);
      for(var i=0;i<=n;i++){
        var t=i/n,a=t*len*9;
        pts.push([x+Math.cos(a)*.22,y-t*len,z+Math.sin(a)*.22]);
      }
      tube('spiralblue',pts,.035);
      var pts2=pts.map(function(p){return [x-(p[0]-x),p[1],z-(p[2]-z)];});
      tube('silver',pts2,.02);
      beam('silver',[x,y,z],[x,y+.8,z],.01,{seg:4});
    }
    function garland(a,b,sag){
      var n=Math.max(6,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.25));
      var prev=null;
      for(var i=0;i<=n;i++){
        var t=i/n,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-Math.sin(t*PI)*sag,a[2]+(b[2]-a[2])*t];
        if(prev)beam(i%3?'tinsel':'tinselRed',prev,p,.035,{seg:4});
        prev=p;
      }
    }
    // main concourse hangings from the spine
    for(var dz=10,di=0;dz<CZ1-3;dz+=7,di++){
      var top=LO+CROWN-.6;
      if(di%3===0)reindeer(CC+(di%2?1.7:-1.7),top-2.6,dz,0);
      else if(di%3===1)orb(CC,top-1.6,dz,.55);
      else {spiral(CC-.9,top,dz,2.2);spiral(CC+.9,top,dz,2.6);}
      if(di%2===0)orb(CC+1.6,top-1.1,dz+3,.32);
      garland([CX0+.6,LO+SHOP_H-.1,dz],[CX1-.6,LO+SHOP_H-.1,dz+2],.5);
    }
    // northern walkway hangings
    for(var dx=-48,dj=0;dx<EAST_END-2;dx+=7,dj++){
      var base=roofBase(dx),tp=base+CROWN-.6;
      if(dx>ESC_BOT-2&&dx<CX1+1)continue;
      if(dj%3===0)reindeer(dx,tp-2.6,(dj%2?1.7:-1.7),PI/2);
      else if(dj%3===1)orb(dx,tp-1.6,0,.5);
      else spiral(dx,tp,0,2.2);
    }

    // ---------- wrecked atmosphere ----------
    bloodPool(CC,LO,18,.9);
    bloodPool(-38,UP,1.2,.8);
    bloodPool(-12,LO,7.5,.7);
    bloodTrail(CC-1,30,CC+1,38,LO);
    bloodTrail(-20,LO===0?-1:0,-14,-2,LO);
    litter(CC,LO,33,10,2.5);
    litter(-44,UP,-1,8,2);
    rubblePile(CX1-1.5,LO,62,10,1.2);
    shards(CC+2,LO,52,24,1.6);
    shards(-46,UP,2,20,1.5);

    var flickT=0,flickOn=1,flickBurst=3,c0=0;
    function updateFlicker(dt){
      flickBurst-=dt;flickT-=dt;
      if(flickT<=0){
        if(flickBurst<0){
          flickOn=Math.random()<.55?between(.08,.35):between(.7,1);
          flickT=between(.04,.16);
          if(flickBurst<-1.4){flickBurst=between(2.5,6);flickOn=1;flickT=flickBurst;}
        }else{flickOn=1;flickT=flickBurst;}
      }
      logoMat.color.setRGB(flickOn,flickOn,flickOn*1.05);
      var f=materials.flicker,v=(Math.sin(c0*23)+Math.sin(c0*7.1))>.9?.15:1.5;
      f.emissiveIntensity=v;f.color.setScalar(v>1?1:.25);
      c0+=dt;
    }

    var clydeExit=W.__glxClydebankDoorUfo?W.__glxClydebankDoorUfo.build({
      ctx:ctx,root:root,anchors:A,floor:floor,solid:solid,doors:doorObjects,
      geometries:geometries,materials:ownMaterials,textures:ownTextures
    }):null;

    flush();

    // Spatial index keeps collision and navigation cheap on phones.
    var CELL=4, grid=new Map();
    function cellKey(i,j){return (i+100)*1000+(j+100);}
    colliders.forEach(function(c){
      for(var i=Math.floor(c.minX/CELL);i<=Math.floor(c.maxX/CELL);i++)
      for(var j=Math.floor(c.minZ/CELL);j<=Math.floor(c.maxZ/CELL);j++){
        var key=cellKey(i,j);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(c);
      }
    });
    function floorY(f,x,z){
      if(!f.axis)return f.y;
      var a=f.axis==='x'?x:z;
      var t=Math.max(0,Math.min(1,(a-f.a0)/(f.a1-f.a0)));
      return f.y0+(f.y1-f.y0)*t;
    }
    function surfaces(x,z,out){
      out=out||[];out.length=0;
      for(var i=0;i<floors.length;i++){
        var f=floors[i];
        if(x<f.x0-.001||x>f.x1+.001||z<f.z0-.001||z>f.z1+.001)continue;
        var y=floorY(f,x,z);
        var duplicate=false;
        for(var j=0;j<out.length;j++)if(Math.abs(out[j]-y)<.03){duplicate=true;break;}
        if(!duplicate)out.push(y);
      }
      return out;
    }
    var tempSurfaces=[];
    function groundAt(x,z,y){
      var list=surfaces(x,z,tempSurfaces),best=-Infinity;
      for(var i=0;i<list.length;i++)if(list[i]<=y+.58&&list[i]>best)best=list[i];
      if(best===-Infinity){
        // Walk off an edge: find the highest surface below.
        for(var k=0;k<list.length;k++)if(list[k]<=y+.05&&list[k]>best)best=list[k];
      }
      return best===-Infinity?-5:best;
    }
    var stamp=0;
    function blocked(x,z,y,r){
      r=r==null?.32:r;
      if(x<-140||x>140||z<-140||z>140)return true;
      stamp++;
      for(var i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)
      for(var j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++){
        var list=grid.get(cellKey(i,j));if(!list)continue;
        for(var k=0;k<list.length;k++){
          var c=list[k];if(c.seen===stamp||c.disabled)continue;c.seen=stamp;
          if(x+r<c.minX||x-r>c.maxX||z+r<c.minZ||z-r>c.maxZ)continue;
          var lo=c.minY,hi=c.maxY;
          if(c.rail){
            var a=c.rail.a,b=c.rail.b,dx=b.x-a.x,dz=b.z-a.z;
            var t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
            lo=a.y+(b.y-a.y)*t;
            hi=lo+1.1;
            if(c.escalatorSide)lo-=.65;
          }
          if(c.floorSlab){
            if(y+1.55<=lo||y>=hi-.12)continue;
          }else if(y+1.55<=lo||y+.48>=hi)continue;
          if(c.type==='circle'){
            if(Math.hypot(x-c.x,z-c.z)<c.r+r)return true;
          }else{
            var nx=Math.max(c.minX,Math.min(x,c.maxX)),nz=Math.max(c.minZ,Math.min(z,c.maxZ));
            if((x-nx)*(x-nx)+(z-nz)*(z-nz)<r*r)return true;
          }
        }
      }
      return false;
    }
    function canStep(x,z,y,r,allowDrop){
      var ny=groundAt(x,z,y);
      if(!allowDrop&&y-ny>.75)return false;
      if(ny-y>.58)return false;
      return !blocked(x,z,Math.max(ny,Math.min(y,ny+.5)),r);
    }
    function moveEntity(pos,nx,nz,r,allowDrop){
      var y=pos.y;
      function ok(x,z){
        var h=groundAt(x,z,y);
        if(!allowDrop&&y-h>.8)return false;
        return !blocked(x,z,Math.max(y,h),r);
      }
      if(ok(nx,nz)){pos.x=nx;pos.z=nz;return true;}
      if(Math.abs(nx-pos.x)>.00001&&ok(nx,pos.z)){pos.x=nx;return true;}
      if(Math.abs(nz-pos.z)>.00001&&ok(pos.x,nz)){pos.z=nz;return true;}
      return false;
    }

    // Multi-level navigation graph. Each column can contain several walkable heights.
    var NS=1.5, nodes=[], navCols=new Map(), navBuilt=false, navVersion=0;
    function colKey(i,j){return (i+200)*1000+(j+200);}
    function buildNav(){
      if(navBuilt)return;
      navBuilt=true;
      for(var i=Math.ceil(-140/NS);i<=Math.floor(140/NS);i++)
      for(var j=Math.ceil(-140/NS);j<=Math.floor(140/NS);j++){
        var x=i*NS,z=j*NS,list=surfaces(x,z,[]),ids=[];
        list.forEach(function(y){
          var id=nodes.length;
          nodes.push({id:id,i:i,j:j,x:x,y:y,z:z,links:null,g:0,f:0,parent:-1,visit:0,closed:0,door:null});
          ids.push(id);
        });
        if(ids.length)navCols.set(colKey(i,j),ids);
      }
    }
    var dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    function doorAt(x,z,y){
      for(var k=0;k<A.doors.length;k++){
        var d=A.doors[k];
        if(doorObjects[d.id].open||Math.abs(y-d.y)>2)continue;
        var along=d.along==='x'?Math.abs(x-d.x):Math.abs(z-d.z);
        var across=d.along==='x'?Math.abs(z-d.z):Math.abs(x-d.x);
        if(along<=d.width/2+.35&&across<=.9)return d.id;
      }
      return null;
    }
    function links(n){
      if(n.ver===navVersion&&n.links)return n.links;
      var out=[];
      if(!blocked(n.x,n.z,n.y,.26)){
        for(var k=0;k<dirs.length;k++){
          var ids=navCols.get(colKey(n.i+dirs[k][0],n.j+dirs[k][1]));if(!ids)continue;
          for(var q=0;q<ids.length;q++){
            var m=nodes[ids[q]];
            if(Math.abs(m.y-n.y)>1.25)continue;
            if(blocked(m.x,m.z,m.y,.26))continue;
            var mx=(m.x+n.x)/2,mz=(m.z+n.z)/2,my=(m.y+n.y)/2;
            var mid=groundAt(mx,mz,Math.max(m.y,n.y)+.1);
            if(Math.abs(mid-my)>.8)continue;
            if(blocked(mx,mz,mid,.26))continue;
            out.push(m.id);
          }
        }
      }
      n.links=out;n.ver=navVersion;return out;
    }
    function nearest(x,y,z,maxRadius){
      buildNav();
      var ci=Math.round(x/NS),cj=Math.round(z/NS),best=-1,bd=Infinity;
      maxRadius=maxRadius||4;
      for(var r=0;r<=maxRadius;r++){
        for(var i=ci-r;i<=ci+r;i++)for(var j=cj-r;j<=cj+r;j++){
          if(r&&Math.abs(i-ci)!==r&&Math.abs(j-cj)!==r)continue;
          var ids=navCols.get(colKey(i,j));if(!ids)continue;
          for(var k=0;k<ids.length;k++){
            var n=nodes[ids[k]],dy=Math.abs(n.y-y);
            if(dy>1.4||blocked(n.x,n.z,n.y,.26))continue;
            var d=(n.x-x)*(n.x-x)+(n.z-z)*(n.z-z)+dy*dy*5;
            if(d<bd){bd=d;best=n.id;}
          }
        }
        if(best>=0&&r>=1)break;
      }
      return best;
    }
    var searchId=0;
    function findPath(from,to,limit){
      buildNav();
      var start=nearest(from.x,from.y,from.z,3),goal=nearest(to.x,to.y,to.z,3);
      if(start<0||goal<0)return [];
      if(start===goal)return [nodes[goal]];
      searchId++;
      var heap=[];
      function push(n){
        var i=heap.length;heap.push(n);
        while(i>0){var p=(i-1)>>1;if(heap[p].f<=n.f)break;heap[i]=heap[p];i=p;}heap[i]=n;
      }
      function pop(){
        var top=heap[0],last=heap.pop();
        if(heap.length){
          var i=0;
          while(true){var l=i*2+1,r=l+1;if(l>=heap.length)break;var c=r<heap.length&&heap[r].f<heap[l].f?r:l;
            if(heap[c].f>=last.f)break;heap[i]=heap[c];i=c;}
          heap[i]=last;
        }
        return top;
      }
      var st=nodes[start],en=nodes[goal],best=st;
      st.visit=searchId;st.g=0;st.parent=-1;st.f=Math.hypot(st.x-en.x,st.z-en.z)+Math.abs(st.y-en.y);
      push(st);
      var count=0,bestD=Infinity;limit=limit||7000;
      function score(n){return Math.abs(n.x-en.x)+Math.abs(n.z-en.z)+Math.abs(n.y-en.y)*2;}
      while(heap.length&&count++<limit){
        var n=pop();
        if(n.closed===searchId)continue;
        n.closed=searchId;
        var d=score(n);if(d<bestD){bestD=d;best=n;}
        if(n.id===goal){best=n;break;}
        var ls=links(n);
        for(var k=0;k<ls.length;k++){
          var m=nodes[ls[k]];if(m.closed===searchId)continue;
          var g=n.g+Math.hypot(m.x-n.x,m.z-n.z)+Math.abs(m.y-n.y)*.3;
          if(m.visit!==searchId||g<m.g){
            m.visit=searchId;m.g=g;m.parent=n.id;
            m.f=g+(Math.hypot(m.x-en.x,m.z-en.z)+Math.abs(m.y-en.y))*1.15;
            push(m);
          }
        }
      }
      var path=[],cur=best;
      while(cur&&cur.id!==start){path.push(cur);cur=cur.parent>=0?nodes[cur.parent]:null;}
      path.reverse();return path;
    }
    // A single shared navigation field guides every enemy toward the player.
    var flowDist=[],flowNext=[],flowTarget=-1,flowTime=-100,flowVersion=-1;
    function updateFlow(target,now,force){
      buildNav();
      var id=nearest(target.x,target.y,target.z,3);
      if(id<0)return;
      if(!force&&flowTarget>=0&&flowVersion===navVersion&&now-flowTime<1.2)return;
      if(!force&&id===flowTarget&&flowVersion===navVersion&&now-flowTime<3)return;
      flowTarget=id;flowTime=now;flowVersion=navVersion;
      if(flowDist.length!==nodes.length){flowDist=new Float32Array(nodes.length);flowNext=new Int32Array(nodes.length);}
      flowDist.fill(-1);flowNext.fill(-1);
      var queue=new Int32Array(nodes.length),head=0,tail=0;
      queue[tail++]=id;flowDist[id]=0;
      while(head<tail){
        var n=nodes[queue[head++]],ls=links(n);
        for(var k=0;k<ls.length;k++){
          var q=ls[k];if(flowDist[q]>=0)continue;
          flowDist[q]=flowDist[n.id]+1;flowNext[q]=n.id;queue[tail++]=q;
        }
      }
    }
    function nextStep(pos){
      if(flowTarget<0)return null;
      var id=nearest(pos.x,pos.y,pos.z,2);
      if(id<0||flowDist[id]<0)return null;
      var cur=nodes[id];
      // Skip ahead only along a clear walkable segment.
      var chosen=flowNext[id]>=0?nodes[flowNext[id]]:cur;
      var ahead=chosen;
      for(var k=0;k<3;k++){
        var ni=flowNext[ahead.id];if(ni<0)break;
        ahead=nodes[ni];
        if(clearLine(pos,ahead,.28))chosen=ahead;else break;
      }
      if(id!==flowTarget&&!clearLine(pos,chosen,.26))return nodes[id];
      return chosen;
    }

    function clearLine(a,b,r){
      var d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.45),y=a.y;
      for(var i=1;i<=n;i++){
        var x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
        var h=groundAt(x,z,y);
        if(Math.abs(h-y)>.8||blocked(x,z,h,r||.28))return false;
        y=h;
      }
      return Math.abs(y-b.y)<.9;
    }

    function zoneAt(x,y,z){return clydeExit&&x<ARCH_X-.4?'westforecourt':'start';}

    // Fast analytical bullet tests against the same collision volumes.
    function rayDistance(origin,dir,max){
      var best=max;
      function test(c){
        if(c.disabled||c.rail)return;
        var t0=0,t1=best;
        var mins=[c.minX,c.minY,c.minZ],maxs=[c.maxX,c.maxY,c.maxZ];
        var os=[origin.x,origin.y,origin.z],ds=[dir.x,dir.y,dir.z];
        for(var k=0;k<3;k++){
          if(Math.abs(ds[k])<1e-8){if(os[k]<mins[k]||os[k]>maxs[k])return;}
          else{
            var a=(mins[k]-os[k])/ds[k],b=(maxs[k]-os[k])/ds[k];
            if(a>b){var q=a;a=b;b=q;}
            if(a>t0)t0=a;if(b<t1)t1=b;if(t0>t1)return;
          }
        }
        if(t0<best)best=t0;
      }
      var seen=new Set();
      // March through spatial cells along the ray.
      var steps=Math.ceil(max/2);
      for(var s=0;s<=steps;s++){
        var t=Math.min(max,s*2);
        if(t>best+2)break;
        var x=origin.x+dir.x*t,z=origin.z+dir.z*t;
        var ci=Math.floor(x/CELL),cj=Math.floor(z/CELL);
        for(var ox=-1;ox<=1;ox++)for(var oz=-1;oz<=1;oz++){
          var key=cellKey(ci+ox,cj+oz);if(seen.has(key))continue;seen.add(key);
          var list=grid.get(key);if(list)for(var k=0;k<list.length;k++){
            var c=list[k];if(c.rayStamp===stamp+1&&c.rayOwner===rayId)continue;
            c.rayStamp=stamp+1;c.rayOwner=rayId;test(c);
          }
        }
      }
      rayId++;
      // Flat lower ground, main floor and lava.
      if(dir.y<-.0001){
        for(var fi=0;fi<floors.length;fi++){
          var f=floors[fi];if(f.axis)continue;
          var ft=(f.y-origin.y)/dir.y;
          if(ft<0||ft>=best)continue;
          var fx=origin.x+dir.x*ft,fz=origin.z+dir.z*ft;
          if(fx>=f.x0&&fx<=f.x1&&fz>=f.z0&&fz<=f.z1){
            best=ft;
          }
        }
      }
      return best;
    }
    var rayId=1;

    var map={
      object:root,anchors:A,spawn:{position:A.spawn.slice(),yaw:A.spawnYaw||0},
      colliders:colliders,floors:floors,doors:doorObjects,clydeExit:clydeExit,
      heightAt:function(x,z){return groundAt(x,z,ctx.player.position.y);},
      groundAt:groundAt,surfaces:surfaces,blocked:blocked,moveEntity:moveEntity,
      canMove:function(x,z,p){return !blocked(x,z,p.position.y,.32);},
      updateFlow:updateFlow,nextStep:nextStep,findPath:findPath,clearLine:clearLine,nearest:nearest,zoneAt:zoneAt,
      rayDistance:rayDistance,
      reindex:function(c){
        grid.forEach(function(list,key){var i=list.indexOf(c);if(i>=0)list.splice(i,1);});
        for(var i=Math.floor(c.minX/CELL);i<=Math.floor(c.maxX/CELL);i++)
        for(var j=Math.floor(c.minZ/CELL);j<=Math.floor(c.maxZ/CELL);j++){
          var key=cellKey(i,j);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(c);
        }
        navVersion++;
      },
      addCollider:function(c){colliders.push(c);map.reindex(c);return c;},
      openDoor:function(id){
        var d=doorObjects[id];if(!d||d.open)return;
        d.open=true;d.collider.disabled=true;navVersion++;
        // A purchased area opens every gate leading into that same area.
        A.doors.forEach(function(other){if(other.zone===d.data.zone&&other.id!==id)map.openDoor(other.id);});
      },
      closeDoor:function(id){
        var d=doorObjects[id];if(!d||!d.open||id!=='clydebank_west_entrance')return false;
        var p=ctx.player.position,c=d.collider;
        if(p.x>c.minX-.4&&p.x<c.maxX+.4&&p.z>c.minZ-.4&&p.z<c.maxZ+.4&&Math.abs(p.y-d.data.y)<2)return false;
        d.open=false;d.collider.disabled=false;navVersion++;return true;
      },
      update:function(dt,elapsed){
        lavaMat.uniforms.time.value=elapsed||0;
        updateFlicker(dt);
        if(clydeExit)clydeExit.update(dt);
        Object.keys(doorObjects).forEach(function(id){
          var d=doorObjects[id];
          if(clydeExit&&id===clydeExit.id){
            var target=d.open?1:0;
            if(d.amount!==target){
              d.amount=d.open?Math.min(1,d.amount+dt*1.5):Math.max(0,d.amount-dt*1.5);
              d.group.position.y=d.amount*d.amount*(3-2*d.amount)*3.3;
              d.group.visible=d.amount<1;
            }
          }else if(d.open&&d.amount<1){
            d.amount=Math.min(1,d.amount+dt*1.8);
            d.group.position.y=d.amount*3.5;
            if(d.amount>=1)d.group.visible=false;
          }
        });
      },
      dispose:function(){
        if(root.parent)root.parent.remove(root);
        geometries.forEach(function(g){g.dispose();});
        ownMaterials.forEach(function(m){m.dispose();});
        ownTextures.forEach(function(t){t.dispose();});
        geometries=[];
      }
    };
    map.movePlayer=function(c,nx,nz,dt){
      var p=c.player.position;
      // Substeps prevent tunnelling through thin rails on slower frames.
      var dx=nx-p.x,dz=nz-p.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));
      for(var i=0;i<n;i++)moveEntity(p,p.x+dx/n,p.z+dz/n,.32,true);
    };
    return map;
  }

  var earth={init:function(ctx){
    ctx.layout=A;
    ctx.shared.manualVisualProps=true;
  }};
  var skulpter={
    init:function(ctx){
      ctx.map=createWorld(ctx);ctx.scene.add(ctx.map.object);
      ctx.player.position.set(A.spawn[0],A.spawn[1],A.spawn[2]);
    },
    update:function(ctx,dt,t){if(ctx.map)ctx.map.update(dt,t);},
    dispose:function(ctx){if(ctx.map){ctx.map.dispose();ctx.map=null;}}
  };
  function reg(name,m){
    if(W.__glxZombies&&W.__glxZombies.register)W.__glxZombies.register(name,m);
    else(W.__glxZombiesQueue=W.__glxZombiesQueue||[]).push([name,m]);
  }
  reg('earth',earth);reg('skulpter',skulpter);
})(window);
