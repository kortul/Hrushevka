import { OrbitControls } from "./vendor/OrbitControls.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";

// Three.js is bundled locally to avoid third-party CDN/network failures.

(async function initApartmentViewer(){
  const canvas=document.getElementById("apartmentCanvas");
  const viewport=document.getElementById("apartmentViewport");
  const loading=document.getElementById("modelLoading");
  const errorBox=document.getElementById("modelError");
  const designNotice=document.getElementById("designNotice");
  const initialMode=new URLSearchParams(window.location.search).get("mode");
  const isDesignMode=initialMode==="design";
  const isKitchenMode=initialMode==="kitchen";
  document.body.dataset.viewMode=isDesignMode?"design":isKitchenMode?"kitchen":"asbuilt";
  if(!canvas||!viewport)return;

  try{
    // Load the bundled library inside the error boundary so import failures are shown in the viewer.
    const THREE = await import("./vendor/three.module.min.js");
    const response=await fetch("./model-data.json",{cache:"no-cache"});
    if(!response.ok)throw new Error("model-data.json: "+response.status);
    const data=await response.json();
    // 235 cm is the default room height; rooms can override it with measured values.
    data.metadata=data.metadata||{};
    const wallHeightMm=Number(data.metadata.wallHeightMm)||2350;
    data.metadata.wallHeightMm=wallHeightMm;
    const {createKitchenOptionLayers,deriveKitchenWindowFeature,deriveBedroomWindowFeature}=await import("./kitchen-options.js?v=20270102-kitchen-wall-face-1");
    const kitchenWindowFeature=deriveKitchenWindowFeature(data);
    const bedroomWindowFeature=deriveBedroomWindowFeature(data);
    const windowNicheFeatures=[kitchenWindowFeature,bedroomWindowFeature].filter(Boolean);
    const windowNicheFeatureByWindowId=new Map(windowNicheFeatures.map(feature=>[feature.windowId,feature]));
    const kitchenRoomData=(data.rooms||[]).find(room=>room.name==="Кухня");
    const bathroomRoomData=(data.rooms||[]).find(room=>room.name==="Ванна");
    const kitchenBathroomRoomIds=new Set([kitchenRoomData?.id,bathroomRoomData?.id].filter(Boolean));
    if(isDesignMode&&loading){
      const loadingTitle=loading.querySelector("strong");
      const loadingNote=loading.querySelector("small");
      if(loadingTitle)loadingTitle.textContent="Загружаем дизайн-проект";
      if(loadingNote)loadingNote.textContent="Отдельная 3D-сцена · версия Astra";
    }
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
    const floorGroup=new THREE.Group(),wallGroup=new THREE.Group(),windowGroup=new THREE.Group(),doorGroup=new THREE.Group(),furnitureGroup=new THREE.Group(),ceilingBeamGroup=new THREE.Group(),roomGroup=new THREE.Group(),markerGroup=new THREE.Group(),roomFloorGroup=new THREE.Group(),kitchenFocusFloorGroup=new THREE.Group(),dimension3DGroup=new THREE.Group(),dimension2DGroup=new THREE.Group(),wallSelectionHighlightGroup=new THREE.Group();
    wallSelectionHighlightGroup.name="selected-wall-highlight";
    roomGroup.visible=false;
    dimension3DGroup.visible=false;
    dimension2DGroup.visible=false;
    const asBuiltGroup=new THREE.Group();
    asBuiltGroup.add(floorGroup,wallGroup,windowGroup,doorGroup,furnitureGroup,ceilingBeamGroup,roomGroup,markerGroup,roomFloorGroup,kitchenFocusFloorGroup,dimension3DGroup,dimension2DGroup,wallSelectionHighlightGroup);
    kitchenFocusFloorGroup.visible=false;
    asBuiltGroup.visible=!isDesignMode;
    scene.add(asBuiltGroup);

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
    const skirtingMaterial=new THREE.MeshStandardMaterial({color:0x8e806e,roughness:0.88});
    const glassMaterial=new THREE.MeshPhysicalMaterial({color:0x75b9d1,roughness:0.18,metalness:0.08,transparent:true,opacity:0.62,transmission:0.12});
    const frameMaterial=new THREE.MeshStandardMaterial({color:0xd3ddd8,roughness:0.5});
    const furnitureMaterials={
      sofa:new THREE.MeshStandardMaterial({color:0x647e79,roughness:0.95}),
      bathtub:new THREE.MeshStandardMaterial({color:0xd8ded9,roughness:0.34}),
      sink_b:new THREE.MeshStandardMaterial({color:0x9daea5,roughness:0.62}),
      toilet:new THREE.MeshStandardMaterial({color:0xe2e6df,roughness:0.32}),
      washer_dryer:new THREE.MeshStandardMaterial({color:0xd9dedb,roughness:0.68}),
      wardrobe:new THREE.MeshStandardMaterial({color:0x958b7a,roughness:0.82}),
      armchair:new THREE.MeshStandardMaterial({color:0x647e79,roughness:0.95})
    };
    scene.add(new THREE.HemisphereLight(0xe9f4ed,0x27342d,2.0));
    const key=new THREE.DirectionalLight(0xfff0d9,2.1);key.position.set(-4500,9000,5200);scene.add(key);
    const fill=new THREE.DirectionalLight(0x9ec5d5,0.75);fill.position.set(6000,4200,-6000);scene.add(fill);

    const floorMat=new THREE.MeshStandardMaterial({color:0x4a514b,roughness:0.94});
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(width+360,depth+360),floorMat);
    floor.rotation.x=-Math.PI/2;floor.position.set(center.x,-42,center.z);floorGroup.add(floor);
    const gridGroup=new THREE.Group();
    floorGroup.add(gridGroup);
    const gridMinorMaterial=new THREE.LineBasicMaterial({color:0x34433a,transparent:true,opacity:0.72,depthTest:true});
    const gridMajorMaterial=new THREE.LineBasicMaterial({color:0x62766a,transparent:true,opacity:0.82,depthTest:true});

    const wallById=new Map(data.walls.map(w=>[w.id,w]));
    const doorById=new Map((data.doors||[]).map(door=>[door.id,door]));
    const wallRoomMap=new Map();
    for(const room of data.rooms||[]){
      for(const wallId of room.walls||[]){
        if(!wallRoomMap.has(wallId))wallRoomMap.set(wallId,[]);
        wallRoomMap.get(wallId).push(room.id);
      }
    }
    const roomCeilingHeightMmById=new Map((data.rooms||[]).map(room=>[
      room.id,Math.max(1,Number(room.ceilingHeightCm)||wallHeightMm/10)*10
    ]));
    const getRoomCeilingHeightMm=roomId=>roomCeilingHeightMmById.get(roomId)||wallHeightMm;
    const getWallHeightMm=wallId=>{
      const adjacentRoomIds=wallRoomMap.get(wallId)||[];
      return adjacentRoomIds.length?Math.max(...adjacentRoomIds.map(getRoomCeilingHeightMm)):wallHeightMm;
    };
    const measurementWallHeightM=wallHeightMm/1000;
    function getWallOpeningAreas(wallId,wallLengthCm,roomHeightMm=wallHeightMm){
      const roomHeightM=roomHeightMm/1000;
      const widthWithinWall=(opening)=>{
        const centerCm=Math.max(0,Math.min(1,Number(opening.position)||0))*wallLengthCm;
        const halfWidthCm=Math.max(0,Number(opening.widthCm)||0)/2;
        return Math.max(0,Math.min(wallLengthCm,centerCm+halfWidthCm)-Math.max(0,centerCm-halfWidthCm));
      };
      const doorM2=(data.doors||[]).filter(item=>item.wallId===wallId).reduce((sum,door)=>{
        const widthM=widthWithinWall(door)/100;
        const bottomM=Math.max(0,Number(door.bottomOffsetCm)||0)/100;
        const topM=Math.min(roomHeightM,bottomM+Math.max(0,Number(door.heightCm)||0)/100);
        return sum+widthM*Math.max(0,topM-bottomM);
      },0);
      const windowM2=(data.windows||[]).filter(item=>item.wallId===wallId).reduce((sum,window)=>{
        const widthM=widthWithinWall(window)/100;
        const nicheFeature=windowNicheFeatureByWindowId.get(window.id);
        const sillCm=nicheFeature?Number(nicheFeature.sillHeightMm)/10:(Number(window.sillHeightCm)||0);
        const bottomM=Math.max(0,sillCm)/100;
        const topM=Math.min(roomHeightM,bottomM+Math.max(0,Number(window.heightCm)||0)/100);
        return sum+widthM*Math.max(0,topM-bottomM);
      },0);
      return {doorM2,windowM2};
    }
    const roomMetrics=new Map();
    for(const room of data.rooms||[]){
      const roomWallIds=new Set(room.walls||[]);
      let grossWallM2=0,doorDeductionM2=0,windowDeductionM2=0;
      for(const wallId of roomWallIds){
        const wall=wallById.get(wallId);
        if(!wall)continue;
        const wallLengthCm=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
        const roomHeightMm=getRoomCeilingHeightMm(room.id);
        grossWallM2+=(wallLengthCm/100)*(roomHeightMm/1000);
        const openings=getWallOpeningAreas(wallId,wallLengthCm,roomHeightMm);
        doorDeductionM2+=openings.doorM2;
        windowDeductionM2+=openings.windowM2;
      }
      roomMetrics.set(room.id,{
        floorM2:Number(room.areaM2)||0,
        grossWallM2,
        doorDeductionM2,
        windowDeductionM2,
        wallM2:Math.max(0,grossWallM2-doorDeductionM2-windowDeductionM2)
      });
    }

    function wallBox(group,x,z,y,along,height,thick,angle,material){
      if(along<2||height<2||thick<2)return;
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(along,height,thick),material);
      mesh.position.set(x,y,z);mesh.rotation.y=angle;group.add(mesh);
    }

    // Ceiling beams are independent 3D solids: the top face meets the measured ceiling,
    // while the lower face shows the reported drop into the room.
    const ceilingBeamMaterial=new THREE.MeshStandardMaterial({color:0xd5d3c9,roughness:0.93,metalness:0});
    for(const beamData of data.ceilingBeams||[]){
      const x1=beamData.start.x*10,z1=beamData.start.y*10;
      const x2=beamData.end.x*10,z2=beamData.end.y*10;
      const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz);
      const drop=Math.max(1,Number(beamData.dropCm)||0)*10;
      const beamWidth=Math.max(1,Number(beamData.widthCm)||0)*10;
      const topHeight=Math.max(1,Number(beamData.ceilingHeightCm)||wallHeightMm/10)*10;
      if(len<1||drop<1||beamWidth<1)continue;
      const angle=-Math.atan2(dz,dx);
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(len,drop,beamWidth),ceilingBeamMaterial);
      mesh.position.set((x1+x2)/2,topHeight-drop/2,(z1+z2)/2);
      mesh.rotation.y=angle;
      mesh.name=beamData.id||"ceiling-beam";
      mesh.userData.roomIds=[beamData.roomId].filter(Boolean);
      mesh.userData.ceilingBeam=beamData;
      ceilingBeamGroup.add(mesh);
    }

    // OpenPlan3D source Y is mirrored for the v0.3 north-up plan; north is -Z in this scene.
    for(const wall of data.walls){
      const wallChildStart=wallGroup.children.length;
      const doorChildStart=doorGroup.children.length;
      const windowChildStart=windowGroup.children.length;
      const wallRoomIds=wallRoomMap.get(wall.id)||[];
      const x1=wall.start.x*10,z1=wall.start.y*10;
      const dx=(wall.end.x-wall.start.x)*10,dz=(wall.end.y-wall.start.y)*10;
      const len=Math.hypot(dx,dz);if(len<1)continue;
      const ux=dx/len,uz=dz/len,angle=-Math.atan2(dz,dx),thick=wall.thicknessCm*10;
      const height=getWallHeightMm(wall.id);
      const openings=[];
      for(const d of data.doors.filter(x=>x.wallId===wall.id)){
        const c=d.position*len,w=d.widthCm*10;
        const bottomOffsetMm=Math.max(0,Number(d.bottomOffsetCm)||0)*10;
        const doorHeightMm=Math.max(0,Number(d.heightCm)||0)*10;
        const y0=Math.min(height,bottomOffsetMm);
        openings.push({u0:Math.max(0,c-w/2),u1:Math.min(len,c+w/2),y0,y1:Math.min(height,y0+doorHeightMm),kind:"door",bottomOffsetMm,doorId:d.id,doorLabel:d.label||"Дверь"});
      }
      for(const w of data.windows.filter(x=>x.wallId===wall.id)){
        const c=w.position*len,ww=w.widthCm*10;
        const nicheFeature=windowNicheFeatureByWindowId.get(w.id);
        const sill=nicheFeature?nicheFeature.sillHeightMm:w.sillHeightCm*10;
        openings.push({u0:Math.max(0,c-ww/2),u1:Math.min(len,c+ww/2),y0:sill,y1:Math.min(height,sill+w.heightCm*10),kind:"window",windowId:w.id});
      }
      for(const nicheFeature of windowNicheFeatures){
        const parallel=Math.abs(ux*nicheFeature.tangent.x+uz*nicheFeature.tangent.z)>0.999;
        const lineDistance=Math.abs((x1-nicheFeature.linePoint.x)*nicheFeature.interiorNormal.x+
          (z1-nicheFeature.linePoint.z)*nicheFeature.interiorNormal.z);
        if(parallel&&lineDistance<15){
          const a=(nicheFeature.nicheStart.x-x1)*ux+(nicheFeature.nicheStart.z-z1)*uz;
          const b=(nicheFeature.nicheEnd.x-x1)*ux+(nicheFeature.nicheEnd.z-z1)*uz;
          const u0=Math.max(0,Math.min(a,b)),u1=Math.min(len,Math.max(a,b));
          if(u1-u0>1&&nicheFeature.nicheTopY>0){
            openings.push({u0,u1,y0:0,y1:Math.min(height,nicheFeature.nicheTopY),kind:"radiator-niche"});
          }
        }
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
        if(o.kind==="radiator-niche")continue;
        const mid=(o.u0+o.u1)/2,px=x1+ux*mid,pz=z1+uz*mid,ow=o.u1-o.u0;
        if(o.kind==="door"){
          const openingDoorChildStart=doorGroup.children.length;
          const openingHeight=o.y1-o.y0;
          const leafW=Math.max(ow-55,90),leafH=Math.max(openingHeight-35,100);
          if(o.bottomOffsetMm>0){
            wallBox(doorGroup,px,pz,o.bottomOffsetMm/2,ow,o.bottomOffsetMm,thick+20,angle,skirtingMaterial);
          }
          wallBox(doorGroup,px,pz,o.y0+leafH/2,leafW,leafH,28,angle,doorMaterial);
          for(const mesh of doorGroup.children.slice(openingDoorChildStart)){
            mesh.userData.doorId=o.doorId;
            mesh.userData.doorLabel=o.doorLabel;
          }
        }else{
          const nicheFeature=windowNicheFeatureByWindowId.get(o.windowId);
          const moveX=nicheFeature?nicheFeature.windowOffset.x:0;
          const moveZ=nicheFeature?nicheFeature.windowOffset.z:0;
          const frameX=px+moveX,frameZ=pz+moveZ;
          const wh=o.y1-o.y0,frame=34;
          wallBox(windowGroup,frameX,frameZ,(o.y0+o.y1)/2,Math.max(ow-46,40),Math.max(wh-46,40),18,angle,glassMaterial);
          wallBox(windowGroup,x1+ux*(o.u0+frame/2)+moveX,z1+uz*(o.u0+frame/2)+moveZ,(o.y0+o.y1)/2,frame,wh,52,angle,frameMaterial);
          wallBox(windowGroup,x1+ux*(o.u1-frame/2)+moveX,z1+uz*(o.u1-frame/2)+moveZ,(o.y0+o.y1)/2,frame,wh,52,angle,frameMaterial);
          wallBox(windowGroup,frameX,frameZ,o.y0+frame/2,ow,frame,52,angle,frameMaterial);
          wallBox(windowGroup,frameX,frameZ,o.y1-frame/2,ow,frame,52,angle,frameMaterial);
        }
      }
      for(const mesh of doorGroup.children.slice(doorChildStart)){
        mesh.userData.wallId=wall.id;mesh.userData.roomIds=wallRoomIds;
      }
      for(const mesh of windowGroup.children.slice(windowChildStart)){
        mesh.userData.wallId=wall.id;mesh.userData.roomIds=wallRoomIds;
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
      badge.userData.roomId=room.id;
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
    const roomPlanPolygons=[];
    const roomPointsById=new Map();
    function pointInPolygon(x,y,points){
      let inside=false;
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const a=points[i],b=points[j];
        const crosses=((a.y>y)!==(b.y>y))&&(x<(b.x-a.x)*(y-a.y)/(b.y-a.y+1e-12)+a.x);
        if(crosses)inside=!inside;
      }
      return inside;
    }
    function roomIdsAtPoint(x,y){
      const ids=[];
      for(const [id,points] of roomPointsById){
        if(pointInPolygon(x,y,points))ids.push(id);
      }
      return ids;
    }
    for(const room of data.rooms||[]){
      const points=roomBoundaryPoints(room);
      if(!points)continue;
      roomPointsById.set(room.id,points);
      roomPlanPolygons.push(points.map(point=>({x:point.x*10,z:point.y*10})));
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
      if(kitchenBathroomRoomIds.has(room.id)){
        const focusFloor=new THREE.Mesh(
          geometry.clone(),
          new THREE.MeshStandardMaterial({color:0x59645b,roughness:0.96,metalness:0,side:THREE.DoubleSide})
        );
        focusFloor.position.set(0,-28,0);
        focusFloor.name="kitchen-focus-floor-"+room.id;
        focusFloor.userData.roomId=room.id;
        kitchenFocusFloorGroup.add(focusFloor);
      }
    }

    function mergeGridIntervals(intervals){
      const sorted=intervals.filter(item=>item[1]-item[0]>8).sort((a,b)=>a[0]-b[0]);
      const merged=[];
      for(const interval of sorted){
        const last=merged[merged.length-1];
        if(last&&interval[0]<=last[1]+4)last[1]=Math.max(last[1],interval[1]);
        else merged.push([interval[0],interval[1]]);
      }
      return merged;
    }
    function polygonLineIntervals(poly,fixed,isVertical){
      const intersections=[];
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length];
        const av=isVertical?a.x:a.z,bv=isVertical?b.x:b.z;
        if((av<=fixed&&bv>fixed)||(bv<=fixed&&av>fixed)){
          const t=(fixed-av)/(bv-av);
          const au=isVertical?a.z:a.x,bu=isVertical?b.z:b.x;
          intersections.push(au+(bu-au)*t);
        }
      }
      intersections.sort((a,b)=>a-b);
      const intervals=[];
      for(let i=0;i+1<intersections.length;i+=2)intervals.push([intersections[i],intersections[i+1]]);
      return intervals;
    }
    function buildClippedGrid(polygons){
      if(!polygons.length)return;
      const all=polygons.flat();
      const bounds={
        minX:Math.min(...all.map(p=>p.x)),maxX:Math.max(...all.map(p=>p.x)),
        minZ:Math.min(...all.map(p=>p.z)),maxZ:Math.max(...all.map(p=>p.z))
      };
      const spacing=200;
      const minor=[],major=[];
      const append=(target,x1,z1,x2,z2)=>target.push(x1,-34,z1,x2,-34,z2);
      for(let x=Math.ceil(bounds.minX/spacing)*spacing;x<=bounds.maxX;x+=spacing){
        const intervals=mergeGridIntervals(polygons.flatMap(poly=>polygonLineIntervals(poly,x,true)));
        const target=Math.abs(x/1000-Math.round(x/1000))<0.00001?major:minor;
        for(const [z1,z2] of intervals)append(target,x,z1,x,z2);
      }
      for(let z=Math.ceil(bounds.minZ/spacing)*spacing;z<=bounds.maxZ;z+=spacing){
        const intervals=mergeGridIntervals(polygons.flatMap(poly=>polygonLineIntervals(poly,z,false)));
        const target=Math.abs(z/1000-Math.round(z/1000))<0.00001?major:minor;
        for(const [x1,x2] of intervals)append(target,x1,z,x2,z);
      }
      function addGridLines(values,material){
        if(!values.length)return;
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute("position",new THREE.Float32BufferAttribute(values,3));
        gridGroup.add(new THREE.LineSegments(geometry,material));
      }
      addGridLines(minor,gridMinorMaterial);
      addGridLines(major,gridMajorMaterial);
    }
    buildClippedGrid(roomPlanPolygons);

    // Dimension graphics use the wall coordinates, not rounded screen positions.
    const dimensionLineMaterials=new Map();
    function dimensionLineMaterial(color){
      if(!dimensionLineMaterials.has(color)){
        dimensionLineMaterials.set(color,new THREE.LineBasicMaterial({
          color,transparent:true,opacity:0.94,depthTest:false,depthWrite:false
        }));
      }
      return dimensionLineMaterials.get(color);
    }
    function addDimensionLine(group,a,b,color){
      const geometry=new THREE.BufferGeometry().setFromPoints([a,b]);
      const line=new THREE.Line(geometry,dimensionLineMaterial(color));
      line.renderOrder=30;group.add(line);
      return line;
    }
    function makeDimensionLabel(text,color,width){
      const labelCanvas=document.createElement("canvas");
      labelCanvas.width=320;labelCanvas.height=88;
      const ctx=labelCanvas.getContext("2d");
      if(!ctx)return null;
      ctx.fillStyle="rgba(13,20,16,0.94)";
      const cssColor=typeof color==="number"?"#"+color.toString(16).padStart(6,"0"):color;
      ctx.strokeStyle=cssColor;ctx.lineWidth=5;
      ctx.beginPath();ctx.roundRect(4,4,312,80,14);ctx.fill();ctx.stroke();
      ctx.fillStyle="#f5f8f4";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.font="700 34px Arial, sans-serif";ctx.fillText(text,160,45,286);
      const texture=new THREE.CanvasTexture(labelCanvas);texture.colorSpace=THREE.SRGBColorSpace;
      const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
      const sprite=new THREE.Sprite(material);
      const labelWidth=width||Math.max(360,Math.min(760,text.length*62+100));
      sprite.scale.set(labelWidth,labelWidth*0.275,1);
      sprite.renderOrder=31;
      return sprite;
    }
    const formatCentimetres=value=>{
      const rounded=Math.round(value*10)/10;
      return (Number.isInteger(rounded)?String(rounded):rounded.toFixed(1).replace(".",",")) ;
    };
    function addPlanDimension(group,dimensionStart,dimensionEnd,referenceStart,referenceEnd,y,label,color,labelWidth){
      const a=new THREE.Vector3(dimensionStart.x,y,dimensionStart.z);
      const b=new THREE.Vector3(dimensionEnd.x,y,dimensionEnd.z);
      const ra=new THREE.Vector3(referenceStart.x,y,referenceStart.z);
      const rb=new THREE.Vector3(referenceEnd.x,y,referenceEnd.z);
      addDimensionLine(group,ra,a,color);
      addDimensionLine(group,rb,b,color);
      addDimensionLine(group,a,b,color);
      const direction=new THREE.Vector2(b.x-a.x,b.z-a.z).normalize();
      const perpendicular=new THREE.Vector2(-direction.y,direction.x);
      const tick=58;
      for(const point of [a,b]){
        const v=new THREE.Vector3(perpendicular.x*tick,0,perpendicular.y*tick);
        addDimensionLine(group,point.clone().sub(v),point.clone().add(v),color);
      }
      const sprite=makeDimensionLabel(label,color,labelWidth);
      if(sprite){
        sprite.position.set((a.x+b.x)/2,y+65,(a.z+b.z)/2);
        group.add(sprite);
      }
    }
    function outwardWallNormal(wall){
      const dx=(wall.end.x-wall.start.x),dz=(wall.end.y-wall.start.y);
      const length=Math.hypot(dx,dz)||1;
      let nx=-dz/length,nz=dx/length;
      const midX=(wall.start.x+wall.end.x)*5,midZ=(wall.start.y+wall.end.y)*5;
      if(nx*(center.x-midX)+nz*(center.z-midZ)>0){nx=-nx;nz=-nz;}
      return {x:nx,z:nz};
    }
    function buildDimensionLayer(group,y,is3D){
      const verifiedDimensionColor=0x39c879;
      const pendingDimensionColor=0xf0a34a;
      const wallColor=pendingDimensionColor,doorColor=pendingDimensionColor;
      const windowColor=pendingDimensionColor,overallColor=pendingDimensionColor;
      for(const measurement of data.features?.verifiedInteriorMeasurements||[]){
        if(measurement.status!=="verified"||!measurement.start||!measurement.end)continue;
        const a={x:measurement.start.x*10,z:measurement.start.y*10};
        const b={x:measurement.end.x*10,z:measurement.end.y*10};
        const offset={x:(Number(measurement.offsetCm?.x)||0)*10,z:(Number(measurement.offsetCm?.y)||0)*10};
        addPlanDimension(group,
          {x:a.x+offset.x,z:a.z+offset.z},
          {x:b.x+offset.x,z:b.z+offset.z},
          a,b,y,String(measurement.label||formatCentimetres(Number(measurement.valueMm)/10)+" см"),
          verifiedDimensionColor,1050);
      }
      for(const measurement of data.features?.verifiedElectricalMeasurements||[]){
        if(!is3D||measurement.status!=="verified"||!measurement.symbolId)continue;
        const symbol=(data.symbols||[]).find(item=>item.id===measurement.symbolId);
        if(!symbol?.position)continue;
        const x=symbol.position.x*10,z=symbol.position.y*10;
        const ceilingY=wallHeightMm;
        const mountY=ceilingY-Number(measurement.ceilingClearanceMm||0);
        const dimensionX=x+150;
        const a=new THREE.Vector3(x,mountY,z),b=new THREE.Vector3(x,ceilingY,z);
        const da=new THREE.Vector3(dimensionX,mountY,z),db=new THREE.Vector3(dimensionX,ceilingY,z);
        addDimensionLine(group,a,da,verifiedDimensionColor);
        addDimensionLine(group,b,db,verifiedDimensionColor);
        addDimensionLine(group,da,db,verifiedDimensionColor);
        for(const point of [da,db]){
          addDimensionLine(group,new THREE.Vector3(point.x-48,point.y,point.z),new THREE.Vector3(point.x+48,point.y,point.z),verifiedDimensionColor);
        }
        const label=makeDimensionLabel(String(measurement.label||"66 см от потолка"),verifiedDimensionColor,760);
        if(label){label.position.set(dimensionX+250,(mountY+ceilingY)/2,z);group.add(label);}
      }
      (data.walls||[]).forEach((wall,index)=>{
        const x1=wall.start.x*10,z1=wall.start.y*10,x2=wall.end.x*10,z2=wall.end.y*10;
        const lengthCm=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
        if(lengthCm<2)return;
        const wallHasVerifiedDimension=(data.features?.verifiedInteriorMeasurements||[]).some(measurement=>{
          if(measurement.status!=="verified"||!measurement.start||!measurement.end)return false;
          const ax=measurement.start.x,ay=measurement.start.y,bx=measurement.end.x,by=measurement.end.y;
          const direct=Math.hypot(wall.start.x-ax,wall.start.y-ay)<0.1&&Math.hypot(wall.end.x-bx,wall.end.y-by)<0.1;
          const reverse=Math.hypot(wall.start.x-bx,wall.start.y-by)<0.1&&Math.hypot(wall.end.x-ax,wall.end.y-ay)<0.1;
          return direct||reverse;
        });
        if(wallHasVerifiedDimension)return; // Avoid duplicating an explicit green measured dimension.
        const normal=outwardWallNormal(wall),offset=430+(index%3)*95;
        addPlanDimension(group,
          {x:x1+normal.x*offset,z:z1+normal.z*offset},
          {x:x2+normal.x*offset,z:z2+normal.z*offset},
          {x:x1,z:z1},{x:x2,z:z2},y,formatCentimetres(lengthCm)+" см",wallColor,
          Math.max(620,Math.min(900,lengthCm*7.5)));
      });
      for(const wall of data.walls||[]){
        const dx=(wall.end.x-wall.start.x),dz=(wall.end.y-wall.start.y);
        const lengthCm=Math.hypot(dx,dz);if(lengthCm<2)continue;
        const ux=dx/lengthCm,uz=dz/lengthCm,normal=outwardWallNormal(wall);
        for(const door of (data.doors||[]).filter(item=>item.wallId===wall.id)){
          const centerCm=Number(door.position)*lengthCm,half=(Number(door.widthCm)||0)/2;
          const startCm=Math.max(0,centerCm-half),endCm=Math.min(lengthCm,centerCm+half);
          const refStart={x:(wall.start.x+ux*startCm)*10,z:(wall.start.y+uz*startCm)*10};
          const refEnd={x:(wall.start.x+ux*endCm)*10,z:(wall.start.y+uz*endCm)*10};
          const offset=-245;
          const currentDoorColor=door.measurementStatus==="verified"?verifiedDimensionColor:pendingDimensionColor;
          addPlanDimension(group,
            {x:refStart.x+normal.x*offset,z:refStart.z+normal.z*offset},
            {x:refEnd.x+normal.x*offset,z:refEnd.z+normal.z*offset},
            refStart,refEnd,y,
            "Д "+formatCentimetres(endCm-startCm)+"×"+formatCentimetres(Number(door.heightCm)||0)+" см"+
              (Number(door.bottomOffsetCm)>0?" · низ +"+formatCentimetres(Number(door.bottomOffsetCm))+" см":""),
            currentDoorColor,1000);
        }
        for(const window of (data.windows||[]).filter(item=>item.wallId===wall.id)){
          const centerCm=Number(window.position)*lengthCm,half=(Number(window.widthCm)||0)/2;
          const startCm=Math.max(0,centerCm-half),endCm=Math.min(lengthCm,centerCm+half);
          const refStart={x:(wall.start.x+ux*startCm)*10,z:(wall.start.y+uz*startCm)*10};
          const refEnd={x:(wall.start.x+ux*endCm)*10,z:(wall.start.y+uz*endCm)*10};
          const offset=-390;
          addPlanDimension(group,
            {x:refStart.x+normal.x*offset,z:refStart.z+normal.z*offset},
            {x:refEnd.x+normal.x*offset,z:refEnd.z+normal.z*offset},
            refStart,refEnd,y,
            "О "+formatCentimetres(endCm-startCm)+"×"+formatCentimetres(Number(window.heightCm)||0)+" см",
            windowColor,900);
          const nicheFeature=windowNicheFeatureByWindowId.get(window.id);
          const sillHeightMm=nicheFeature?nicheFeature.sillHeightMm:Number(window.sillHeightCm)*10;
          if(is3D&&sillHeightMm>0){
            const sillStatusColor=nicheFeature?verifiedDimensionColor:pendingDimensionColor;
            const sillLabel=makeDimensionLabel("П "+formatCentimetres(sillHeightMm/10)+" см",sillStatusColor,600);
            if(sillLabel){
              sillLabel.position.set((refStart.x+refEnd.x)/2,y+170,(refStart.z+refEnd.z)/2);
              group.add(sillLabel);
            }
          }
        }
      }
      // Overall apartment extents, placed outside the footprint.
      addPlanDimension(group,
        {x:minX,z:maxZ+1050},{x:maxX,z:maxZ+1050},
        {x:minX,z:maxZ},{x:maxX,z:maxZ},y,
        formatCentimetres((maxX-minX)/10)+" см",overallColor,850);
      addPlanDimension(group,
        {x:maxX+1050,z:minZ},{x:maxX+1050,z:maxZ},
        {x:maxX,z:minZ},{x:maxX,z:maxZ},y,
        formatCentimetres((maxZ-minZ)/10)+" см",overallColor,850);
      if(is3D){
        const x=minX-750,z=minZ-250;
        const a=new THREE.Vector3(x,0,z),b=new THREE.Vector3(x,measurementWallHeightM*1000,z);
        addDimensionLine(group,a,b,overallColor);
        const tick=65;
        for(const p of [a,b]){
          addDimensionLine(group,new THREE.Vector3(p.x-tick,p.y,p.z),new THREE.Vector3(p.x+tick,p.y,p.z),overallColor);
        }
        const label=makeDimensionLabel("В "+formatCentimetres(measurementWallHeightM*100)+" см",overallColor,700);
        if(label){label.position.set(x+180,measurementWallHeightM*500,z);group.add(label);}
      }
    }
    buildDimensionLayer(dimension3DGroup,(wallHeightMm)+220,true);
    buildDimensionLayer(dimension2DGroup,100,false);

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
    const lightLevel=Math.max(100,wallHeightMm)-90;
    for(const symbol of data.symbols||[]){
      const style=markerStyle[symbol.catalogId];if(!style||!symbol.position)continue;
      let y;
      if(symbol.catalogId==="sym_outlet"||symbol.catalogId==="sym_switch"){
        const wallHeight=wallHeightMm;
        const ceilingClearanceMm=Number(symbol.ceilingClearanceMm);
        y=Number.isFinite(ceilingClearanceMm)?Math.max(50,wallHeight-ceilingClearanceMm):Math.max(50,(Number(symbol.elevationCm)||90)*10);
      }else if(symbol.catalogId==="sym_ceiling_light"){
        y=lightLevel;
      }else{
        y=110; // OpenPlan3D did not export elevation for gas/water symbols; visual placeholder only.
      }
      const hasVerifiedMeasurement=symbol.measurementStatus==="verified"||
        (data.features?.verifiedElectricalMeasurements||[]).some(item=>item.status==="verified"&&item.symbolId===symbol.id);
      const icon=makeSymbolIconSprite(style.icon,hasVerifiedMeasurement?"#39c879":style.color);
      if(!icon)continue;
      icon.position.set(symbol.position.x*10,y,symbol.position.y*10);
      icon.userData.roomIds=symbol.catalogId==="sym_gas_line"&&kitchenRoomData?[kitchenRoomData.id]:
        symbol.catalogId==="sym_water_supply"&&bathroomRoomData?[bathroomRoomData.id]:
        roomIdsAtPoint(symbol.position.x,symbol.position.y);
      markerGroup.add(icon);
      if(symbol.catalogId==="sym_ceiling_light"){
        const lightDisc=new THREE.Mesh(
          new THREE.CylinderGeometry(82,82,18,24),
          new THREE.MeshStandardMaterial({color:0xe9d477,emissive:0x57431a,emissiveIntensity:0.35,roughness:0.38})
        );
        lightDisc.position.set(symbol.position.x*10,y-45,symbol.position.y*10);
        lightDisc.userData.roomIds=icon.userData.roomIds;
        markerGroup.add(lightDisc);
      }
    }

    for(const item of data.furniture){
      // The kitchen sink is rebuilt as an inset on each selected worktop below.
      if(item.id==="2D7D8D55-549F-4D87-A4E1-54365200FE77")continue;
      const w=item.widthCm*10,d=item.depthCm*10,h=item.heightCm*10;
      const group=new THREE.Group(),mat=furnitureMaterials[item.catalogId]||furnitureMaterials.sink_b;
      if(item.catalogId!=="sofa"&&item.catalogId!=="armchair"){
        const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);body.position.y=h/2;group.add(body);
      }
      if(item.catalogId==="sofa"||item.catalogId==="armchair"){
        const seatHeight=Math.min(h,Math.max(300,(Number(item.seatHeightCm)||42)*10));
        const backDepth=Math.min(d,Math.max(0,(Number(item.backDepthCm)||25)*10));
        const seatDepth=Math.max(100,d-backDepth);
        const seatCenterZ=backDepth/2;
        const baseHeight=Math.max(180,seatHeight-100);
        const base=new THREE.Mesh(new THREE.BoxGeometry(w,baseHeight,seatDepth),mat);
        base.position.set(0,baseHeight/2,seatCenterZ);
        group.add(base);
        const cushionMaterial=new THREE.MeshStandardMaterial({color:0x81958a,roughness:0.98});
        const cushion=new THREE.Mesh(new THREE.BoxGeometry(Math.max(100,w-100),100,Math.max(100,seatDepth-30)),cushionMaterial);
        cushion.position.set(0,seatHeight-50,seatCenterZ+10);
        group.add(cushion);
        const back=new THREE.Mesh(new THREE.BoxGeometry(w,Math.max(100,h-seatHeight),backDepth),mat);
        back.position.set(0,seatHeight+(h-seatHeight)/2,-d/2+backDepth/2);
        group.add(back);
        const backPad=new THREE.Mesh(new THREE.BoxGeometry(Math.max(100,w-80),Math.max(100,h-seatHeight-50),32),cushionMaterial);
        backPad.position.set(0,seatHeight+(h-seatHeight)/2,-d/2+backDepth-18);
        group.add(backPad);
        const armWidth=Math.min(90,Math.max(0,(w-400)/2));
        if(armWidth>0){
          for(const side of [-1,1]){
            const arm=new THREE.Mesh(new THREE.BoxGeometry(armWidth,190,seatDepth),mat);
            arm.position.set(side*(w/2-armWidth/2),seatHeight-95,seatCenterZ);
            group.add(arm);
          }
        }
      }
      if(item.catalogId==="wardrobe"){
        const frontMaterial=new THREE.MeshStandardMaterial({color:0xc4b9a5,roughness:0.86});
        const handleMaterial=new THREE.MeshStandardMaterial({color:0x444944,metalness:0.42,roughness:0.46});
        const sections=(Array.isArray(item.sectionWidthsCm)&&item.sectionWidthsCm.length?item.sectionWidthsCm:[item.widthCm]).map(value=>Math.max(1,Number(value)||0)*10);
        let sectionOffset=-w/2;
        for(const sectionWidth of sections){
          const panel=new THREE.Mesh(new THREE.BoxGeometry(Math.max(40,sectionWidth-10),Math.max(40,h-60),16),frontMaterial);
          panel.position.set(sectionOffset+sectionWidth/2,h/2,d/2+8);
          group.add(panel);
          const handle=new THREE.Mesh(new THREE.BoxGeometry(13,180,12),handleMaterial);
          handle.position.set(sectionOffset+sectionWidth-58,h/2,d/2+23);
          group.add(handle);
          sectionOffset+=sectionWidth;
        }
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
      group.rotation.y=-item.rotation*Math.PI/180;
      group.name=item.name||item.catalogId||"furniture";
      group.userData.roomIds=roomIdsAtPoint(item.position.x,item.position.y);
      if(item.infoCard)group.userData.furnitureId=item.id;
      furnitureGroup.add(group);
    }

    const kitchenOptionLayers=createKitchenOptionLayers(THREE,data);
    asBuiltGroup.add(kitchenOptionLayers.root);

    let designScene=null;
    let designLoaded=false;
    let designPreviewActive=false;
    let designDoorLeaf=null;
    let designCameraFocus=null;
    let designCameraDirection=null;
    let designCameraDistance=null;
    let designCameraRoomBounds=null;
    let designDoorTargetX=0;
    let designDoorOpenOffset=0;
    let designDoorOpen=false;
    let designDoorHitMeshes=[];
    if(isDesignMode){
      try{
        const {GLTFLoader}=await import("./vendor/GLTFLoader.js");
        const gltf=await new GLTFLoader().loadAsync("./design/scene.glb");
        designScene=gltf.scene;
        // The design GLB contract is metres, Y-up, aligned to the OpenPlan origin/axes.
        designScene.scale.setScalar(1000); // renderer scene units are millimetres
        designScene.position.set(0,0,0);
        designScene.updateMatrixWorld(true);
        scene.add(designScene);
        designLoaded=true;
        document.body.dataset.viewMode="design-ready";
        if(designNotice)designNotice.hidden=true;
      }catch(designError){
        console.info("Hrushevka design scene is not available yet:",designError);
        document.body.dataset.viewMode="design-empty";
        if(designNotice)designNotice.hidden=true;
      }
      if(!designLoaded){
        // No Astra GLB is committed yet: use the measured apartment as the Design preview base.
        // Only this proposed doorway is changed here; the As-built model-data and view remain untouched.
        const transitionWallId="626BE8D5-9403-4ACF-8DD6-3393E9F8583E";
        const transitionDoorId="24EBB996-F2C6-4C07-922C-49513D2CD1AD";
        const transitionWall=data.walls.find(wall=>wall.id===transitionWallId);
        const transitionDoor=data.doors.find(door=>door.id===transitionDoorId);
        const livingRoom=(data.rooms||[]).find(room=>room.name==="Гостиная");
        if(!transitionWall||!transitionDoor||!livingRoom)throw new Error("Не найдена геометрия входа из коридора в гостиную для дизайн-проёма.");
        // Do not show the source/as-built living-room furniture under the separate Design layout.
        for(const sourceItem of furnitureGroup.children){
          if((sourceItem.userData.roomIds||[]).includes(livingRoom.id)){
            sourceItem.visible=false;
            sourceItem.userData.hiddenForDesign=true;
          }
        }
        asBuiltGroup.visible=true;
        for(const mesh of wallGroup.children){
          if(mesh.userData.wallId===transitionWallId)mesh.visible=false;
        }
        for(const mesh of doorGroup.children){
          if(mesh.userData.wallId===transitionWallId||mesh.userData.doorId===transitionDoorId)mesh.visible=false;
        }

        // Match the apartment wall meshes and the GLB coordinate contract: plan X -> scene X, plan Y -> scene +Z.
        // Mirroring Z here puts the sliding door at the opposite end of the apartment (the loggia).
        const sourceDx=(transitionWall.end.x-transitionWall.start.x)*10;
        const sourceDz=(transitionWall.end.y-transitionWall.start.y)*10;
        const wallLength=Math.hypot(sourceDx,sourceDz);
        const wallAngle=-Math.atan2(sourceDz,sourceDx);
        const tangentX=Math.cos(wallAngle),tangentZ=-Math.sin(wallAngle);
        const wallCenterX=(transitionWall.start.x+transitionWall.end.x)*5;
        const wallCenterZ=(transitionWall.start.y+transitionWall.end.y)*5;
        const livingDeltaX=livingRoom.center.x*10-wallCenterX;
        const livingDeltaZ=livingRoom.center.y*10-wallCenterZ;
        const wallNormalX=Math.sin(wallAngle),wallNormalZ=Math.cos(wallAngle);
        const livingSideSign=Math.sign(livingDeltaX*wallNormalX+livingDeltaZ*wallNormalZ)||-1;
        const livingAlongWall=livingDeltaX*tangentX+livingDeltaZ*tangentZ;
        const slideSign=Math.sign(livingAlongWall)||-1;
        const wallThicknessMm=Math.max(0,Number(transitionWall.thicknessCm)||10)*10;
        const recordedOpening=data.features?.verifiedWallMeasurements?.find(item=>item.id==="corridor-living-divider-width");
        const designOpeningWidthMm=Math.max(1,Number(recordedOpening?.valueMm)||1540);
        // The user-confirmed 154 cm dimension overrides the older 147.5 cm source segment length in Design mode.
        const slidingDoorWidth=designOpeningWidthMm;
        const slidingDoorHeight=2100;
        const travel=slidingDoorWidth+80;
        designDoorOpenOffset=slideSign*travel;

        const designDoorGroup=new THREE.Group();
        designDoorGroup.name="design-corridor-living-sliding-door";
        designDoorGroup.userData.designOnly=true;
        designDoorGroup.position.set(
          wallCenterX+wallNormalX*livingSideSign*(wallThicknessMm/2+85),
          0,
          wallCenterZ+wallNormalZ*livingSideSign*(wallThicknessMm/2+85)
        );
        designDoorGroup.rotation.y=wallAngle;
        scene.add(designDoorGroup);

        const frameMaterial=new THREE.MeshStandardMaterial({color:0x343a38,metalness:0.72,roughness:0.32});
        const railMaterial=new THREE.MeshStandardMaterial({color:0x6a716c,metalness:0.82,roughness:0.28});
        const glassMaterial=new THREE.MeshPhysicalMaterial({color:0xc2d4d2,metalness:0.02,roughness:0.22,transparent:true,opacity:0.44,transmission:0.12,side:THREE.DoubleSide,depthWrite:false});
        const handleMaterial=new THREE.MeshStandardMaterial({color:0x9b8060,metalness:0.78,roughness:0.25});
        const addDoorMesh=(parent,geometry,material,x,y,z,hitTest=false)=>{
          const mesh=new THREE.Mesh(geometry,material);
          mesh.position.set(x,y,z);
          mesh.castShadow=false;mesh.receiveShadow=false;
          parent.add(mesh);
          if(hitTest)designDoorHitMeshes.push(mesh);
          return mesh;
        };

        const trackMin=Math.min(-slidingDoorWidth/2,designDoorOpenOffset-slidingDoorWidth/2)-100;
        const trackMax=Math.max(slidingDoorWidth/2,designDoorOpenOffset+slidingDoorWidth/2)+100;
        const trackLength=trackMax-trackMin;
        const trackCenter=(trackMax+trackMin)/2;
        addDoorMesh(designDoorGroup,new THREE.BoxGeometry(trackLength,42,72),railMaterial,trackCenter,slidingDoorHeight+92,0);
        for(const bracketX of [trackMin+90,trackCenter,trackMax-90]){
          addDoorMesh(designDoorGroup,new THREE.BoxGeometry(46,92,48),frameMaterial,bracketX,slidingDoorHeight+35,0);
        }

        designDoorLeaf=new THREE.Group();
        designDoorLeaf.name="interactive-sliding-door-leaf";
        designDoorLeaf.userData.designOnly=true;
        designDoorGroup.add(designDoorLeaf);
        addDoorMesh(designDoorLeaf,new THREE.BoxGeometry(slidingDoorWidth-64,slidingDoorHeight-64,16),glassMaterial,0,slidingDoorHeight/2,0,true);
        const frameDepth=54,frameWidth=34;
        for(const edgeX of [-slidingDoorWidth/2+frameWidth/2,slidingDoorWidth/2-frameWidth/2]){
          addDoorMesh(designDoorLeaf,new THREE.BoxGeometry(frameWidth,slidingDoorHeight,frameDepth),frameMaterial,edgeX,slidingDoorHeight/2,0,true);
        }
        for(const edgeY of [frameWidth/2,slidingDoorHeight-frameWidth/2]){
          addDoorMesh(designDoorLeaf,new THREE.BoxGeometry(slidingDoorWidth,frameWidth,frameDepth),frameMaterial,0,edgeY,0,true);
        }
        // Recessed pull handle on the living-room face of the glass panel.
        const handleX=slidingDoorWidth/2-88,handleZ=-33;
        addDoorMesh(designDoorLeaf,new THREE.BoxGeometry(24,240,18),handleMaterial,handleX,slidingDoorHeight/2,handleZ,true);
        addDoorMesh(designDoorLeaf,new THREE.BoxGeometry(44,18,24),handleMaterial,handleX,slidingDoorHeight/2+132,handleZ,true);
        addDoorMesh(designDoorLeaf,new THREE.BoxGeometry(44,18,24),handleMaterial,handleX,slidingDoorHeight/2-132,handleZ,true);

        // Design-only living-room furniture layout based on the user's hand sketch.
        // Dimensions are provisional estimates for spatial planning, not measured furniture.
        const livingRoomPoints=roomPointsById.get(livingRoom.id)||[];
        if(livingRoomPoints.length<3)throw new Error("Не удалось определить границы гостиной для дизайн-расстановки.");
        const roomMinX=Math.min(...livingRoomPoints.map(point=>point.x))*10;
        const roomMaxX=Math.max(...livingRoomPoints.map(point=>point.x))*10;
        const roomMinZ=Math.min(...livingRoomPoints.map(point=>point.y))*10;
        const roomMaxZ=Math.max(...livingRoomPoints.map(point=>point.y))*10;
        const roomWidthMm=roomMaxX-roomMinX;
        const roomDepthMm=roomMaxZ-roomMinZ;
        // Furniture positions are calculated from the measured room bounds.
        const roomCenterX=(roomMinX+roomMaxX)/2;
        const roomCenterZ=(roomMinZ+roomMaxZ)/2;
        designCameraFocus=new THREE.Vector3(roomCenterX,900,roomCenterZ);
        designCameraDirection=new THREE.Vector3(-1.25,1.6,0.9).normalize();
        designCameraDistance=Math.max(9000,Math.max(roomWidthMm,roomDepthMm)*2.15);
        designCameraRoomBounds={width:roomWidthMm,depth:roomDepthMm};

        const designLivingFurniture=new THREE.Group();
        designLivingFurniture.name="design-only-living-room-furniture-layout";
        designLivingFurniture.userData.designOnly=true;
        scene.add(designLivingFurniture);
        const designFurnitureMat={
          sofa:new THREE.MeshStandardMaterial({color:0xb9afa1,roughness:0.94}),
          sofaLight:new THREE.MeshStandardMaterial({color:0xd0c7ba,roughness:0.96}),
          chairOne:new THREE.MeshStandardMaterial({color:0x89988d,roughness:0.94}),
          chairTwo:new THREE.MeshStandardMaterial({color:0x9b8778,roughness:0.94}),
          wood:new THREE.MeshStandardMaterial({color:0x806348,roughness:0.76}),
          woodLight:new THREE.MeshStandardMaterial({color:0xae8b66,roughness:0.72}),
          rug:new THREE.MeshStandardMaterial({color:0x777f73,roughness:1}),
          rugEdge:new THREE.MeshStandardMaterial({color:0xaaa18f,roughness:1}),
          metal:new THREE.MeshStandardMaterial({color:0x30383a,metalness:0.48,roughness:0.42}),
          screen:new THREE.MeshStandardMaterial({color:0x101719,metalness:0.18,roughness:0.2}),
          cabinet:new THREE.MeshStandardMaterial({color:0x6c5542,roughness:0.8}),
          decor:new THREE.MeshStandardMaterial({color:0xc2b59f,roughness:0.88})
        };
        const addDesignBox=(parent,size,material,position)=>{
          const mesh=new THREE.Mesh(new THREE.BoxGeometry(size.x,size.y,size.z),material);
          mesh.position.set(position.x,position.y,position.z);
          mesh.castShadow=false;mesh.receiveShadow=false;
          parent.add(mesh);
          return mesh;
        };
        const addDesignCylinder=(parent,geometry,material,position,scale)=>{
          const mesh=new THREE.Mesh(geometry,material);
          mesh.position.set(position.x,position.y,position.z);
          if(scale)mesh.scale.set(scale.x,scale.y,scale.z);
          mesh.castShadow=false;mesh.receiveShadow=false;
          parent.add(mesh);
          return mesh;
        };

        // Design-only bathroom conversion: an 800 x 800 mm corner shower replaces the existing bath.
        // The measured/as-built furniture stays untouched outside this Design preview.
        if (bathroomRoomData) {
          const bathroomPoints = roomPointsById.get(bathroomRoomData.id) || [];
          const bathroomEntryDoor = (data.doors || []).find(door =>
            (bathroomRoomData.walls || []).includes(door.wallId)
          );
          const bathroomEntryWall = bathroomEntryDoor ? wallById.get(bathroomEntryDoor.wallId) : null;
          if (bathroomPoints.length >= 3 && bathroomEntryDoor && bathroomEntryWall) {
            const entryPlanPoint = {
              x: bathroomEntryWall.start.x + (bathroomEntryWall.end.x - bathroomEntryWall.start.x) * Number(bathroomEntryDoor.position),
              y: bathroomEntryWall.start.y + (bathroomEntryWall.end.y - bathroomEntryWall.start.y) * Number(bathroomEntryDoor.position)
            };
            const inwardVector = {
              x: bathroomRoomData.center.x - entryPlanPoint.x,
              y: bathroomRoomData.center.y - entryPlanPoint.y
            };
            const inwardLength = Math.hypot(inwardVector.x, inwardVector.y) || 1;
            inwardVector.x /= inwardLength;
            inwardVector.y /= inwardLength;
            const leftVector = { x: inwardVector.y, y: -inwardVector.x };
            const farLeftCorner = bathroomPoints.reduce((best, point) => {
              const dx = point.x - entryPlanPoint.x;
              const dy = point.y - entryPlanPoint.y;
              const score = dx * (inwardVector.x + leftVector.x) + dy * (inwardVector.y + leftVector.y);
              if (!best || score > best.score) return { point, score };
              return best;
            }, null).point;
            const sameCorner = point => Math.hypot(point.x - farLeftCorner.x, point.y - farLeftCorner.y) < 0.08;
            const cornerWalls = (bathroomRoomData.walls || [])
              .map(id => wallById.get(id))
              .filter(wall => wall && (sameCorner(wall.start) || sameCorner(wall.end)));
            const verticalCornerWall = cornerWalls.find(wall =>
              Math.abs(wall.end.x - wall.start.x) < Math.abs(wall.end.y - wall.start.y)
            );
            const horizontalCornerWall = cornerWalls.find(wall =>
              Math.abs(wall.end.x - wall.start.x) >= Math.abs(wall.end.y - wall.start.y)
            );
            const verticalThicknessCm = Number(verticalCornerWall?.thicknessCm) || 5;
            const horizontalThicknessCm = Number(horizontalCornerWall?.thicknessCm) || 5;
            // Wall centre-lines are offset by half their thickness; leave a 10 mm fitting gap.
            const insetXcm = (400 + verticalThicknessCm * 5 + 10) / 10;
            const insetYcm = (400 + horizontalThicknessCm * 5 + 10) / 10;
            const cornerSignX = Math.sign(farLeftCorner.x - bathroomRoomData.center.x) || 1;
            const cornerSignY = Math.sign(farLeftCorner.y - bathroomRoomData.center.y) || 1;
            const showerCenterPlan = {
              x: farLeftCorner.x - cornerSignX * insetXcm,
              y: farLeftCorner.y - cornerSignY * insetYcm
            };

            const bathroomFurniture = furnitureGroup.children.filter(item =>
              (item.userData.roomIds || []).includes(bathroomRoomData.id)
            );
            const existingBathtub = bathroomFurniture.find(item => item.name === "bathtub");
            if (existingBathtub) {
              existingBathtub.visible = false;
              existingBathtub.userData.designReplacedBy = "design-bathroom-corner-shower-800x800";
            }
            const shower = new THREE.Group();
            shower.name = "design-bathroom-corner-shower-800x800";
            shower.userData.designOnly = true;
            shower.userData.dimensionsMm = { width: 800, depth: 800 };
            shower.userData.locationDescription = "Дальний левый угол от входа";
            shower.position.set(showerCenterPlan.x * 10, 0, showerCenterPlan.y * 10);
            scene.add(shower);

            const showerTrayMaterial = new THREE.MeshStandardMaterial({ color: 0xe4e8e4, roughness: 0.34 });
            const showerInnerMaterial = new THREE.MeshStandardMaterial({ color: 0xf4f5f1, roughness: 0.48 });
            const showerGlassMaterial = new THREE.MeshPhysicalMaterial({
              color: 0xc9dfe0, metalness: 0.02, roughness: 0.14,
              transparent: true, opacity: 0.34, transmission: 0.16,
              side: THREE.DoubleSide, depthWrite: false
            });
            const showerFrameMaterial = new THREE.MeshStandardMaterial({
              color: 0x343d3c, metalness: 0.62, roughness: 0.34
            });
            const showerChromeMaterial = new THREE.MeshStandardMaterial({
              color: 0xb7c2bf, metalness: 0.82, roughness: 0.22
            });

            // 800 x 800 mm tray; the glass fronts face back into the bathroom.
            addDesignBox(shower, { x: 800, y: 64, z: 800 }, showerTrayMaterial, { x: 0, y: 32, z: 0 });
            addDesignBox(shower, { x: 760, y: 12, z: 760 }, showerInnerMaterial, { x: 0, y: 70, z: 0 });
            const glassHeight = 1860;
            const glassCenterY = 70 + glassHeight / 2;
            // The glass fronts face into the room, opposite the two selected corner walls.
            const glassSideX = -cornerSignX * 394;
            const glassSideZ = -cornerSignY * 394;
            addDesignBox(shower, { x: 12, y: glassHeight, z: 780 }, showerGlassMaterial,
              { x: glassSideX, y: glassCenterY, z: 0 });
            addDesignBox(shower, { x: 400, y: glassHeight, z: 12 }, showerGlassMaterial,
              { x: -cornerSignX * 190, y: glassCenterY, z: glassSideZ });
            addDesignBox(shower, { x: 400, y: glassHeight, z: 12 }, showerGlassMaterial,
              { x: cornerSignX * 190, y: glassCenterY, z: glassSideZ });
            for (const [postX, postZ] of [
              [glassSideX, glassSideZ],
              [cornerSignX * 394, glassSideZ],
              [glassSideX, cornerSignY * 394]
            ]) {
              addDesignBox(shower, { x: 26, y: glassHeight, z: 26 }, showerFrameMaterial,
                { x: postX, y: glassCenterY, z: postZ });
            }
            addDesignBox(shower, { x: 800, y: 18, z: 18 }, showerFrameMaterial,
              { x: 0, y: 70 + glassHeight, z: glassSideZ });
            addDesignBox(shower, { x: 18, y: 18, z: 800 }, showerFrameMaterial,
              { x: glassSideX, y: 70 + glassHeight, z: 0 });
            // Sliding-door pull, shower column, mixer and overhead shower head.
            addDesignBox(shower, { x: 18, y: 250, z: 20 }, showerChromeMaterial,
              { x: -cornerSignX * 145, y: 1000, z: glassSideZ + Math.sign(glassSideZ) * 16 });
            addDesignBox(shower, { x: 22, y: 1320, z: 22 }, showerChromeMaterial,
              { x: cornerSignX * 315, y: 730, z: cornerSignY * 300 });
            addDesignBox(shower, { x: 205, y: 18, z: 18 }, showerChromeMaterial,
              { x: cornerSignX * 210, y: 1390, z: cornerSignY * 300 });
            addDesignCylinder(shower, new THREE.CylinderGeometry(88, 88, 18, 24),
              showerChromeMaterial, { x: cornerSignX * 112, y: 1390, z: cornerSignY * 300 });
            addDesignCylinder(shower, new THREE.CylinderGeometry(34, 34, 8, 24),
              showerChromeMaterial, { x: 0, y: 69, z: 0 });
          }
        }

        // Large rug anchors the seating group.
        const rugBorder=new THREE.Mesh(new THREE.PlaneGeometry(2580,2920),designFurnitureMat.rugEdge);
        rugBorder.rotation.x=-Math.PI/2;
        rugBorder.position.set(roomCenterX,-26,roomCenterZ);
        designLivingFurniture.add(rugBorder);
        const rug=new THREE.Mesh(new THREE.PlaneGeometry(2460,2800),designFurnitureMat.rug);
        rug.rotation.x=-Math.PI/2;
        rug.position.set(roomCenterX,-22,roomCenterZ);
        designLivingFurniture.add(rug);

        // Keep the sofa clear of the corridor opening and preserve an estimated 250 mm
        // between the room-side wall face and the sofa back for the sliding-panel travel.
        const sofa=new THREE.Group();
        sofa.name="design-sofa-2300x950-clear-of-entry";
        sofa.position.set(roomMaxX-780,0,roomCenterZ-550);
        // The long side follows the slider wall; the sofa back faces the wall and the seat faces the TV.
        sofa.rotation.y=-Math.PI/2;
        designLivingFurniture.add(sofa);
        addDesignBox(sofa,{x:940,y:150,z:2320},designFurnitureMat.wood,{x:0,y:85,z:0});
        addDesignBox(sofa,{x:920,y:300,z:2260},designFurnitureMat.sofa,{x:0,y:285,z:0});
        addDesignBox(sofa,{x:260,y:720,z:2180},designFurnitureMat.sofa,{x:-340,y:660,z:0});
        addDesignBox(sofa,{x:920,y:510,z:190},designFurnitureMat.sofa,{x:0,y:360,z:-1030});
        addDesignBox(sofa,{x:920,y:510,z:190},designFurnitureMat.sofa,{x:0,y:360,z:1030});
        for(let seat=0;seat<3;seat++){
          const seatZ=(seat-1)*710;
          addDesignBox(sofa,{x:720,y:145,z:680},designFurnitureMat.sofaLight,{x:105,y:455,z:seatZ});
        }
        for(const pillowZ of [-650,520]){
          const pillow=addDesignBox(sofa,{x:210,y:310,z:390},designFurnitureMat.sofaLight,{x:-185,y:790,z:pillowZ});
          pillow.rotation.z=-0.08;
        }

        // Align the coffee table with the midpoint of the sofa, in front of its seating edge.
        const coffeeTableX=sofa.position.x-1050;
        const coffeeTableZ=sofa.position.z;
        const addLoungeChair=(name,x,z,rotation,material)=>{
          const chair=new THREE.Group();
          chair.name=name;
          chair.position.set(x,0,z);
          chair.rotation.y=rotation;
          designLivingFurniture.add(chair);
          addDesignBox(chair,{x:840,y:145,z:840},designFurnitureMat.wood,{x:0,y:78,z:0});
          addDesignBox(chair,{x:800,y:265,z:780},material,{x:0,y:285,z:35});
          addDesignBox(chair,{x:790,y:690,z:205},material,{x:0,y:670,z:-300});
          addDesignBox(chair,{x:150,y:470,z:610},material,{x:-345,y:340,z:45});
          addDesignBox(chair,{x:150,y:470,z:610},material,{x:345,y:340,z:45});
          addDesignBox(chair,{x:720,y:120,z:690},designFurnitureMat.sofaLight,{x:0,y:475,z:75});
          return chair;
        };
        const chairFarX=roomMinX+1000;
        const chairNearX=roomMinX+2750;
        const chairZ=roomMaxZ-1550;
        const chairRotationToTable=(x,z)=>Math.atan2(coffeeTableX-x,coffeeTableZ-z);
        const loungeChairFar=addLoungeChair("design-lounge-chair-far-facing-coffee-table-900x900",chairFarX,chairZ,
          chairRotationToTable(chairFarX,chairZ),designFurnitureMat.chairOne);
        const loungeChairNear=addLoungeChair("design-lounge-chair-near-facing-coffee-table-900x900",chairNearX,chairZ,
          chairRotationToTable(chairNearX,chairZ),designFurnitureMat.chairTwo);

        // A separate group lets the detailed rounded coffee-table GLB replace the blockout without moving it.
        const coffeeTable=new THREE.Group();
        coffeeTable.name="design-oval-coffee-table-centred-on-sofa";
        coffeeTable.position.set(coffeeTableX,0,coffeeTableZ);
        coffeeTable.rotation.y=-Math.PI/2; // Keep the table long axis parallel with the sofa.
        designLivingFurniture.add(coffeeTable);
        // Keep an oval procedural table visible if the external GLB cannot be fetched.
        addDesignCylinder(coffeeTable,new THREE.CylinderGeometry(250,320,350,48),designFurnitureMat.wood,
          {x:0,y:190,z:0},{x:0.72,y:1,z:0.82});
        addDesignCylinder(coffeeTable,new THREE.CylinderGeometry(1,1,70,56),designFurnitureMat.woodLight,
          {x:0,y:405,z:0},{x:590,y:1,z:380});

        // Desk directly below the measured living-room window, with wardrobes in both window-wall corners.
        const livingRoomWindow=(data.windows||[]).find(item=>(livingRoom.walls||[]).includes(item.wallId));
        const windowWall=livingRoomWindow?wallById.get(livingRoomWindow.wallId):null;
        if(!livingRoomWindow||!windowWall)throw new Error("Не найдено окно гостиной для размещения рабочего стола.");
        const windowWallDx=(windowWall.end.x-windowWall.start.x)*10;
        const windowWallDz=(windowWall.end.y-windowWall.start.y)*10;
        const windowWallLength=Math.hypot(windowWallDx,windowWallDz)||1;
        const windowTangentX=windowWallDx/windowWallLength,windowTangentZ=windowWallDz/windowWallLength;
        const windowWallAngle=-Math.atan2(windowWallDz,windowWallDx);
        const windowCenterX=(windowWall.start.x+(windowWall.end.x-windowWall.start.x)*livingRoomWindow.position)*10;
        const windowCenterZ=(windowWall.start.y+(windowWall.end.y-windowWall.start.y)*livingRoomWindow.position)*10;
        const windowWallMidX=(windowWall.start.x+windowWall.end.x)*5;
        const windowWallMidZ=(windowWall.start.y+windowWall.end.y)*5;
        let windowInwardX=roomCenterX-windowWallMidX,windowInwardZ=roomCenterZ-windowWallMidZ;
        const inwardLength=Math.hypot(windowInwardX,windowInwardZ)||1;
        windowInwardX/=inwardLength;windowInwardZ/=inwardLength;
        const deskWidth=1400,deskDepth=650,deskHeight=750;
        const desk=new THREE.Group();
        desk.name="design-window-work-desk-1400x650";
        desk.position.set(windowCenterX+windowInwardX*(deskDepth/2+80),0,windowCenterZ+windowInwardZ*(deskDepth/2+80));
        desk.rotation.y=windowWallAngle;
        designLivingFurniture.add(desk);
        const deskAccessories=new THREE.Group();
        deskAccessories.name="design-desk-monitor-and-keyboard";
        deskAccessories.userData.keepOnFurnitureAsset=true;
        desk.add(deskAccessories);
        addDesignBox(desk,{x:deskWidth,y:48,z:deskDepth},designFurnitureMat.woodLight,{x:0,y:deskHeight-24,z:0});
        for(const legX of [-deskWidth/2+75,deskWidth/2-75]){
          for(const legZ of [-deskDepth/2+75,deskDepth/2-75]){
            addDesignBox(desk,{x:55,y:deskHeight-48,z:55},designFurnitureMat.metal,{x:legX,y:(deskHeight-48)/2,z:legZ});
          }
        }
        // Drawer unit under one end of the worktop.
        addDesignBox(desk,{x:360,y:560,z:520},designFurnitureMat.cabinet,{x:-deskWidth/2+250,y:deskHeight-48-280,z:45});
        addDesignBox(desk,{x:370,y:42,z:530},designFurnitureMat.wood,{x:-deskWidth/2+250,y:deskHeight-55,z:45});
        for(const drawerY of [deskHeight-190,deskHeight-365,deskHeight-535]){
          addDesignBox(desk,{x:300,y:12,z:12},designFurnitureMat.metal,{x:-deskWidth/2+250,y:drawerY,z:310});
        }
        // Screen and keyboard sit at the window side of the desk.
        addDesignBox(deskAccessories,{x:590,y:365,z:34},designFurnitureMat.screen,{x:90,y:deskHeight+205,z:-220});
        addDesignBox(deskAccessories,{x:70,y:175,z:70},designFurnitureMat.metal,{x:90,y:deskHeight+78,z:-220});
        addDesignBox(deskAccessories,{x:450,y:18,z:150},designFurnitureMat.metal,{x:90,y:deskHeight+12,z:155});

        // Open shelving beside the computer desk: turn its open face toward the worktop.
        // It replaces the wardrobe nearest the desk; dimensions remain provisional.
        const shelfWidth=500,shelfDepth=600,shelfHeight=2200;
        const shelf=new THREE.Group();
        shelf.name="design-open-shelves-facing-computer-desk-500x600x2200";
        const shelfAlongWall=260;
        const shelfWallX=windowWall.start.x*10+windowTangentX*shelfAlongWall;
        const shelfWallZ=windowWall.start.y*10+windowTangentZ*shelfAlongWall;
        shelf.position.set(
          shelfWallX+windowInwardX*(shelfDepth/2+80),
          0,
          shelfWallZ+windowInwardZ*(shelfDepth/2+80)
        );
        shelf.rotation.y=Math.atan2(desk.position.x-shelf.position.x,desk.position.z-shelf.position.z);
        designLivingFurniture.add(shelf);
        for(const sideX of [-shelfWidth/2+15,shelfWidth/2-15]){
          addDesignBox(shelf,{x:30,y:shelfHeight,z:shelfDepth},designFurnitureMat.cabinet,
            {x:sideX,y:shelfHeight/2,z:0});
        }
        for(const capY of [15,shelfHeight-15]){
          addDesignBox(shelf,{x:shelfWidth-30,y:30,z:shelfDepth},designFurnitureMat.woodLight,
            {x:0,y:capY,z:0});
        }
        addDesignBox(shelf,{x:shelfWidth-60,y:shelfHeight-60,z:30},designFurnitureMat.cabinet,
          {x:0,y:shelfHeight/2,z:-shelfDepth/2+15});
        for(const shelfY of [380,760,1140,1520,1900]){
          addDesignBox(shelf,{x:shelfWidth-60,y:24,z:shelfDepth-30},designFurnitureMat.woodLight,
            {x:0,y:shelfY,z:15});
        }

        // The second full-height wardrobe is directly opposite the corridor/living-room entrance.
        // Project the entrance centre onto the opposite wall and face the wardrobe into the room.
        const oppositeEntryWall=wallById.get("0BC5643C-8BD1-4B2C-9884-D82444F0A199");
        const entryCenter={
          x:(transitionWall.start.x+(transitionWall.end.x-transitionWall.start.x)*transitionDoor.position)*10,
          z:(transitionWall.start.y+(transitionWall.end.y-transitionWall.start.y)*transitionDoor.position)*10
        };
        const oppositeStart={x:oppositeEntryWall.start.x*10,z:oppositeEntryWall.start.y*10};
        const oppositeDx=(oppositeEntryWall.end.x-oppositeEntryWall.start.x)*10;
        const oppositeDz=(oppositeEntryWall.end.y-oppositeEntryWall.start.y)*10;
        const oppositeLengthSq=oppositeDx*oppositeDx+oppositeDz*oppositeDz;
        // Push the wardrobe into the nearer end corner, keeping a 100 mm fitting gap.
        const wardrobeWidth=700,wardrobeDepth=600;
        const oppositeWallLength=Math.sqrt(oppositeLengthSq);
        const cornerOffsetMm=wardrobeWidth/2+100;
        const oppositeT=Math.max(0,Math.min(1,cornerOffsetMm/oppositeWallLength));
        const oppositePoint={x:oppositeStart.x+oppositeDx*oppositeT,z:oppositeStart.z+oppositeDz*oppositeT};
        const oppositeWallAngle=-Math.atan2(oppositeDz,oppositeDx);
        const oppositeNormal={x:Math.sin(oppositeWallAngle),z:Math.cos(oppositeWallAngle)};
        const oppositeMidX=(oppositeEntryWall.start.x+oppositeEntryWall.end.x)*5;
        const oppositeMidZ=(oppositeEntryWall.start.y+oppositeEntryWall.end.y)*5;
        const oppositeInwardSign=Math.sign(
          (roomCenterX-oppositeMidX)*oppositeNormal.x+(roomCenterZ-oppositeMidZ)*oppositeNormal.z
        )||1;
        const wardrobe=new THREE.Group();
        wardrobe.name="design-wardrobe-opposite-living-room-entry-700x600x2200";
        wardrobe.position.set(
          oppositePoint.x+oppositeNormal.x*oppositeInwardSign*(Number(oppositeEntryWall.thicknessCm)*5+80+wardrobeDepth/2),
          0,
          oppositePoint.z+oppositeNormal.z*oppositeInwardSign*(Number(oppositeEntryWall.thicknessCm)*5+80+wardrobeDepth/2)
        );
        wardrobe.rotation.y=oppositeWallAngle+(oppositeInwardSign<0?Math.PI:0);
        designLivingFurniture.add(wardrobe);
        addDesignBox(wardrobe,{x:wardrobeWidth,y:2200,z:wardrobeDepth},designFurnitureMat.cabinet,
          {x:0,y:1100,z:0});
        addDesignBox(wardrobe,{x:wardrobeWidth-36,y:38,z:wardrobeDepth+18},designFurnitureMat.woodLight,
          {x:0,y:2218,z:0});
        addDesignBox(wardrobe,{x:wardrobeWidth-30,y:2050,z:28},designFurnitureMat.wood,
          {x:0,y:1100,z:wardrobeDepth/2+16});
        addDesignBox(wardrobe,{x:18,y:1960,z:18},designFurnitureMat.woodLight,
          {x:0,y:1100,z:wardrobeDepth/2+34});
        for(const handleX of [-wardrobeWidth*0.16,wardrobeWidth*0.16]){
          addDesignBox(wardrobe,{x:18,y:180,z:26},designFurnitureMat.metal,
            {x:handleX,y:1120,z:wardrobeDepth/2+52});
        }
        addDesignBox(wardrobe,{x:wardrobeWidth-80,y:90,z:wardrobeDepth+40},designFurnitureMat.wood,
          {x:0,y:45,z:0});

        // Low sideboard and flat-screen TV directly opposite the sofa, centred on its length.
        const sideboardProjectionT=Math.max(0,Math.min(1,
          ((sofa.position.x-oppositeStart.x)*oppositeDx+(sofa.position.z-oppositeStart.z)*oppositeDz)/oppositeLengthSq
        ));
        const sideboardPoint={
          x:oppositeStart.x+oppositeDx*sideboardProjectionT,
          z:oppositeStart.z+oppositeDz*sideboardProjectionT
        };
        const sideboardWidth=1800,sideboardDepth=420,sideboardHeight=480;
        const sideboard=new THREE.Group();
        sideboard.name="design-tv-sideboard-opposite-sofa-1800x420x480";
        sideboard.position.set(
          sideboardPoint.x+oppositeNormal.x*oppositeInwardSign*(Number(oppositeEntryWall.thicknessCm)*5+50+sideboardDepth/2),
          0,
          sideboardPoint.z+oppositeNormal.z*oppositeInwardSign*(Number(oppositeEntryWall.thicknessCm)*5+50+sideboardDepth/2)
        );
        sideboard.rotation.y=oppositeWallAngle+(oppositeInwardSign<0?Math.PI:0);
        designLivingFurniture.add(sideboard);
        addDesignBox(sideboard,{x:sideboardWidth,y:sideboardHeight,z:sideboardDepth},designFurnitureMat.cabinet,
          {x:0,y:sideboardHeight/2,z:0});
        addDesignBox(sideboard,{x:sideboardWidth+30,y:38,z:sideboardDepth+24},designFurnitureMat.woodLight,
          {x:0,y:sideboardHeight+19,z:0});
        for(const drawerX of [-590,0,590]){
          addDesignBox(sideboard,{x:560,y:190,z:22},designFurnitureMat.woodLight,
            {x:drawerX,y:345,z:sideboardDepth/2+12});
          addDesignBox(sideboard,{x:110,y:14,z:18},designFurnitureMat.metal,
            {x:drawerX,y:345,z:sideboardDepth/2+27});
        }
        for(const legX of [-sideboardWidth/2+90,sideboardWidth/2-90]){
          addDesignBox(sideboard,{x:70,y:85,z:sideboardDepth-70},designFurnitureMat.metal,
            {x:legX,y:42,z:0});
        }

        // A slim flat-screen TV faces the sofa, with the screen on the room-facing side.
        const tv=new THREE.Group();
        tv.name="design-flat-screen-tv-standing-on-sideboard";
        tv.position.z=-95;
        sideboard.add(tv);
        addDesignBox(tv,{x:1360,y:790,z:48},designFurnitureMat.metal,
          {x:0,y:1050,z:sideboardDepth/2+42});
        addDesignBox(tv,{x:1300,y:730,z:16},designFurnitureMat.screen,
          {x:0,y:1050,z:sideboardDepth/2+75});
        // Two feet connect the lower frame to base plates resting on the cabinet top.
        for(const footX of [-480,480]){
          addDesignBox(tv,{x:28,y:113,z:28},designFurnitureMat.metal,
            {x:footX,y:598.5,z:240});
          addDesignBox(tv,{x:200,y:24,z:140},designFurnitureMat.metal,
            {x:footX,y:530,z:175});
        }

        // A compact task chair is tucked in front of the desk without entering the lounge seating group.
        const deskChair=new THREE.Group();
        deskChair.name="design-window-desk-chair";
        deskChair.position.set(windowCenterX+windowInwardX*1030,0,windowCenterZ+windowInwardZ*1030);
        deskChair.rotation.y=windowWallAngle+Math.PI; // Face the desk from the room side.
        designLivingFurniture.add(deskChair);
        addDesignCylinder(deskChair,new THREE.CylinderGeometry(250,260,90,28),designFurnitureMat.chairTwo,{x:0,y:470,z:0});
        addDesignBox(deskChair,{x:90,y:430,z:90},designFurnitureMat.metal,{x:0,y:240,z:0});
        addDesignBox(deskChair,{x:560,y:100,z:65},designFurnitureMat.metal,{x:0,y:70,z:0});
        // Replace the blockout furniture with dimension-matched, textured GLB assets.
        // The local procedural meshes remain in place as a graceful fallback if the remote host is unavailable.
        const furnitureAssetLoader=new GLTFLoader();
        furnitureAssetLoader.setCrossOrigin("anonymous");
        const replaceWithFurnitureAsset=async(group,urls,targetMm)=>{
          const candidates=Array.isArray(urls)?urls:[urls];
          let gltf=null;
          let lastLoadError=null;
          for(const url of candidates){
            try{
              gltf=await furnitureAssetLoader.loadAsync(url);
              break;
            }catch(loadError){
              lastLoadError=loadError;
            }
          }
          if(!gltf)throw lastLoadError||new Error("Не удалось загрузить модель мебели.");
          const model=gltf.scene;
          model.position.set(0,0,0);
          model.updateMatrixWorld(true);
          const sourceBounds=new THREE.Box3().setFromObject(model);
          const sourceSize=sourceBounds.getSize(new THREE.Vector3());
          if(sourceSize.x<0.001||sourceSize.y<0.001||sourceSize.z<0.001){
            throw new Error("Пустая геометрия модели: "+url);
          }
          model.scale.set(
            targetMm.x/sourceSize.x,
            targetMm.y/sourceSize.y,
            targetMm.z/sourceSize.z
          );
          model.updateMatrixWorld(true);
          const fittedBounds=new THREE.Box3().setFromObject(model);
          const fittedCenter=fittedBounds.getCenter(new THREE.Vector3());
          model.position.set(
            -fittedCenter.x,
            -fittedBounds.min.y,
            -fittedCenter.z
          );
          model.traverse(object=>{
            if(object.isMesh){
              object.castShadow=true;
              object.receiveShadow=true;
              if(object.material){
                const materials=Array.isArray(object.material)?object.material:[object.material];
                for(const material of materials)material.needsUpdate=true;
              }
            }
          });
          const keptChildren=group.children.filter(child=>child.userData.keepOnFurnitureAsset);
          group.clear();
          group.add(model,...keptChildren);
          return url;
        };
        const furnitureAssetUrl=filename=>[
          "./design/assets/"+filename,
          "https://models.vinish.dev/furniture/"+filename
        ];
        const furnitureAssets=[
          [sofa,furnitureAssetUrl("sofa.glb"),{x:2300,y:950,z:960}],
          [loungeChairFar,furnitureAssetUrl("armchair.glb"),{x:900,y:910,z:900}],
          [loungeChairNear,furnitureAssetUrl("armchair.glb"),{x:900,y:910,z:900}],
          [coffeeTable,furnitureAssetUrl("coffee-table.glb"),{x:1200,y:470,z:750}],
          [desk,furnitureAssetUrl("office-desk.glb"),{x:1400,y:750,z:650}],
          [deskChair,furnitureAssetUrl("office-chair.glb"),{x:600,y:1150,z:740}],
          [shelf,furnitureAssetUrl("bookshelf.glb"),{x:500,y:2200,z:600}],
          [wardrobe,furnitureAssetUrl("wardrobe.glb"),{x:700,y:2200,z:600}]
        ];
        Promise.allSettled(
          furnitureAssets.map(([group,url,size])=>replaceWithFurnitureAsset(group,url,size))
        ).then(furnitureAssetResults=>{
          const loadedFurnitureAssets=furnitureAssetResults.filter(result=>result.status==="fulfilled").length;
          document.body.dataset.furnitureModels=loadedFurnitureAssets+"/"+furnitureAssets.length;
          if(loadedFurnitureAssets!==furnitureAssets.length){
            console.warn(
              "Hrushevka design: loaded "+loadedFurnitureAssets+"/"+furnitureAssets.length+
              " detailed furniture models; procedural fallback remains for unavailable assets.",
              furnitureAssetResults.filter(result=>result.status==="rejected").map(result=>result.reason)
            );
          }
        });
        designPreviewActive=true;
        document.body.dataset.viewMode="design-preview";
        if(designNotice)designNotice.hidden=true;
        const changeNote=document.getElementById("designChangeNote");
        if(changeNote)changeNote.hidden=false;
        const doorStatus=document.getElementById("designDoorStatus");
        if(doorStatus)doorStatus.textContent="Закрыта · нажмите на дверь, чтобы открыть";
      }
    }

    // 3D uses perspective OrbitControls; 2D uses a true orthographic top plan.
    const camera3D=new THREE.PerspectiveCamera(55,1,1,100000);
    camera3D.up.set(0,1,0);
    const camera2D=new THREE.OrthographicCamera(-5000,5000,5000,-5000,1,100000);
    camera2D.up.set(0,0,-1);
    let camera=camera3D;
    let activeView="3d";
    const target=new THREE.Vector3(center.x,1100,center.z);
    const defaultDirection=new THREE.Vector3(1,0.68,1).normalize();
    const sceneRadius=Math.max(Math.hypot(width,depth,data.metadata.wallHeightMm)*0.5,800);
    const defaultDistance=sceneRadius/Math.max(0.1,Math.sin(THREE.MathUtils.degToRad(camera3D.fov*0.5)))*1.18;
    const minCameraDistance=200;
    const sceneViewMaxDistance=Math.max(width,depth)*5;
    let controls=null;
    let targetDist=null;
    let targetOrthoZoom=null;
    let dimensionsVisible=false;
    const dimensionToggle=document.getElementById("modelDimensionsToggle");
    const measurementStatusLegend=document.getElementById("measurementStatusLegend");
    function updateDimensionVisibility(){
      dimension3DGroup.visible=dimensionsVisible&&activeView==="3d";
      dimension2DGroup.visible=dimensionsVisible&&activeView==="2d";
      if(measurementStatusLegend)measurementStatusLegend.hidden=!dimensionsVisible;
    }
    function updateOrthographicFrustum(){
      const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight),aspect=w/h;
      const margin=1.16;
      const viewHeight=Math.max(depth,width/aspect)*margin;
      const viewWidth=viewHeight*aspect;
      camera2D.left=-viewWidth/2;camera2D.right=viewWidth/2;
      camera2D.top=viewHeight/2;camera2D.bottom=-viewHeight/2;
      camera2D.updateProjectionMatrix();
    }
    function configureControls(){
      if(controls)controls.dispose();
      controls=new OrbitControls(camera,canvas);
      controls.enableDamping=true;
      controls.dampingFactor=0.08;
      controls.screenSpacePanning=true;
      // Keep native OrbitControls zoom enabled: mouse wheel and two-finger pinch
      // both use this path. The custom wheel handler is removed to avoid double zoom.
      controls.enableZoom=true;
      controls.minDistance=minCameraDistance;
      controls.maxDistance=sceneViewMaxDistance;
      controls.minZoom=0.45;
      controls.maxZoom=12;
      controls.zoomSpeed=0.9;
      if(activeView==="3d"){
        controls.enableRotate=true;
        controls.rotateSpeed=0.8;
        controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};
        controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN};
      }else{
        controls.enableRotate=false;
        controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};
        controls.touches={ONE:THREE.TOUCH.PAN,TWO:THREE.TOUCH.DOLLY_PAN};
      }
    }
    function resetCameraForMode(){
      targetDist=null;targetOrthoZoom=null;
      const focusLivingDesign=isDesignMode&&designPreviewActive&&designCameraFocus&&designCameraRoomBounds;
      if(activeView==="3d"){
        if(focusLivingDesign)target.copy(designCameraFocus);
        else target.set(center.x,1100,center.z);
        camera3D.up.set(0,1,0);
        const direction=focusLivingDesign&&designCameraDirection?designCameraDirection:defaultDirection;
        const distance=focusLivingDesign&&designCameraDistance?designCameraDistance:defaultDistance;
        camera3D.position.copy(target).addScaledVector(direction,distance);
      }else{
        updateOrthographicFrustum();
        if(focusLivingDesign){
          target.set(designCameraFocus.x,0,designCameraFocus.z);
          camera2D.up.set(0,0,1); // Rotate Design plan 180° to match the user's sketch orientation.
          const aspect=Math.max(0.1,viewport.clientWidth/Math.max(1,viewport.clientHeight));
          const fullPlanHeight=Math.max(depth,width/aspect)*1.16;
          const roomPlanHeight=Math.max(designCameraRoomBounds.depth,designCameraRoomBounds.width/aspect)*1.2;
          camera2D.zoom=THREE.MathUtils.clamp(fullPlanHeight/roomPlanHeight,1,8);
          camera2D.position.set(target.x,Math.max(width,depth)*2.8,target.z+0.001);
        }else{
          target.set(center.x,0,center.z);
          camera2D.up.set(0,0,-1);
          camera2D.zoom=1;
          camera2D.position.set(center.x,Math.max(width,depth)*2.8,center.z+0.001);
        }
        camera2D.lookAt(target);
        camera2D.updateProjectionMatrix();
      }
      controls.target.copy(target);
      controls.update();
    }
    function setViewMode(mode,reset=true){
      if(mode!=="3d"&&mode!=="2d")return;
      activeView=mode;
      camera=mode==="3d"?camera3D:camera2D;
      if(mode==="2d")updateOrthographicFrustum();
      configureControls();
      if(reset)resetCameraForMode();
      updateDimensionVisibility();
      const view3DButton=document.getElementById("model3D");
      const view2DButton=document.getElementById("modelTop");
      if(view3DButton){
        view3DButton.classList.toggle("is-active",mode==="3d");
        view3DButton.setAttribute("aria-pressed",String(mode==="3d"));
      }
      if(view2DButton){
        view2DButton.classList.toggle("is-active",mode==="2d");
        view2DButton.setAttribute("aria-pressed",String(mode==="2d"));
      }
    }
    setViewMode("3d",true);
    function resize(){
      const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);
      renderer.setSize(w,h,false);
      camera3D.aspect=w/h;camera3D.updateProjectionMatrix();
      updateOrthographicFrustum();
    }
    resize();
    const groups={walls:wallGroup,floor:floorGroup,windows:windowGroup,doors:doorGroup,furniture:furnitureGroup,ceilingBeams:ceilingBeamGroup,rooms:roomGroup,markers:markerGroup,...kitchenOptionLayers.layers};
    const kitchenOptionIds=["kitchen_marta","kitchen_helmer","kitchen_kelli","kitchen_lacha","kitchen_provans"];
    let selectedKitchenId="kitchen_marta";
    let kitchenModeActive=false;
    const kitchenLayout=kitchenOptionLayers.layout;
    let kitchenDoorsOpen=false;
    groups.kitchen_marta.visible=true;
    groups.kitchen_fridge.visible=true;
    groups.kitchen_gas.visible=true;
    groups.kitchen_window_sill.visible=true;
    groups.kitchen_radiator_niche.visible=true;

    document.querySelectorAll("[data-model-layer]").forEach(input=>{
      const group=groups[input.dataset.modelLayer];
      if(group)group.visible=input.checked;
      if(input.dataset.modelLayer==="walls")wallSelectionHighlightGroup.visible=input.checked;
      input.addEventListener("change",()=>{
        if(!group)return;
        group.visible=input.checked;
        if(input.dataset.modelLayer==="walls")wallSelectionHighlightGroup.visible=input.checked;
      });
    });

    function selectKitchenOption(id,refocus=false){
      if(!kitchenOptionIds.includes(id)||!groups[id])return;
      selectedKitchenId=id;
      for(const optionId of kitchenOptionIds){
        const selected=optionId===id;
        groups[optionId].visible=selected;
        const button=document.querySelector('[data-kitchen-option="'+optionId+'"]');
        if(button){
          button.classList.toggle("is-selected",selected);
          button.setAttribute("aria-pressed",String(selected));
        }
      }
      refreshKitchenFitSummary();
      lastDoorCollisionText="";
      refreshKitchenDoorSummary();
      if(kitchenDoorsOpen)kitchenOptionLayers.setDoorsOpen(true);
      if(refocus&&kitchenModeActive)focusKitchen();
    }

    document.querySelectorAll("[data-kitchen-option]").forEach(button=>{
      button.addEventListener("click",()=>{
        selectKitchenOption(button.dataset.kitchenOption,false);
      });
    });
    document.querySelectorAll("[data-kitchen-layer]").forEach(input=>{
      const group=groups[input.dataset.kitchenLayer];
      if(!group)return;
      input.checked=group.visible;
      input.addEventListener("change",()=>{group.visible=input.checked;});
    });

    const kitchenFitSummary=document.getElementById("kitchenFitSummary");
    function refreshKitchenFitSummary(){
      if(!kitchenFitSummary)return;
      const fit=kitchenLayout.fitByOption[selectedKitchenId];
      const labels={
        kitchen_marta:"Марта",kitchen_helmer:"Хелмер",kitchen_kelli:"Келли",
        kitchen_lacha:"Лача",kitchen_provans:"Прованс · эскиз"
      };
      const fitText=fit.overhang>0
        ?"выступает за стену на "+Math.round(fit.overhang)+" мм"
        :"свободно "+Math.round(fit.free)+" мм";
      kitchenFitSummary.textContent=
        "Доступно "+Math.round(kitchenLayout.availableKitchenRun)+" мм · "+
        labels[selectedKitchenId]+" "+Math.round(fit.totalWidth)+" мм · "+fitText+
        ". Точка газа — ориентир по цифровому обмеру; проверить кран и подключение на месте.";
    }
    refreshKitchenFitSummary();

    const kitchenDoorsToggle=document.getElementById("kitchenDoorsToggle");
    const kitchenDoorSummary=document.getElementById("kitchenDoorSummary");
    const kitchenDoorList=document.getElementById("kitchenDoorList");
    const kitchenDoorCollisionSummary=document.getElementById("kitchenDoorCollisionSummary");
    let lastDoorCollisionText="";
    function refreshKitchenDoorSummary(){
      const stats=kitchenOptionLayers.doorStatsByOption[selectedKitchenId]||{count:0,maxLeafWidthMm:0,maxProjectionMm:0,details:[]};
      const fridgeStats=kitchenOptionLayers.fridgeDoorStats;
      if(kitchenDoorSummary){
        kitchenDoorSummary.textContent=
          "Гарнитур: "+stats.count+" створок · максимальный вынос "+Math.round(stats.maxProjectionMm)+" мм при 90°. "+
          "LG: 2 дверцы · "+fridgeStats.roomProjectionMm+" мм в комнату и "+fridgeStats.sideSweepMm+
          " мм бокового сдвига при 110° (условный угол просмотра).";
      }
      if(kitchenDoorList){
        kitchenDoorList.replaceChildren();
        const rows=[
          ...(stats.details||[]),
          ...(fridgeStats.details||[]).map(item=>({...item,hingeSideLabel:item.hingeSideLabel+" · 110° условно"}))
        ];
        for(const item of rows){
          const line=document.createElement("p");
          line.className="kitchen-door-row";
          const kitchenNames={
            kitchen_marta:"Марта",kitchen_helmer:"Хелмер",kitchen_kelli:"Келли",
            kitchen_lacha:"Лача",kitchen_provans:"Прованс арт. 5"
          };
          const displayName=item.name.replace(selectedKitchenId,kitchenNames[selectedKitchenId]||selectedKitchenId);
          line.textContent=displayName+": фасад "+item.widthMm+" мм · вынос "+item.projectionMm+
            " мм · петли "+item.hingeSideLabel+".";
          kitchenDoorList.appendChild(line);
        }
      }
      if(kitchenDoorsToggle){
        kitchenDoorsToggle.textContent=kitchenDoorsOpen?"Закрыть все двери":"Открыть все двери";
        kitchenDoorsToggle.setAttribute("aria-pressed",String(kitchenDoorsOpen));
      }
      if(!kitchenDoorsOpen&&kitchenDoorCollisionSummary){
        kitchenDoorCollisionSummary.textContent="Откройте двери, чтобы проверить их траектории относительно корпусов, столешницы, холодильника, стен и мебели.";
        kitchenDoorCollisionSummary.dataset.status="idle";
      }
    }
    function inspectKitchenDoorCollisions(){
      scene.updateMatrixWorld(true);
      const active=kitchenOptionLayers.doorControllers.filter(item=>
        item.isFridge?groups.kitchen_fridge.visible:item.optionId===selectedKitchenId
      );
      const collisions=[];
      const hitItems=new Set();
      const obstacles=[
        ...wallGroup.children.map(object=>({object,label:"стена"})),
        ...doorGroup.children.map(object=>({object,label:"дверь квартиры"})),
        ...furnitureGroup.children.map(object=>({object,label:"мебель"}))
      ];
      const selectedKitchenGroup=groups[selectedKitchenId];
      const fridgeGroup=groups.kitchen_fridge;
      const activePivots=new Set(active.map(item=>item.pivot));
      const staticKitchenMeshes=(selectedKitchenGroup?.children||[])
        .filter(object=>object.isMesh&&object.visible&&!activePivots.has(object));
      const staticFridgeMeshes=fridgeGroup?.visible?(fridgeGroup.children||[])
        .filter(object=>object.isMesh&&object.visible&&!activePivots.has(object)):[];
      obstacles.push(
        ...staticKitchenMeshes.map(object=>({object,label:"корпус/столешница гарнитура"})),
        ...staticFridgeMeshes.map(object=>({object,label:"корпус холодильника"}))
      );
      const obstacleBounds=obstacles
        .filter(item=>item.object.visible)
        .map(item=>({...item,bounds:new THREE.Box3().setFromObject(item.object)}));
      const finalBounds=new Map(active.map(item=>[
        item,new THREE.Box3().setFromObject(item.pivot).expandByScalar(2)
      ]));
      const recordHit=(item,description)=>{
        collisions.push(item.name+" ↔ "+description);
        hitItems.add(item);
      };

      // Sample the complete swing path, not only the final open pose.
      for(const item of active){
        const finalAngle=item.pivot.rotation.y;
        for(let step=1;step<=20;step++){
          item.pivot.rotation.y=item.openAngleRad*step/20;
          scene.updateMatrixWorld(true);
          const sweepBounds=new THREE.Box3().setFromObject(item.pivot).expandByScalar(2);

          for(const obstacle of obstacleBounds){
            // A refrigerator door is designed to overlap its own front/hinge structure.
            if(item.isFridge&&obstacle.label==="корпус холодильника")continue;
            if(sweepBounds.intersectsBox(obstacle.bounds)){
              recordHit(item,obstacle.label);
            }
          }
          for(const other of active){
            if(other===item)continue;
            if(sweepBounds.intersectsBox(finalBounds.get(other))){
              recordHit(item,other.name);
              hitItems.add(other);
            }
          }
        }
        item.pivot.rotation.y=finalAngle;
      }
      scene.updateMatrixWorld(true);
      for(const item of active){
        const colliding=hitItems.has(item);
        item.panelMaterial.color.setHex(colliding?0xc6534c:item.panelOriginalColor);
        item.panelMaterial.emissive?.setHex(colliding?0x50100c:0x000000);
      }
      const unique=[...new Set(collisions)];
      const result=unique.length
        ?"Возможные пересечения на траектории открывания: "+unique.join("; ")+". Красным отмечены створки для проверки."
        :"Пересечений на траектории и в открытом положении со стенами, дверями, мебелью, корпусами и столешницами по текущей 3D-геометрии не найдено.";
      if(kitchenDoorCollisionSummary&&result!==lastDoorCollisionText){
        lastDoorCollisionText=result;
        kitchenDoorCollisionSummary.textContent=result;
        kitchenDoorCollisionSummary.dataset.status=unique.length?"warning":"clear";
      }
    }    refreshKitchenDoorSummary();
    kitchenDoorsToggle?.addEventListener("click",()=>{
      kitchenDoorsOpen=!kitchenDoorsOpen;
      kitchenOptionLayers.setDoorsOpen(kitchenDoorsOpen);
      refreshKitchenDoorSummary();
      lastDoorCollisionText="";
      if(!kitchenDoorsOpen){
        for(const item of kitchenOptionLayers.doorControllers){
          item.panelMaterial.color.setHex(item.panelOriginalColor);
          item.panelMaterial.emissive?.setHex(0x000000);
        }
        lastDoorCollisionText="";
      }
    });

    function setKitchenRoomVisibility(enabled){
      const roomGroups=[wallGroup,doorGroup,windowGroup,furnitureGroup,roomGroup,markerGroup,roomFloorGroup];
      for(const group of roomGroups){
        for(const child of group.children){
          const ids=child.userData.roomIds||
            (child.userData.roomId?[child.userData.roomId]:[]);
          child.visible=!enabled||ids.some(id=>kitchenBathroomRoomIds.has(id));
        }
      }
      const layerParents=[
        ["walls",wallGroup],["windows",windowGroup],["doors",doorGroup],
        ["furniture",furnitureGroup],["markers",markerGroup]
      ];
      for(const [key,group] of layerParents){
        const input=document.querySelector('[data-model-layer="'+key+'"]');
        group.visible=enabled?true:(input?.checked??true);
      }
      floorGroup.visible=enabled?false:(document.querySelector('[data-model-layer="floor"]')?.checked??true);
      kitchenFocusFloorGroup.visible=enabled;
      roomGroup.visible=enabled?true:(document.querySelector('[data-model-layer="rooms"]')?.checked??false);
      if(enabled){
        dimensionsVisible=false;
        if(dimensionToggle){
          dimensionToggle.classList.remove("is-active");
          dimensionToggle.setAttribute("aria-pressed","false");
          const label=dimensionToggle.querySelector(".dock-label");
          if(label)label.textContent="Размеры";
        }
      }
      updateDimensionVisibility();
    }

    function setKitchenMode(enabled){
      kitchenModeActive=Boolean(enabled);
      if(!kitchenModeActive&&kitchenDoorsOpen){
        kitchenDoorsOpen=false;
        kitchenOptionLayers.setDoorsOpen(false);
        lastDoorCollisionText="";
        for(const item of kitchenOptionLayers.doorControllers){
          item.panelMaterial.color.setHex(item.panelOriginalColor);
          item.panelMaterial.emissive?.setHex(0x000000);
        }
        refreshKitchenDoorSummary();
      }
      document.body.dataset.kitchenMode=kitchenModeActive?"true":"false";
      document.body.dataset.viewMode=kitchenModeActive?"kitchen":"asbuilt";
      const panel=document.getElementById("kitchenEditorPanel");
      const tab=document.getElementById("kitchenModeTab");
      const asBuiltTab=document.querySelector('[data-plan-mode="asbuilt"]');
      const drawer=document.getElementById("layersDrawer");
      if(panel)panel.hidden=!kitchenModeActive;
      if(tab){
        tab.classList.toggle("is-active",kitchenModeActive);
        tab.setAttribute("aria-pressed",String(kitchenModeActive));
      }
      if(asBuiltTab)asBuiltTab.classList.toggle("is-active",!kitchenModeActive);
      if(drawer)drawer.open=false;
      const areaPanel=document.getElementById("modelAreaPanel");
      const areaToggle=document.getElementById("modelAreaToggle");
      const areaToggleMobile=document.getElementById("modelAreaToggleMobile");
      if(kitchenModeActive){
        setAreaPanelOpen(false);
      }
      const dockButton=document.getElementById("modelKitchenFocus");
      if(dockButton)dockButton.classList.toggle("is-active",kitchenModeActive);
      setKitchenRoomVisibility(kitchenModeActive);
      if(kitchenModeActive){
        setViewMode("3d",false);
        requestAnimationFrame(()=>{resize();focusKitchen();});
      }else{
        setViewMode("3d",true);
        requestAnimationFrame(resize);
      }
    }

    document.getElementById("kitchenModeTab")?.addEventListener("click",()=>setKitchenMode(!kitchenModeActive));
    document.getElementById("openKitchenEditor")?.addEventListener("click",()=>setKitchenMode(true));
    document.getElementById("exitKitchenEditor")?.addEventListener("click",()=>setKitchenMode(false));

    function focusKitchen(){
      setViewMode("3d",false);
      targetDist=null;targetOrthoZoom=null;
      const focusBounds=new THREE.Box3();
      const visibleRoomGroups=[wallGroup,doorGroup,windowGroup,furnitureGroup,roomGroup,kitchenFocusFloorGroup];
      for(const group of visibleRoomGroups){
        for(const child of group.children){
          if(child.visible)focusBounds.expandByObject(child);
        }
      }
      if(groups[selectedKitchenId]?.visible)focusBounds.expandByObject(groups[selectedKitchenId]);
      if(groups.kitchen_fridge?.visible)focusBounds.expandByObject(groups.kitchen_fridge);
      if(groups.kitchen_gas?.visible)focusBounds.expandByObject(groups.kitchen_gas);
      if(focusBounds.isEmpty()){
        focusBounds.setFromCenterAndSize(
          new THREE.Vector3(kitchenLayout.wallX-700,100,(kitchenLayout.bathroomSideZ+kitchenLayout.gasSideZ)/2),
          new THREE.Vector3(1800,2300,2600)
        );
      }
      focusBounds.expandByScalar(100);
      const focusCenter=focusBounds.getCenter(new THREE.Vector3());
      const focusSize=focusBounds.getSize(new THREE.Vector3());
      const cameraOffset=new THREE.Vector3(-1,0.52,-0.28).normalize();
      const viewDirection=cameraOffset.clone().negate();
      const worldUp=new THREE.Vector3(0,1,0);
      const viewRight=new THREE.Vector3().crossVectors(viewDirection,worldUp).normalize();
      const viewUp=new THREE.Vector3().crossVectors(viewRight,viewDirection).normalize();
      const horizontalSpan=Math.abs(viewRight.x)*focusSize.x+Math.abs(viewRight.y)*focusSize.y+Math.abs(viewRight.z)*focusSize.z;
      const verticalSpan=Math.abs(viewUp.x)*focusSize.x+Math.abs(viewUp.y)*focusSize.y+Math.abs(viewUp.z)*focusSize.z;
      const aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
      const fovY=THREE.MathUtils.degToRad(camera3D.fov);
      const fovX=2*Math.atan(Math.tan(fovY/2)*Math.max(0.3,aspect));
      const fitDistance=Math.max(
        horizontalSpan/(2*Math.tan(fovX/2)),
        verticalSpan/(2*Math.tan(fovY/2))
      )*1.12;
      target.copy(focusCenter);
      camera3D.up.set(0,1,0);
      camera3D.position.copy(focusCenter).addScaledVector(cameraOffset,fitDistance);
      camera3D.lookAt(focusCenter);
      controls.target.copy(focusCenter);
      controls.update();
    }
    document.getElementById("modelKitchenFocus")?.addEventListener("click",()=>setKitchenMode(true));
    document.getElementById("modelReset")?.addEventListener("click",()=>{if(kitchenModeActive)setKitchenMode(false);else setViewMode("3d",true);});
    document.getElementById("model3D")?.addEventListener("click",()=>{if(kitchenModeActive)focusKitchen();else setViewMode("3d",true);});
    document.getElementById("modelTop")?.addEventListener("click",()=>{if(kitchenModeActive)setKitchenMode(false);setViewMode("2d",true);});
    if(dimensionToggle){
      dimensionToggle.addEventListener("click",()=>{
        dimensionsVisible=!dimensionsVisible;
        dimensionToggle.classList.toggle("is-active",dimensionsVisible);
        dimensionToggle.setAttribute("aria-pressed",String(dimensionsVisible));
        const dimensionLabel=dimensionToggle.querySelector(".dock-label");
        if(dimensionLabel)dimensionLabel.textContent=dimensionsVisible?"Размеры: вкл":"Размеры";
        else dimensionToggle.textContent=dimensionsVisible?"Размеры: вкл":"Размеры: выкл";
        updateDimensionVisibility();
      });
    }

    const areaPanel=document.getElementById("modelAreaPanel");
    const areaToggle=document.getElementById("modelAreaToggle");
    const areaToggleMobile=document.getElementById("modelAreaToggleMobile");
    const areaSelectionTitle=document.getElementById("modelAreaSelectionTitle");
    const areaSelectionValue=document.getElementById("modelAreaSelectionValue");
    const areaSelectionDetail=document.getElementById("modelAreaSelectionDetail");
    const areaRows=document.getElementById("modelAreaRows");
    const areaTotals=document.getElementById("modelAreaTotals");
    const selectedRoomSummary=document.getElementById("modelSelectedRoomSummary");
    let selectedWallSelection=null;
    function clearWallHighlight(){
      const materials=new Set();
      for(const child of [...wallSelectionHighlightGroup.children]){
        child.geometry?.dispose?.();
        for(const material of (Array.isArray(child.material)?child.material:[child.material])){
          if(material)materials.add(material);
        }
        wallSelectionHighlightGroup.remove(child);
      }
      materials.forEach(material=>material.dispose());
    }
    function clearWallSelection(){
      selectedWallSelection=null;
      clearWallHighlight();
      if(selectedRoomSummary){selectedRoomSummary.hidden=true;selectedRoomSummary.textContent="";}
    }
    function clearAreaSelection(){
      clearWallSelection();
      selectedRoomIds=[];
      for(const material of roomFloorMaterials.values())material.opacity=0.001;
      if(areaRows)areaRows.querySelectorAll("tr.is-selected").forEach(row=>row.classList.remove("is-selected"));
      if(areaSelectionTitle)areaSelectionTitle.textContent="Выберите поверхность в модели";
      if(areaSelectionValue)areaSelectionValue.textContent="Нажмите на пол комнаты или стену, чтобы увидеть расчёт.";
      if(areaSelectionDetail)areaSelectionDetail.textContent="";
    }
    function setAreaPanelOpen(open){
      if(areaPanel)areaPanel.hidden=!open;
      for(const button of [areaToggle,areaToggleMobile]){
        if(!button)continue;
        button.setAttribute("aria-expanded",String(Boolean(open)));
        button.classList.toggle("is-active",Boolean(open));
      }
      if(!open){
        areaPointerDown=null;
        clearAreaSelection();
      }
    }
    function toggleAreaPanel(){
      setAreaPanelOpen(Boolean(areaPanel?.hidden));
    }
    const doorInfoPanel=document.getElementById("doorInfoPanel");
    const doorInfoRoom=document.getElementById("doorInfoRoom");
    function closeDoorInfo(){if(doorInfoPanel)doorInfoPanel.hidden=true;}
    function showDoorInfo(doorId){
      const door=doorById.get(doorId);
      const inspection=data.features?.doorPaintInspection;
      if(!doorInfoPanel||!inspection)return;
      setAreaPanelOpen(false);
      const roomLabel=door?.label||door?.measurementLabel||"Дверь без подписи в плане";
      if(doorInfoRoom)doorInfoRoom.textContent=roomLabel+(door?.widthCm&&door?.heightCm?" · "+door.widthCm+" × "+door.heightCm+" см":"");
      doorInfoPanel.hidden=false;
    }
    document.querySelector(".door-info-close")?.addEventListener("click",closeDoorInfo);
    const furnitureInfoPanel=document.getElementById("furnitureInfoPanel");
    const furnitureInfoTitle=document.getElementById("furnitureInfoTitle");
    const furnitureInfoLocation=document.getElementById("furnitureInfoLocation");
    const furnitureInfoWidth=document.getElementById("furnitureInfoWidth");
    const furnitureInfoDepth=document.getElementById("furnitureInfoDepth");
    const furnitureInfoHeight=document.getElementById("furnitureInfoHeight");
    const furnitureInfoHeightLabel=document.getElementById("furnitureInfoHeightLabel");
    const furnitureInfoSections=document.getElementById("furnitureInfoSections");
    const furnitureInfoSectionsValue=document.getElementById("furnitureInfoSectionsValue");
    const furnitureInfoDetails=document.getElementById("furnitureInfoDetails");
    const furnitureInfoStatus=document.getElementById("furnitureInfoStatus");
    const furnitureInfoNote=document.getElementById("furnitureInfoNote");
    const furnitureById=new Map((data.furniture||[]).map(item=>[item.id,item]));
    const formatFurnitureCm=value=>Number(value).toLocaleString("ru-RU",{maximumFractionDigits:1})+" см";
    function closeFurnitureInfo(){
      if(furnitureInfoPanel)furnitureInfoPanel.hidden=true;
    }
    function showFurnitureInfo(furnitureId){
      const item=furnitureById.get(furnitureId);
      const card=item?.infoCard;
      if(!item||!card||!furnitureInfoPanel)return;
      setAreaPanelOpen(false);
      closeDoorInfo();
      if(furnitureInfoTitle)furnitureInfoTitle.textContent=card.title||item.name||"Мебель";
      if(furnitureInfoLocation)furnitureInfoLocation.textContent=(card.roomName?card.roomName+" · ":"")+(card.location||"Расположение не указано");
      if(furnitureInfoWidth)furnitureInfoWidth.textContent=formatFurnitureCm(item.widthCm);
      if(furnitureInfoDepth)furnitureInfoDepth.textContent=formatFurnitureCm(item.depthCm);
      if(furnitureInfoHeight)furnitureInfoHeight.textContent=formatFurnitureCm(item.heightCm);
      if(furnitureInfoHeightLabel)furnitureInfoHeightLabel.textContent=item.catalogId==="wardrobe"?"Высота":"Высота спинки от пола";
      if(furnitureInfoSections){
        furnitureInfoSections.hidden=!(item.sectionWidthsCm&&item.sectionWidthsCm.length);
        if(furnitureInfoSectionsValue)furnitureInfoSectionsValue.textContent=(item.sectionWidthsCm||[]).map((value,index)=>(index+1)+": "+formatFurnitureCm(value)).join(" · ");
      }
      if(furnitureInfoDetails)furnitureInfoDetails.textContent=(card.details||[]).join(" ");
      if(furnitureInfoStatus)furnitureInfoStatus.textContent=card.status==="needs_check"?"Требует контрольной проверки на объекте":"Статус: "+(card.status||"не указан");
      if(furnitureInfoNote)furnitureInfoNote.textContent=[card.source,card.note].filter(Boolean).join(" ");
      furnitureInfoPanel.hidden=false;
    }
    document.querySelector(".furniture-info-close")?.addEventListener("click",closeFurnitureInfo);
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
      setAreaPanelOpen(true);
    }
    function selectRoomAreas(mode,roomIds){
      clearWallSelection();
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
        if(areaSelectionDetail)areaSelectionDetail.textContent="";
      }else{
        areaSelectionTitle.textContent="Поверхность не привязана к комнате";
        areaSelectionValue.textContent="Для этого участка нет данных о площади помещения.";
        if(areaSelectionDetail)areaSelectionDetail.textContent="";
      }
      openAreaPanel();
    }
    function selectWallArea(wallId,intersectionPoint){
      const selectedWall=wallById.get(wallId);
      if(!selectedWall||!intersectionPoint)return;
      const baseDx=selectedWall.end.x-selectedWall.start.x;
      const baseDy=selectedWall.end.y-selectedWall.start.y;
      const baseLength=Math.hypot(baseDx,baseDy)||1;
      const sameLine=wall=>{
        if(Math.abs(Number(wall.thicknessCm)-Number(selectedWall.thicknessCm))>0.01)return false;
        const dx=wall.end.x-wall.start.x,dy=wall.end.y-wall.start.y;
        const length=Math.hypot(dx,dy)||1;
        if(Math.abs(baseDx*dy-baseDy*dx)/(baseLength*length)>0.001)return false;
        const distance=point=>Math.abs(baseDx*(point.y-selectedWall.start.y)-baseDy*(point.x-selectedWall.start.x))/baseLength;
        return distance(wall.start)<0.2&&distance(wall.end)<0.2;
      };
      const touches=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<0.15;
      const wallRun=[selectedWall];
      const included=new Set([selectedWall.id]);
      let expanded=true;
      while(expanded){
        expanded=false;
        for(const candidate of data.walls||[]){
          if(included.has(candidate.id)||!sameLine(candidate))continue;
          const connected=wallRun.some(member=>
            touches(member.start,candidate.start)||touches(member.start,candidate.end)||
            touches(member.end,candidate.start)||touches(member.end,candidate.end)
          );
          if(connected){wallRun.push(candidate);included.add(candidate.id);expanded=true;}
        }
      }
      const wallMembers=wallRun.map(wall=>({
        wall,lengthCm:Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y)
      }));
      const totalLengthCm=wallMembers.reduce((sum,member)=>sum+member.lengthCm,0);
      const hitX=intersectionPoint.x/10,hitY=intersectionPoint.z/10;
      const normalX=-baseDy/baseLength,normalY=baseDx/baseLength;
      const signedOffset=(hitX-selectedWall.start.x)*normalX+(hitY-selectedWall.start.y)*normalY;
      const halfThickness=Math.max(0,Number(selectedWall.thicknessCm)||0)/2;
      // In 2D the ray hits the wall's top face; in 3D it normally hits one vertical side.
      const sideEpsilon=activeView==="2d"?0.15:0.35;
      if(Math.abs(signedOffset)<sideEpsilon)return;
      const sideSign=Math.sign(signedOffset);
      const sampleOffset=activeView==="2d"?halfThickness+1.5:Math.max(1.5,Math.abs(signedOffset)+0.75);
      const samplePoint={x:hitX+normalX*sideSign*sampleOffset,y:hitY+normalY*sideSign*sampleOffset};
      const sideRoomIds=roomIdsAtPoint(samplePoint.x,samplePoint.y)
        .filter(id=>(wallRoomMap.get(wallId)||[]).includes(id));
      if(sideRoomIds.length>1)return;
      const roomId=sideRoomIds[0]||null;
      const room=roomId?roomById.get(roomId):null;
      const roomHeightMm=roomId?getRoomCeilingHeightMm(roomId):getWallHeightMm(selectedWall.id);
      const wallHeightM=roomHeightMm/1000;
      const grossAreaM2=(totalLengthCm/100)*wallHeightM;
      const openingAreas=wallMembers.reduce((sum,member)=>{
        const openings=getWallOpeningAreas(member.wall.id,member.lengthCm,roomHeightMm);
        sum.doorM2+=openings.doorM2;sum.windowM2+=openings.windowM2;return sum;
      },{doorM2:0,windowM2:0});
      const netAreaM2=Math.max(0,grossAreaM2-openingAreas.doorM2-openingAreas.windowM2);
      const wallIds=[...included].sort();
      const selectionKey=wallIds.join("|")+"::"+(roomId||"outside");
      // Keep the full continuous run for area calculations, but track the exact clicked segment for visual feedback.
      if(selectedWallSelection?.key===selectionKey&&selectedWallSelection?.highlightWallId===selectedWall.id)return;
      selectedWallSelection={key:selectionKey,wallIds,roomId,netAreaM2,totalLengthCm,highlightWallId:selectedWall.id};
      selectedRoomIds=roomId?[roomId]:[];
      for(const [id,material] of roomFloorMaterials)material.opacity=id===roomId?0.22:0.001;
      if(areaRows){
        areaRows.querySelectorAll("tr[data-room-id]").forEach(row=>row.classList.toggle("is-selected",Boolean(roomId)&&row.dataset.roomId===roomId));
      }
      clearWallHighlight();
      const highlightMaterial=new THREE.MeshStandardMaterial({
        color:0x25e2d0,roughness:0.42,metalness:0.05,transparent:true,opacity:0.22,
        depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1
      });
      const outlineMaterial=new THREE.LineBasicMaterial({color:0x35f4e2,transparent:true,opacity:0.98,depthTest:false});
      for(const mesh of wallGroup.children){
        if(mesh.userData.wallId!==selectedWall.id)continue;
        const overlay=new THREE.Mesh(mesh.geometry.clone(),highlightMaterial);
        overlay.position.copy(mesh.position);overlay.quaternion.copy(mesh.quaternion);overlay.scale.copy(mesh.scale);
        overlay.renderOrder=4;wallSelectionHighlightGroup.add(overlay);
        const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),outlineMaterial);
        edges.position.copy(mesh.position);edges.quaternion.copy(mesh.quaternion);edges.scale.copy(mesh.scale);
        edges.renderOrder=5;wallSelectionHighlightGroup.add(edges);
      }
      const roomMetric=roomMetrics.get(roomId);
      areaSelectionTitle.textContent=room
        ?"Стена · "+room.name
        :"Стена · внешняя сторона / вне помещения";
      areaSelectionValue.textContent=formatArea(netAreaM2)+" м² · чистая площадь выбранной стороны";
      if(areaSelectionDetail){
        areaSelectionDetail.textContent="Длина всей стены: "+formatCentimetres(totalLengthCm)+
          " см · высота: "+formatCentimetres(wallHeightM*100)+" см.";
      }
      if(selectedRoomSummary){
        selectedRoomSummary.hidden=!room;
        selectedRoomSummary.textContent=room
          ?room.name+" · все стены: "+formatArea(roomMetric?.wallM2||0)+" м² (чистая площадь)"
          :"";
      }
      openAreaPanel();
    }
    areaToggle?.addEventListener("click",toggleAreaPanel);
    areaToggleMobile?.addEventListener("click",toggleAreaPanel);
    document.querySelector(".viewer-area-close")?.addEventListener("click",()=>setAreaPanelOpen(false));
    window.addEventListener("keydown",event=>{if(event.key==="Escape"){setAreaPanelOpen(false);closeDoorInfo();closeFurnitureInfo();}});
    const designDoorRaycaster=new THREE.Raycaster();
    const designDoorPointer=new THREE.Vector2();
    let designDoorPointerDown=null;
    if(designPreviewActive&&designDoorHitMeshes.length){
      canvas.addEventListener("pointerdown",event=>{
        if(event.button!==0||!event.isPrimary)return;
        designDoorPointerDown={pointerId:event.pointerId,x:event.clientX,y:event.clientY,pointerType:event.pointerType};
      });
      canvas.addEventListener("pointerup",event=>{
        const start=designDoorPointerDown;
        designDoorPointerDown=null;
        if(!start||start.pointerId!==event.pointerId)return;
        const movement=Math.hypot(event.clientX-start.x,event.clientY-start.y);
        if(movement>(start.pointerType==="touch"?14:7))return;
        const rect=canvas.getBoundingClientRect();
        if(!rect.width||!rect.height)return;
        designDoorPointer.x=((event.clientX-rect.left)/rect.width)*2-1;
        designDoorPointer.y=-((event.clientY-rect.top)/rect.height)*2+1;
        designDoorRaycaster.setFromCamera(designDoorPointer,camera);
        if(!designDoorRaycaster.intersectObjects(designDoorHitMeshes,false).length)return;
        designDoorOpen=!designDoorOpen;
        designDoorTargetX=designDoorOpen?designDoorOpenOffset:0;
        const doorStatus=document.getElementById("designDoorStatus");
        if(doorStatus)doorStatus.textContent=designDoorOpen?"Открывается · нажмите, чтобы закрыть":"Закрывается · нажмите, чтобы открыть";
        window.setTimeout(()=>{
          if(doorStatus)doorStatus.textContent=designDoorOpen?"Открыта · нажмите на дверь, чтобы закрыть":"Закрыта · нажмите на дверь, чтобы открыть";
        },700);
      });
      canvas.addEventListener("pointercancel",()=>{designDoorPointerDown=null;});
    }
    const areaRaycaster=new THREE.Raycaster();
    const areaPointer=new THREE.Vector2();
    let areaPointerDown=null;
    canvas.addEventListener("pointerdown",event=>{
      if(isDesignMode||kitchenModeActive)return;
      if(event.button!==0||!event.isPrimary)return;
      areaPointerDown={pointerId:event.pointerId,x:event.clientX,y:event.clientY,pointerType:event.pointerType};
    });
    canvas.addEventListener("pointerup",event=>{
      if(isDesignMode||kitchenModeActive){areaPointerDown=null;return;}
      const start=areaPointerDown;
      areaPointerDown=null;
      if(!start||start.pointerId!==event.pointerId)return;
      const movement=Math.hypot(event.clientX-start.x,event.clientY-start.y);
      const dragThreshold=start.pointerType==="touch"?14:7;
      if(movement>dragThreshold)return;
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      areaPointer.x=((event.clientX-rect.left)/rect.width)*2-1;
      areaPointer.y=-((event.clientY-rect.top)/rect.height)*2+1;
      areaRaycaster.setFromCamera(areaPointer,camera);
      const hits=[];
      if(furnitureGroup.visible){
        for(const furnitureHit of areaRaycaster.intersectObjects(furnitureGroup.children,true)){
          let owner=furnitureHit.object;
          while(owner&&!owner.userData?.furnitureId)owner=owner.parent;
          if(owner?.userData?.furnitureId)hits.push({distance:furnitureHit.distance,type:"furniture",furnitureId:owner.userData.furnitureId});
        }
      }
      const wallPickingEnabled=wallGroup.visible&&(!wallOpacityInput||Number(wallOpacityInput.value)>0);
      if(wallPickingEnabled){
        for(const hit of areaRaycaster.intersectObjects(wallGroup.children,false)){
          hits.push({distance:hit.distance,type:"wall",wallId:hit.object.userData.wallId,point:hit.point});
        }
      }
      // Doors and window frames/glass block wall picking so a click on an opening never selects the wall behind it.
      for(const blockerGroup of [doorGroup,windowGroup]){
        if(!blockerGroup.visible)continue;
        for(const hit of areaRaycaster.intersectObjects(blockerGroup.children,false)){
          hits.push({distance:hit.distance,type:blockerGroup===doorGroup?"door":"blocker",doorId:hit.object.userData.doorId});
        }
      }
      if(floorGroup.visible){
        for(const hit of areaRaycaster.intersectObjects(roomFloorGroup.children,false)){
          hits.push({distance:hit.distance,type:"floor",roomId:hit.object.userData.roomId});
        }
      }
      hits.sort((a,b)=>a.distance-b.distance);
      const hit=hits[0];
      if(!hit){clearAreaSelection();closeDoorInfo();closeFurnitureInfo();return;}
      if(hit.type==="furniture"){closeDoorInfo();showFurnitureInfo(hit.furnitureId);return;}
      if(hit.type==="door"){closeFurnitureInfo();showDoorInfo(hit.doorId);return;}
      if(hit.type==="blocker"){closeDoorInfo();closeFurnitureInfo();return;}
      closeDoorInfo();
      closeFurnitureInfo();
      if(hit.type==="wall")selectWallArea(hit.wallId,hit.point);
      else selectRoomAreas("floor",[hit.roomId]);
    });
    canvas.addEventListener("pointercancel",()=>{areaPointerDown=null;});

    if("ResizeObserver" in window)new ResizeObserver(resize).observe(viewport);

    // Mobile browsers can report stale layout sizes for a frame after rotation.
    // Refit the kitchen only when orientation changes; ordinary viewport resizes
    // (browser chrome / safe-area changes) must not interrupt a user's zoom.
    let lastViewportOrientation=window.innerWidth>=window.innerHeight?"landscape":"portrait";
    let orientationSyncFrame=0;
    function syncViewportAfterOrientation(forceRefit=false){
      const nextOrientation=window.innerWidth>=window.innerHeight?"landscape":"portrait";
      const changed=nextOrientation!==lastViewportOrientation;
      lastViewportOrientation=nextOrientation;
      if(!changed&&!forceRefit){resize();return;}
      if(orientationSyncFrame)cancelAnimationFrame(orientationSyncFrame);
      orientationSyncFrame=requestAnimationFrame(()=>requestAnimationFrame(()=>{
        orientationSyncFrame=0;
        resize();
        if(kitchenModeActive)focusKitchen();
      }));
    }
    window.addEventListener("resize",()=>syncViewportAfterOrientation(false),{passive:true});

    // iOS Safari can retain the page-level pinch scale across a device rotation.
    // Re-apply the fixed viewport only when that browser scale is actually enlarged;
    // pinch inside the canvas remains handled by OrbitControls.
    const viewportMeta=document.querySelector('meta[name="viewport"]');
    const stableViewportContent=viewportMeta?.getAttribute("content")||"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";
    function restoreBrowserViewportScale(){
      const pageScale=window.visualViewport?.scale||1;
      if(pageScale>1.02&&viewportMeta){
        viewportMeta.setAttribute("content","width=device-width, initial-scale=1");
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          viewportMeta.setAttribute("content",stableViewportContent);
          window.scrollTo(0,0);
          syncViewportAfterOrientation(true);
        }));
      }else{
        syncViewportAfterOrientation(true);
      }
    }
    window.addEventListener("orientationchange",restoreBrowserViewportScale,{passive:true});
    window.visualViewport?.addEventListener("resize",()=>requestAnimationFrame(resize),{passive:true});
    if(isKitchenMode)setKitchenMode(true);
    let previousFrameTime=performance.now();
    function animate(frameTime=performance.now()){
      requestAnimationFrame(animate);
      const deltaSeconds=Math.min(0.05,Math.max(0,(frameTime-previousFrameTime)/1000));
      previousFrameTime=frameTime;
      if(designPreviewActive&&designDoorLeaf){
        const blend=1-Math.exp(-8*deltaSeconds);
        designDoorLeaf.position.x+=(designDoorTargetX-designDoorLeaf.position.x)*blend;
        if(Math.abs(designDoorTargetX-designDoorLeaf.position.x)<1)designDoorLeaf.position.x=designDoorTargetX;
      }
      const doorsSettled=kitchenOptionLayers.updateDoors(deltaSeconds);
      if(kitchenDoorsOpen&&doorsSettled&&!lastDoorCollisionText){
        inspectKitchenDoorCollisions();
      }
      if(activeView==="3d"&&targetDist!==null){
        const direction=new THREE.Vector3().subVectors(camera3D.position,controls.target);
        const currentDistance=direction.length();
        const nextDistance=THREE.MathUtils.lerp(currentDistance,targetDist,0.15);
        if(Math.abs(nextDistance-targetDist)<0.5)targetDist=null;
        camera3D.position.copy(controls.target).addScaledVector(direction.normalize(),nextDistance);
      }
      if(activeView==="2d"&&targetOrthoZoom!==null){
        const nextZoom=THREE.MathUtils.lerp(camera2D.zoom,targetOrthoZoom,0.15);
        if(Math.abs(nextZoom-targetOrthoZoom)<0.002)targetOrthoZoom=null;
        camera2D.zoom=nextZoom;
        camera2D.updateProjectionMatrix();
      }
      controls.update();
      renderer.render(scene,camera);
    }
    animate();
    if(loading)loading.hidden=true;
    function syncTheme(){
      const dark=isDark();scene.background=new THREE.Color(dark?0x111a15:0xdfe7e0);
      floorMat.color.setHex(dark?0x4a514b:0xc9cfc5);
      gridMinorMaterial.color.setHex(dark?0x34433a:0xaeb9ae);
      gridMajorMaterial.color.setHex(dark?0x62766a:0x7d8d80);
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
