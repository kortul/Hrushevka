// Kitchen options positioned against the measured kitchen wall.
// All dimensions are millimetres. Product dimensions are used where published;
// unconfirmed module splits remain schematic.
export function createKitchenOptionLayers(THREE,modelData={}){
  const root=new THREE.Group();
  root.name="Kitchen option layers";
  const layers={};
  const mat=(color,roughness=0.72,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const steel=mat(0xaeb8b3,0.28,0.72);
  const fridgeBody=mat(0xdfe5e1,0.42);
  const fridgeFront=mat(0xf1f3ef,0.32);
  const basinDark=mat(0x26343a,0.24,0.35);

  const wallById=new Map((modelData.walls||[]).map(w=>[w.id,w]));
  const kitchenRoom=(modelData.rooms||[]).find(r=>r.name==="Кухня");
  const kitchenWalls=(kitchenRoom?.walls||[]).map(id=>wallById.get(id)).filter(Boolean);
  // The sink/cabinet wall is the eastern vertical boundary of the kitchen room.
  const longWall=kitchenWalls
    .filter(w=>Math.abs(w.start.x-w.end.x)<2)
    .sort((a,b)=>Math.max(b.start.x,b.end.x)-Math.max(a.start.x,a.end.x))[0];
  const wallX=longWall?((longWall.start.x+longWall.end.x)/2)*10:2000;
  const wallZs=longWall?[longWall.start.y,longWall.end.y].map(v=>v*10):[-2491.6,138.4];
  const bathroomSideZ=Math.max(...wallZs);
  const gasSideZ=Math.min(...wallZs);
  // LG GA-B379SEQL manufacturer dimensions: W 595 × D 643 × H 1737 mm.
  // Model X = depth, Z = width along the kitchen wall. Leveling feet are adjustable;
  // the available manual does not publish a numeric adjustment range.
  const fridgeWidthMm=595, fridgeDepthMm=643, fridgeHeightMm=1737;
  const fridgeAlongWall=fridgeWidthMm;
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
  function addBaseModule(group,zCenter,width,style){
    const bodyDepth=style.baseDepth;
    const counterDepth=style.counterDepth;
    const bodyHeight=style.baseHeight;
    const plinthHeight=style.plinthHeight;
    const topThickness=style.topThickness;
    const bodyCenterX=wallX-bodyDepth/2;
    const bodyFrontX=wallX-bodyDepth-9;
    const counterCenterX=wallX-counterDepth/2;
    box(group,bodyDepth-18,bodyHeight,width-16,bodyCenterX,plinthHeight+bodyHeight/2,zCenter,style.body);
    box(group,bodyDepth-24,plinthHeight,width-26,bodyCenterX,plinthHeight/2,zCenter,style.plinth);
    box(group,18,bodyHeight-20,width-34,bodyFrontX,plinthHeight+bodyHeight/2,zCenter,style.front);
    addHandle(group,bodyFrontX-10,plinthHeight+bodyHeight*0.68,zCenter,width>620?120:88);
  }
  function addUpperModule(group,zCenter,width,style){
    const depth=style.upperDepth,height=style.upperHeight;
    const centerX=wallX-depth/2,frontX=wallX-depth-9;
    const centerY=style.upperCenterY;
    box(group,depth-14,height-14,width-16,centerX,centerY,zCenter,style.body);
    box(group,18,height-40,width-34,frontX,centerY,zCenter,style.front);
    addHandle(group,frontX-10,centerY-height*0.28,zCenter,width>620?120:88);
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
    for(const width of widths){
      addBaseModule(group,cursor+width/2,width,style);
      cursor+=width;
    }
    cursor=startZ;
    for(const width of style.upperWidths||widths){
      addUpperModule(group,cursor+width/2,width,style);
      cursor+=width;
    }
    const counterTopY=style.plinthHeight+style.baseHeight+style.topThickness;
    // One continuous slab keeps the sink area free of cabinet-to-cabinet seams.
    box(group,style.counterDepth,style.topThickness,totalWidth,wallX-style.counterDepth/2,
      counterTopY-style.topThickness/2,startZ+totalWidth/2,style.top);
    addSinkOnCounter(group,counterTopY,style.counterDepth,style.baseDepth,startZ,endZ);
    const fit=addFitMarker(group,startZ);
    fitByOption[id]={...fit,totalWidth,availableKitchenRun};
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
  box(fridge,fridgeDepthMm,fridgeHeightMm,fridgeWidthMm,0,fridgeHeightMm/2,0,fridgeBody);
  box(fridge,18,1667,fridgeWidthMm-38,fridgeDepthMm/2-9,fridgeHeightMm/2,0,fridgeFront);
  fridge.position.set(wallX-fridgeDepthMm/2,0,bathroomSideZ-fridgeWidthMm/2);
  fridge.rotation.y=Math.PI;
  layers.kitchen_fridge=fridge;
  root.add(fridge);
  fridge.visible=true;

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

  return {root,layers,layout:{wallX,bathroomSideZ,gasSideZ,gasX,gasZ,wallLength,fridgeAlongWall,availableKitchenRun,fitByOption}};
}
