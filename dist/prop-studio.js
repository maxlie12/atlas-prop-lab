/* Studio-only visual layer; the engineering twin is never modified. */
window.AtlasPropStudio = function (THREE, world, root) {
  const scene=world.scene, renderer=world.renderer;
  const group=new THREE.Group(); group.visible=false; scene.add(group);
  let zone="all", model=null, role=null, active=false, rotate=true, fx=true, env=null, grain=null, glowMap=null, priorCamera=null;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  rotate=!reduced; fx=!reduced;
  const gold=0xb98950, graphite=0x28313b;
  const accents={guardian:0xffb34e,warrior:0x58d6ef,archer:0x45e2dd,assassin:0x9c80ed,mage:0x53b9ff,boss:0xf0857d,armour:0xffb34e,void:0xb96bff};
  const lamps=new THREE.Group(); lamps.visible=false; scene.add(lamps);
  function lamp(c,intensity,x,y,z){const l=new THREE.DirectionalLight(c,intensity);l.position.set(x,y,z);lamps.add(l);}
  lamp(0xffdfb4,2.3,-4,5,5);lamp(0xb9e1ff,2,4,2,-4);lamp(0xffffff,.7,0,5,1);
  function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
  function setupTextures(){
    if(!grain){
      const c=canvas(128,128),ctx=c.getContext("2d");const d=ctx.createImageData(128,128);
      let seed=31;for(let i=0;i<d.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const v=112+(seed%33);d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255;}ctx.putImageData(d,0,0);
      grain=new THREE.CanvasTexture(c);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(5,5);
      const g=canvas(128,128),x=g.getContext("2d"),r=x.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,"rgba(255,255,255,.55)");r.addColorStop(.22,"rgba(255,255,255,.22)");r.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=r;x.fillRect(0,0,128,128);glowMap=new THREE.CanvasTexture(g);
    }
    if(!env){
      const c=canvas(512,256),x=c.getContext("2d"),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,"#7c8c99");g.addColorStop(.5,"#252e37");g.addColorStop(1,"#15181b");x.fillStyle=g;x.fillRect(0,0,512,256);x.fillStyle="#fff2db";x.fillRect(44,38,72,88);x.fillStyle="#cde8ff";x.fillRect(330,44,54,116);x.fillStyle="#8b9cae";x.fillRect(180,24,52,35);
      const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;const pmrem=new THREE.PMREMGenerator(renderer);env=pmrem.fromEquirectangular(t);t.dispose();pmrem.dispose();
    }
  }
  const ownedGeometries=new Set(), ownedMaterials=new Set(), glows=[];
  function clear(){group.clear();for(const g of ownedGeometries)g.dispose();for(const m of ownedMaterials)m.dispose();ownedGeometries.clear();ownedMaterials.clear();glows.length=0;model=null;}
  function material(color,metalness=.35,roughness=.43){const m=new THREE.MeshPhysicalMaterial({color,metalness,roughness,clearcoat:.16});ownedMaterials.add(m);return m;}
  function decorative(geometry,mat,x,y,z){ownedGeometries.add(geometry);const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;model.add(m);return m;}
  function halo(position,color,size,zoneId){
    const mat=new THREE.SpriteMaterial({map:glowMap,color,transparent:true,opacity:.32,depthWrite:false,blending:THREE.AdditiveBlending});ownedMaterials.add(mat);
    const sprite=new THREE.Sprite(mat);sprite.position.copy(position);sprite.scale.set(size,size,1);model.add(sprite);sprite.userData.feedbackZone=zoneId;glows.push(sprite);
  }
  function build(source,nextRole){
    clear();role=nextRole;if(!source)return;setupTextures();
    model=new THREE.Group();group.add(model);model.scale.copy(source.scale);
    const tint=accents[role]||0xffb34e;
    if(role==="void"){
      // Entirely virtual fantasy ornament; no physical component, scale or assembly contract.
      const dark=material(0x302938,.25,.56),trim=material(0x946e55,.54,.35),energy=material(tint,.08,.26);
      energy.emissive.setHex(tint);energy.emissiveIntensity=2.4;
      dark.bumpMap=grain;dark.bumpScale=.03;
      decorative(new THREE.CapsuleGeometry(.11,3.6,6,24),dark,0,-.65,0);
      for(let i=0;i<5;i++){const ring=decorative(new THREE.TorusGeometry(.12,.023,8,28),trim,0,-1.8+i*.16,0);ring.rotation.x=Math.PI/2;}
      decorative(new THREE.SphereGeometry(.18,24,16),trim,0,-2.48,0);
      // Floating, rounded crescent and orb: impossible magic effect, not a physical blade.
      for(const side of [-1,1]){
        const arc=decorative(new THREE.TorusGeometry(.70,.095,12,64,Math.PI*1.28),dark,side*.25,1.75,0);
        arc.rotation.z=side===1?-.75:2.4;
        const inset=decorative(new THREE.TorusGeometry(.70,.022,8,64,Math.PI*1.28),energy,side*.25,1.75,.086);
        inset.rotation.z=arc.rotation.z;
      }
      decorative(new THREE.IcosahedronGeometry(.30,2),energy,0,1.75,0);
      const orbit=decorative(new THREE.TorusGeometry(.43,.018,8,48),energy,0,1.75,0);
      orbit.rotation.set(.65,.35,0);orbit.userData.studioOrbit=true;
      halo(new THREE.Vector3(0,1.75,0),tint,1.6);
    }
    if(role!=="void")for(const original of source.children){
      if(!original.isMesh)continue;
      const d=original.userData,key=d.partKey;
      if(role==="armour"&&!String(d.td||"").startsWith("armour-"))continue;
      // Hide internal electronics, but retain LEDs and external decorative feedback.
      if(d.electronic&&key!=="light"&&!d.feedbackZone)continue;
      const m=original.material.clone();ownedMaterials.add(m);
      const mesh=new THREE.Mesh(original.geometry,m);mesh.position.copy(d.basePosition||original.position);mesh.quaternion.copy(original.quaternion);mesh.scale.copy(original.scale);
      mesh.castShadow=true;mesh.receiveShadow=true;model.add(mesh);
      m.opacity=d.baseOpacity??1;m.transparent=Boolean(d.baseTransparent);m.depthWrite=d.baseDepthWrite??true;
      m.emissive?.setHex(d.baseEmissive||0);m.emissiveIntensity=d.baseEmissiveIntensity||0;
      if(key==="light"||d.feedbackZone||d.td==="armour-led"){
        if(d.electronic||d.feedbackZone){m.color.setHex(tint);m.emissive?.setHex(tint);m.emissiveIntensity=2.5;m.roughness=.26;mesh.geometry.computeBoundingBox();const p=mesh.geometry.boundingBox.getCenter(new THREE.Vector3());mesh.updateMatrix();p.applyMatrix4(mesh.matrix);mesh.userData.feedbackZone=d.feedbackZone;halo(p,tint,role==="mage"?.95:.48,d.feedbackZone);}
        else {m.roughness=.38;if(d.td==="armour-led"){m.color.setHex(0xffe1b4);m.opacity=.28;}}
      }else{
        const trim=m.metalness>=.3||original.geometry.type==="TorusGeometry";
        const roleBody={guardian:graphite,archer:0x263d43,warrior:0x343e4b,assassin:0x302a40,mage:0x263b3d,boss:0x382e36};
        m.color.setHex(trim?gold:roleBody[role]||graphite);m.metalness=trim?.58:.13;m.roughness=trim?.32:.72;m.clearcoat=trim?.22:.07;m.bumpMap=grain;m.bumpScale=trim?.018:.035;
      }
      m.needsUpdate=true;
    }
    if(role==="armour"){
      // Centre the isolated visual copy; no engineering coordinates are changed.
      const bounds=new THREE.Box3().setFromObject(model);
      const centre=model.worldToLocal(bounds.getCenter(new THREE.Vector3()));
      for(const child of model.children)child.position.sub(centre);
    }
    // A decorative, non-dimensional shield face treatment: separate from the six engineering groups.
    if(role==="guardian"){
      const trim=material(gold,.65,.3),dark=material(0x151b23,.12,.66);
      decorative(new THREE.TorusGeometry(1.34,.035,12,72),trim,0,0,.37);
      decorative(new THREE.TorusGeometry(.66,.045,12,64),trim,0,0,.43);
      const disk=decorative(new THREE.CylinderGeometry(.47,.47,.045,48),dark,0,0,.45);disk.rotation.x=Math.PI/2;
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4;const band=decorative(new THREE.BoxGeometry(.12,.53,.035),trim,Math.cos(angle)*1.55,Math.sin(angle)*1.55,.34);band.rotation.z=angle-Math.PI/2;
      }
      // Rounded emblem strokes, visual only.
      for(const a of [-1,1]){const bar=decorative(new THREE.BoxGeometry(.075,.48,.025),trim,a*.12,.015,.49);bar.rotation.z=a*.52;}
    }
    if(role==="mage"){
      const ring=decorative(new THREE.TorusGeometry(.48,.012,8,48),material(0x5baddf,.4,.3),0,(550-70)/175,0);ring.rotation.set(.75,.3,.6);ring.userData.studioOrbit=true;
    }
    model.rotation.y=-.32;
  }
  function setActive(value,source,roleName){
    active=value;group.visible=value;lamps.visible=value;
    if(value){
      if(!priorCamera)priorCamera={position:world.camera.position.clone(),target:world.controls.target.clone(),min:world.controls.minDistance,max:world.controls.maxDistance};
      build(source,roleName);scene.environment=env.texture;scene.environmentIntensity=.8;root.classList.add("is-studio");
      const box=new THREE.Box3().setFromObject(model),sphere=box.getBoundingSphere(new THREE.Sphere());
      const vertical=THREE.MathUtils.degToRad(world.camera.fov/2),horizontal=Math.atan(Math.tan(vertical)*Math.max(.2,world.camera.aspect));
      const distance=sphere.radius/Math.sin(Math.min(vertical,horizontal))*1.12;
      world.controls.minDistance=Math.max(1,sphere.radius*.55);world.controls.maxDistance=Math.max(16,distance*2);
      world.controls.target.copy(sphere.center);world.camera.position.copy(sphere.center).add(new THREE.Vector3(.12,.08,1).normalize().multiplyScalar(distance));world.controls.update();
    }else{
      scene.environment=null;root.classList.remove("is-studio");clear();
      if(priorCamera){world.controls.minDistance=priorCamera.min;world.controls.maxDistance=priorCamera.max;world.camera.position.copy(priorCamera.position);world.controls.target.copy(priorCamera.target);world.controls.update();priorCamera=null;}
    }
  }
  function tick(now,delta,source){
    if(!active||!model)return;model.scale.copy(source.scale);
    if(rotate)model.rotation.y+=delta*.23;
    for(const sprite of glows){const selected=role!=="armour"||zone==="all"||sprite.userData.feedbackZone===zone;sprite.visible=fx&&selected;sprite.material.opacity=.22+.10*Math.sin(now/700);}
    if(role==="armour")for(const mesh of model.children){if(!mesh.isMesh||!mesh.userData.feedbackZone)continue;const selected=zone==="all"||mesh.userData.feedbackZone===zone;mesh.material.emissiveIntensity=selected?(fx?2.1+.5*Math.sin(now/700):2.1):.12;}
    for(const m of model.children)if(m.userData.studioOrbit&&fx)m.rotation.z+=delta*.35;
  }
  return {setActive,tick,setZone:v=>{zone=v;},setRotate:v=>{rotate=v;},setFx:v=>{fx=v;},get rotate(){return rotate;},get fx(){return fx;}};
};