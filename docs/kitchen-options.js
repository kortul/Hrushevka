// Kitchen options positioned against the measured kitchen wall.
// All dimensions are millimetres. Product dimensions are used where published;
// unconfirmed module splits remain schematic.
// Resolve the verified kitchen window/sill/radiator-niche measurements against the OpenPlan3D wall.
export function deriveWindowSillRadiatorNicheFeature(modelData={},configKey="kitchenWindowSillRadiatorNiche",roomName="Кухня"){
  const config=modelData.features?.[configKey];
  if(!config||config.status!=="verified")return null;
  const wallById=new Map((modelData.walls||[]).map(w=>[w.id,w]));
  const wall=wallById.get(config.wallId);
  const window=(modelData.windows||[]).find(item=>item.id===config.windowId&&item.wallId===config.wallId);
  const room=(modelData.rooms||[]).find(item=>item.name===roomName);
  if(!wall||!window||!room)return null;

  const sx=wall.start.x*10,sz=wall.start.y*10;
  const dx=(wall.end.x-wall.start.x)*10,dz=(wall.end.y-wall.start.y)*10;
  const wallLength=Math.hypot(dx,dz);
  if(wallLength<1)return null;
  const tx=dx/wallLength,tz=dz/wallLength;
  const baseNormal={x:-tz,z:tx};
  const midpoint={x:(wall.start.x+wall.end.x)*5,z:(wall.start.y+wall.end.y)*5};
  const roomCenter={x:room.center.x*10,z:room.center.y*10};
  const roomSide=(roomCenter.x-midpoint.x)*baseNormal.x+(roomCenter.z-midpoint.z)*baseNormal.z;
  const interiorNormal=roomSide>=0?baseNormal:{x:-baseNormal.x,z:-baseNormal.z};
  const wallThicknessMm=(Number(wall.thicknessCm)||0)*10;

  // Find the two actual corner endpoints on the same straight wall line.
  const roomWallIds=new Set(room.walls||[]);
  const parallelSegments=(modelData.walls||[]).filter(segment=>{
    if(!roomWallIds.has(segment.id))return false;
    const ax=segment.start.x*10,az=segment.start.y*10;
    const bx=segment.end.x*10,bz=segment.end.y*10;
    const vx=bx-ax,vz=bz-az,length=Math.hypot(vx,vz);
    if(length<1||Math.abs((vx/length)*tx+(vz/length)*tz)<0.999)return false;
    const distanceA=Math.abs((ax-sx)*baseNormal.x+(az-sz)*baseNormal.z);
    const distanceB=Math.abs((bx-sx)*baseNormal.x+(bz-sz)*baseNormal.z);
    return distanceA<15&&distanceB<15;
  });
  const projections=[];
  for(const segment of parallelSegments){
    for(const point of [segment.start,segment.end]){
      projections.push((point.x*10-sx)*tx+(point.y*10-sz)*tz);
    }
  }
  if(projections.length<2)return null;
  const leftCornerS=Math.min(...projections),rightCornerS=Math.max(...projections);
  const leftOffset=Number(config.radiatorNiche?.leftOffsetFromWallCornerMm)||0;
  const rightOffset=Number(config.radiatorNiche?.rightOffsetFromWallCornerMm)||0;
  const alignedNicheWidthMm=Number(config.radiatorNiche?.widthMm)||0;
  const alignedWindowCenterS=Number(window.position)*wallLength;
  const nicheStartS=config.radiatorNiche?.centerOnWindow===true&&alignedNicheWidthMm>0
    ?Math.max(leftCornerS,alignedWindowCenterS-alignedNicheWidthMm/2)
    :leftCornerS+leftOffset;
  const nicheEndS=config.radiatorNiche?.centerOnWindow===true&&alignedNicheWidthMm>0
    ?Math.min(rightCornerS,alignedWindowCenterS+alignedNicheWidthMm/2)
    :rightCornerS-rightOffset;
  if(nicheEndS-nicheStartS<100)return null;
  const pointAt=s=>({x:sx+tx*s,z:sz+tz*s});

  const windowWidthMm=Number(window.widthCm)*10;
  const windowHeightMm=Number(window.heightCm)*10;
  const sillDropMm=Number(config.sill?.fasciaDropMm)||0;
  const sillLowerEdgeHeightMm=Number(config.sill?.lowerEdgeHeightFromFloorMm)||((Number(window.sillHeightCm)*10)-sillDropMm);
  // The window frame starts at the top of the sill board; the fascia's bottom is the measured lower edge.
  const sillHeightMm=sillLowerEdgeHeightMm+sillDropMm;
  const windowCenterS=Number(window.position)*wallLength;
  const windowStartS=windowCenterS-windowWidthMm/2;
  const windowEndS=windowCenterS+windowWidthMm/2;
  const setbackMm=Number(config.sill?.windowSetbackFromInteriorWallFaceMm)||0;
  const sillDepthMm=Number(config.sill?.overallDepthApproxMm)||0;
  const sillSideOverhangMm=Number(config.sill?.sideOverhangMm)||0;
  const nicheDepthMm=Number(config.radiatorNiche?.depthMm)||0;
  const wallGapMm=Number(config.wallGapBelowSillMm)||0;
  const nicheTopY=sillHeightMm-sillDropMm-wallGapMm;
  const windowCenterLine=pointAt(windowCenterS);
  const windowOffset={
    x:interiorNormal.x*(wallThicknessMm/2-setbackMm),
    z:interiorNormal.z*(wallThicknessMm/2-setbackMm)
  };
  const windowPlaneCenter={x:windowCenterLine.x+windowOffset.x,z:windowCenterLine.z+windowOffset.z};
  const sillStartS=nicheStartS-sillSideOverhangMm;
  const sillEndS=nicheEndS+sillSideOverhangMm;
  const sillMidLine=pointAt((sillStartS+sillEndS)/2);
  const sillCenter={
    x:sillMidLine.x+interiorNormal.x*(wallThicknessMm/2-setbackMm+sillDepthMm/2),
    z:sillMidLine.z+interiorNormal.z*(wallThicknessMm/2-setbackMm+sillDepthMm/2)
  };
  const nicheCenterLine=pointAt((nicheStartS+nicheEndS)/2);
  const nicheRoomFace={
    x:nicheCenterLine.x+interiorNormal.x*wallThicknessMm/2,
    z:nicheCenterLine.z+interiorNormal.z*wallThicknessMm/2
  };
  const nicheCavityCenter={
    x:nicheRoomFace.x-interiorNormal.x*nicheDepthMm/2,
    z:nicheRoomFace.z-interiorNormal.z*nicheDepthMm/2
  };
  const revealCenter={
    x:windowCenterLine.x+interiorNormal.x*(wallThicknessMm/2-setbackMm/2),
    z:windowCenterLine.z+interiorNormal.z*(wallThicknessMm/2-setbackMm/2)
  };

  return {
    wallId:wall.id,windowId:window.id,wallStart:{x:sx,z:sz},
    linePoint:midpoint,tangent:{x:tx,z:tz},interiorNormal,
    wallThicknessMm,windowOffset,pointAt,
    windowWidthMm,windowHeightMm,sillHeightMm,sillLowerEdgeHeightMm,windowStartS,windowEndS,
    windowPlaneCenter,revealCenter,setbackMm,
    sillDepthMm,sillDropMm,sillSideOverhangMm,sillStartS,sillEndS,sillCenter,
    nicheStartS,nicheEndS,nicheStart:pointAt(nicheStartS),nicheEnd:pointAt(nicheEndS),
    nicheDepthMm,nicheTopY,nicheWidthMm:nicheEndS-nicheStartS,
    nicheRoomFace,nicheCavityCenter
  };
}

