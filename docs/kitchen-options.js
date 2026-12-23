// Preliminary 3D kitchen layouts for the Hrushevka apartment.
// All dimensions are in millimetres. The furniture is an arrangement study, not a fitting drawing.
export function createKitchenOptionLayers(THREE){
  const root=new THREE.Group();
  root.name="Kitchen option layers";
  const layers={};
  const mat=(color,roughness=0.72,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const wood=mat(0xb99b78,0.82);
  const countertop=mat(0xc9b99f,0.5);
  const darkCounter=mat(0x796c5d,0.55);
  const black=mat(0x292c29,0.46);
  const inside=mat(0x9d9a90,0.88);
  const steel=mat(0x9da7a2,0.35,0.62);
  const fridgeBody=mat(0xdfe5e1,0.42);
  const fridgeFront=mat(0xf1f3ef,0.32);
  const doorDark=mat(0x5c615d,0.45);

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
  function addSinkWallBase(group,zCenter,width,depth,style){
    const wallX=2000,centerX=wallX-depth/2,frontX=wallX-depth-9;
    box(group,depth-18,820,width-16,centerX,425,zCenter,style.body);
    box(group,depth-24,94,width-26,centerX,50,zCenter,style.plinth);
    box(group,depth+24,32,width+24,wallX-depth/2,866,zCenter,style.top);
    box(group,18,720,width-34,frontX,455,zCenter,style.front);
    addHandle(group,frontX-10,765,zCenter,width>620?120:88);
  }
  function addSinkWallUpper(group,zCenter,width,style){
    const depth=320,height=690,centerX=2000-depth/2,frontX=2000-depth-9,centerY=1740;
    box(group,depth-14,height-14,width-16,centerX,centerY,zCenter,style.body);
    box(group,18,height-40,width-34,frontX,centerY,zCenter,style.front);
    addHandle(group,frontX-10,centerY-260,zCenter,width>620?120:88);
    box(group,depth+4,22,width+18,centerX,centerY+height/2+8,zCenter,style.trim);
  }
  function addBottomWallBase(group,xCenter,width,zWall,style){
    const depth=600,centerZ=zWall+depth/2,frontZ=zWall+depth+9;
    box(group,width-16,820,depth-18,xCenter,425,centerZ,style.body);
    box(group,width-26,94,depth-24,xCenter,50,centerZ,style.plinth);
    box(group,width+24,32,depth+24,xCenter,866,centerZ,style.top);
    box(group,width-34,720,18,xCenter,455,frontZ,style.front);
    box(group,width>620?120:90,13,14,xCenter,765,frontZ+10,steel);
  }
  function addBottomWallUpper(group,xCenter,width,zWall,style){
    const depth=320,height=690,centerZ=zWall+depth/2+6,frontZ=zWall+depth+16,centerY=1740;
    box(group,width-16,height-14,depth-14,xCenter,centerY,centerZ,style.body);
    box(group,width-34,height-40,18,xCenter,centerY,frontZ,style.front);
    box(group,120,13,14,xCenter,centerY-260,frontZ+10,steel);
    box(group,width+18,22,depth+4,xCenter,centerY+height/2+8,centerZ,style.trim);
  }
  function addVerticalRun(group,startZ,widths,style){
    let cursor=startZ;
    for(const width of widths){
      const center=cursor+width/2;
      addSinkWallBase(group,center,width,style.depth,style);
      addSinkWallUpper(group,center,width,style);
      cursor+=width;
    }
  }
  function addHorizontalRun(group,startX,widths,zWall,style){
    let cursor=startX;
    for(const width of widths){
      const center=cursor+width/2;
      addBottomWallBase(group,center,width,zWall,style);
      addBottomWallUpper(group,center,width,zWall,style);
      cursor+=width;
    }
  }
  function createLinear(id,length,widths,style,startZ){
    const group=new THREE.Group();
    group.name=id;
    addVerticalRun(group,startZ,widths,style);
    layers[id]=group;
    root.add(group);
    group.visible=false;
  }
  function makeMarta(){
    const style={
      body:mat(0xe2e4df,0.72),front:mat(0xf7f8f5,0.38),
      top:mat(0xc9b99f,0.48),plinth:mat(0xb7b9b2,0.85),
      trim:mat(0xd5d8d3,0.55),depth:600
    };
    const group=new THREE.Group();
    group.name="Марта · угловая 200×200";
    // Sink-wall leg: a 600 mm shared corner plus 1,400 mm of straight modules.
    box(group,582,820,582,1700,425,-2190,style.body);
    box(group,610,32,610,1700,866,-2190,style.top);
    box(group,18,710,550,1392,455,-2190,style.front);
    box(group,18,710,550,1700,455,-1878,style.front);
    addVerticalRun(group,-1890,[450,450,500],style);
    // Return along the wall containing the gas-point marker.
    addHorizontalRun(group,0,[450,450,500],-2490,style);
    // Small corner top unit and the return wall cabinets.
    box(group,590,690,306,1700,1740,-2332,style.body);
    box(group,18,650,278,1388,1740,-2332,style.front);
    addHorizontalRunUpperOnly(group,0,[450,450,500],-2490,style);
    layers.kitchen_marta=group;
    root.add(group);
    group.visible=false;
  }
  function addHorizontalRunUpperOnly(group,startX,widths,zWall,style){
    let cursor=startX;
    for(const width of widths){
      addBottomWallUpper(group,cursor+width/2,width,zWall,style);
      cursor+=width;
    }
  }

  createLinear("kitchen_helmer",1600,[400,400,400,400],{
    body:mat(0xb6aa97,0.78),front:mat(0xd4c9b8,0.55),top:darkCounter,
    plinth:mat(0x918779,0.85),trim:mat(0xc4b8a7,0.6),depth:600
  },-1750);
  createLinear("kitchen_kelli",1200,[400,400,400],{
    body:mat(0xe5e7e3,0.72),front:mat(0xf7f8f5,0.38),top:countertop,
    plinth:mat(0xc8ccc6,0.8),trim:mat(0xe6e9e4,0.6),depth:480
  },-1550);
  createLinear("kitchen_lacha",1400,[400,500,500],{
    body:mat(0xc9b99c,0.78),front:mat(0xeee3ce,0.55),top:mat(0xd5c6ae,0.5),
    plinth:mat(0xb8a78d,0.82),trim:mat(0xdccdb4,0.6),depth:600
  },-1650);
  createLinear("kitchen_provans",1800,[600,600,600],{
    body:mat(0xc8c0b3,0.8),front:mat(0xf2eee4,0.58),top:mat(0xb99c78,0.52),
    plinth:mat(0xb5aa98,0.86),trim:mat(0xe0d8c9,0.65),depth:600
  },-1600);

  // Marta's shared corner block and return are added separately from the standard straight runs.
  makeMarta();

  // Shared refrigerator placeholder, placed in the corner opposite the gas point.
  const fridge=new THREE.Group();
  fridge.name="Холодильник · эскиз 600×650×1850";
  box(fridge,600,1850,650,-200,925,-2165,fridgeBody);
  box(fridge,18,1780,612,111,925,-2165,fridgeFront);
  box(fridge,15,110,22,132,1030,-1945,steel);
  box(fridge,15,110,22,132,1030,-2385,steel);
  box(fridge,20,2,580,100,70,-2165,doorDark);
  layers.kitchen_fridge=fridge;
  root.add(fridge);
  fridge.visible=true;

  // The point is taken from the OpenPlan3D export. The vertical line is a visibility aid,
  // not a measured gas-pipe route or a permitted connection/clearance.
  const gas=new THREE.Group();
  gas.name="Точка газа · позиция из модели";
  const gasX=1855,gasZ=-2357;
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

  return {root,layers};
}
