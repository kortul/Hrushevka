// Preliminary 3D kitchen layouts for the Hrushevka apartment.
// Dimensions are in millimetres. The geometry is for visual comparison, not a fitting drawing.
export function createKitchenOptionLayers(THREE){
  const root=new THREE.Group();
  root.name="Kitchen option layers";
  const layers={};
  const mat=(color,roughness=0.72,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const steel=mat(0x9da7a2,0.35,0.62);
  const fridgeBody=mat(0xdfe5e1,0.42);
  const fridgeFront=mat(0xf1f3ef,0.32);
  const darkCounter=mat(0x796c5d,0.55);
  const warmCounter=mat(0xc9b99f,0.5);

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
    const wallX=2000;
    const bodyDepth=style.baseDepth||style.depth||600;
    const counterDepth=style.counterDepth||style.depth||600;
    const bodyHeight=style.baseHeight||740;
    const plinthHeight=style.plinthHeight||100;
    const topThickness=style.topThickness||32;
    const bodyCenterX=wallX-bodyDepth/2,bodyFrontX=wallX-bodyDepth-9;
    const counterCenterX=wallX-counterDepth/2;
    box(group,bodyDepth-18,bodyHeight,width-16,bodyCenterX,plinthHeight+bodyHeight/2,zCenter,style.body);
    box(group,bodyDepth-24,plinthHeight,width-26,bodyCenterX,plinthHeight/2,zCenter,style.plinth);
    box(group,counterDepth+24,topThickness,width+24,counterCenterX,plinthHeight+bodyHeight+topThickness/2,zCenter,style.top);
    box(group,18,bodyHeight-20,width-34,bodyFrontX,plinthHeight+bodyHeight/2,zCenter,style.front);
    addHandle(group,bodyFrontX-10,plinthHeight+bodyHeight*0.68,zCenter,width>620?120:88);
  }
  function addUpperModule(group,zCenter,width,style){
    const depth=style.upperDepth||320,height=style.upperHeight||690;
    const centerX=2000-depth/2,frontX=2000-depth-9;
    const centerY=style.upperCenterY||1740;
    box(group,depth-14,height-14,width-16,centerX,centerY,zCenter,style.body);
    box(group,18,height-40,width-34,frontX,centerY,zCenter,style.front);
    addHandle(group,frontX-10,centerY-height*0.28,zCenter,width>620?120:88);
    box(group,depth+4,22,width+18,centerX,centerY+height/2+8,zCenter,style.trim);
  }
  function createLinear(id,widths,style,startZ,upperWidths=widths){
    const group=new THREE.Group();
    group.name=id;
    let cursor=startZ;
    for(const width of widths){
      const center=cursor+width/2;
      addBaseModule(group,center,width,style);
      cursor+=width;
    }
    const upperTotal=upperWidths.reduce((sum,width)=>sum+width,0);
    cursor=startZ;
    for(const width of upperWidths){
      const center=cursor+width/2;
      addUpperModule(group,center,width,style);
      cursor+=width;
    }
    if(Math.abs(upperTotal-widths.reduce((sum,width)=>sum+width,0))>1){
      console.warn("Kitchen upper/lower cabinet widths do not match:",id);
    }
    layers[id]=group;
    root.add(group);
    group.visible=false;
  }

  // Olmeko Marta: straight 2,000 mm run, positioned toward the upper end of the sink wall.
  // Product listing shows two floor cabinets and three wall cabinets; exact module widths are illustrative.
  // Its lower end stops north of the gas point shown in the exported plan.
  createLinear("kitchen_marta",[1000,1000],{
    body:mat(0xe2e4df,0.72),front:mat(0xf7f8f5,0.38),
    top:warmCounter,plinth:mat(0xb7b9b2,0.85),trim:mat(0xd5d8d3,0.55),
    depth:600,upperHeight:506,upperCenterY:1749
  },-1862,[600,800,600]);

  createLinear("kitchen_helmer",[400,400,400,400],{
    body:mat(0xb6aa97,0.78),front:mat(0xd4c9b8,0.55),top:darkCounter,
    plinth:mat(0x918779,0.85),trim:mat(0xc4b8a7,0.6),depth:600,
    upperHeight:720,upperCenterY:1780
  },-1750);
  createLinear("kitchen_kelli",[400,400,400],{
    body:mat(0xe5e7e3,0.72),front:mat(0xf7f8f5,0.38),top:warmCounter,
    plinth:mat(0xc8ccc6,0.8),trim:mat(0xe6e9e4,0.6),depth:480,
    upperHeight:720,upperCenterY:1780
  },-1550);
  createLinear("kitchen_lacha",[400,500,500],{
    body:mat(0xc9b99c,0.78),front:mat(0xeee3ce,0.55),top:mat(0xd5c6ae,0.5),
    plinth:mat(0xb8a78d,0.82),trim:mat(0xdccdb4,0.6),depth:600,
    upperHeight:676,upperCenterY:1688
  },-1650);
  createLinear("kitchen_provans",[600,600,600],{
    body:mat(0xc8c0b3,0.8),front:mat(0xf2eee4,0.58),top:mat(0xb99c78,0.52),
    plinth:mat(0xb5aa98,0.86),trim:mat(0xe0d8c9,0.65),depth:600,
    upperHeight:680,upperCenterY:1740
  },-1600);

  // Shared refrigerator placeholder, placed in the lower-left corner opposite the gas point.
  const fridge=new THREE.Group();
  fridge.name="Холодильник · эскиз 600×650×1850";
  box(fridge,600,1850,650,-200,925,-2165,fridgeBody);
  box(fridge,18,1780,612,111,925,-2165,fridgeFront);
  box(fridge,15,110,22,132,1030,-1945,steel);
  box(fridge,15,110,22,132,1030,-2385,steel);
  layers.kitchen_fridge=fridge;
  root.add(fridge);
  fridge.visible=true;

  // The anchor comes from the OpenPlan3D export. The vertical graphic is only a callout,
  // not a measured pipe route or an approved clearance.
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