export function deriveKitchenWindowFeature(modelData={}){
  return deriveWindowSillRadiatorNicheFeature(modelData,"kitchenWindowSillRadiatorNiche","Кухня");
}

export function deriveBedroomWindowFeature(modelData={}){
  return deriveWindowSillRadiatorNicheFeature(modelData,"bedroomWindowSillRadiatorNiche","Спальня");
}

export function createKitchenOptionLayers(THREE,modelData={}){
  const root=new THREE.Group();
  root.name="Kitchen option layers";
  const layers={};
  const mat=(color,roughness=0.72,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const steel=mat(0xaeb8b3,0.28,0.72);
  const fridgeBody=mat(0xdfe5e1,0.42);
  const fridgeFront=mat(0xf1f3ef,0.32);
  const basinDark=mat(0x26343a,0.24,0.35);
  const kitchenWindowFeature=deriveKitchenWindowFeature(modelData);
  const bedroomWindowFeature=deriveBedroomWindowFeature(modelData);

  const wallById=new Map((modelData.walls||[]).map(w=>[w.id,w]));
  const kitchenRoom=(modelData.rooms||[]).find(r=>r.name==="Кухня");
  const kitchenWalls=(kitchenRoom?.walls||[]).map(id=>wallById.get(id)).filter(Boolean);
  // The sink/cabinet wall is the eastern vertical boundary of the kitchen room.
  const longWall=kitchenWalls
    .filter(w=>Math.abs(w.start.x-w.end.x)<2)
    .sort((a,b)=>Math.max(b.start.x,b.end.x)-Math.max(a.start.x,a.end.x))[0];
  // Kitchen modules must stop at the room-side face of the wall, not its centreline.
  // The selected wall is 120 mm thick; placing cabinets on its centreline embeds them by 60 mm.
  const wallCenterlineX=longWall?((longWall.start.x+longWall.end.x)/2)*10:2000;
  const roomSideSign=longWall&&kitchenRoom
    ?Math.sign(kitchenRoom.center.x-(longWall.start.x+longWall.end.x)/2)||-1
    :-1;
  const wallX=wallCenterlineX+roomSideSign*(Math.max(0,Number(longWall?.thicknessCm)||0)*5);
  const wallZs=longWall?[longWall.start.y,longWall.end.y].map(v=>v*10):[-2491.6,138.4];
  const bathroomSideZ=Math.max(...wallZs);
  const gasSideZ=Math.min(...wallZs);
  // LG GA-B379SEQL manufacturer dimensions: W 595 × D 643 × H 1737 mm.
  // Model X = depth, Z = width along the kitchen wall. Leveling feet are adjustable;
  // the available manual does not publish a numeric adjustment range.
  const fridgeWidthMm=595, fridgeDepthMm=643, fridgeHeightMm=1737;
  // Include the 100 mm side-wall thickness: 305 mm from its centerline leaves 255 mm to the room-side face.
  // After the modeled 204 mm hinge-side sweep, about 51 mm remains; the opposite side and rear retain 50 mm.
  const fridgeHingeSideClearanceMm=305, fridgeOppositeSideClearanceMm=50, fridgeRearClearanceMm=50;
  // The cabinetry stops 50 mm before the refrigerator's opposite side.
  const fridgeAlongWall=fridgeWidthMm+fridgeHingeSideClearanceMm+fridgeOppositeSideClearanceMm;
  const doorControllers=[];
  const fridgeDrawerControllers=[];
  const doorStatsByOption={};
  let doorsOpen=false;
  const wallLength=Math.abs(bathroomSideZ-gasSideZ);
  const availableKitchenRun=Math.max(0,wallLength-fridgeAlongWall);
  const fitByOption={};
  const gasSymbol=(modelData.symbols||[]).find(s=>s.catalogId==="sym_gas_line");
  const gasX=gasSymbol?.position?.x!=null?gasSymbol.position.x*10:1855;
  const gasZ=gasSymbol?.position?.y!=null?gasSymbol.position.y*10:-2357;
  const kitchenSink=(modelData.furniture||[]).find(f=>f.id==="2D7D8D55-549F-4D87-A4E1-54365200FE77");
  const sourceSinkX=(kitchenSink?.position?.x??160)*10;
  const sourceSinkZ=(kitchenSink?.position?.y??-70)*10;

  function box(group,w,h,d,x,y,z,material){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    group.add(mesh);
    return mesh;
  }
  function addHandle(group,x,y,z,length=105){
    box(group,14,13,length,x,y,z,steel);
    box(group,14,13,18,x,y,z-length/2,steel);
    box(group,14,13,18,x,y,z+length/2,steel);
  }
  function addSwingDoor(parent,options){
    const {
      name,optionId=null,pivotX,pivotY=0,hingeZ,width,height,leafDirection=1,
      openAngleDeg=-90,hingeSideLabel="со стороны начала модуля",
      panelOffsetX=9,material=fridgeFront,isFridge=false
    }=options;
    const pivot=new THREE.Group();
    pivot.name=name+" · петля";
    pivot.position.set(pivotX,pivotY,hingeZ);
    const panelMaterial=material.clone();
    const panel=box(pivot,18,height,width,panelOffsetX,height/2,leafDirection*width/2,panelMaterial);
    panel.name=name+" · фасад";
    // A restrained bar handle is deliberately schematic; hinge side is explicit in the preview.
    const handleX=panelOffsetX>0?-7:7;
    const handle=box(pivot,12,132,16,handleX,height*0.52,leafDirection*(width-58),steel);
    handle.name=name+" · ручка";
    parent.add(pivot);

    const arcPoints=[];
    const angle=THREE.MathUtils.degToRad(openAngleDeg);
    for(let i=0;i<=36;i++){
      const t=angle*i/36;
      const dx=Math.sin(t)*leafDirection*width;
      const dz=Math.cos(t)*leafDirection*width;
      arcPoints.push(new THREE.Vector3(pivotX+dx,8,hingeZ+dz));
    }
    const arc=new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arcPoints),
      new THREE.LineBasicMaterial({color:isFridge?0x79b9d1:0xd9c19a,transparent:true,opacity:0.72,depthTest:true})
    );
    arc.name=name+" · траектория";
    parent.add(arc);
    arc.visible=false;
    const controller={
      name,optionId,isFridge,pivot,panel,arc,widthMm:width,heightMm:height,
      openAngleRad:angle,openAngleDeg,hingeSideLabel,
      panelOriginalColor:panelMaterial.color.getHex(),
      panelMaterial,targetRotation:0,hingeZ,pivotX
    };
    doorControllers.push(controller);
    return controller;
  }
  function addDoorSet(parent,{name,optionId,startZ,width,pivotX,pivotY,height,material,splitWide=true}){
    const count=splitWide&&width>600?2:1;
    const leafNominal=width/count;
    for(let i=0;i<count;i++){
      const leafWidth=leafNominal-8;
      const segmentStart=startZ+i*leafNominal;
      const leafDirection=count===2&&i===1?-1:1;
      const hingeZ=leafDirection>0?segmentStart+4:segmentStart+leafNominal-4;
      addSwingDoor(parent,{
        name:name+" · створка "+(i+1),optionId,pivotX,pivotY,
        hingeZ,width:leafWidth,height,leafDirection,
        openAngleDeg:leafDirection>0?-90:90,
        hingeSideLabel:leafDirection>0
          ?"со стороны газа / начала модуля"
          :"со стороны холодильника / конца модуля",
        panelOffsetX:9,material
      });
    }
  }
  function addBaseModule(group,zCenter,width,style,startZ,optionId,moduleIndex){
    const bodyDepth=style.baseDepth;
    const bodyHeight=style.baseHeight;
    const plinthHeight=style.plinthHeight;
    const bodyCenterX=wallX-bodyDepth/2;
    const bodyFrontX=wallX-bodyDepth-9;
    box(group,bodyDepth-18,bodyHeight,width-16,bodyCenterX,plinthHeight+bodyHeight/2,zCenter,style.body);
    box(group,bodyDepth-24,plinthHeight,width-26,bodyCenterX,plinthHeight/2,zCenter,style.plinth);
    addDoorSet(group,{
      name:optionId+" · нижний модуль "+(moduleIndex+1),
      optionId,startZ,width,pivotX:bodyFrontX-9,pivotY:plinthHeight+10,
      height:bodyHeight-20,material:style.front
    });
  }
  function addUpperModule(group,zCenter,width,style,startZ,optionId,moduleIndex){
    const depth=style.upperDepth,height=style.upperHeight;
    const centerX=wallX-depth/2,frontX=wallX-depth-9;
    const centerY=style.upperCenterY;
    box(group,depth-14,height-14,width-16,centerX,centerY,zCenter,style.body);
    addDoorSet(group,{
      name:optionId+" · верхний модуль "+(moduleIndex+1),
      optionId,startZ,width,pivotX:frontX-9,
      pivotY:centerY-(height-40)/2,height:height-40,material:style.front
    });
    box(group,depth+4,22,width,centerX,centerY+height/2-11,zCenter,style.trim);
  }

  function addSinkOnCounter(group,topY,counterDepth,baseDepth,startZ,endZ){
    // OpenPlan3D sink footprint is about 512 x 399 mm, rotated 90 degrees.
    // Keep it fully on the worktop; the shallower Kelli top moves it toward the wall.
    const sinkX=wallX-baseDepth/2;
    const sinkZ=THREE.MathUtils.clamp(sourceSinkZ,startZ+256,endZ-256);
    const outerX=399,outerZ=512,rim=22,rimHeight=14;
    const innerX=outerX-rim*2,innerZ=outerZ-rim*2;
    const rimY=topY+rimHeight/2+2;
    box(group,rim,rimHeight,outerZ,sinkX-outerX/2+rim/2,rimY,sinkZ,steel);
    box(group,rim,rimHeight,outerZ,sinkX+outerX/2-rim/2,rimY,sinkZ,steel);
    box(group,innerX,rimHeight,rim,sinkX,rimY,sinkZ-outerZ/2+rim/2,steel);
    box(group,innerX,rimHeight,rim,sinkX,rimY,sinkZ+outerZ/2-rim/2,steel);
    // Dark inner bowl surface and visible lowered walls make the inset legible in 3D.
    const bowlY=topY-72;
    box(group,innerX-18,8,innerZ-18,sinkX,bowlY,sinkZ,basinDark);
    const wallH=92,wallT=14,wallY=topY-34;
    box(group,wallT,wallH,innerZ,sinkX-innerX/2+wallT/2,wallY,sinkZ,steel);
    box(group,wallT,wallH,innerZ,sinkX+innerX/2-wallT/2,wallY,sinkZ,steel);
    box(group,innerX,wallH,wallT,sinkX,wallY,sinkZ-innerZ/2+wallT/2,steel);
    box(group,innerX,wallH,wallT,sinkX,wallY,sinkZ+innerZ/2-wallT/2,steel);

    const faucetX=Math.min(wallX-75,sinkX+220);
    const faucetZ=sinkZ;
    const base=new THREE.Mesh(new THREE.CylinderGeometry(22,22,18,20),steel);
    base.position.set(faucetX,topY+9,faucetZ);group.add(base);
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(13,13,150,18),steel);
    stem.position.set(faucetX,topY+86,faucetZ);group.add(stem);
    const curve=new THREE.CatmullRomCurve3([
      new THREE.Vector3(faucetX,topY+158,faucetZ),
      new THREE.Vector3(faucetX,topY+202,faucetZ),
      new THREE.Vector3(sinkX+105,topY+202,faucetZ),
      new THREE.Vector3(sinkX+88,topY+126,faucetZ)
    ]);
    const spout=new THREE.Mesh(new THREE.TubeGeometry(curve,28,12,10,false),steel);
    group.add(spout);
  }

  function addFitMarker(group,startZ){
    const delta=startZ-gasSideZ;
    const overhang=Math.max(0,-delta);
    const free=Math.max(0,delta);
    const color=overhang>0?0xe46c61:0x79c99a;
    const markerX=wallX-660,markerY=125;
    const a=Math.min(gasSideZ,startZ),b=Math.max(gasSideZ,startZ);
    const points=[
      new THREE.Vector3(markerX,markerY,a),
      new THREE.Vector3(markerX,markerY,b)
    ];
    const line=new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({color,depthTest:false,transparent:true,opacity:0.98})
    );
    group.add(line);
    for(const z of [gasSideZ,startZ]){
      const tick=new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(markerX-85,markerY,z),
          new THREE.Vector3(markerX+85,markerY,z)
        ]),
        new THREE.LineBasicMaterial({color,depthTest:false})
      );
      group.add(tick);
    }
    const labelCanvas=document.createElement("canvas");
    labelCanvas.width=720;labelCanvas.height=140;
    const ctx=labelCanvas.getContext("2d");
    if(ctx){
      ctx.fillStyle=overhang>0?"rgba(73,24,24,.96)":"rgba(24,55,37,.96)";
      ctx.strokeStyle=overhang>0?"#e46c61":"#79c99a";
      ctx.lineWidth=5;
      ctx.beginPath();ctx.roundRect(4,4,712,132,18);ctx.fill();ctx.stroke();
      ctx.fillStyle="#fff";ctx.font="700 42px Arial";
      const label=overhang>0
        ? "НЕ ВЛЕЗАЕТ "+Math.round(overhang)+" мм"
        : "ЗАПАС "+Math.round(free)+" мм";
      ctx.fillText(label,26,88);
      const texture=new THREE.CanvasTexture(labelCanvas);
      texture.colorSpace=THREE.SRGBColorSpace;
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
        map:texture,transparent:true,depthTest:false,depthWrite:false
      }));
      sprite.scale.set(760,148,1);
      const labelZ=overhang>0?gasSideZ-330:(gasSideZ+startZ)/2;
      sprite.position.set(markerX-80,markerY+190,labelZ);
      group.add(sprite);
    }
    return {overhang,free,gasInset:gasZ-startZ};
  }

  function createLinear(id,widths,style){
    const group=new THREE.Group();
    group.name=id;
    const totalWidth=widths.reduce((sum,width)=>sum+width,0);
    const endZ=bathroomSideZ-fridgeAlongWall;
    const startZ=endZ-totalWidth;
    let cursor=startZ;
    for(let i=0;i<widths.length;i++){
      const width=widths[i];
      addBaseModule(group,cursor+width/2,width,style,cursor,id,i);
      cursor+=width;
    }
    cursor=startZ;
    const upperWidths=style.upperWidths||widths;
    for(let i=0;i<upperWidths.length;i++){
      const width=upperWidths[i];
      addUpperModule(group,cursor+width/2,width,style,cursor,id,i);
      cursor+=width;
    }
    const counterTopY=style.plinthHeight+style.baseHeight+style.topThickness;
    box(group,style.counterDepth,style.topThickness,totalWidth,wallX-style.counterDepth/2,
      counterTopY-style.topThickness/2,startZ+totalWidth/2,style.top);
    addSinkOnCounter(group,counterTopY,style.counterDepth,style.baseDepth,startZ,endZ);
    const fit=addFitMarker(group,startZ);
    fitByOption[id]={...fit,totalWidth,availableKitchenRun};
    const optionDoors=doorControllers.filter(item=>item.optionId===id);
    doorStatsByOption[id]={
      count:optionDoors.length,
      maxLeafWidthMm:Math.max(0,...optionDoors.map(item=>item.widthMm)),
      maxProjectionMm:Math.max(0,...optionDoors.map(item=>item.widthMm*Math.sin(Math.abs(item.openAngleRad)))),
      details:optionDoors.map(item=>({
        name:item.name,widthMm:item.widthMm,
        projectionMm:Math.round(item.widthMm*Math.sin(Math.abs(item.openAngleRad))),
        hingeSideLabel:item.hingeSideLabel,openAngleDeg:item.openAngleDeg
      }))
    };
    layers[id]=group;
    root.add(group);
    group.visible=false;
    return {startZ,endZ,totalWidth,counterTopY,fit};
  }

  // MARTA: 2000 x 2002 x 600 overall; lower 688 x 420, upper 506 x 274,
  // worktop 600 deep and 26 thick. Exact cabinet split is schematic.
  createLinear("kitchen_marta",[1000,1000],{
    body:mat(0xe2e4df,0.72),front:mat(0xf7f8f5,0.38),
    top:mat(0xc9b99f,0.5),plinth:mat(0xb7b9b2,0.85),trim:mat(0xd5d8d3,0.55),
    baseDepth:420,counterDepth:600,baseHeight:688,plinthHeight:100,topThickness:26,
    upperDepth:274,upperHeight:506,upperCenterY:1749,upperWidths:[600,800,600]
  });

  // HELMER: 1600 x 2140 x 600 overall. Upper depth 318 and height about 716
  // follow the maker's 60 cm wall-module dimensions; cabinet split is illustrative.
  createLinear("kitchen_helmer",[400,400,400,400],{
    body:mat(0xb6aa97,0.78),front:mat(0xd4c9b8,0.55),top:mat(0x796c5d,0.55),
    plinth:mat(0x918779,0.85),trim:mat(0xc4b8a7,0.6),
    baseDepth:478,counterDepth:600,baseHeight:720,plinthHeight:100,topThickness:26,
    upperDepth:318,upperHeight:716,upperCenterY:1782
  });

  // KELLI: 1200 x 2132 x 478 overall; the purchased kit has no worktop.
  // A separate 26 mm proposed worktop is shown so the sink can be compared in place.
  createLinear("kitchen_kelli",[400,400,400],{
    body:mat(0xe5e7e3,0.72),front:mat(0xf7f8f5,0.38),top:mat(0xc9b99f,0.5),
    plinth:mat(0xc8ccc6,0.8),trim:mat(0xe6e9e4,0.6),
    baseDepth:478,counterDepth:600,baseHeight:716,plinthHeight:100,topThickness:26,
    upperDepth:318,upperHeight:716,upperCenterY:1774
  });

  // LACHA: 1400 x 600 overall; the listing gives 850 mm lower and 676 x 290 mm
  // upper modules. Its published module-count text is inconsistent, so splits are schematic.
  createLinear("kitchen_lacha",[500,500,400],{
    body:mat(0xc9b99c,0.78),front:mat(0xeee3ce,0.55),top:mat(0xd5c6ae,0.5),
    plinth:mat(0xb8a78d,0.82),trim:mat(0xdccdb4,0.6),
    baseDepth:600,counterDepth:600,baseHeight:724,plinthHeight:100,topThickness:26,
    upperDepth:290,upperHeight:676,upperCenterY:1688
  });

  // PROVANS ART.5 is a custom L-shaped model. This is only an 1800 mm front-run
  // sample for facade comparison; the second leg and final dimensions require a project.
  createLinear("kitchen_provans",[600,600,600],{
    body:mat(0xc8c0b3,0.8),front:mat(0xf2eee4,0.58),top:mat(0xb99c78,0.52),
    plinth:mat(0xb5aa98,0.86),trim:mat(0xe0d8c9,0.65),
    baseDepth:600,counterDepth:600,baseHeight:720,plinthHeight:100,topThickness:26,
    upperDepth:320,upperHeight:680,upperCenterY:1750
  });

  // Actual appliance: LG GA-B379SEQL. The plain front represents its hidden-handle design.
  // Keep the full manufacturer envelope inside the measured kitchen corner.
  const fridge=new THREE.Group();
  fridge.name="LG GA-B379SEQL · Ш595 × Г643 × В1737 мм";
  // Open-front carcass: unlike a single solid box, it leaves a visible cavity when both doors swing.
  const cavity=mat(0x26343a,0.82);
  box(fridge,fridgeDepthMm,fridgeHeightMm,16,0,fridgeHeightMm/2,-fridgeWidthMm/2+8,fridgeBody);
  box(fridge,fridgeDepthMm,fridgeHeightMm,16,0,fridgeHeightMm/2,fridgeWidthMm/2-8,fridgeBody);
  box(fridge,fridgeDepthMm,18,fridgeWidthMm,0,9,0,fridgeBody);
  box(fridge,fridgeDepthMm,18,fridgeWidthMm,0,fridgeHeightMm-9,0,fridgeBody);
  box(fridge,18,fridgeHeightMm-36,fridgeWidthMm-32,-fridgeDepthMm/2+9,fridgeHeightMm/2,0,fridgeBody);
  box(fridge,10,fridgeHeightMm-56,fridgeWidthMm-48,-fridgeDepthMm/2+24,fridgeHeightMm/2,0,cavity);
  // Shelves remain schematic; pull-out drawers keep their original vertical positions while sliding toward the room.
  for(const y of [790,1110,1405]){
    box(fridge,fridgeDepthMm-70,10,fridgeWidthMm-58,0,y,0,steel);
  }
  const fridgeDrawerPlastic=new THREE.MeshStandardMaterial({
    color:0xb9cdd0,roughness:0.28,metalness:0,transparent:true,opacity:0.46,depthWrite:false
  });
  const fridgeDrawerBase=new THREE.MeshStandardMaterial({
    color:0x82999d,roughness:0.42,metalness:0,transparent:true,opacity:0.58,depthWrite:false
  });
  function addFridgeDrawer(name,bottomY,{width=510,depth=520,height=132,travel=270}={}){
    const drawer=new THREE.Group();
    drawer.name=name;
    const wall=12;
    box(drawer,depth,10,width,0,5,0,fridgeDrawerBase);
    box(drawer,depth,height,wall,0,height/2,-width/2+wall/2,fridgeDrawerPlastic);
    box(drawer,depth,height,wall,0,height/2,width/2-wall/2,fridgeDrawerPlastic);
    box(drawer,wall,height,width,depth/2-wall/2,height/2,fridgeDrawerPlastic);
    box(drawer,wall,height,width,-depth/2+wall/2,height/2,0,fridgeDrawerPlastic);
    // Small front grip; the basket itself remains translucent so its depth is visible.
    box(drawer,10,16,118,depth/2+2,height-18,0,steel);
    const closedX=fridgeDepthMm/2-26-depth/2;
    drawer.position.set(closedX,bottomY,0);
    fridge.add(drawer);
    fridgeDrawerControllers.push({name,group:drawer,closedX,openX:closedX+travel});
  }
  // Two freezer baskets and one vegetable drawer; dimensions are illustrative, not a verified LG spare-part layout.
  addFridgeDrawer("LG · нижний ящик морозильной камеры",58,{width:500,depth:500,height:126,travel:260});
  addFridgeDrawer("LG · верхний ящик морозильной камеры",315,{width:500,depth:500,height:126,travel:260});
  addFridgeDrawer("LG · ящик для овощей",645,{width:510,depth:520,height:130,travel:270});
  const fridgeFrontX=fridgeDepthMm/2+11;
  const freezerDoorHeight=610,doorGap=18;
  const upperDoorHeight=fridgeHeightMm-freezerDoorHeight-doorGap;
  // The fridge group is rotated 180° below: local -Z maps to the bathroom/external-corner side in world space.
  // Keep the hinges on that side and swing outward into the room (local +110° before the parent rotation).
  addSwingDoor(fridge,{
    name:"LG · верхняя дверца",pivotX:fridgeFrontX,pivotY:freezerDoorHeight+doorGap,
    hingeZ:-fridgeWidthMm/2,width:fridgeWidthMm,height:upperDoorHeight,
    leafDirection:1,openAngleDeg:110,hingeSideLabel:"со стороны ванной / внешнего угла",
    panelOffsetX:-9,material:fridgeFront,isFridge:true
  });
  addSwingDoor(fridge,{
    name:"LG · дверца морозилки",pivotX:fridgeFrontX,pivotY:0,
    hingeZ:-fridgeWidthMm/2,width:fridgeWidthMm,height:freezerDoorHeight,
    leafDirection:1,openAngleDeg:110,hingeSideLabel:"со стороны ванной / внешнего угла",
    panelOffsetX:-9,material:fridgeFront,isFridge:true
  });
  fridge.position.set(
    wallX-fridgeRearClearanceMm-fridgeDepthMm/2,
    0,
    bathroomSideZ-fridgeHingeSideClearanceMm-fridgeWidthMm/2
  );
  fridge.rotation.y=Math.PI;
  layers.kitchen_fridge=fridge;
  root.add(fridge);
  fridge.visible=true;
  const fridgeProjection=fridgeWidthMm*Math.sin(THREE.MathUtils.degToRad(110));
  const fridgeSideSweep=fridgeWidthMm*Math.max(0,-Math.cos(THREE.MathUtils.degToRad(110)));
  const fridgeDoorStats={
    count:2,widthMm:fridgeWidthMm,angleDeg:110,
    roomProjectionMm:Math.round(fridgeProjection),
    sideSweepMm:Math.round(fridgeSideSweep),
    details:doorControllers.filter(item=>item.isFridge).map(item=>({
      name:item.name,widthMm:item.widthMm,
      projectionMm:Math.round(item.widthMm*Math.sin(Math.abs(item.openAngleRad))),
      hingeSideLabel:item.hingeSideLabel,openAngleDeg:item.openAngleDeg
    })),
    angleNote:"110° is an illustrative preview angle; LG specifies more than 90° for shelf/drawer removal at a side wall, but does not publish an exact maximum angle."
  };

  // Exact plan anchor for gas; the stem only visualizes the anchor elevation.
  const gas=new THREE.Group();
  gas.name="Точка газа · OpenPlan3D";
  const lineGeom=new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(gasX,0,gasZ),new THREE.Vector3(gasX,1320,gasZ)
  ]);
  gas.add(new THREE.Line(lineGeom,new THREE.LineBasicMaterial({color:0xf18a4b,depthTest:false,transparent:true,opacity:0.95})));
  const marker=new THREE.Mesh(new THREE.SphereGeometry(62,20,14),new THREE.MeshStandardMaterial({color:0xff8b42,emissive:0x5a2108,emissiveIntensity:0.35}));
  marker.position.set(gasX,1320,gasZ);gas.add(marker);
  const labelCanvas=document.createElement("canvas");
  labelCanvas.width=640;labelCanvas.height=150;
  const ctx=labelCanvas.getContext("2d");
  if(ctx){
    ctx.fillStyle="rgba(23,28,24,.96)";ctx.strokeStyle="#f18a4b";ctx.lineWidth=5;
    ctx.beginPath();ctx.roundRect(4,4,632,142,20);ctx.fill();ctx.stroke();
    ctx.fillStyle="#fff3e8";ctx.font="700 38px Arial";ctx.fillText("ГАЗ · ТОЧКА ИЗ ПЛАНА",28,62);
    ctx.fillStyle="#efb58c";ctx.font="28px Arial";ctx.fillText("положение проверить на объекте",28,108);
    const texture=new THREE.CanvasTexture(labelCanvas);texture.colorSpace=THREE.SRGBColorSpace;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}));
    sprite.scale.set(900,210,1);sprite.position.set(gasX-180,1570,gasZ);gas.add(sprite);
  }
  layers.kitchen_gas=gas;
  root.add(gas);
  gas.visible=true;

  if(kitchenWindowFeature){
    const feature=kitchenWindowFeature;
    const angle=-Math.atan2(feature.tangent.z,feature.tangent.x);
    const orientedBox=(group,width,height,depth,center,y,material)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),material);
      mesh.position.set(center.x,y,center.z);
      mesh.rotation.y=angle;
      mesh.castShadow=true;mesh.receiveShadow=true;
      group.add(mesh);
      return mesh;
    };
    const revealMaterial=mat(0xe4e2d9,0.92);
    const sillMaterial=mat(0xf0eee7,0.48);
    const nicheBackMaterial=mat(0xc9cbc5,0.9);
    const nicheReturnMaterial=mat(0xd7d8d1,0.9);

    const sillGroup=new THREE.Group();
    sillGroup.name="Кухня · подоконник и оконный откос";
    const revealCenterAt=s=>{
      const point=feature.pointAt(s);
      return {
        x:point.x+feature.interiorNormal.x*(feature.wallThicknessMm/2-feature.setbackMm/2),
        z:point.z+feature.interiorNormal.z*(feature.wallThicknessMm/2-feature.setbackMm/2)
      };
    };
    const jambWidth=28;
    orientedBox(sillGroup,jambWidth,feature.windowHeightMm,feature.setbackMm,
      revealCenterAt(feature.windowStartS+jambWidth/2),
      feature.sillHeightMm+feature.windowHeightMm/2,revealMaterial);
    orientedBox(sillGroup,jambWidth,feature.windowHeightMm,feature.setbackMm,
      revealCenterAt(feature.windowEndS-jambWidth/2),
      feature.sillHeightMm+feature.windowHeightMm/2,revealMaterial);
    orientedBox(sillGroup,feature.windowWidthMm,28,feature.setbackMm,
      feature.revealCenter,
      feature.sillHeightMm+feature.windowHeightMm-14,revealMaterial);
    const sillWidth=feature.sillEndS-feature.sillStartS;
    const sillThicknessMm=Number(modelData.features?.kitchenWindowSillRadiatorNiche?.sill?.visualBoardThicknessMm)||18;
    // Horizontal board reaches the wall plane plus the verified 60 mm projection.
    orientedBox(sillGroup,sillWidth,sillThicknessMm,feature.sillDepthMm,
      feature.sillCenter,feature.sillHeightMm-sillThicknessMm/2,sillMaterial);
    // Separate vertical fascia: 40 mm downward from the top edge at the room-side front.
    const frontEdge={
      x:feature.sillCenter.x+feature.interiorNormal.x*feature.sillDepthMm/2,
      z:feature.sillCenter.z+feature.interiorNormal.z*feature.sillDepthMm/2
    };
    const fasciaCenter={
      x:frontEdge.x-feature.interiorNormal.x*sillThicknessMm/2,
      z:frontEdge.z-feature.interiorNormal.z*sillThicknessMm/2
    };
    orientedBox(sillGroup,sillWidth,feature.sillDropMm,sillThicknessMm,
      fasciaCenter,feature.sillHeightMm-feature.sillDropMm/2,sillMaterial);
    layers.kitchen_window_sill=sillGroup;
    root.add(sillGroup);
    sillGroup.visible=true;

    const nicheGroup=new THREE.Group();
    nicheGroup.name="Кухня · ниша радиатора 150 мм";
    const nicheTop=feature.nicheTopY;
    const nicheDepth=feature.nicheDepthMm;
    const nicheWidth=feature.nicheWidthMm;
    const nicheCenterS=(feature.nicheStartS+feature.nicheEndS)/2;
    const nicheCenterLine=feature.pointAt(nicheCenterS);
    const faceAt=s=>{
      const point=feature.pointAt(s);
      return {
        x:point.x+feature.interiorNormal.x*feature.wallThicknessMm/2,
        z:point.z+feature.interiorNormal.z*feature.wallThicknessMm/2
      };
    };
    const cavityCenter=feature.nicheCavityCenter;
    // The rear panel's room-facing face is exactly 150 mm behind the room-side wall face.
    const backCenter={
      x:feature.nicheRoomFace.x-feature.interiorNormal.x*(nicheDepth+10),
      z:feature.nicheRoomFace.z-feature.interiorNormal.z*(nicheDepth+10)
    };
    orientedBox(nicheGroup,nicheWidth,nicheTop,20,backCenter,nicheTop/2,nicheBackMaterial);
    const leftFace=faceAt(feature.nicheStartS);
    const rightFace=faceAt(feature.nicheEndS);
    const sideThickness=20;
    orientedBox(nicheGroup,sideThickness,nicheTop,nicheDepth,{
      x:leftFace.x+feature.tangent.x*sideThickness/2-feature.interiorNormal.x*nicheDepth/2,
      z:leftFace.z+feature.tangent.z*sideThickness/2-feature.interiorNormal.z*nicheDepth/2
    },nicheTop/2,nicheReturnMaterial);
    orientedBox(nicheGroup,sideThickness,nicheTop,nicheDepth,{
      x:rightFace.x-feature.tangent.x*sideThickness/2-feature.interiorNormal.x*nicheDepth/2,
      z:rightFace.z-feature.tangent.z*sideThickness/2-feature.interiorNormal.z*nicheDepth/2
    },nicheTop/2,nicheReturnMaterial);
    orientedBox(nicheGroup,nicheWidth,nicheTop>20?20:nicheTop,nicheDepth,cavityCenter,
      Math.max(10,nicheTop-10),nicheReturnMaterial);
    layers.kitchen_radiator_niche=nicheGroup;
    root.add(nicheGroup);
    nicheGroup.visible=true;
  }else{
    layers.kitchen_window_sill=new THREE.Group();
    layers.kitchen_radiator_niche=new THREE.Group();
    root.add(layers.kitchen_window_sill,layers.kitchen_radiator_niche);
    layers.kitchen_window_sill.visible=false;
    layers.kitchen_radiator_niche.visible=false;
  }

  // Bedroom window sill duplicates the verified kitchen sill assembly and dimensions.
  if(bedroomWindowFeature){
    const feature=bedroomWindowFeature;
    const angle=-Math.atan2(feature.tangent.z,feature.tangent.x);
    const orientedBox=(group,width,height,depth,center,y,material)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),material);
      mesh.position.set(center.x,y,center.z);
      mesh.rotation.y=angle;
      mesh.castShadow=true;
      mesh.receiveShadow=true;
      group.add(mesh);
      return mesh;
    };
    const revealMaterial=mat(0xe4e2d9,0.92);
    const sillMaterial=mat(0xf0eee7,0.48);
    const sillGroup=new THREE.Group();
    sillGroup.name="Спальня · подоконник и оконный откос";
    const revealCenterAt=s=>{
      const point=feature.pointAt(s);
      return {
        x:point.x+feature.interiorNormal.x*(feature.wallThicknessMm/2-feature.setbackMm/2),
        z:point.z+feature.interiorNormal.z*(feature.wallThicknessMm/2-feature.setbackMm/2)
      };
    };
    const jambWidth=28;
    orientedBox(sillGroup,jambWidth,feature.windowHeightMm,feature.setbackMm,
      revealCenterAt(feature.windowStartS+jambWidth/2),
      feature.sillHeightMm+feature.windowHeightMm/2,revealMaterial);
    orientedBox(sillGroup,jambWidth,feature.windowHeightMm,feature.setbackMm,
      revealCenterAt(feature.windowEndS-jambWidth/2),
      feature.sillHeightMm+feature.windowHeightMm/2,revealMaterial);
    orientedBox(sillGroup,feature.windowWidthMm,28,feature.setbackMm,
      feature.revealCenter,
      feature.sillHeightMm+feature.windowHeightMm-14,revealMaterial);
    const sillWidth=feature.sillEndS-feature.sillStartS;
    const sillThicknessMm=Number(modelData.features?.bedroomWindowSillRadiatorNiche?.sill?.visualBoardThicknessMm)||18;
    orientedBox(sillGroup,sillWidth,sillThicknessMm,feature.sillDepthMm,
      feature.sillCenter,feature.sillHeightMm-sillThicknessMm/2,sillMaterial);
    const frontEdge={
      x:feature.sillCenter.x+feature.interiorNormal.x*feature.sillDepthMm/2,
      z:feature.sillCenter.z+feature.interiorNormal.z*feature.sillDepthMm/2
    };
    const fasciaCenter={
      x:frontEdge.x-feature.interiorNormal.x*sillThicknessMm/2,
      z:frontEdge.z-feature.interiorNormal.z*sillThicknessMm/2
    };
    orientedBox(sillGroup,sillWidth,feature.sillDropMm,sillThicknessMm,
      fasciaCenter,feature.sillHeightMm-feature.sillDropMm/2,sillMaterial);
    layers.bedroom_window_sill=sillGroup;
    root.add(sillGroup);
    sillGroup.visible=true;
  }else{
    layers.bedroom_window_sill=new THREE.Group();
    root.add(layers.bedroom_window_sill);
    layers.bedroom_window_sill.visible=false;
  }

  function setDoorsOpen(open){
    doorsOpen=Boolean(open);
    for(const item of doorControllers){
      item.targetRotation=doorsOpen?item.openAngleRad:0;
      item.arc.visible=doorsOpen;
    }
  }
  function updateDoors(deltaSeconds){
    const alpha=1-Math.exp(-9*Math.max(0,Math.min(0.1,deltaSeconds)));
    let settled=true;
    for(const item of doorControllers){
      const difference=item.targetRotation-item.pivot.rotation.y;
      if(Math.abs(difference)>0.001){
        item.pivot.rotation.y+=difference*alpha;
        settled=false;
      }else{
        item.pivot.rotation.y=item.targetRotation;
      }
    }
    for(const item of fridgeDrawerControllers){
      const targetX=doorsOpen?item.openX:item.closedX;
      const difference=targetX-item.group.position.x;
      if(Math.abs(difference)>0.5){
        item.group.position.x+=difference*alpha;
        settled=false;
      }else{
        item.group.position.x=targetX;
      }
    }
    return settled;
  }
  return {
    root,layers,doorControllers,fridgeDrawerControllers,setDoorsOpen,updateDoors,doorStatsByOption,fridgeDoorStats,
    layout:{
      wallX,bathroomSideZ,gasSideZ,gasX,gasZ,wallLength,
      fridgeAlongWall,fridgeHingeSideClearanceMm,fridgeOppositeSideClearanceMm,fridgeRearClearanceMm,
      availableKitchenRun,fitByOption
    }
  };
}
