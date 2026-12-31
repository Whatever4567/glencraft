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
    plain('shopglass',0x49636a,.25,.18);
    plain('water',0x162d38,.35,.18);
    ['glass','shopglass'].forEach(function(k){var m=materials[k];m.transparent=true;m.opacity=k==='glass'?.25:.38;m.depthWrite=false;m.side=T.DoubleSide;});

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

    // ---------- Ground, lower car park and the elevated mall podium ----------
    var carpark=[[-76,76,-76,-50],[-76,76,22,76],[-76,-42,-50,22],[42,76,-50,22]];
    carpark.forEach(function(r){
      flat(M.asphalt,r[0],r[1],r[2],r[3],-5,{tile:5});
      floor(r[0],r[1],r[2],r[3],-5);
    });
    // Wider surroundings keep the horizon continuous.
    flat(M.asphalt,-180,180,-180,-76,-5.04,{tile:6});
    flat(M.asphalt,-180,180,76,180,-5.04,{tile:6});
    flat(M.asphalt,-180,-76,-76,76,-5.04,{tile:6});
    flat(M.asphalt,76,180,-76,76,-5.04,{tile:6});

    // ---------- Podium shell around the sunken lower mall ----------
    var RT=A.route, HALL=RT.hall, MALL=RT.mall, LO=MALL.y;
    var HX=HALL.x, MX=MALL.x, DEPTH=5;
    var shellX=MX+DEPTH+.4;
    // Brick podium faces, hollow where the lower mall sits.
    block(M.brick,-42,-shellX,-5,-.08,-50,22,{collide:false});
    block(M.brick,shellX,42,-5,-.08,-50,22,{collide:false});
    block(M.brick,-shellX,shellX,-5,-.08,HALL.z0,22,{collide:false});
    block(M.brick,-shellX,shellX,-5,-.08,-50,MALL.z0-.3,{collide:false});
    solid(-42,-50,-shellX,22,-5,0);solid(shellX,-50,42,22,-5,0);
    solid(-shellX,HALL.z0,shellX,22,-5,-.1);
    solid(-shellX,-50,shellX,MALL.z0-.3,-5,0);
    materials[M.concrete].side=T.DoubleSide;

    function lightStrip(x0,x1,z0,z1,y){flat('lighttile',x0,x1,z0,z1,y+.012,{tile:2.8});}
    function mallFloor(x0,x1,z0,z1,y){
      flat('darktile',x0,x1,z0,z1,y,{tile:2.8});
      floor(x0,x1,z0,z1,y);
      lightStrip(x0,x0+1.1,z0,z1,y);lightStrip(x1-1.1,x1,z0,z1,y);
      lightStrip(-1.1,1.1,z0,z1,y);
      for(var z=z1-4;z>z0+1;z-=8)lightStrip(x0,x1,z,z+1.1,y);
    }
    mallFloor(-HX,HX,HALL.z0,HALL.z1,0);
    mallFloor(-MX,MX,MALL.z0,MALL.z1,LO);

    // Forked molten fissures lying flush with the outdoor ground.
    function fissure(x,z,y,angle,len,width,branch){
      var pts=[[x,z]],n=Math.max(3,Math.ceil(len/1.1));
      for(var i=1;i<=n;i++){
        var a=angle+between(-.48,.48);
        var prev=pts[i-1];
        pts.push([prev[0]+Math.cos(a)*len/n,prev[1]+Math.sin(a)*len/n]);
      }
      function ribbon(mat,scale,lift){
        var pos=[];
        for(var j=0;j<pts.length;j++){
          var p=pts[j],q=pts[Math.min(pts.length-1,j+1)],o=pts[Math.max(0,j-1)];
          var dx=q[0]-o[0],dz=q[1]-o[1],d=Math.hypot(dx,dz)||1;
          var taper=Math.sin(PI*(j+.35)/(pts.length-.3));
          var w=width*scale*(.25+.75*Math.max(0,taper));
          pos.push([p[0]-dz/d*w,y+lift,p[1]+dz/d*w],[p[0]+dz/d*w,y+lift,p[1]-dx/d*w]);
        }
        var arr=[];
        for(var k=0;k<pts.length-1;k++){
          var a=pos[k*2],b=pos[k*2+1],c=pos[k*2+2],d=pos[k*2+3];
          arr.push(a,c,b,b,c,d);
        }
        var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([].concat.apply([],arr),3));
        g.setAttribute('uv',new T.Float32BufferAttribute(new Array(arr.length*2).fill(0),2));
        g.computeVertexNormals();add(mat,g,0,0,0,{color:mat==='tint'?0x171310:0xffffff});
      }
      ribbon('tint',1.8,.025);
      ribbon('lava',1,.034);
      if(branch){
        var m=pts[Math.floor(pts.length/2)];
        fissure(m[0],m[1],y,angle+(rnd()>.5?.9:-.9),len*.43,width*.55,false);
      }
    }
    [
      [5,31,0,2.2,6,.13],[-8,40,0,.3,5,.12],
      [-24,59,-5,.4,12,.3],[17,62,-5,2.8,13,.32],[-57,36,-5,1.6,12,.3],
      [56,25,-5,1.2,12,.3],[-55,-12,-5,1.5,10,.25],[56,-15,-5,1.7,10,.28],
      [-35,-64,-5,.1,12,.28],[40,-64,-5,-.2,10,.25],[0,69,-5,0,10,.25]
    ].forEach(function(f){fissure(f[0],f[1],f[2],f[3],f[4],f[5],true);});

    // ---------- Interior finishes ----------
    function grime(name,base,dark){
      var c=document.createElement('canvas');c.width=c.height=512;var g=c.getContext('2d');
      g.fillStyle=base;g.fillRect(0,0,512,512);
      for(var i=0;i<9000;i++){g.fillStyle=rnd()>.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';g.fillRect(rnd()*512,rnd()*512,between(1,4),between(1,4));}
      for(var k=0;k<26;k++){
        var x=rnd()*512,y=rnd()*512,r=between(20,90),gr=g.createRadialGradient(x,y,0,x,y,r);
        gr.addColorStop(0,dark);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);
      }
      g.fillStyle='rgba(60,58,55,.35)';g.fillRect(0,0,512,2);g.fillRect(0,0,2,512);
      var t=canvasTex(c),m=plain(name,0xffffff,0,.85);m.map=t;m.bumpMap=t;m.bumpScale=.01;m.side=T.DoubleSide;
    }
    grime('plaster','#d6d2c8','rgba(70,62,52,.28)');
    grime('ceil','#c9c8c2','rgba(50,46,40,.3)');
    plain('blood',0x5c0b0b,0,.28,0x1a0000,.6);
    plain('tinsel',0xd4b04a,.45,.35,0x3a2a08,.6);
    plain('tinselRed',0xb3202a,.4,.35,0x2a0505,.6);
    plain('pine',0x1f4a2c,0,.9);
    plain('fairy',0xffd27a,0,.4,0xffb84a,2.2);
    plain('fairyRed',0xff4a3a,0,.4,0xff2a1a,2);
    plain('flicker',0xe0f5ff,0,.4,0xc6e5ff,1.5);
    plain('shard',0xa9c9cc,.2,.15,0x1a2a2c,.6);
    materials.shard.side=T.DoubleSide;
    plain('void',0x050505,0,1);
    materials.void=new T.MeshBasicMaterial({color:0x040404,side:T.DoubleSide,vertexColors:true});ownMaterials.push(materials.void);

    // A wall running along Z with optional smashed holes.
    function sideWall(x,z0,z1,y,h,holes){
      var s=Math.sign(x),xa=s<0?x-.3:x,xb=s<0?x:x+.3,cur=z0;
      (holes||[]).slice().sort(function(a,b){return a.z-b.z;}).forEach(function(w){
        var a=w.z-w.width/2,b=w.z+w.width/2;
        block('plaster',xa,xb,y,y+h,cur,a);
        block('plaster',xa,xb,y+2.7,y+h,a,b);
        cur=b;
      });
      block('plaster',xa,xb,y,y+h,cur,z1);
      // Skirting and blue trim.
      var c2=z0;
      (holes||[]).slice().sort(function(a,b){return a.z-b.z;}).concat([{z:z1+1.2,width:2.4}]).forEach(function(w){
        var e=Math.min(z1,w.z-w.width/2);
        if(e>c2+.05){
          slab('dark',x-s*.02,y+.1,(c2+e)/2,.05,.2,e-c2);
          slab('blue',x-s*.02,y+1.05,(c2+e)/2,.04,.1,e-c2);
        }
        c2=w.z+w.width/2;
      });
    }
    function ceiling(x0,x1,z0,z1,y){
      slab('ceil',(x0+x1)/2,y+.1,(z0+z1)/2,x1-x0,.2,z1-z0,{tile:2.4});
      solid(x0,z0,x1,z1,y,y+.3,{floorSlab:true});
      for(var z=z1-1.5;z>z0;z-=3)slab('silver',(x0+x1)/2,y-.01,z,x1-x0,.02,.04);
    }
    function lampPanel(x,y,z,kind){
      slab('silver',x,y-.02,z,1.5,.04,.5);
      if(kind==='broken'){
        slab('dark',x,y-.05,z,1.35,.03,.38);
        slab('dark',x+.3,y-.45,z,.06,.8,.06,{rz:.3});
        slab('white',x+.5,y-.9,z+.1,1.2,.04,.35,{rz:.7});
        return;
      }
      slab(kind==='flicker'?'flicker':'cool',x,y-.05,z,1.35,.03,.38);
    }

    // Entrance hallway.
    var hallHoles=A.windows.filter(function(w){return w.y===0;});
    var mallHoles=A.windows.filter(function(w){return w.y===LO;});
    [-1,1].forEach(function(s){
      sideWall(s*HX,HALL.z0,HALL.z1,0,HALL.h,hallHoles.filter(function(w){return Math.sign(w.x)===s;}));
      for(var z=HALL.z1-2;z>HALL.z0;z-=4){
        if(Math.abs(z-13.5)<2)continue;
        slab('white',s*(HX-.08),HALL.h/2,z,.16,HALL.h,.4);
      }
    });
    ceiling(-HX,HX,HALL.z0,HALL.z1,HALL.h);
    for(var hz=20,hi=0;hz>HALL.z0;hz-=3.5,hi++)lampPanel(0,HALL.h,hz,hi===1?'flicker':hi===2?'broken':'on');

    // Escalator well.
    var E=A.escalators[0];
    var wellX=3.2;
    [-1,1].forEach(function(s){
      var x=s*wellX;
      // Walls beside the escalators from the lower floor up to the hallway ceiling.
      var xa=s<0?x-.3:x,xb=s<0?x:x+.3;
      block('plaster',xa,xb,LO,HALL.h,E.z0,E.z1);
      // Close the hallway ends beside the escalator landing.
      var ca=s<0?-HX:x,cb=s<0?x:HX;
      block('plaster',ca,cb,0,HALL.h,E.z1-.3,E.z1);
      // Lower mall wall beside the escalator foot.
      var la=s<0?-MX:x,lb=s<0?x:MX;
      block('plaster',la,lb,LO,LO+MALL.h,E.z0,E.z0+.3);
    });
    ceiling(-wellX,wellX,E.z0,E.z1,HALL.h);
    block('plaster',-wellX,wellX,LO+MALL.h,HALL.h,E.z0-.3,E.z0);
    lampPanel(0,HALL.h,1,'flicker');
    slab('blue',0,LO+MALL.h+.45,E.z0-.32,wellX*2,.7,.05);
    sign('SYLVANIA WAY',0,LO+MALL.h+.45,E.z0-.36,5.2,.65,PI);

    E.x.forEach(function(x){
      var width=1.65,half=width/2,len=Math.abs(E.z1-E.z0),steps=30,dir=Math.sign(E.z1-E.z0);
      floors.push({x0:x-half,x1:x+half,z0:Math.min(E.z0,E.z1),z1:Math.max(E.z0,E.z1),axis:'z',a0:E.z0,a1:E.z1,y0:E.y0,y1:E.y1,escalator:true});
      for(var i=0;i<steps;i++){
        var t=(i+.5)/steps,z=E.z0+(E.z1-E.z0)*t,y=E.y0+(E.y1-E.y0)*(i+1)/steps;
        slab('dark',x,y-.09,z,width,.18,len/steps+.025);
        slab('silver',x,y-.012,z-dir*len/steps*.43,width-.18,.025,.035);
        for(var groove=-3;groove<=3;groove++)slab('iron',x+groove*.18,y+.004,z,.025,.012,len/steps*.8);
        [-1,1].forEach(function(s){slab('tint',x+s*(half-.07),y+.008,z,.09,.018,len/steps,{color:0xd5b64c});});
      }
      [-1,1].forEach(function(s){
        var xx=x+s*(half+.13),y0=E.y0,y1=E.y1;
        quad('silver',[[xx,y0-.12,E.z0],[xx,y1-.35,E.z1],[xx,y1+.12,E.z1],[xx,y0+.12,E.z0]]);
        beam('silver',[xx,y0+.15,E.z0],[xx,y1+.08,E.z1],.17,{seg:8});
        beam('silver',[xx,y0-.48,E.z0],[xx,y1-.65,E.z1],.23,{seg:8});
        quad('glass',[[xx,y0+.15,E.z0],[xx,y1+.15,E.z1],[xx,y1+1.02,E.z1],[xx,y0+1.02,E.z0]]);
        tube('rubber',[[xx,y0+.65,E.z0-dir*1.0],[xx,y0+1.0,E.z0-dir*.65],[xx,y0+1.08,E.z0],[xx,y1+1.08,E.z1],[xx,y1+1.05,E.z1+dir*.55],[xx,y1+.65,E.z1+dir*.85]],.065);
        var ng=new T.CylinderGeometry(.48,.48,.25,20);ng.rotateZ(PI/2);add('silver',ng,xx,y0+.48,E.z0-dir*.45);
        var c=solid(xx-.09,Math.min(E.z0,E.z1),xx+.09,Math.max(E.z0,E.z1),y0,y1+1.1);
        c.rail={a:new T.Vector3(xx,y0,E.z0),b:new T.Vector3(xx,y1,E.z1)};
        c.escalatorSide=true;
      });
      slab('silver',x,E.y0+.018,E.z0-dir*.8,width+.25,.035,1.55);
      slab('silver',x,E.y1+.018,E.z1+dir*.8,width+.25,.035,1.55);
    });
    // Fill the gaps between and beside the escalators so nobody drops into the well.
    [[-wellX,-2.45],[-.55,.55],[2.45,wellX]].forEach(function(g){
      var cx=(g[0]+g[1])/2,w=g[1]-g[0];
      quad('silver',[[g[0],E.y0,E.z0],[g[1],E.y0,E.z0],[g[1],E.y1,E.z1],[g[0],E.y1,E.z1]]);
      slab('silver',cx,E.y1-.05,E.z1-.2,w,.1,.4);
      solid(g[0],E.z0,g[1],E.z1,LO,1.2);
    });
    materials.silver.side=T.DoubleSide;

    // Lower mall shell.
    ceiling(-MX,MX,MALL.z0,MALL.z1,LO+MALL.h);
    block('plaster',-MX,MX,LO,LO+MALL.h,MALL.z0-.3,MALL.z0);
    slab('dark',0,LO+.1,MALL.z0+.02,MX*2,.2,.05);
    [-1,1].forEach(function(s){
      var hw=mallHoles.filter(function(w){return Math.sign(w.x)===s;});
      sideWall(s*MX,-31,-26,LO,MALL.h,hw);
      sideWall(s*MX,MALL.z0,-45,LO,MALL.h,[]);
      sideWall(s*MX,-5,MALL.z1,LO,MALL.h,[]);
    });
    for(var lz=-7,li=0;lz>MALL.z0+1;lz-=4.5,li++){
      [-1,1].forEach(function(s){
        var k=(li+(s>0?2:0))%5;
        lampPanel(s*4,LO+MALL.h,lz,k===1?'broken':k===3?'flicker':'on');
      });
    }

    function mannequin(x,y,z,col){
      cyl('iron',x,y+.04,z,.25,.28,.08,{seg:12});
      beam('silver',[x,y,z],[x,y+.8,z],.035,{seg:6});
      ball('tint',x,y+1.25,z,.23,.38,.13,{color:col,seg:12});
      ball('white',x,y+1.76,z,.12,.16,.12,{seg:12});
      beam('tint',[x-.21,y+1.48,z],[x-.32,y+.9,z+.02],.065,{color:col,seg:8});
      beam('tint',[x+.21,y+1.48,z],[x+.34,y+.98,z-.03],.065,{color:col,seg:8});
    }
    function clothingRack(x,z){
      [-1,1].forEach(function(s){
        beam('silver',[x+s*.85,0,z],[x+s*.85,1.65,z],.035,{seg:6});
        beam('silver',[x+s*.85,.04,z-.4],[x+s*.85,.04,z+.4],.035,{seg:6});
      });
      beam('silver',[x-.9,1.65,z],[x+.9,1.65,z],.035,{seg:6});
      var cols=[0x8d3434,0x263c61,0xb7aa91,0x3d5148,0x6c536f,0x222326,0xc08a42];
      for(var i=0;i<8;i++){
        var xx=x-.7+i*.2;
        slab('tint',xx,1.19,z,.09,between(.65,.95),.48,{color:cols[Math.floor(rnd()*cols.length)],rz:between(-.08,.08)});
        beam('silver',[xx,1.65,z],[xx,1.51,z],.012,{seg:4});
      }
      solid(x-.9,z-.3,x+.9,z+.3,0,1.6);
    }
    function shelf(x,z,w,ry,kind){
      frame(x,0,z,ry||0,function(){
        slab('dark',0,1.05,-.28,w,2.1,.08);
        [-1,1].forEach(function(s){slab('silver',s*w/2,1.05,0,.06,2.1,.62);});
        for(var k=0;k<4;k++){
          var yy=.15+k*.57;
          slab('white',0,yy,0,w,.055,.62);
          var count=Math.floor(w/.34);
          for(var j=0;j<count;j++){
            if(rnd()<.24)continue;
            var col=[0x9e4c3c,0x315d78,0xc2b49a,0x52745c,0x8b6d91,0xc49c43,0xddd8cc][Math.floor(rnd()*7)];
            var hh=between(.18,.4);
            slab('tint',-w/2+.2+j*.34,yy+.03+hh/2,between(-.08,.08),between(.15,.27),hh,between(.2,.4),{color:col});
          }
        }
        if(kind!=='wall')solid(-w/2,0-.3,w/2,.3,0,2.1);
      });
    }
    function counter(x,z,w){
      slab('white',x,.52,z,w,1.04,.85,{bevel:.04});
      slab('dark',x,1.08,z,w+.12,.09,.98);
      slab('blue',x,.48,z+.44,w-.12,.12,.025);
      slab('dark',x+.3,1.29,z,.43,.32,.35);
      slab('cool',x+.3,1.32,z+.185,.32,.19,.015);
      solid(x-w/2,z-.45,x+w/2,z+.45,0,1.12);
    }
    function debris(x,y,z,count,spread){
      for(var i=0;i<count;i++){
        var xx=x+between(-spread,spread),zz=z+between(-spread,spread);
        var s=between(.08,.38);
        tri('glass',[xx,y+.025,zz],[xx+s,y+.03,zz+s*.3],[xx+s*.2,y+.045,zz+s]);
      }
      for(var j=0;j<Math.ceil(count/4);j++){
        slab('tint',x+between(-spread,spread),y+.012,z+between(-spread,spread),between(.18,.4),.012,between(.2,.35),{color:rnd()>.5?0xb8b2a3:0x77716a,ry:rnd()*PI});
      }
    }

    // ---------- Locked shopfronts along the lower mall ----------
    function shards(x,y,z,count,spread){
      for(var i=0;i<count;i++){
        var xx=x+between(-spread,spread),zz=z+between(-spread,spread),s=between(.05,.25),a=rnd()*PI*2;
        tri('shard',[xx,y+.03,zz],[xx+Math.cos(a)*s,y+.035,zz+Math.sin(a)*s],[xx+Math.cos(a+1.3)*s*.8,y+.05,zz+Math.sin(a+1.3)*s*.8]);
      }
    }
    function bloodPool(x,y,z,r){
      var sh=new T.Shape(),n=14;
      for(var i=0;i<=n;i++){
        var a=i/n*PI*2,rr=r*(.7+.35*Math.sin(a*3+x)+.15*rnd());
        var px=Math.cos(a)*rr,py=Math.sin(a)*rr*.8;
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
        for(var k=0;k<5;k++)slab('blood',between(-w/2,w/2),-h/2-between(.1,.5),.01,.03,between(.3,.9),.01);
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

    A.units.forEach(function(u,index){
      var w=u.z1-u.z0,d=u.depth,sh=A.shops[u.shop];
      var ry=u.dir>0?PI/2:-PI/2;
      frame(u.front,u.y,u.z,ry,function(){
        var top=MALL.h;
        flat(index%2?'lighttile':'darktile',-w/2,w/2,-d,0,.008,{tile:2.8});
        var wc=[0xd8d1c3,0xc5b8a7,0x9d8b82,0xb8c0be,0xd0c6b7][index%5];
        [-1,1].forEach(function(s){block('tint',s<0?-w/2:w/2-.18,s<0?-w/2+.18:w/2,0,top,-d,0,{color:0xd5d2ca});});
        block('tint',-w/2,w/2,0,top,-d,-d+.2,{color:wc});
        slab('ceil',0,top-.05,-d/2,w,.1,d);
        slab(u.wrecked?'dark':'cool',0,top-.12,-d/2,1.6,.04,.4);
        // Fascia.
        slab('dark',0,3.95,-.02,w,1.1,.3);
        sign(u.shop,0,3.95,.145,w-.6,.82,0);
        slab('silver',0,3.38,.05,w,.12,.22);
        slab('tint',0,3.2,-d+.22,w-.4,.16,.03,{color:sh.bg});
        // Whole front is locked.
        solid(-w/2,-.15,w/2,.15,0,top);
        var a=-w/2+.18,b=w/2-.18;
        [-1,1].forEach(function(s){slab('silver',s*(w/2-.22),1.68,0,.1,3.36,.18);});
        slab('silver',0,1.68,0,.08,3.36,.14);
        slab('dark',0,.15,0,w-.36,.3,.18);
        if(u.wrecked){
          // Smashed glazing with jagged remains and a torn shutter.
          [[a,0],[0,b]].forEach(function(seg,k){
            var x0=seg[0]+.05,x1=seg[1]-.05;
            tri('shopglass',[x0,.3,0],[x1,.3,0],[x0,1.3,0]);
            tri('shopglass',[x0,3.3,0],[x0+1,3.3,0],[x0,2.2,0]);
            tri('shopglass',[x1,3.3,0],[x1,2.1,0],[x1-.9,3.3,0]);
            tri('shopglass',[x1,.3,0],[x1-.8,.3,0],[x1,1.0,0]);
            if(k===0)slab(M.metal,(x0+x1)/2,2.7,-.05,x1-x0,1.2,.06,{rz:.12,tile:2});
          });
          slab(M.wood,0,1.3,.14,w-.4,.22,.07,{rz:.12});
          slab(M.wood,0,2.2,.15,w-.4,.22,.07,{rz:-.1});
          shards(0,0,.9,40,1.4);
          rubblePile(1,0,.7,8,.8);
          bloodPool(-1,0,1.1,.7);
          bloodSmear(1.2,1.6,.2,0,1.2,.8);
        }else{
          // Locked roller shutter.
          slab(M.metal,0,1.8,-.03,w-.4,3.1,.08,{tile:2});
          for(var k=0;k<10;k++)slab('iron',0,.45+k*.3,.02,w-.4,.03,.03);
          slab('silver',0,.35,.04,w-.4,.08,.12);
          slab('dark',0,.6,.08,.3,.2,.06);
          sign('CLOSED',0,1.9,.08,1.6,.2,0);
          if(index%3===0)bloodSmear(-1.5,1.2,.08,0,1,.7);
        }
        // Background displays behind the glass.
        if(u.wrecked){
          shelf(-w*.24,-d+.8,w*.38,0,'wall');
          shelf(w*.24,-d+.8,w*.38,0,'wall');
          if(sh.k==='clothes'||sh.k==='big'){clothingRack(-w*.2,-d*.5);mannequin(w*.25,-1.2,0x8f3f43);}
          else counter(w*.15,-d*.45,w*.4);
          slab('white',-w*.2,.2,-1.4,1.6,.1,.8,{rz:.25,ry:.4});
        }
      });
    });

    // ---------- Smashed wall holes ----------
    A.windows.forEach(function(w){
      var s=w.nx,ry=s<0?PI/2:-PI/2;
      frame(w.x,w.y,w.z,ry,function(){
        var hw=w.width/2;
        // Dark breach tunnel behind the wall.
        var dep=5.2;
        slab('void',0,1.6,-dep,w.width+.8,3.2,.1);
        [-1,1].forEach(function(k){slab('void',k*(hw+.35),1.6,-dep/2-.3,.1,3.2,dep);});
        slab('void',0,3.2,-dep/2-.3,w.width+.8,.1,dep);
        slab('void',0,-.05,-dep/2-.3,w.width+.8,.1,dep);
        // Jagged broken masonry around the opening.
        for(var i=0;i<16;i++){
          var t=i/15,side=i%2?1:-1,yy=.15+t*2.5;
          slab(M.concrete,side*(hw+between(-.05,.12)),yy,-.05,between(.25,.5),between(.2,.45),.45,{rz:between(-.6,.6),ry:between(-.3,.3),color:0x9a948a});
        }
        for(var j=0;j<7;j++)slab(M.concrete,-hw+j*w.width/6,2.72+between(-.12,.08),-.05,between(.3,.55),between(.2,.35),.45,{rz:between(-.5,.5),color:0x8a847a});
        for(var c=0;c<6;c++){
          var cx=(c%2?1:-1)*(hw+.3),cy=between(.4,2.6);
          slab('dark',cx,cy,.02,between(.4,.9),.025,.02,{rz:between(-1,1)});
        }
        rubblePile(0,0,.7,14,1.1);
        bloodPool(.3,0,1.0,.55);
      });
    });


    // ---------- Tattered Christmas decorations ----------
    function tinsel(a,b,sag,mat,torn){
      var n=Math.max(6,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/ .22));
      var cut=torn?between(.35,.7):-1;
      for(var i=0;i<n;i++){
        var t=(i+.5)/n;
        if(torn&&t>cut&&t<cut+.12)continue;
        var x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t,y=a[1]+(b[1]-a[1])*t-Math.sin(PI*t)*sag;
        if(torn&&t>=cut+.12)y-=(1-(t-cut)/ (1-cut))*.5;
        slab(mat,x,y,z,.09,.09,.09,{rx:rnd()*3,ry:rnd()*3,rz:rnd()*3});
        slab(mat,x+between(-.04,.04),y-.04,z+between(-.04,.04),.14,.03,.05,{rx:rnd()*3,ry:rnd()*3});
        if(i%5===0)ball(rnd()<.2?'dark':(i%10?'fairy':'fairyRed'),x,y-.1,z,.045,.06,.045,{seg:6,seg2:4});
      }
    }
    function bauble(x,y,z,col,r){
      r=r||.16;
      beam('silver',[x,y+r,z],[x,y+r+.5,z],.008,{seg:4});
      ball('tint',x,y,z,r,r,r,{color:col,seg:10,seg2:8});
      cyl('tinsel',x,y+r,z,.04,.04,.05,{seg:6});
    }
    function star(x,y,z,r){
      var sh=new T.Shape();
      for(var i=0;i<10;i++){var a=PI/2+i*PI/5,rr=i%2?r*.42:r;var px=Math.cos(a)*rr,py=Math.sin(a)*rr;if(!i)sh.moveTo(px,py);else sh.lineTo(px,py);}
      var g=new T.ExtrudeGeometry(sh,{depth:.06,bevelEnabled:false});
      add('fairy',g,x,y,z,{rz:between(-.4,.4)});
    }
    function wreath(x,y,z,ry){
      frame(x,y,z,ry,function(){
        var g=new T.TorusGeometry(.4,.1,6,16,PI*1.75);
        add('pine',g,0,0,.08,{rz:.4});
        for(var i=0;i<7;i++){var a=.5+i*.75;ball('tint',Math.cos(a)*.4,Math.sin(a)*.4,.18,.05,.05,.05,{color:i%2?0xc0202a:0xd4b04a,seg:6,seg2:4});}
        slab('tinselRed',0,-.38,.2,.3,.12,.06,{rz:.2});
      });
    }
    function xmasTree(x,y,z,h){
      cyl('tint',x,y+.3,z,.7,.6,.6,{color:0x7a1c22,seg:16});
      cyl('tinsel',x,y+.6,z,.72,.72,.06,{seg:16});
      var tiers=5;
      for(var i=0;i<tiers;i++){
        var t=i/tiers,r=1.35*(1-t*.75),yy=y+.9+t*(h-1.3);
        cyl('pine',x,yy+.35,z,.05,r,.9,{seg:12,rz:(i%2?.06:-.05)});
        for(var k=0;k<10;k++){
          var a=k/10*PI*2+i;
          if(rnd()<.25)continue;
          var rr=r*.8;
          if(k%2)ball('tint',x+Math.cos(a)*rr,yy+.05,z+Math.sin(a)*rr,.09,.09,.09,{color:[0xc0202a,0xd4b04a,0x2a4fa0,0xc8ccd0][k%4],seg:8,seg2:6});
          else ball(rnd()<.3?'dark':'fairy',x+Math.cos(a)*rr,yy+.15,z+Math.sin(a)*rr,.04,.04,.04,{seg:6,seg2:4});
        }
        var ring=new T.TorusGeometry(r*.7,.035,4,18,PI*1.5);ring.rotateX(PI/2);
        add('tinsel',ring,x,yy+.25,z,{ry:i,rz:.15});
      }
      star(x,y+h+.15,z,.28);
      for(var p=0;p<4;p++){
        var pa=p*1.6+.3;
        slab('tint',x+Math.cos(pa)*1.1,y+.15,z+Math.sin(pa)*1.1,.4,.3,.35,{ry:pa,rz:p%2?.3:0,color:[0xb3202a,0x2a6a3a,0xd4b04a,0x2a4fa0][p]});
      }
      roundSolid(x,z,.9,y,y+h);
    }
    // Hallway garlands.
    for(var gz=20.5;gz>HALL.z0+1;gz-=3.2){
      tinsel([-HX+.1,4.3,gz],[HX-.1,4.3,gz],.7,Math.round(gz)%2?'tinsel':'tinselRed',rnd()<.5);
      bauble(between(-3,3),3.3,gz,[0xc0202a,0xd4b04a,0x2a4fa0][Math.floor(rnd()*3)]);
    }
    [-1,1].forEach(function(s){
      tinsel([s*(HX-.15),4.2,21.5],[s*(HX-.15),4.2,15.5],.4,'tinsel',true);
      tinsel([s*(HX-.15),4.2,11.5],[s*(HX-.15),4.2,6.5],.4,'tinselRed',false);
      wreath(s*(HX-.02),2.9,18.5,s<0?PI/2:-PI/2);
    });
    // Lower mall garlands and hanging stars.
    for(var mz=-7,mi=0;mz>MALL.z0+2;mz-=5,mi++){
      tinsel([-MX+.2,LO+4.35,mz],[MX-.2,LO+4.35,mz],.8,mi%2?'tinselRed':'tinsel',mi%3===1);
      star(mi%2?-2.5:2.5,LO+3.4,mz-.4,.35);
      bauble(mi%2?3:-3,LO+3.3,mz+.3,[0xc0202a,0xd4b04a,0x2a4fa0,0xc8ccd0][mi%4],.22);
    }
    A.units.forEach(function(u,i){
      var x=u.front+u.dir*.2;
      tinsel([x,LO+3.3,u.z0+.3],[x,LO+3.3,u.z1-.3],.35,i%2?'tinsel':'tinselRed',u.wrecked);
    });
    xmasTree(0,LO,-17,3.6);
    xmasTree(-4.6,0,8.2,3.2);

    // ---------- Mess ----------
    for(var i=0;i<14;i++){
      var inHall=i<4,x=inHall?between(-4.5,4.5):between(-7,7),z=inHall?between(7,21):between(-48,-6),y=inHall?0:LO;
      bloodPool(x,y,z,between(.4,1.1));
      if(i%3===0)bloodTrail(x,z,x+between(-2,2),z-between(2,4),y);
      litter(x,y,z,8,2);
      if(i%2)shards(x+1,y,z,18,1.2);
      if(i%3===1)rubblePile(x-1,y,z,6,.7);
    }
    for(var j=0;j<8;j++){
      var s=j%2?1:-1;
      bloodSmear(s*(HX-.01),between(1,2.2),j<4?between(16,21):between(7,11),s<0?PI/2:-PI/2,between(.8,1.4),.7);
    }
    // Fallen ceiling tiles and toppled bins.
    for(var q=0;q<12;q++){
      var hall=q<3,qx=hall?between(-5,5):between(-7.5,7.5),qz=hall?between(7,21):between(-48,-6),qy=hall?0:LO;
      slab('ceil',qx,qy+.04,qz,.6,.03,.6,{ry:rnd()*PI,rz:between(-.1,.1)});
    }
    [[3.5,0,17],[-5,LO,-12],[5.5,LO,-36],[-4,LO,-44]].forEach(function(b){
      cyl('dark',b[0],b[1]+.32,b[2],.32,.29,.96,{rz:PI/2,ry:rnd()*PI,seg:14});
      litter(b[0]+.6,b[1],b[2],10,.8);
    });

    // ---------- Outer walls and entrances ----------
    function wallX(z,x0,x1,y0,y1,openings,mat){
      var cursor=x0;
      (openings||[]).slice().sort(function(a,b){return a[0]-b[0];}).forEach(function(o){
        block(mat,cursor,o[0],y0,y1,z-.18,z+.18);
        block(mat,o[0],o[1],o[2],y1,z-.18,z+.18);
        cursor=o[1];
      });
      block(mat,cursor,x1,y0,y1,z-.18,z+.18);
    }
    function wallZ(x,z0,z1,y0,y1,openings,mat){
      var cursor=z0;
      (openings||[]).slice().sort(function(a,b){return a[0]-b[0];}).forEach(function(o){
        block(mat,x-.18,x+.18,y0,y1,cursor,o[0]);
        block(mat,x-.18,x+.18,o[2],y1,o[1]?o[0]:o[0],o[1]);
        cursor=o[1];
      });
      block(mat,x-.18,x+.18,y0,y1,cursor,z1);
    }
    wallX(22,-42,42,0,10.5,[[-6.3,6.3,9.5]],'white');
    wallX(-50,-42,42,0,10.5,[],'white');
    wallZ(-42,-50,22,0,10.5,[],'white');
    wallZ(42,-50,22,0,10.5,[],'white');

    // Front facade: no upper bridge should be trapped behind the entrance.
    // The front upper bridge is enclosed by the facade and serves as a viewing gallery.

    [-1,1].forEach(function(s){
      // Side roofs over the shops and side concourses.
      block('white',s<0?-42.3:11,s<0?-11:42.3,10.5,10.9,-50.3,22.3,{collide:false});
      for(var z=-48;z<=21;z+=4){
        slab('silver',s*26.5,10.38,z,30.8,.13,.09);
      }
      // Weathering streaks and panel joints on the white exterior cladding.
      for(var q=0;q<22;q++){
        var z2=between(-49,21),hh=between(1,5.5);
        slab('tint',s*42.19,10.4-hh/2,z2,.018,hh,between(.08,.45),{color:0xa9aaa5});
      }
      for(var x2=9;x2<42;x2+=3.3){
        slab('tint',s*x2,5.25,22.195,.025,10.5,.025,{color:0xb7b8b5});
      }
      slab('white',s<0?-42.4:7,10.65,22.05,35.4,.35,.8);
    });
    // Rear and front short roof sections inside the central vault are left open to the skylight.

    function archPoint(R,spring,rise,t,z,cx){
      return [(cx||0)+Math.cos(t)*R,spring+Math.sin(t)*rise,z];
    }
    function vault(cx,R,spring,rise,z0,z1,segments,broken,entry){
      var n=entry?12:16;
      for(var j=0;j<segments;j++){
        var za=z0+(z1-z0)*j/segments,zb=z0+(z1-z0)*(j+1)/segments;
        for(var i=0;i<n;i++){
          var t0=i/n*PI,t1=(i+1)/n*PI;
          var a=archPoint(R,spring,rise,t0,za,cx),b=archPoint(R,spring,rise,t1,za,cx);
          var c=archPoint(R,spring,rise,t1,zb,cx),d=archPoint(R,spring,rise,t0,zb,cx);
          var damage=broken&&rnd()<(entry?.13:.25);
          if(!damage)quad('glass',[a,b,c,d]);
          else if(rnd()>.35){
            tri('glass',a,[a[0]+(b[0]-a[0])*.45,a[1]+(b[1]-a[1])*.45,a[2]],
              [a[0]+(d[0]-a[0])*.65,a[1]+(d[1]-a[1])*.65,a[2]+(d[2]-a[2])*.65]);
            tri('glass',c,[c[0]+(b[0]-c[0])*.4,c[1]+(b[1]-c[1])*.4,c[2]+(b[2]-c[2])*.4],
              [c[0]+(d[0]-c[0])*.35,c[1]+(d[1]-c[1])*.35,c[2]]);
          }
        }
      }
      var ribCount=segments+1;
      for(var r=0;r<ribCount;r++){
        var z=z0+(z1-z0)*r/segments;
        var pts=[];
        for(var k=0;k<=32;k++)pts.push(archPoint(R,spring,rise,k/32*PI,z,cx));
        tube('silver',pts,entry?(r===segments?.19:.12):.13);
        if(entry&&(r===segments||r===segments-1)){
          var inner=pts.map(function(p){return [cx+(p[0]-cx)*.94,spring+(p[1]-spring)*.93,p[2]-.28];});
          tube('white',inner,.13);
        }
      }
      for(var l=0;l<=n;l++){
        var tt=l/n*PI;
        beam('silver',archPoint(R,spring,rise,tt,z0,cx),archPoint(R,spring,rise,tt,z1,cx),l===0||l===n?.13:.055,{seg:6});
      }
    }
    vault(0,11,10.5,6.2,-50,22,18,true,false);
    vault(0,6.65,4.05,5.15,22,27.2,3,true,true);
    // Lower the entrance canopy's rear... the curved glass front above the entrance
    // is recessed slightly behind the projecting double steel arch.

    // Close the triangular-looking gaps between the front facade and the main vault.
    [-1,1].forEach(function(end){
      var z=end<0?-50:22;
      for(var i=0;i<24;i++){
        var x0=-11+i*22/24,x1=-11+(i+1)*22/24;
        function topAt(x){return 10.5+6.2*Math.sqrt(Math.max(0,1-x*x/121));}
        if(end<0){
          quad('white',[[x0,10.3,z],[x0,topAt(x0),z],[x1,topAt(x1),z],[x1,10.3,z]]);
        }else{
          // Front infill surrounds the smaller entrance arch.
          function bottomAt(x){
            return Math.abs(x)<6.65?4.05+5.15*Math.sqrt(Math.max(0,1-x*x/(6.65*6.65))):10.5;
          }
          var b0=bottomAt(x0),b1=bottomAt(x1);
          quad('white',[[x1,b1,z],[x1,topAt(x1),z],[x0,topAt(x0),z],[x0,b0,z]]);
        }
      }
    });
    materials.white.side=T.DoubleSide;

    // Entrance glazing above the sliding doors.
    for(var ei=0;ei<24;ei++){
      var ex0=-6.65+ei*13.3/24,ex1=-6.65+(ei+1)*13.3/24;
      var ey0=4.05+5.15*Math.sqrt(Math.max(0,1-ex0*ex0/(6.65*6.65)));
      var ey1=4.05+5.15*Math.sqrt(Math.max(0,1-ex1*ex1/(6.65*6.65)));
      var missing=ei===15||ei===16||ei===17;
      if(!missing)quad('glass',[[ex0,3.95,22.12],[ex1,3.95,22.12],[ex1,ey1,22.12],[ex0,ey0,22.12]]);
      else tri('glass',[ex0,3.95,22.12],[ex1,3.95,22.12],[ex0+.2,5.2,22.12]);
    }
    [-4.4,-2.2,0,2.2,4.4].forEach(function(x){
      var hh=4.05+5.15*Math.sqrt(1-x*x/(6.65*6.65));
      beam('silver',[x,3.95,22.18],[x,hh,22.18],.045,{seg:6});
    });
    beam('silver',[-6.65,4.05,22.18],[6.65,4.05,22.18],.07,{seg:8});
    beam('silver',[-6.3,6.9,24.5],[6.3,6.9,24.5],.065,{seg:8});

    // Stepped white cladding piers, matching the horizontal joints in the photographs.
    [-1,1].forEach(function(s){
      frame(s*7.55,0,22,0,function(){
        // Outer upright pier.
        slab('white',s*.35,3.35,1.0,1.65,6.7,2.0,{bevel:.035});
        // Projecting upper stepped section.
        slab('white',0,4.75,1.45,2.55,3.2,2.9,{bevel:.04});
        slab('white',s*.5,2.0,.7,1.35,4.0,1.4,{bevel:.025});
        [3.2,4.2,5.2,6.3].forEach(function(y,k){
          slab(k===3?'white':'silver',0,y,1.45,2.6,.055,2.96);
        });
        slab('white',s*.15,6.48,1.45,2.85,.22,3.1,{rz:-s*.06});
        // Curved lower bracket into the arch.
        tube('white',[[-s*1.3,4.1,2.85],[-s*1.15,3.65,2.85],[-s*.8,3.3,2.85],[-s*.2,3.15,2.85]],.10);
        solid(-1.25,0,1.25,2.85,0,6.6);
      });
    });

    // Blue directional fascia and surviving information lettering.
    slab('blue',0,3.62,22.24,13.3,.65,.22);
    var fascia=document.createElement('canvas');fascia.width=2048;fascia.height=96;
    var fg=fascia.getContext('2d');fg.fillStyle='#153b9d';fg.fillRect(0,0,2048,96);
    fg.fillStyle='#eef3ff';fg.font='30px Arial, sans-serif';fg.textAlign='center';fg.textBaseline='middle';
    for(var fi=0;fi<4;fi++)fg.fillText(fi%2?'Clyde Shopping Centre':'www.clyde-shoppingcentre.co.uk',256+fi*512,49,490);
    var ft=canvasTex(fascia);
    materials.fascia=new T.MeshBasicMaterial({map:ft,vertexColors:true});ownMaterials.push(materials.fascia);
    panel('fascia',0,3.62,22.36,13.25,.59,0);

    // Fanlight and smashed automatic sliding glass doors.
    var doorXs=[-6.3,-4.5,-2.25,0,2.25,4.5,6.3];
    slab('white',0,3.25,22.05,12.8,.15,.3);
    slab('white',0,2.72,22.05,12.8,.12,.3);
    for(var di=0;di<doorXs.length;di++){
      var dxx=doorXs[di];
      if(Math.abs(dxx)>2.3||dxx===0&&false){
        slab('white',dxx,1.63,22.05,.12,3.26,.23);
      }
      if(di<doorXs.length-1){
        var mid=(dxx+doorXs[di+1])/2,dw=doorXs[di+1]-dxx;
        panel('glass',mid,2.98,22.06,dw-.1,.43,0);
        if(Math.abs(mid)>2.2){
          slab('white',mid,.12,22.05,dw,.24,.2);
          solid(dxx,21.85,doorXs[di+1],22.25,0,3.25);
          if(di%2===0){
            tri('shopglass',[dxx+.06,.24,22.06],[doorXs[di+1]-.06,.24,22.06],[dxx+.06,1.15,22.06]);
            tri('shopglass',[dxx+.06,2.66,22.06],[doorXs[di+1]-.06,2.66,22.06],[doorXs[di+1]-.06,1.9,22.06]);
          }else panel('shopglass',mid,1.45,22.06,dw-.12,2.4,0);
        }
      }
    }
    // Central opening is fully walkable; damaged leaves are slid aside.
    [-1,1].forEach(function(s){
      var x=s*3.3;
      slab('white',s*2.25,1.35,22.14,.12,2.7,.25);
      frame(x,0,22.28,0,function(){
        slab('white',-.95,1.32,0,.09,2.64,.10);
        slab('white',.95,1.32,0,.09,2.64,.10);
        slab('white',0,2.62,0,2,.1,.1);
        slab('white',0,.15,0,2,.22,.1);
        tri('glass',[-.9,.25,0],[.9,.25,0],[-.9,.85,0]);
        beam('silver',[-s*.65,.95,.09],[-s*.65,1.55,.09],.025,{seg:6});
      });
    });
    flat('tint',-7,7,22.05,23.7,.018,{color:0xa18b68});
    for(var th=-7;th<7;th+=.8)slab('tint',th, .025,22.87,.012,.01,1.6,{color:0x756755});
    debris(0,0,24,30,3.2);

    // Small alarm and safety signs on the left pier.
    slab('tint',-7.55,2.65,23.43,.28,.38,.035,{color:0xe0c64c});
    slab('tint',-7.55,1.65,23.43,.25,.34,.035,{color:0xb63d32});

    var logoMat=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,color:0xffffff});
    ownMaterials.push(logoMat);
    new T.TextureLoader().load('assets/zombies/textures/clyde_logo.png',function(src){
      var img=src.image,c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      var g=c.getContext('2d');g.drawImage(img,0,0);
      // Chipped paint, scorch marks and a crack across the sign.
      g.globalCompositeOperation='source-atop';
      for(var i=0;i<40;i++){g.fillStyle='rgba(20,15,10,'+between(.08,.3)+')';g.beginPath();g.arc(rnd()*c.width,rnd()*c.height,between(4,c.width*.05),0,PI*2);g.fill();}
      g.globalCompositeOperation='destination-out';
      g.lineWidth=Math.max(2,c.width*.006);g.strokeStyle='#000';g.beginPath();
      var x=c.width*.62,y=0;g.moveTo(x,y);
      while(y<c.height){x+=between(-c.width*.03,c.width*.03);y+=c.height*.08;g.lineTo(x,y);}g.stroke();
      for(var k=0;k<18;k++){g.beginPath();g.arc(rnd()*c.width,rnd()*c.height,between(2,c.width*.018),0,PI*2);g.fill();}
      var t=canvasTex(c);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;logoMat.map=t;logoMat.needsUpdate=true;src.dispose();
    });
    function logo(x,y,z,w,ry){
      var mesh=new T.Mesh(new T.PlaneGeometry(w,w/2),logoMat);
      mesh.position.set(x,y,z);mesh.rotation.y=ry||0;root.add(mesh);geometries.push(mesh.geometry);
      return mesh;
    }
    var frontLogo=logo(0,6.55,25.3,6.4,0);
    frontLogo.rotation.z=-.045;
    beam('iron',[-1.5,7.6,25.25],[-1.5,8.85,25.25],.018,{seg:5});
    beam('iron',[1.5,7.45,25.25],[1.5,8.85,25.25],.018,{seg:5});
    logo(0,LO+3.6,MALL.z0+.08,3.2,0);
    var flickT=0,flickOn=1,flickBurst=3;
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
    var c0=0;

    // Tall cylindrical front light standard beside the entrance.
    function lamp(x,y,z,tall){
      var h=tall?10.5:7.5;
      cyl('silver',x,y+h/2,z,tall?.23:.10,tall?.27:.14,h,{seg:16});
      cyl('silver',x,y+.65,z,tall?.31:.19,tall?.34:.21,1.3,{seg:16});
      cyl('dark',x,y+h+.04,z,tall?.25:.36,tall?.25:.36,.12,{seg:16});
      if(!tall){
        var arm=x>0?-1:1;
        tube('silver',[[x,y+h-.8,z],[x,y+h,z],[x+arm*.5,y+h+.2,z],[x+arm*1.4,y+h+.15,z]],.07);
        slab('silver',x+arm*1.45,y+h+.12,z,1.05,.13,.38,{bevel:.04});
        slab('warm',x+arm*1.45,y+h+.035,z,.85,.04,.27);
      }else{
        for(var k=0;k<6;k++){
          var a=k*PI/3;
          beam('iron',[x+Math.cos(a)*.235,y+1.4,z+Math.sin(a)*.235],[x+Math.cos(a)*.215,y+h-.1,z+Math.sin(a)*.215],.012,{seg:4});
        }
        cyl('warm',x,y+h-.18,z,.29,.29,.22,{seg:16});
      }
      roundSolid(x,z,.3,y,y+h);
    }
    A.streetlamps.forEach(function(l,i){lamp(l.x,l.y,l.z,l.y===0);});

    // ---------- Elevated deck, ramps and lower shopping wings ----------
    function platform(x0,x1,z0,z1){
      block(M.concrete,x0,x1,-.85,-.025,z0,z1,{collide:false});
      flat(M.asphalt,x0,x1,z0,z1,0,{tile:5});
      floor(x0,x1,z0,z1,0);
      solid(x0,z0,x1,z1,-.85,-.04,{floorSlab:true});
      for(var x=x0+1;x<=x1-.5;x+=8)for(var z=z0+2;z<=z1-.5;z+=8){
        cyl(M.concrete,x,-2.93,z,.38,.45,4.15,{seg:12});
        roundSolid(x,z,.45,-5,-.85);
      }
      [-1,1].forEach(function(s){});
    }
    platform(-18,18,22,46);
    // Leave openings where the ramps and stairs meet the deck.
    railMetal([-18,0,24.8],[-18,0,39]);
    railMetal([18,0,24.8],[18,0,39]);
    railMetal([-18,0,46],[-5,0,46]);
    railMetal([5,0,46],[18,0,46]);
    // Close small gaps between the deck's side rails and the building.
    railMetal([-18,0,22],[-18,0,24.8]);
    railMetal([18,0,22],[18,0,24.8]);
    A.ramps.forEach(function(r){
      var f={axis:r.axis,a0:r.a0,a1:r.a1,y0:r.y0,y1:r.y1};
      var x0,x1,z0,z1;
      if(r.axis==='x'){x0=Math.min(r.a0,r.a1);x1=Math.max(r.a0,r.a1);z0=r.c0;z1=r.c1;}
      else{z0=Math.min(r.a0,r.a1);z1=Math.max(r.a0,r.a1);x0=r.c0;x1=r.c1;}
      Object.assign(f,{x0:x0,x1:x1,z0:z0,z1:z1});floors.push(f);
      function pt(a,c,dy){return r.axis==='x'?[a,(r.y0+(r.y1-r.y0)*(a-r.a0)/(r.a1-r.a0))+(dy||0),c]:[c,(r.y0+(r.y1-r.y0)*(a-r.a0)/(r.a1-r.a0))+(dy||0),a];}
      var p00=pt(r.a0,r.c0),p01=pt(r.a0,r.c1),p10=pt(r.a1,r.c0),p11=pt(r.a1,r.c1);
      if(r.kind==='stairs'){
        var n=28;
        for(var i=0;i<n;i++){
          var a=r.a0+(r.a1-r.a0)*(i+.5)/n;
          var y=r.y0+(r.y1-r.y0)*(i+.5)/n;
          var p=pt(a,(r.c0+r.c1)/2); 
          slab(M.concrete,p[0],(-5+y)/2,p[2],r.axis==='z'?r.c1-r.c0:Math.abs(r.a1-r.a0)/n,Math.max(.05,y+5),r.axis==='z'?Math.abs(r.a1-r.a0)/n:r.c1-r.c0);
          slab('silver',p[0],y+.012,p[2]-(r.a1-r.a0)/n*.4, r.c1-r.c0,.024,.045);
        }
      }else{
        quad(M.asphalt,[p00,p01,p11,p10],{project:true,tile:5});
        quad(M.asphalt,[p10,p11,p01,p00],{project:true,tile:5});
      }
      [r.c0,r.c1].forEach(function(c){
        var a=pt(r.a0,c),b=pt(r.a1,c);
        railMetal(a,b);
        quad(M.concrete,[a,b,[b[0],b[1]-.65,b[2]],[a[0],a[1]-.65,a[2]]],{project:true});
        quad(M.concrete,[[a[0],a[1]-.65,a[2]],[b[0],b[1]-.65,b[2]],b,a],{project:true});
      });
      for(var k=1;k<4;k++){
        var p=pt(r.a0+(r.a1-r.a0)*k/4,(r.c0+r.c1)/2);
        var hh=p[1]+5-.5;
        if(hh>.2){
          cyl(M.concrete,p[0],-5+hh/2,p[2],.32,.4,hh,{seg:12});
          roundSolid(p[0],p[2],.4,-5,p[1]-.7);
        }
      }
    });

    function lowerShop(x,z,ry,w,label,windowDef,depth){
      frame(x,-5,z,ry,function(){
        // Local +Z faces the car park.
        slab('dark',0,4.05,.12,w,1.15,.4);
        sign(label,0,4.05,.34,Math.min(w-.5,5.8),.78,0);
        slab('silver',0,4.67,.18,w,.12,.65);
        [-1,1].forEach(function(s){slab(M.brick,s*(w/2-.2),1.8,.08,.4,3.6,.3);});
        if(windowDef){
          slab('dark',0,3.35,.05,w,.3,.2);
          // Opening is created by the enclosing building; add frame only.
          [-1,1].forEach(function(s){
            var a=s<0?-w/2:1.2,b=s<0?-1.2:w/2;
            slab(M.brick,(a+b)/2,1.7,.08,b-a,3.4,.24);
            solid(a,-.15,b,.2,0,4.7);
          });
        }else{
          slab(M.metal,0,1.72,.08,w-.75,3.4,.12,{tile:2});
          slab(M.wood,0,1.1,.2,w-.5,.18,.08,{rz:.08});
          slab(M.wood,0,2.2,.21,w-.5,.18,.08,{rz:-.12});
          slab('dark',0,.12,.16,w,.24,.3);
        }
      });
    }

    A.wings.forEach(function(wg,wi){
      var x0=wg.x0,x1=wg.x1,z0=wg.z0,z1=wg.z1;
      // Build hollow exterior wings so zombies have space behind their barricades.
      var y=-5,h=5.2;
      slab(M.concrete,(x0+x1)/2,y+h+.12,(z0+z1)/2,x1-x0+.4,.25,z1-z0+.4);
      flat('darktile',x0,x1,z0,z1,y+.01,{tile:2.8});
      var count=3;
      for(var k=0;k<count;k++){
        var x,z,ry,w;
        if(wg.face==='north'){w=(x1-x0)/3;x=x0+w*(k+.5);z=z0;ry=PI;}
        else if(wg.face==='east'){w=(z1-z0)/3;x=x1;z=z0+w*(k+.5);ry=PI/2;}
        else{w=(z1-z0)/3;x=x0;z=z0+w*(k+.5);ry=-PI/2;}
        var wd=A.windows.find(function(q){return q.exterior&&Math.abs(q.x-x)<.2&&Math.abs(q.z-z)<.2;});
        lowerShop(x,z,ry,w,(wi*5+k*3+3)%80,wd);
        if(wd){
          frame(x,y,z,ry,function(){solid(-1.2,-.15,1.2,.2,0,4.7,{barricade:wd.id});});
        }else frame(x,y,z,ry,function(){solid(-w/2,-.15,w/2,.2,0,4.7);});
      }
      if(wg.face==='north'){
        block(M.brick,x0,x1,y,y+h,z1-.3,z1);
        block(M.brick,x0,x0+.3,y,y+h,z0,z1);
        block(M.brick,x1-.3,x1,y,y+h,z0,z1);
      }else if(wg.face==='east'){
        block(M.brick,x0,x0+.3,y,y+h,z0,z1);
        block(M.brick,x0,x1,y,y+h,z0,z0+.3);
        block(M.brick,x0,x1,y,y+h,z1-.3,z1);
      }else{
        block(M.brick,x1-.3,x1,y,y+h,z0,z1);
        block(M.brick,x0,x1,y,y+h,z0,z0+.3);
        block(M.brick,x0,x1,y,y+h,z1-.3,z1);
      }
      // Rooftop ventilation drums.
      for(var v=0;v<3;v++){
        var vx=between(x0+2,x1-2),vz=between(z0+2,z1-2);
        cyl('silver',vx,y+h+.65,vz,.55,.55,1,{seg:16});
        cyl('dark',vx,y+h+1.18,vz,.7,.7,.12,{seg:16});
      }
    });

    // Brick shopfronts along the base of the shopping centre.
    for(var li=0;li<7;li++){
      var lx=-36+li*12;
      if(Math.abs(lx)<6)continue;
      lowerShop(lx,22.04,0,11.6,(li+8)%80,null);
      lowerShop(lx,-50.04,PI,11.6,(li+18)%80,null);
    }
    for(var lj=0;lj<8;lj++){
      var lz=-45+lj*8.7;
      lowerShop(-42.04,lz,-PI/2,8.4,(lj+25)%80,null);
      lowerShop(42.04,lz,PI/2,8.4,(lj+35)%80,null);
    }

    function car(x,z,ry,color,y){
      y=y==null?-5:y;
      frame(x,y,z,ry,function(){
        slab('tint',0,.65,0,1.85,.65,4.25,{color:color,bevel:.15});
        slab('dark',0,1.19,-.15,1.58,.62,2.25,{bevel:.12});
        slab('tint',0,1.53,-.22,1.55,.12,1.65,{color:color,bevel:.05});
        slab('shopglass',0,1.21,1.0,1.45,.48,.04,{rx:-.4});
        [-1,1].forEach(function(s){
          [-1.35,1.35].forEach(function(zz){
            var g=new T.CylinderGeometry(.36,.36,.24,16);g.rotateZ(PI/2);
            add('rubber',g,s*.91,.37,zz);
            var hub=new T.CylinderGeometry(.21,.21,.26,12);hub.rotateZ(PI/2);
            add('silver',hub,s*.93,.37,zz);
          });
          slab('warm',s*.62,.72,2.14,.4,.16,.04);
          slab('redlight',s*.62,.72,-2.14,.4,.16,.04);
          slab('shopglass',s*.8,1.2,-.15,.035,.43,1.8);
          beam('dark',[s*.79,.9,.95],[s*.7,1.5,.6],.045,{seg:6});
        });
        slab('silver',0,.39,2.15,1.85,.13,.12);
        slab('silver',0,.39,-2.15,1.85,.13,.12);
        solid(-.98,-2.15,.98,2.15,0,1.55);
      });
    }
    var cars=[[-18,68,0],[-11,68,.1],[12,68,PI],[20,68,0],[29,64,.3],
      [-60,28,PI/2],[-68,25,PI/2],[-66,12,PI/2],[60,28,-PI/2],[68,25,-PI/2],
      [67,10,-PI/2],[-57,-22,0],[57,-25,.4],[-20,-70,PI/2],[22,-69,-PI/2],
      [35,48,.7],[-33,50,-.4],[56,43,0]];
    cars.forEach(function(c,i){car(c[0],c[1],c[2],[0x6d2724,0x8d9295,0x263e59,0xb4afa0,0x303739,0x4e463c][i%6]);});

    // Parking bays, kerbs and directional markings.
    for(var pk=-34;pk<=34;pk+=3.4){
      flat('tint',pk-.045,pk+.045,65.3,71.5,-4.985,{color:0xc5c0af});
    }
    for(var lane=-70;lane<72;lane+=5){
      flat('tint',lane,lane+2.4,47.9,48.03,-4.984,{color:0xb8ad8d});
    }
    function bin(x,y,z){
      cyl('dark',x,y+.48,z,.32,.29,.96,{seg:16});
      cyl('silver',x,y+.98,z,.35,.35,.07,{seg:16});
      cyl('tint',x,y+.65,z+.315,.1,.1,.02,{rx:PI/2,color:0x86a842,seg:8});
      roundSolid(x,z,.34,y,y+1);
    }
    function bench(x,y,z,ry){
      frame(x,y,z,ry,function(){
        for(var i=0;i<4;i++)slab(M.wood,0,.48,-.23+i*.15,1.9,.07,.12);
        for(var j=0;j<3;j++)slab(M.wood,0,.75+j*.15,-.35,1.9,.11,.06);
        [-.7,.7].forEach(function(xx){
          beam('iron',[xx,0,-.25],[xx,.5,-.25],.035,{seg:6});
          beam('iron',[xx,0,.25],[xx,.5,.25],.035,{seg:6});
          beam('iron',[xx,.4,-.34],[xx,1.1,-.34],.035,{seg:6});
        });
        solid(-.95,-.4,.95,.4,0,.9);
      });
    }
    bin(8,0,34);bin(-11,0,28);
    bench(12,0,40,PI);bench(-12,0,35,0);

    // Perimeter boundaries and a distant Clydebank skyline.
    block(M.concrete,-76,76,-5,-3.7,-73,-72.6);
    block(M.concrete,-76,76,-5,-3.7,74,74.4);
    block(M.concrete,-75.4,-75,-5,-3.7,-73,74.4);
    block(M.concrete,75,75.4,-5,-3.7,-73,74.4);
    flat('water',-120,120,-87,-74,-4.7);
    for(var city=0;city<42;city++){
      var side=city%4,along=-105+Math.floor(city/4)*20+between(-4,4);
      var cx=side===0?along:side===1?88+between(0,12):side===2?along:-88-between(0,12);
      var cz=side===0?-96-between(0,12):side===2?85+between(0,15):along;
      var cw=between(9,17),ch=between(8,24),cd=between(8,14);
      slab(city%3?M.brick:M.concrete,cx,-5+ch/2,cz,cw,ch,cd,{color:0x77727a});
      for(var wy=0;wy<ch-2;wy+=3)for(var wx=-cw/2+1.5;wx<cw/2-1;wx+=2.5){
        var face=side===2?cz-cd/2-.03:cz+cd/2+.03;
        if(side===0||side===2)panel(rnd()>.86?'warm':'dark',cx+wx,-4+wy,face,1.2,1.6,side===2?PI:0);
      }
    }

    var doorObjects={};
    // Neon signs from Street View in the market and car park.
    function neon(name,x,y,z,w,h,ry){
      materials[name].side=T.DoubleSide;
      panel(name,x,y,z,w,h,ry);
    }
    neon('neon_sign_motel_vacancy',42.25,-1.0,4,3.4,1.3,PI/2);
    neon('neon_sign_auto_garage',-42.25,-1,10,3.2,1.3,-PI/2);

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
      if(x<-74.7||x>74.7||z<-72.3||z>73.7)return true;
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
      for(var i=Math.ceil(-74/NS);i<=Math.floor(74/NS);i++)
      for(var j=Math.ceil(-72/NS);j<=Math.floor(73/NS);j++){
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

    function zoneAt(x,y,z){return 'start';}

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
      object:root,anchors:A,spawn:{position:A.spawn.slice(),yaw:0},
      colliders:colliders,floors:floors,doors:doorObjects,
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
      update:function(dt,elapsed){
        lavaMat.uniforms.time.value=elapsed||0;
        updateFlicker(dt);
        Object.keys(doorObjects).forEach(function(id){
          var d=doorObjects[id];
          if(d.open&&d.amount<1){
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
