import { OrbitControls } from "./vendor/OrbitControls.js";

// Three.js is bundled locally to avoid third-party CDN/network failures.

(async function initApartmentViewer(){
  const canvas=document.getElementById("apartmentCanvas");
  const viewport=document.getElementById("apartmentViewport");
  const loading=document.getElementById("modelLoading");
  const errorBox=document.getElementById("modelError");
  if(!canvas||!viewport)return;

  try{
    // Load the bundled library inside the error boundary so import failures are shown in the viewer.
    const THREE = await import("./vendor/three.module.min.js");
    const response=await fetch("./model-data.json",{cache:"no-cache"});
    if(!response.ok)throw new Error("model-data.json: "+response.status);
    const data=await response.json();
    const loadBearingWallCount=data.walls.filter(w=>Math.abs(Number(w.thicknessCm)-12)<0.01).length;
    const nonLoadBearingWallCount=data.walls.length-loadBearingWallCount;
    const loadBearingCountEl=document.getElementById("loadBearingCount");
    const nonLoadBearingCountEl=document.getElementById("nonLoadBearingCount");
    if(loadBearingCountEl)loadBearingCountEl.textContent=String(loadBearingWallCount);
    if(nonLoadBearingCountEl)nonLoadBearingCountEl.textContent=String(nonLoadBearingWallCount);

    const scene=new THREE.Scene();
    const isDark=()=>document.documentElement.dataset.theme!=="light";
    const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.08;

    const b=data.bounds;
    const minX=b.minX*10,maxX=b.maxX*10,minZ=b.minY*10,maxZ=b.maxY*10;
    const center=new THREE.Vector3((minX+maxX)/2,0,(minZ+maxZ)/2);
    const width=maxX-minX,depth=maxZ-minZ;
    const floorGroup=new THREE.Group(),wallGroup=new THREE.Group(),windowGroup=new THREE.Group(),doorGroup=new THREE.Group(),furnitureGroup=new THREE.Group(),roomGroup=new THREE.Group(),markerGroup=new THREE.Group(),roomFloorGroup=new THREE.Group();
    roomGroup.visible=false;
    scene.add(floorGroup,wallGroup,windowGroup,doorGroup,furnitureGroup,roomGroup,markerGroup,roomFloorGroup);

    // Structural color coding: exactly 12 cm = load-bearing; all other thicknesses = non-load-bearing.
    const loadBearingMaterial=new THREE.MeshStandardMaterial({color:0xe36a62,roughness:0.88});
    const nonLoadBearingMaterial=new THREE.MeshStandardMaterial({color:0x55a9df,roughness:0.9});
    const wallMaterials=[loadBearingMaterial,nonLoadBearingMaterial];
    const wallOpacityInput=document.getElementById("wallOpacity");
    const wallOpacityValue=document.getElementById("wallOpacityValue");
    function setWallOpacity(value){
      const opacity=THREE.MathUtils.clamp(Number(value)/100,0,1);
      for(const material of wallMaterials){
        material.opacity=opacity;
        material.transparent=opacity<0.999;
        material.depthWrite=opacity>=0.999;
        material.needsUpdate=true;
      }
      if(wallOpacityValue)wallOpacityValue.value=Math.round(opacity*100)+"%";
    }
    if(wallOpacityInput){
      wallOpacityInput.addEventListener("input",()=>setWallOpacity(wallOpacityInput.value));
      setWallOpacity(wallOpacityInput.value);
    }
    const doorMaterial=new THREE.MeshStandardMaterial({color:0x9b7654,roughness:0.72});
    const glassMaterial=new THREE.MeshPhysicalMaterial({color:0x75b9d1,roughness:0.18,metalness:0.08,transparent:true,opacity:0.62,transmission:0.12});
    const frameMaterial=new THREE.MeshStandardMaterial({color:0xd3ddd8,roughness:0.5});
    const furnitureMaterials={
      sofa:new THREE.MeshStandardMaterial({color:0x647e79,roughness:0.95}),
      bathtub:new THREE.MeshStandardMaterial({color:0xd8ded9,roughness:0.34}),
      sink_b:new THREE.MeshStandardMaterial({color:0x9daea5,roughness:0.62}),
      toilet:new THREE.MeshStandardMaterial({color:0xe2e6df,roughness:0.32}),
      washer_dryer:new THREE.MeshStandardMaterial({color:0xd9dedb,roughness:0.68})
    };
    scene.add(new THREE.HemisphereLight(0xe9f4ed,0x27342d,2.0));
    const key=new THREE.DirectionalLight(0xfff0d9,2.1);key.position.set(-4500,9000,5200);scene.add(key);
    const fill=new THREE.DirectionalLight(0x9ec5d5,0.75);fill.position.set(6000,4200,-6000);scene.add(fill);

    const floorMat=new THREE.MeshStandardMaterial({color:0x4a514b,roughness:0.94});
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(width+360,depth+360),floorMat);
    floor.rotation.x=-Math.PI/2;floor.position.set(center.x,-42,center.z);floorGroup.add(floor);
    const grid=new THREE.GridHelper(Math.max(width,depth)+600,54,0x62766a,0x34433a);
    grid.position.set(center.x,-34,center.z);floorGroup.add(grid);

    const wallById=new Map(data.walls.map(w=>[w.id,w]));
    const wallRoomMap=new Map();
    for(const room of data.rooms||[]){
      for(const wallId of room.walls||[]){
        if(!wallRoomMap.has(wallId))wallRoomMap.set(wallId,[]);
        wallRoomMap.get(wallId).push(room.id);
      }
    }
    const measurementWallHeightM=(Number(data.metadata.wallHeightMm)||2500)/1000;
    const roomMetrics=new Map();
    for(const room of data.rooms||[]){
      const roomWallIds=new Set(room.walls||[]);
      let grossWallM2=0,doorDeductionM2=0;
      for(const wallId of roomWallIds){
        const wall=wallById.get(wallId);
        if(!wall)continue;
        const wallLengthCm=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
        grossWallM2+=(wallLengthCm/100)*measurementWallHeightM;
        for(const door of (data.doors||[]).filter(item=>item.wallId===wallId)){
          const centerCm=Number(door.position)*wallLengthCm;
          const halfWidthCm=(Number(door.widthCm)||0)/2;
          const actualWidthCm=Math.max(0,Math.min(wallLengthCm,centerCm+halfWidthCm)-Math.max(0,centerCm-halfWidthCm));
          const doorHeightM=Math.min((Number(door.heightCm)||0)/100,measurementWallHeightM);
          doorDeductionM2+=(actualWidthCm/100)*doorHeightM;
        }
      }
      roomMetrics.set(room.id,{
        floorM2:Number(room.areaM2)||0,
        grossWallM2,
        doorDeductionM2,
        wallM2:Math.max(0,grossWallM2-doorDeductionM2)
      });
    }

    function wallBox(group,x,z,y,along,height,thick,angle,material){
      if(along<2||height<2||thick<2)return;
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(along,height,thick),material);
      mesh.position.set(x,y,z);mesh.rotation.y=angle;group.add(mesh);
    }

    // OpenPlan3D source Y is mirrored for the v0.3 north-up plan; north is -Z in this scene.
    for(const wall of data.walls){
      const wallChildStart=wallGroup.children.length;
      const wallRoomIds=wallRoomMap.get(wall.id)||[];
      const x1=wall.start.x*10,z1=wall.start.y*10;
      const dx=(wall.end.x-wall.start.x)*10,dz=(wall.end.y-wall.start.y)*10;
      const len=Math.hypot(dx,dz);if(len<1)continue;
      const ux=dx/len,uz=dz/len,angle=-Math.atan2(dz,dx),thick=wall.thicknessCm*10;
      const height=data.metadata.wallHeightMm;
      const openings=[];
      for(const d of data.doors.filter(x=>x.wallId===wall.id)){
        const c=d.position*len,w=d.widthCm*10;
        openings.push({u0:Math.max(0,c-w/2),u1:Math.min(len,c+w/2),y0:0,y1:Math.min(height,d.heightCm*10),kind:"door"});
      }
      for(const w of data.windows.filter(x=>x.wallId===wall.id)){
        const c=w.position*len,ww=w.widthCm*10,sill=w.sillHeightCm*10;
        openings.push({u0:Math.max(0,c-ww/2),u1:Math.min(len,c+ww/2),y0:sill,y1:Math.min(height,sill+w.heightCm*10),kind:"window"});
      }
      const uCuts=[0,len],yCuts=[0,height];
      openings.forEach(o=>{uCuts.push(o.u0,o.u1);yCuts.push(o.y0,o.y1);});
      const sorted=(arr,max)=>[...new Set(arr.map(v=>Math.max(0,Math.min(v,max)).toFixed(2)))].map(Number).sort((a,b)=>a-b);
      const us=sorted(uCuts,len),ys=sorted(yCuts,height);
      for(let i=0;i<us.length-1;i++){
        for(let j=0;j<ys.length-1;j++){
          const u0=us[i],u1=us[i+1],y0=ys[j],y1=ys[j+1];
          if(u1-u0<1||y1-y0<1)continue;
          const um=(u0+u1)/2,ym=(y0+y1)/2;
          const hole=openings.some(o=>um>o.u0+0.01&&um<o.u1-0.01&&ym>o.y0+0.01&&ym<o.y1-0.01);
          if(hole)continue;
          const mid=(u0+u1)/2;
           const isLoadBearing=Math.abs(Number(wall.thicknessCm)-12)<0.01;
           wallBox(wallGroup,x1+ux*mid,z1+uz*mid,(y0+y1)/2,u1-u0,y1-y0,thick,angle,isLoadBearing?loadBearingMaterial:nonLoadBearingMaterial);
        }
      }
      for(const mesh of wallGroup.children.slice(wallChildStart)){
        mesh.userData.wallId=wall.id;
        mesh.userData.roomIds=wallRoomIds;
      }
      for(const o of openings){
        const mid=(o.u0+o.u1)/2,px=x1+ux*mid,pz=z1+uz*mid,ow=o.u1-o.u0;
        if(o.kind==="door"){
          const leafW=Math.max(ow-55,90),leafH=Math.max(o.y1-35,100);
          wallBox(doorGroup,px,pz,leafH/2,leafW,leafH,28,angle,doorMaterial);
        }else{
          const wh=o.y1-o.y0,frame=34;
          wallBox(windowGroup,px,pz,(o.y0+o.y1)/2,Math.max(ow-46,40),Math.max(wh-46,40),18,angle,glassMaterial);
          wallBox(windowGroup,x1+ux*(o.u0+frame/2),z1+uz*(o.u0+frame/2),(o.y0+o.y1)/2,frame,wh,52,angle,frameMaterial);
          wallBox(windowGroup,x1+ux*(o.u1-frame/2),z1+uz*(o.u1-frame/2),(o.y0+o.y1)/2,frame,wh,52,angle,frameMaterial);
          wallBox(windowGroup,px,pz,o.y0+frame/2,ow,frame,52,angle,frameMaterial);
          wallBox(windowGroup,px,pz,o.y1-frame/2,ow,frame,52,angle,frameMaterial);
        }
      }
    }

    // Billboard labels keep room names and engineering points readable from any camera angle.
    function makeBadgeSprite(title,subtitle,color,width=440,height=132){
      const badgeCanvas=document.createElement("canvas");
      badgeCanvas.width=512;badgeCanvas.height=160;
      const ctx=badgeCanvas.getContext("2d");
      if(!ctx)return null;
      const x=10,y=10,w=492,h=140,r=22;
      ctx.fillStyle="rgba(16,23,19,0.91)";
      ctx.strokeStyle=color;ctx.lineWidth=6;
      ctx.beginPath();
      ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
      ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
      ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
      ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);
      ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(48,80,13,0,Math.PI*2);ctx.fill();
      ctx.textAlign="left";ctx.textBaseline="middle";ctx.fillStyle="#f4f7f3";
      const titleSize=title.length>10?31:title.length>7?36:43;
      ctx.font="700 "+titleSize+"px Arial, sans-serif";ctx.fillText(title,78,62,410);
      ctx.fillStyle="#c1cec5";ctx.font="400 25px Arial, sans-serif";ctx.fillText(subtitle||"",78,112,410);
      const texture=new THREE.CanvasTexture(badgeCanvas);texture.colorSpace=THREE.SRGBColorSpace;
      const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false});
      const sprite=new THREE.Sprite(material);sprite.scale.set(width,height,1);
      return sprite;
    }

    for(const room of data.rooms||[]){
      if(!room.center)continue;
      const area=Number(room.areaM2)||0;
      const width=Math.min(720,Math.max(430,String(room.name||"").length*56));
      const badge=makeBadgeSprite(String(room.name||"Комната"),area.toFixed(2).replace(".",",")+" м²","#83ad91",width,132);
      if(!badge)continue;
      badge.position.set(room.center.x*10,95,room.center.y*10);
      roomGroup.add(badge);
    }

    function roomBoundaryPoints(room){
      const edges=(room.walls||[]).map(id=>wallById.get(id)).filter(Boolean).map(w=>({a:w.start,b:w.end}));
      if(edges.length<3)return null;
      const same=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<0.08;
      const ordered=[edges[0].a,edges[0].b];
      const remaining=edges.slice(1);
      let progress=true,guard=0;
      while(remaining.length&&progress&&guard++<edges.length+2){
        progress=false;
        for(let i=0;i<remaining.length;i++){
          const edge=remaining[i];
          if(same(ordered[ordered.length-1],edge.a)){
            ordered.push(edge.b);remaining.splice(i,1);progress=true;break;
          }
          if(same(ordered[ordered.length-1],edge.b)){
            ordered.push(edge.a);remaining.splice(i,1);progress=true;break;
          }
          if(same(ordered[0],edge.a)){
            ordered.unshift(edge.b);remaining.splice(i,1);progress=true;break;
          }
          if(same(ordered[0],edge.b)){
            ordered.unshift(edge.a);remaining.splice(i,1);progress=true;break;
          }
        }
      }
      if(remaining.length||ordered.length<4||!same(ordered[0],ordered[ordered.length-1]))return null;
      ordered.pop();
      return ordered;
    }
    const roomFloorMaterials=new Map();
    for(const room of data.rooms||[]){
      const points=roomBoundaryPoints(room);
      if(!points)continue;
      const shape=new THREE.Shape();
      shape.moveTo(points[0].x*10,-points[0].y*10);
      for(let i=1;i<points.length;i++)shape.lineTo(points[i].x*10,-points[i].y*10);
      shape.closePath();
      const geometry=new THREE.ShapeGeometry(shape);
      geometry.rotateX(-Math.PI/2);
      const material=new THREE.MeshBasicMaterial({
        color:0x72b88b,transparent:true,opacity:0.001,depthWrite:false,side:THREE.DoubleSide
      });
      const roomFloor=new THREE.Mesh(geometry,material);
      roomFloor.position.y=-20;
      roomFloor.name="room-floor-"+room.id;
      roomFloor.userData.roomId=room.id;
      roomFloorGroup.add(roomFloor);
      roomFloorMaterials.set(room.id,material);
    }

    // Utility symbols in the 3D scene are vector pictograms, not text labels.
    function makeSymbolIconSprite(kind,color,size=240){
      const iconCanvas=document.createElement("canvas");
      iconCanvas.width=128;iconCanvas.height=128;
      const ctx=iconCanvas.getContext("2d");
      if(!ctx)return null;
      ctx.clearRect(0,0,128,128);
      ctx.fillStyle="rgba(16,23,19,0.94)";
      ctx.strokeStyle=color;
      ctx.lineWidth=7;
      ctx.beginPath();ctx.arc(64,64,57,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.strokeStyle="#f5f8f5";ctx.fillStyle="#f5f8f5";
      ctx.lineWidth=7;ctx.lineCap="round";ctx.lineJoin="round";
      if(kind==="outlet"){
        ctx.beginPath();ctx.arc(64,64,34,0,Math.PI*2);ctx.stroke();
        ctx.beginPath();ctx.moveTo(53,53);ctx.lineTo(53,70);ctx.moveTo(75,53);ctx.lineTo(75,70);ctx.stroke();
        ctx.beginPath();ctx.moveTo(54,85);ctx.quadraticCurveTo(64,94,74,85);ctx.stroke();
      }else if(kind==="switch"){
        ctx.beginPath();ctx.roundRect(39,29,50,70,10);ctx.stroke();
        ctx.beginPath();ctx.moveTo(64,43);ctx.lineTo(64,84);ctx.stroke();
        ctx.beginPath();ctx.arc(64,48,4,0,Math.PI*2);ctx.fill();
      }else if(kind==="gas"){
        ctx.beginPath();
        ctx.moveTo(65,24);
        ctx.bezierCurveTo(75,42,99,53,92,81);
        ctx.bezierCurveTo(88,101,73,109,58,103);
        ctx.bezierCurveTo(38,97,30,79,39,62);
        ctx.bezierCurveTo(44,52,54,44,55,31);
        ctx.bezierCurveTo(62,41,68,48,68,59);
        ctx.bezierCurveTo(78,49,76,37,65,24);
        ctx.closePath();ctx.fill();
        ctx.fillStyle=color;
        ctx.beginPath();ctx.moveTo(64,68);
        ctx.bezierCurveTo(76,80,73,94,63,97);
        ctx.bezierCurveTo(51,93,51,82,64,68);
        ctx.closePath();ctx.fill();
      }else if(kind==="water"){
        ctx.beginPath();
        ctx.moveTo(64,25);
        ctx.bezierCurveTo(75,43,94,62,90,81);
        ctx.bezierCurveTo(87,99,75,108,64,108);
        ctx.bezierCurveTo(48,108,36,96,36,80);
        ctx.bezierCurveTo(36,62,52,43,64,25);
        ctx.closePath();ctx.stroke();
        ctx.beginPath();ctx.moveTo(48,81);ctx.quadraticCurveTo(57,73,66,81);ctx.quadraticCurveTo(75,89,82,80);ctx.stroke();
      }else if(kind==="light"){
        ctx.beginPath();
        ctx.moveTo(43,55);
        ctx.bezierCurveTo(43,32,85,27,87,55);
        ctx.bezierCurveTo(87,69,76,75,73,85);
        ctx.lineTo(55,85);
        ctx.bezierCurveTo(52,75,43,69,43,55);
        ctx.closePath();ctx.stroke();
        ctx.beginPath();ctx.moveTo(55,92);ctx.lineTo(73,92);
        ctx.moveTo(57,101);ctx.lineTo(71,101);
        ctx.moveTo(58,85);ctx.lineTo(58,71);
        ctx.lineTo(69,79);ctx.lineTo(69,69);ctx.stroke();
      }
      const texture=new THREE.CanvasTexture(iconCanvas);
      texture.colorSpace=THREE.SRGBColorSpace;
      const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false});
      const sprite=new THREE.Sprite(material);
      sprite.scale.set(size,size,1);
      return sprite;
    }

    const markerStyle={
      sym_outlet:{icon:"outlet",color:"#20b98b"},
      sym_switch:{icon:"switch",color:"#f0b84c"},
      sym_gas_line:{icon:"gas",color:"#ed8451"},
      sym_water_supply:{icon:"water",color:"#55b9ee"},
      sym_ceiling_light:{icon:"light",color:"#e9d477"}
    };
    const lightLevel=Math.max(100,Number(data.metadata.wallHeightMm)||2500)-90;
    for(const symbol of data.symbols||[]){
      const style=markerStyle[symbol.catalogId];if(!style||!symbol.position)continue;
      let y;
      if(symbol.catalogId==="sym_outlet"||symbol.catalogId==="sym_switch"){
        y=Math.max(50,(Number(symbol.elevationCm)||90)*10);
      }else if(symbol.catalogId==="sym_ceiling_light"){
        y=lightLevel;
      }else{
        y=110; // OpenPlan3D did not export elevation for gas/water symbols; visual placeholder only.
      }
      const icon=makeSymbolIconSprite(style.icon,style.color);
      if(!icon)continue;
      icon.position.set(symbol.position.x*10,y,symbol.position.y*10);
      markerGroup.add(icon);
      if(symbol.catalogId==="sym_ceiling_light"){
        const lightDisc=new THREE.Mesh(
          new THREE.CylinderGeometry(82,82,18,24),
          new THREE.MeshStandardMaterial({color:0xe9d477,emissive:0x57431a,emissiveIntensity:0.35,roughness:0.38})
        );
        lightDisc.position.set(symbol.position.x*10,y-45,symbol.position.y*10);
        markerGroup.add(lightDisc);
      }
    }

    for(const item of data.furniture){
      const w=item.widthCm*10,d=item.depthCm*10,h=item.heightCm*10;
      const group=new THREE.Group(),mat=furnitureMaterials[item.catalogId]||furnitureMaterials.sink_b;
      const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);body.position.y=h/2;group.add(body);
      if(item.catalogId==="sofa"){
        const back=new THREE.Mesh(new THREE.BoxGeometry(w,Math.min(460,h),Math.min(190,d)),mat);
        back.position.set(0,h*0.67,-d/2+95);group.add(back);
      }
      if(item.catalogId==="bathtub"){
        const inner=new THREE.Mesh(new THREE.BoxGeometry(Math.max(w-100,100),25,Math.max(d-100,100)),new THREE.MeshStandardMaterial({color:0x90adad,roughness:0.22}));
        inner.position.y=h-8;group.add(inner);
      }
      if(item.catalogId==="sink_b"){
        const basin=new THREE.Mesh(new THREE.BoxGeometry(w*0.76,55,d*0.72),new THREE.MeshStandardMaterial({color:0xe2e8e2,roughness:0.28}));
        basin.position.y=h+18;group.add(basin);
      }
      if(item.catalogId==="toilet"){
        const seat=new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w,d)*0.37,Math.min(w,d)*0.4,28,24),new THREE.MeshStandardMaterial({color:0xf0f0e9,roughness:0.25}));
        seat.position.y=h+12;group.add(seat);
      }
      if(item.catalogId==="washer_dryer"){
        const fasciaMat=new THREE.MeshStandardMaterial({color:0x727d80,roughness:0.58});
        const trimMat=new THREE.MeshStandardMaterial({color:0x9ca7a7,metalness:0.28,roughness:0.38});
        const glassMat=new THREE.MeshStandardMaterial({color:0x26383e,metalness:0.22,roughness:0.22});
        const fascia=new THREE.Mesh(new THREE.BoxGeometry(w*0.84,82,14),fasciaMat);
        fascia.position.set(0,h-54,d/2+8);group.add(fascia);
        const knob=new THREE.Mesh(new THREE.CylinderGeometry(22,22,14,24),trimMat);
        knob.rotation.x=Math.PI/2;knob.position.set(-w*0.25,h-54,d/2+20);group.add(knob);
        const doorRadius=Math.min(w,h)*0.22;
        const doorRing=new THREE.Mesh(new THREE.TorusGeometry(doorRadius,13,10,36),trimMat);
        doorRing.position.set(0,h*0.43,d/2+10);group.add(doorRing);
        const doorGlass=new THREE.Mesh(new THREE.CircleGeometry(doorRadius-13,32),glassMat);
        doorGlass.position.set(0,h*0.43,d/2+14);group.add(doorGlass);
      }
      group.position.set(item.position.x*10,0,item.position.y*10);
      group.rotation.y=-item.rotation*Math.PI/180;furnitureGroup.add(group);
    }

    // Match Grade Optimizer camera interaction: OrbitControls, damping 0.08,
    // left-drag rotate, right-drag pan, wheel zoom with a short eased target.
    const camera=new THREE.PerspectiveCamera(55,1,1,100000);
    camera.up.set(0,1,0);
    const target=new THREE.Vector3(center.x,1100,center.z);
    const defaultDirection=new THREE.Vector3(1,0.68,1).normalize();
    const sceneRadius=Math.max(Math.hypot(width,depth,data.metadata.wallHeightMm)*0.5,800);
    const defaultDistance=sceneRadius/Math.max(0.1,Math.sin(THREE.MathUtils.degToRad(camera.fov*0.5)))*1.18;
    const minCameraDistance=200;
    const sceneViewMaxDistance=Math.max(width,depth)*5;
    const controls=new OrbitControls(camera,canvas);
    controls.target.copy(target);
    controls.enableDamping=true;
    controls.dampingFactor=0.08;
    controls.screenSpacePanning=true;
    controls.enableZoom=false;
    controls.rotateSpeed=0.8;
    controls.minDistance=minCameraDistance;
    controls.maxDistance=sceneViewMaxDistance;
    controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};
    controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN};
    camera.position.copy(target).addScaledVector(defaultDirection,defaultDistance);
    controls.update();
    let targetDist=null;

    function setDefaultCamera(){
      target.set(center.x,1100,center.z);
      controls.target.copy(target);
      camera.position.copy(target).addScaledVector(defaultDirection,defaultDistance);
      controls.update();
      targetDist=null;
    }
    function resize(){
      const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    resize();
    const groups={walls:wallGroup,floor:floorGroup,windows:windowGroup,doors:doorGroup,furniture:furnitureGroup,rooms:roomGroup,markers:markerGroup};
    document.querySelectorAll("[data-model-layer]").forEach(input=>{
      const group=groups[input.dataset.modelLayer];
      if(group)group.visible=input.checked;
      input.addEventListener("change",()=>{if(group)group.visible=input.checked;});
    });

    canvas.addEventListener("wheel",ev=>{
      ev.preventDefault();
      const direction=new THREE.Vector3().subVectors(camera.position,controls.target);
      const distance=direction.length();
      const factor=Math.exp(ev.deltaY*0.0012);
      targetDist=THREE.MathUtils.clamp(distance*factor,minCameraDistance,sceneViewMaxDistance);
    },{passive:false});

    document.getElementById("modelReset")?.addEventListener("click",setDefaultCamera);
    document.getElementById("modelTop")?.addEventListener("click",()=>{
      const topTarget=new THREE.Vector3(center.x,0,center.z);
      const topDistance=Math.max(width,depth)*1.48;
      controls.target.copy(topTarget);
      // A tiny horizontal offset avoids the singularity at the exact polar axis.
      camera.position.set(topTarget.x,topTarget.y+topDistance,topTarget.z+topDistance*0.002);
      controls.update();
      targetDist=null;
    });

    const areaPanel=document.getElementById("modelAreaPanel");
    const areaToggle=document.getElementById("modelAreaToggle");
    const areaSelectionTitle=document.getElementById("modelAreaSelectionTitle");
    const areaSelectionValue=document.getElementById("modelAreaSelectionValue");
    const areaRows=document.getElementById("modelAreaRows");
    const areaTotals=document.getElementById("modelAreaTotals");
    const formatArea=value=>Number(value).toFixed(2).replace(".",",");
    const roomById=new Map((data.rooms||[]).map(room=>[room.id,room]));
    let selectedRoomIds=[];
    if(areaRows){
      let floorTotal=0,wallTotal=0;
      for(const room of data.rooms||[]){
        const metric=roomMetrics.get(room.id);
        if(!metric)continue;
        floorTotal+=metric.floorM2;
        wallTotal+=metric.wallM2;
        const row=document.createElement("tr");
        row.dataset.roomId=room.id;
        const nameCell=document.createElement("td");
        nameCell.textContent=room.name||"Комната";
        const floorCell=document.createElement("td");
        floorCell.textContent=formatArea(metric.floorM2)+" м²";
        const wallCell=document.createElement("td");
        wallCell.textContent=formatArea(metric.wallM2)+" м²";
        row.append(nameCell,floorCell,wallCell);
        areaRows.appendChild(row);
      }
      if(areaTotals){
        const totalRow=document.createElement("tr");
        const label=document.createElement("th");
        label.textContent="Итого по комнатам";
        const floorCell=document.createElement("td");
        floorCell.textContent=formatArea(floorTotal)+" м²";
        const wallCell=document.createElement("td");
        wallCell.textContent=formatArea(wallTotal)+" м²";
        totalRow.append(label,floorCell,wallCell);
        areaTotals.appendChild(totalRow);
      }
    }
    function openAreaPanel(){
      if(areaPanel)areaPanel.hidden=false;
      if(areaToggle)areaToggle.setAttribute("aria-expanded","true");
    }
    function selectRoomAreas(mode,roomIds){
      const validIds=[...new Set(roomIds||[])].filter(id=>roomById.has(id));
      selectedRoomIds=validIds;
      for(const [roomId,material] of roomFloorMaterials){
        material.opacity=validIds.includes(roomId)?0.22:0.001;
      }
      if(areaRows){
        areaRows.querySelectorAll("tr[data-room-id]").forEach(row=>{
          row.classList.toggle("is-selected",validIds.includes(row.dataset.roomId));
        });
      }
      if(!areaSelectionTitle||!areaSelectionValue)return;
      if(mode==="floor"&&validIds.length){
        const room=roomById.get(validIds[0]),metric=roomMetrics.get(validIds[0]);
        areaSelectionTitle.textContent="Пол комнаты · "+(room.name||"Комната");
        areaSelectionValue.textContent=formatArea(metric.floorM2)+" м²";
      }else if(mode==="wall"&&validIds.length){
        const rooms=validIds.map(id=>roomById.get(id));
        areaSelectionTitle.textContent=validIds.length>1
          ?"Общая стена · "+rooms.map(room=>room.name||"Комната").join(" / ")
          :"Стены комнаты · "+(rooms[0].name||"Комната");
        areaSelectionValue.textContent=rooms.map(room=>{
          const metric=roomMetrics.get(room.id);
          return (room.name||"Комната")+": "+formatArea(metric.wallM2)+" м²";
        }).join(" · ");
      }else{
        areaSelectionTitle.textContent="Стена без привязки к комнате";
        areaSelectionValue.textContent="В OpenPlan3D для этого сегмента не назначена именованная комната.";
      }
      openAreaPanel();
    }
    if(areaToggle&&areaPanel){
      areaToggle.addEventListener("click",()=>{
        const opening=areaPanel.hidden;
        areaPanel.hidden=!opening;
        areaToggle.setAttribute("aria-expanded",String(opening));
      });
    }
    const areaRaycaster=new THREE.Raycaster();
    const areaPointer=new THREE.Vector2();
    let areaPointerDown=null;
    canvas.addEventListener("pointerdown",event=>{
      if(event.button!==0||!event.isPrimary)return;
      areaPointerDown={pointerId:event.pointerId,x:event.clientX,y:event.clientY};
    });
    canvas.addEventListener("pointerup",event=>{
      const start=areaPointerDown;
      areaPointerDown=null;
      if(!start||start.pointerId!==event.pointerId)return;
      if(Math.hypot(event.clientX-start.x,event.clientY-start.y)>5)return;
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      areaPointer.x=((event.clientX-rect.left)/rect.width)*2-1;
      areaPointer.y=-((event.clientY-rect.top)/rect.height)*2+1;
      areaRaycaster.setFromCamera(areaPointer,camera);
      const hits=[];
      const wallPickingEnabled=wallGroup.visible&&(!wallOpacityInput||Number(wallOpacityInput.value)>0);
      if(wallPickingEnabled){
        for(const hit of areaRaycaster.intersectObjects(wallGroup.children,false)){
          hits.push({distance:hit.distance,type:"wall",roomIds:hit.object.userData.roomIds||[]});
        }
      }
      if(floorGroup.visible){
        for(const hit of areaRaycaster.intersectObjects(roomFloorGroup.children,false)){
          hits.push({distance:hit.distance,type:"floor",roomId:hit.object.userData.roomId});
        }
      }
      hits.sort((a,b)=>a.distance-b.distance);
      const hit=hits[0];
      if(!hit)return;
      if(hit.type==="wall")selectRoomAreas("wall",hit.roomIds);
      else selectRoomAreas("floor",[hit.roomId]);
    });
    canvas.addEventListener("pointercancel",()=>{areaPointerDown=null;});

    if("ResizeObserver" in window)new ResizeObserver(resize).observe(viewport);
    else window.addEventListener("resize",resize);
    function animate(){
      requestAnimationFrame(animate);
      if(targetDist!==null){
        const direction=new THREE.Vector3().subVectors(camera.position,controls.target);
        const currentDistance=direction.length();
        const nextDistance=THREE.MathUtils.lerp(currentDistance,targetDist,0.15);
        if(Math.abs(nextDistance-targetDist)<0.5)targetDist=null;
        camera.position.copy(controls.target).addScaledVector(direction.normalize(),nextDistance);
      }
      controls.update();
      renderer.render(scene,camera);
    }
    animate();
    if(loading)loading.hidden=true;
    function syncTheme(){
      const dark=isDark();scene.background=new THREE.Color(dark?0x111a15:0xdfe7e0);
      floorMat.color.setHex(dark?0x4a514b:0xc9cfc5);
      loadBearingMaterial.color.setHex(dark?0xe36a62:0xb9363f);
      nonLoadBearingMaterial.color.setHex(dark?0x55a9df:0x176fae);
    }
    syncTheme();window.addEventListener("hrushevka-theme-change",syncTheme);
  }catch(err){
    console.error("Hrushevka 3D viewer:",err);
    if(loading)loading.hidden=true;
    if(errorBox){
      const detail=err&&err.message?err.message:String(err);
      errorBox.textContent="Не удалось запустить 3D-сцену.\nПричина: "+detail+"\nПроверьте поддержку WebGL 2 и аппаратное ускорение браузера.";
      errorBox.hidden=false;
    }
  }
})();
