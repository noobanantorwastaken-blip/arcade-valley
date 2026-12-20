(() => {
"use strict";

const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const STORE_KEY = "av_visual_builder_v1";

let THREE=null, TransformControls=null, DataModel=null, Instance=null, SnapshotHistory=null;
let serializePlace=null, parsePlace=null, downloadPlace=null;
let PhysicsBridge=null, fileToBase64=null, parseGLB=null, transformGizmo=null;
let model=null, history=null, physics=null, renderer=null, scene=null, camera=null, raycaster=null;
let projectId="", readOnly=false, engineReady=false, lastProjectDetail=null;
let visualMode="scene", transformMode="move", selectedId=null, selectedUIId=null;
let uiItems=[], outline=null, dragState=null, orbitState=null, simulationSnapshot=null;
let cameraYaw=.72, cameraPitch=.48, cameraDistance=14, cameraTarget=null;
let playing=false, lastFrame=0, animationFrame=0;

function uid(){
  return globalThis.crypto?.randomUUID?.() || ("av-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10));
}
function esc(value){
  return String(value??"").replace(/[&<>"]/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[char]));
}
function status(message){
  const node=$("#visualBuildStatus");
  if(node)node.textContent=message;
}
function allObjects(){
  return model?model.root.descendants():[];
}
function currentObject(){
  return selectedId&&model?model.find(selectedId):null;
}
function currentUI(){
  return uiItems.find(item=>item.id===selectedUIId)||null;
}
function sceneSnapshot(){
  return JSON.stringify({workspace:model.toJSON(),uiItems});
}
function updateHistoryButtons(){
  const undoButton=$("#visualUndo"),redoButton=$("#visualRedo");
  if(undoButton)undoButton.disabled=readOnly||!history?.canUndo||playing;
  if(redoButton)redoButton.disabled=readOnly||!history?.canRedo||playing;
}
function pushHistory(){
  if(!history||!model||playing)return;
  history.push(sceneSnapshot());
  updateHistoryButtons();
}
function refreshSceneUI(){
  objects=model?model.root.descendants():[];
  rebuildScene();
  renderUI();
  renderExplorer();
  renderProperties();
}
function restoreSnapshot(snapshot){
  if(!snapshot||!DataModel)return;
  try{
    const data=JSON.parse(snapshot);
    model=DataModel.fromJSON(data.workspace);
    uiItems=Array.isArray(data.uiItems)?data.uiItems:[];
    selectedId=null;selectedUIId=null;
    refreshSceneUI();
    saveStored();
    updateHistoryButtons();
  }catch(error){
    status("Could not restore that edit: "+(error?.message||String(error)));
  }
}
function undo(){
  if(readOnly||playing)return;
  restoreSnapshot(history?.undo());
}
function redo(){
  if(readOnly||playing)return;
  restoreSnapshot(history?.redo());
}

function loadStored(){
  try{
    const all=JSON.parse(localStorage.getItem(STORE_KEY)||"{}");
    const data=all[projectId];
    if(!data)return false;
    if(data.workspace){
      model=DataModel.fromJSON(data.workspace);
    }else if(Array.isArray(data.objects)){
      model=new DataModel();
      const classMap={cube:"Part",sphere:"Sphere",cylinder:"Cylinder",ground:"Ground",light:"PointLight",model:"ImportedModel",group:"Model"};
      for(const old of data.objects){
        const className=classMap[old.type]||"Part";
        model.root.addChild(new Instance(className,{
          id:old.id,name:old.name,properties:old
        }));
      }
    }else{
      return false;
    }
    uiItems=Array.isArray(data.uiItems)?data.uiItems:[];
    return true;
  }catch(error){
    status("The saved scene could not be read. A fresh scene was opened.");
    return false;
  }
}
function saveStored(){
  if(!projectId||!model)return;
  try{
    const all=JSON.parse(localStorage.getItem(STORE_KEY)||"{}");
    all[projectId]={
      workspace:model.toJSON(),
      uiItems,
      updatedAt:Date.now()
    };
    localStorage.setItem(STORE_KEY,JSON.stringify(all));
    status("Place saved on this device.");
  }catch{
    status("Could not save this place. It may be too large for browser storage.");
  }
}
function defaultScene(){
  model=new DataModel();
  model.create("Part","Hero cube",{type:"cube",x:0,y:.7,z:0,sx:1.2,sy:1.2,sz:1.2,color:"#a78bfa"});
  model.create("Sphere","Left sphere",{type:"sphere",x:-1.8,y:.55,z:0,color:"#ffad72"});
  model.create("Sphere","Right sphere",{type:"sphere",x:1.8,y:.55,z:0,color:"#76d6e8"});
  model.create("Ground","Ground",{type:"ground",y:-.02,rx:-90,sx:.5,sz:.5,color:"#26334a"});
  uiItems=[];
}

function applyTransform(object,group){
  if(!object||!group)return;
  group.position.set(Number(object.x)||0,Number(object.y)||0,Number(object.z)||0);
  group.rotation.set(
    THREE.MathUtils.degToRad(Number(object.rx)||0),
    THREE.MathUtils.degToRad(Number(object.ry)||0),
    THREE.MathUtils.degToRad(Number(object.rz)||0)
  );
  group.scale.set(
    Math.max(.05,Number(object.sx)||1),
    Math.max(.05,Number(object.sy)||1),
    Math.max(.05,Number(object.sz)||1)
  );
}
function buildNode(object,parentGroup){
  const group=new THREE.Group();
  group.userData.avId=object.id;
  let mesh=null;
  const material=new THREE.MeshStandardMaterial({
    color:object.color||"#a78bfa",
    roughness:.55,
    metalness:.08
  });
  if(object.type==="cube"){
    mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);
  }else if(object.type==="sphere"){
    mesh=new THREE.Mesh(new THREE.SphereGeometry(.55,28,20),material);
  }else if(object.type==="cylinder"){
    mesh=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,1,24),material);
  }else if(object.type==="ground"){
    mesh=new THREE.Mesh(
      new THREE.PlaneGeometry(40,40),
      new THREE.MeshStandardMaterial({color:object.color||"#26334a",side:THREE.DoubleSide,roughness:.9})
    );
  }else if(object.type==="light"){
    const light=new THREE.PointLight(object.color||"#fff0bf",Number(object.intensity)||1.7,24);
    group.add(light);
    mesh=new THREE.Mesh(
      new THREE.SphereGeometry(.16,16,12),
      new THREE.MeshBasicMaterial({color:object.color||"#fff0bf"})
    );
  }else if(object.type==="model"){
    mesh=new THREE.Mesh(
      new THREE.BoxGeometry(1,1,1),
      new THREE.MeshStandardMaterial({color:"#8b91a7",wireframe:true})
    );
    if(object.assetBase64){
      parseGLB(object.assetBase64).then(imported=>{
        if(object._group!==group)return;
        if(mesh){
          group.remove(mesh);
          mesh.geometry.dispose();
          if(Array.isArray(mesh.material))mesh.material.forEach(m=>m.dispose());
          else mesh.material.dispose();
        }
        group.add(imported);
      }).catch(error=>status("Model load failed: "+(error?.message||String(error))));
    }
  }
  if(mesh){
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    mesh.userData.avId=object.id;
    group.add(mesh);
  }
  parentGroup.add(group);
  object._group=group;
  applyTransform(object,group);
  for(const child of object.children||[])buildNode(child,group);
  return group;
}
function rebuildScene(){
  if(!scene||!model)return;
  for(const child of model.root.children){
    if(child._group){
      scene.remove(child._group);
      child._group=null;
    }
  }
  model.root.children.forEach(child=>buildNode(child,scene));
  updateSelection();
  renderExplorer();
  renderProperties();
}
function addObject(type){
  if(readOnly||playing||!model)return;
  const names={cube:"Cube",sphere:"Sphere",cylinder:"Cylinder",ground:"Ground",light:"Point Light",group:"Model"};
  const classes={cube:"Part",sphere:"Sphere",cylinder:"Cylinder",ground:"Ground",light:"PointLight",group:"Model"};
  const properties={
    type,
    x:0,y:type==="ground"?-.03:type==="light"?2:.6,z:0,
    rx:type==="ground"?-90:0,ry:0,rz:0,
    sx:type==="ground"?.5:1,sy:1,sz:type==="ground"?.5:1,
    color:type==="ground"?"#34445d":type==="light"?"#fff0bf":"#a78bfa",
    anchored:true,collidable:true
  };
  const selected=currentObject();
  const parent=selected?.className==="Model"?selected:model.root;
  const node=model.create(classes[type]||"Part",names[type]||"Object",properties,parent);
  selectedId=node.id;
  selectedUIId=null;
  refreshSceneUI();
  saveStored();
  pushHistory();
  status(node.name+" added to Workspace.");
}
function updateSelection(){
  if(outline){
    scene.remove(outline);
    outline.geometry?.dispose();
    outline=null;
  }
  const object=currentObject();
  if(object?._group&&visualMode==="scene"){
    outline=new THREE.BoxHelper(object._group,0xb9a1ff);
    scene.add(outline);
    if(transformGizmo){
      transformGizmo.attach(object._group);
      transformGizmo.enabled=!readOnly&&!playing;
      transformGizmo.setMode(transformMode==="rotate"?"rotate":transformMode==="scale"?"scale":"translate");
    }
  }else if(transformGizmo){
    transformGizmo.detach();
  }
  $("#visualExplorer [data-object-id]").forEach(button=>{
    button.classList.toggle("selected",button.dataset.objectId===selectedId);
  });
  const remove=$("#visualDeleteObject");
  if(remove)remove.disabled=readOnly||playing||(visualMode==="ui"?!currentUI():!object);
}
function explorerIcon(type){
  return ({cube:"◈",sphere:"●",cylinder:"⬭",ground:"▱",light:"☼",model:"▣",group:"▰"})[type]||"◇";
}
function renderExplorer(){
  const list=$("#visualExplorer"),count=$("#visualObjectCount");
  if(!list||!count)return;
  list.replaceChildren();
  if(visualMode==="ui"){
    count.textContent=uiItems.length+" ELEMENT"+(uiItems.length===1?"":"S");
    if(!uiItems.length){
      list.innerHTML='<div class="visual-inspector-empty">No UI elements yet.</div>';
      return;
    }
    for(const item of uiItems){
      const button=document.createElement("button");
      button.type="button";
      button.className="visual-explorer-item"+(item.id===selectedUIId?" selected":"");
      button.dataset.uiExplorer=item.id;
      const icon=document.createElement("span");
      icon.textContent=item.type==="text"?"T":item.type==="button"?"▣":"▤";
      const name=document.createElement("span");
      name.textContent=item.name;
      const kind=document.createElement("small");
      kind.textContent=item.type;
      button.append(icon,name,kind);
      list.appendChild(button);
    }
    return;
  }
  const nodes=allObjects();
  count.textContent=nodes.length+" OBJECT"+(nodes.length===1?"":"S");
  if(!nodes.length){
    list.innerHTML='<div class="visual-inspector-empty">Your Workspace is empty.</div>';
    return;
  }
  const rootLabel=document.createElement("div");
  rootLabel.className="visual-explorer-root";
  rootLabel.textContent="▱ Workspace";
  list.appendChild(rootLabel);
  for(const object of nodes){
    let depth=0,parent=object.parent;
    while(parent&&parent!==model.root){depth++;parent=parent.parent;}
    const button=document.createElement("button");
    button.type="button";
    button.className="visual-explorer-item"+(object.id===selectedId?" selected":"");
    button.dataset.objectId=object.id;
    button.style.paddingLeft=(8+depth*13)+"px";
    const icon=document.createElement("span");
    icon.textContent=explorerIcon(object.type||object.className);
    const name=document.createElement("span");
    name.textContent=object.name;
    const kind=document.createElement("small");
    kind.textContent=object.className;
    button.append(icon,name,kind);
    list.appendChild(button);
  }
}
function propertyField(label,key,value,type="number",step="0.1"){
  return '<label class="visual-property-field"><span>'+label+'</span><input data-vprop="'+key+'" type="'+type+'" value="'+esc(value)+'"'+(type==="number"?' step="'+step+'"':'')+(readOnly?" disabled":"")+'></label>';
}
function propertyCheck(label,key,value){
  return '<label class="visual-property-check"><input data-vprop="'+key+'" type="checkbox" '+(value?"checked":"")+(readOnly?" disabled":"")+'><span>'+label+'</span></label>';
}
function renderProperties(){
  const wrap=$("#visualProperties"),object=currentObject();
  if(visualMode==="ui"){
    renderUIProperties();
    return;
  }
  if(!wrap)return;
  if(!object){
    wrap.innerHTML='<div class="visual-inspector-empty">Select an object to edit its properties.</div>';
    return;
  }
  wrap.innerHTML=
    '<label class="visual-property-field full"><span>NAME</span><input data-vprop="name" type="text" maxlength="32" value="'+esc(object.name)+'"'+(readOnly?" disabled":"")+'></label>'+
    '<div class="visual-property-group-title">POSITION</div><div class="visual-property-grid">'+
      propertyField("X","x",object.x)+propertyField("Y","y",object.y)+propertyField("Z","z",object.z)+'</div>'+
    '<div class="visual-property-group-title">ROTATION · DEGREES</div><div class="visual-property-grid">'+
      propertyField("X","rx",object.rx)+propertyField("Y","ry",object.ry)+propertyField("Z","rz",object.rz)+'</div>'+
    '<div class="visual-property-group-title">SCALE</div><div class="visual-property-grid">'+
      propertyField("X","sx",object.sx)+propertyField("Y","sy",object.sy)+propertyField("Z","sz",object.sz)+'</div>'+
    '<div class="visual-property-group-title">APPEARANCE</div>'+propertyField("COLOUR","color",object.color,"color")+
    (object.type==="light"?propertyField("INTENSITY","intensity",object.intensity||1.7):"")+
    (object.type==="model"?'<div class="visual-inspector-empty">Imported GLB model</div>':"")+
    '<div class="visual-property-group-title">PHYSICS</div>'+
    propertyCheck("Anchored","anchored",object.anchored!==false);
}
function selectObject(id){
  selectedId=id;
  selectedUIId=null;
  updateSelection();
  renderExplorer();
  renderProperties();
}
function deleteSelected(){
  if(readOnly||playing)return;
  if(visualMode==="ui"){
    if(!selectedUIId)return;
    uiItems=uiItems.filter(item=>item.id!==selectedUIId);
    selectedUIId=null;
    renderUI();renderExplorer();renderProperties();
    saveStored();pushHistory();
    return;
  }
  if(!selectedId)return;
  model.remove(selectedId);
  selectedId=null;
  refreshSceneUI();
  saveStored();pushHistory();
  status("Object deleted.");
}
function updateCamera(){
  const cp=Math.cos(cameraPitch);
  if(!cameraTarget)cameraTarget=new THREE.Vector3(0,.8,0);
  camera.position.set(
    cameraTarget.x+Math.sin(cameraYaw)*cp*cameraDistance,
    cameraTarget.y+Math.sin(cameraPitch)*cameraDistance,
    cameraTarget.z+Math.cos(cameraYaw)*cp*cameraDistance
  );
  camera.lookAt(cameraTarget);
}
function resizeRenderer(){
  const canvas=$("#studioBuilderCanvas"),wrap=$("#visualSceneStage");
  if(!renderer||!canvas||!wrap)return;
  const width=Math.max(1,wrap.clientWidth),height=Math.max(1,wrap.clientHeight);
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
}
function eventPoint(event){
  const rect=$("#studioBuilderCanvas").getBoundingClientRect();
  return {
    x:((event.clientX-rect.left)/rect.width)*2-1,
    y:-((event.clientY-rect.top)/rect.height)*2+1
  };
}
function pickObject(event){
  const point=eventPoint(event);
  raycaster.setFromCamera(point,camera);
  const roots=model.root.children.map(object=>object._group).filter(Boolean);
  const hits=raycaster.intersectObjects(roots,true);
  if(!hits.length)return null;
  let node=hits[0].object;
  while(node&&!node.userData.avId)node=node.parent;
  return node?.userData.avId||null;
}
function pointerDown(event){
  if(playing)return;
  const canvas=$("#studioBuilderCanvas");
  if(event.button===2||event.altKey){
    orbitState={x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    return;
  }
  if(event.button!==0||visualMode!=="scene")return;
  const id=pickObject(event);
  if(id&&id!==selectedId)selectObject(id);
  else if(!id&&!transformGizmo?.axis)selectObject(null);
}
function pointerMove(event){
  if(!orbitState)return;
  cameraYaw-=(event.clientX-orbitState.x)*.008;
  cameraPitch=Math.max(-.05,Math.min(1.25,cameraPitch+(event.clientY-orbitState.y)*.006));
  orbitState={x:event.clientX,y:event.clientY};
  updateCamera();
}
function pointerUp(){
  const changed=!!dragState;
  dragState=null;orbitState=null;
  if(changed){
    saveStored();
    pushHistory();
  }
}

function animate(now){
  animationFrame=requestAnimationFrame(animate);
  if(!renderer||!scene||!camera)return;
  const dt=Math.min((now-lastFrame)/1000||0,.05);
  lastFrame=now;
  if(playing&&physics){
    const bodies=allObjects().filter(object=>object.type!=="ground").map(object=>({
      id:object.id,
      y:Number(object.y)||0,
      floorY:Math.max(.1,(Number(object.sy)||1)*.5),
      anchored:object.anchored!==false
    }));
    physics.step(bodies,dt);
  }
  renderer.render(scene,camera);
}
function frameAll(){
  const roots=model?.root.children||[];
  if(!roots.length){
    cameraDistance=14;updateCamera();return;
  }
  const bounds=new THREE.Box3();
  for(const object of roots)if(object._group)bounds.expandByObject(object._group);
  const size=bounds.getSize(new THREE.Vector3());
  const center=bounds.getCenter(new THREE.Vector3());
  cameraDistance=Math.max(7,Math.min(45,Math.max(size.x,size.y,size.z)*1.8));
  cameraTarget.copy(center);
  updateCamera();
}
function startPhysics(){
  if(readOnly||playing)return;
  if(!physics){
    status("Physics worker is unavailable in this browser.");
    return;
  }
  simulationSnapshot=sceneSnapshot();
  playing=true;
  lastFrame=0;
  $("#visualPlay").hidden=true;
  $("#visualStop").hidden=false;
  $("#visualDeleteObject").disabled=true;
  if(transformGizmo)transformGizmo.enabled=false;
  $("#studioVisualEditor [data-visual-add],#studioVisualEditor [data-visual-transform],#studioVisualEditor [data-visual-ui-add]").forEach(button=>button.disabled=true);
  updateHistoryButtons();
  status("Play mode: unanchored objects fall under gravity. Press Stop to reset.");
}
function stopPhysics(reset=true){
  if(!playing)return;
  playing=false;
  physics?.reset();
  $("#visualPlay").hidden=false;
  $("#visualStop").hidden=true;
  $$("#studioVisualEditor [data-visual-add],#studioVisualEditor [data-visual-transform],#studioVisualEditor [data-visual-ui-add]").forEach(button=>button.disabled=readOnly);
  if(reset&&simulationSnapshot)restoreSnapshot(simulationSnapshot);
  if(transformGizmo)transformGizmo.enabled=!readOnly;
  simulationSnapshot=null;
  updateSelection();updateHistoryButtons();
  status("Edit mode restored.");
}

function addUI(type){
  if(readOnly||playing)return;
  const count=uiItems.filter(item=>item.type===type).length+1;
  uiItems.push({
    id:uid(),type,name:type[0].toUpperCase()+type.slice(1)+" "+count,
    text:type==="text"?"SCORE 000":type==="button"?"PLAY GAME":"",
    x:6+(uiItems.length%3)*8,y:8+(uiItems.length%4)*10,
    w:type==="panel"?34:type==="button"?22:28,
    h:type==="panel"?22:type==="button"?9:8,
    color:"#ffffff",
    background:type==="button"?"#8a5cff":type==="panel"?"#172033cc":"#00000000",
    fontSize:type==="text"?22:16
  });
  selectedUIId=uiItems[uiItems.length-1].id;
  selectedId=null;
  updateSelection();renderUI();renderExplorer();renderProperties();
  saveStored();pushHistory();
  status("UI element added.");
}
function renderUI(){
  const stage=$("#studioUIArtboard");
  if(!stage)return;
  stage.replaceChildren();
  if(!uiItems.length){
    const empty=document.createElement("div");
    empty.className="visual-ui-empty";
    empty.textContent="Add Text, Button or Panel to start designing your game UI.";
    stage.appendChild(empty);
  }
  for(const item of uiItems){
    const element=document.createElement(item.type==="button"?"button":"div");
    element.className="visual-ui-element"+(item.id===selectedUIId?" selected":"")+" type-"+item.type;
    element.dataset.uiId=item.id;
    if(item.type==="button")element.type="button";
    element.textContent=item.text||item.name;
    Object.assign(element.style,{
      left:item.x+"%",top:item.y+"%",width:item.w+"%",height:item.h+"%",
      color:item.color,background:item.background,fontSize:item.fontSize+"px"
    });
    stage.appendChild(element);
  }
}
function uiPointerDown(event){
  const element=event.target.closest("[data-ui-id]");
  if(!element||readOnly||playing)return;
  const item=uiItems.find(candidate=>candidate.id===element.dataset.uiId);
  if(!item)return;
  event.preventDefault();
  selectedUIId=item.id;selectedId=null;
  updateSelection();
  dragState={
    kind:"ui",id:item.id,startX:event.clientX,startY:event.clientY,
    x:item.x,y:item.y
  };
  renderUI();renderProperties();renderExplorer();
}
function uiPointerMove(event){
  if(!dragState||dragState.kind!=="ui"||playing)return;
  const item=uiItems.find(candidate=>candidate.id===dragState.id);
  if(!item)return;
  const rect=$("#studioUIArtboard").getBoundingClientRect();
  item.x=Math.max(0,Math.min(100-item.w,dragState.x+(event.clientX-dragState.startX)/rect.width*100));
  item.y=Math.max(0,Math.min(100-item.h,dragState.y+(event.clientY-dragState.startY)/rect.height*100));
  const element=$("#studioUIArtboard [data-ui-id='"+item.id+"']");
  if(element){
    element.style.left=item.x+"%";
    element.style.top=item.y+"%";
  }
  renderProperties();
}
function renderUIProperties(){
  const wrap=$("#visualProperties"),item=currentUI();
  if(!wrap)return;
  if(!item){
    wrap.innerHTML='<div class="visual-inspector-empty">Select a UI element to edit it.</div>';
    return;
  }
  wrap.innerHTML=
    '<label class="visual-property-field full"><span>TEXT / LABEL</span><input data-uiprop="text" type="text" maxlength="40" value="'+esc(item.text)+'"'+(readOnly?" disabled":"")+'></label>'+
    '<div class="visual-property-group-title">LAYOUT · PERCENT</div><div class="visual-property-grid">'+
      propertyField("X","uix",item.x)+propertyField("Y","uiy",item.y)+
      propertyField("WIDTH","uiw",item.w)+propertyField("HEIGHT","uih",item.h)+'</div>'+
    '<div class="visual-property-group-title">STYLE</div>'+propertyField("TEXT SIZE","uifont",item.fontSize)+
    '<div class="visual-property-grid">'+propertyField("TEXT COLOUR","uicolor",item.color,"color")+
      propertyField("BACKGROUND","uibg",item.background,"text")+'</div>';
  wrap.querySelectorAll("[data-vprop]").forEach(input=>{
    input.dataset.uiprop=input.dataset.vprop;
    input.removeAttribute("data-vprop");
  });
}
function onPropertyInput(event){
  const input=event.target;
  if(input.dataset.vprop){
    const object=currentObject();
    if(!object||readOnly||playing)return;
    const key=input.dataset.vprop;
    const value=key==="name"?input.value:
      key==="color"?input.value:
      key==="anchored"||key==="collidable"?input.checked:
      (Number(input.value)||0);
    if(key==="name")object.name=value;
    else object.set(key,value);
    if(key==="name")renderExplorer();
    else applyTransform(object,object._group);
    outline?.update();
    saveStored();
  }
  if(input.dataset.uiprop){
    const item=currentUI();
    if(!item||readOnly||playing)return;
    const key=input.dataset.uiprop;
    const map={uix:"x",uiy:"y",uiw:"w",uih:"h",uifont:"fontSize",uicolor:"color",uibg:"background"};
    const field=map[key]||key;
    item[field]=["text","color","background"].includes(field)?input.value:(Number(input.value)||0);
    renderUI();
    renderProperties();
    saveStored();
  }
  if(event.type==="change")pushHistory();
}
function setVisualMode(mode){
  visualMode=mode;
  if(mode==="ui"){
    selectedId=null;
    updateSelection();
  }else{
    selectedUIId=null;
  }
  $("#visualSceneTools").hidden=mode!=="scene";
  $("#visualUITools").hidden=mode!=="ui";
  $("#visualSceneStage").hidden=mode!=="scene";
  $("#visualUIStage").hidden=mode!=="ui";
  $("#visualStageTitle").textContent=mode==="scene"?"3D SCENE":"GAME UI";
  $("#visualStageHint").textContent=mode==="scene"?"SELECT · TRANSFORM · BUILD":"DRAG ELEMENTS TO POSITION";
  $$("#studioVisualEditor [data-visual-mode]").forEach(button=>button.classList.toggle("active",button.dataset.visualMode===mode));
  renderExplorer();renderProperties();
  if(mode==="ui")renderUI();
}
function setView(view){
  const visual=view==="visual";
  $("#studioVisualEditor").hidden=!visual;
  $(".studio-workbench").hidden=visual;
  $$("#studioViewTabs [data-studio-view]").forEach(button=>button.classList.toggle("active",button.dataset.studioView===view));
  if(visual)resizeRenderer();
}

function projectOpen(event){
  const details=event.detail||{};
  lastProjectDetail=details;
  if(!engineReady)return;
  stopPhysics(true);
  projectId=details.id||"";
  readOnly=!!details.readOnly;
  visualMode="scene";transformMode="move";
  selectedId=null;selectedUIId=null;
  cameraDistance=14;cameraYaw=.72;cameraPitch=.48;
  cameraTarget=new THREE.Vector3(0,.8,0);
  const restored=loadStored();
  if(!restored){
    if(details.isStarter)defaultScene();
    else{model=new DataModel();uiItems=[];}
  }
  if(!model)model=new DataModel();
  rebuildScene();renderUI();renderExplorer();renderProperties();
  $("#studioVisualEditor [data-visual-mode]").forEach(button=>button.classList.toggle("active",button.dataset.visualMode==="scene"));
  $("#visualSceneTools").hidden=false;$("#visualUITools").hidden=true;$("#visualSceneStage").hidden=false;$("#visualUIStage").hidden=true;
  $("#studioVisualEditor [data-visual-transform]").forEach(button=>button.classList.toggle("active",button.dataset.visualTransform==="move"));
  transformGizmo?.setMode("translate");
  history.reset(sceneSnapshot());updateHistoryButtons();
  $("#visualDeleteObject").disabled=readOnly;
  $("#studioViewTabs").hidden=details.mode!=="3d";
  $("#studioVisualEditor").hidden=true;
  $(".studio-workbench").hidden=false;
  $("#studioViewTabs [data-studio-view]").forEach(button=>button.classList.toggle("active",button.dataset.studioView===(details.mode==="3d"?"visual":"code")));
  $("#studioVisualEditor button[data-visual-add],#studioVisualEditor button[data-visual-transform],#studioVisualEditor button[data-visual-ui-add],#studioVisualEditor input").forEach(button=>button.disabled=readOnly);
  setView(details.mode==="3d"?"visual":"code");
  $("#visualExport").disabled=false;
  $("#visualImport").disabled=readOnly;
  $("#visualImportModel").disabled=readOnly;
  status(readOnly?"Read-only community project.":"Ready. Build with objects, organise them in Workspace, and export a .webplace file.");
  if(!restored&&details.isStarter)saveStored();
}
function projectClose(){
  stopPhysics(true);
  projectId="";readOnly=false;lastProjectDetail=null;
  setView("code");
}
function applyToCode(){
  if(readOnly){status("Remix this project before editing it.");return;}
  const lines=["// --- ARCADE VALLEY VISUAL SCENE: START ---",'arcade.setBackground("#111827");'];
  const names=new Map();
  const number=value=>Number(value||0).toFixed(3);
  allObjects().forEach((object,index)=>{
    const variable="avVisual"+(index+1);
    names.set(object.id,variable);
    const parent=object.parent&&object.parent!==model.root?names.get(object.parent.id):"arcade.scene";
    const attach=()=>{if(parent!=="arcade.scene")lines.push("arcade.scene.remove("+variable+");"+parent+".add("+variable+");");};
    if(object.type==="group"){
      lines.push("const "+variable+"=new arcade.THREE.Group();arcade.scene.add("+variable+");");
      attach();
    }else if(object.type==="cube"){
      lines.push("const "+variable+"=arcade.addBox("+[number(object.x),number(object.y),number(object.z),JSON.stringify(object.color),"1"].join(",")+");");
      attach();
    }else if(object.type==="sphere"){
      lines.push("const "+variable+"=arcade.addSphere("+[number(object.x),number(object.y),number(object.z),JSON.stringify(object.color),".55"].join(",")+");");
      attach();
    }else if(object.type==="ground"){
      lines.push("const "+variable+"=arcade.addGround("+JSON.stringify(object.color)+");");
      attach();
    }else if(object.type==="light"){
      lines.push("const "+variable+"=arcade.addLight("+JSON.stringify(object.color)+","+(Number(object.intensity)||1.7)+");");
      attach();
    }else if(object.type==="cylinder"){
      lines.push("const "+variable+"=new arcade.THREE.Mesh(new arcade.THREE.CylinderGeometry(.5,.5,1,24),new arcade.THREE.MeshStandardMaterial({color:"+JSON.stringify(object.color)+"}));arcade.scene.add("+variable+");");
      attach();
    }else if(object.type==="model"&&object.assetBase64){
      lines.push("const "+variable+"=new arcade.THREE.Group();arcade.scene.add("+variable+");");
      attach();
      lines.push('import("https://esm.sh/three@0.160.1/examples/jsm/loaders/GLTFLoader.js?deps=three@0.160.1").then(({GLTFLoader})=>{const bytes=Uint8Array.from(atob('+JSON.stringify(object.assetBase64)+'),c=>c.charCodeAt(0)).buffer;new GLTFLoader().parse(bytes,"",g=>'+variable+'.add(g.scene));});');
    }else{
      return;
    }
    lines.push(variable+".position.set("+[number(object.x),number(object.y),number(object.z)].join(",")+");");
    lines.push(variable+".rotation.set("+[number(object.rx),number(object.ry),number(object.rz)].map(value=>"("+value+"*Math.PI/180)").join(",")+");");
    lines.push(variable+".scale.set("+[number(object.sx),number(object.sy),number(object.sz)].join(",")+");");
  });
  if(uiItems.length){
    lines.push('const avUIRoot=document.createElement("div");Object.assign(avUIRoot.style,{position:"absolute",inset:"0",zIndex:20,pointerEvents:"none",fontFamily:"system-ui,sans-serif"});document.body.appendChild(avUIRoot);');
    uiItems.forEach((item,index)=>{
      const name="avUI"+(index+1),tag=item.type==="button"?"button":"div";
      lines.push("const "+name+"=document.createElement("+JSON.stringify(tag)+");"+name+".textContent="+JSON.stringify(item.text||item.name)+";");
      lines.push('Object.assign('+name+'.style,{position:"absolute",left:'+JSON.stringify(item.x+"%")+',top:'+JSON.stringify(item.y+"%")+',width:'+JSON.stringify(item.w+"%")+',height:'+JSON.stringify(item.h+"%")+',display:"flex",alignItems:"center",justifyContent:"center",boxSizing:"border-box",padding:"6px 10px",border:"1px solid #ffffff35",borderRadius:"9px",color:'+JSON.stringify(item.color)+',background:'+JSON.stringify(item.background)+',fontSize:'+JSON.stringify(item.fontSize+"px")+',fontWeight:"700",pointerEvents:'+JSON.stringify(item.type==="button"?"auto":"none")+'});avUIRoot.appendChild('+name+');');
    });
  }
  lines.push("// --- ARCADE VALLEY VISUAL SCENE: END ---");
  const ok=window.ArcadeValleyStudio?.applyVisualCode(lines.join("\n"));
  if(ok)status("Scene and UI code added to game.js. Switch to Code editor, then press Run.");
  else status("Could not apply the visual scene. Open an editable 3D project first.");
}
function exportPlace(){
  if(!model)return;
  try{
    const place=serializePlace({name:$("#studioProjectName")?.value||"My Arcade Valley Place",model,uiItems});
    downloadPlace(place,(projectId||"my-place")+".webplace");
    status("Exported .webplace file.");
  }catch(error){status("Export failed: "+(error?.message||String(error)));}
}
async function importPlaceFile(file){
  if(!file||readOnly)return;
  try{
    const place=parsePlace(await file.text());
    model=DataModel.fromJSON(place.workspace);
    uiItems=Array.isArray(place.uiItems)?place.uiItems:[];
    selectedId=null;selectedUIId=null;
    rebuildScene();renderUI();renderExplorer();renderProperties();
    saveStored();history.reset(sceneSnapshot());updateHistoryButtons();
    status("Imported "+(place.metadata?.name||file.name)+".");
  }catch(error){status("Import failed: "+(error?.message||String(error)));}
}
async function importModelFile(file){
  if(!file||readOnly)return;
  try{
    if(!/\.glb$/i.test(file.name))throw new Error("Import binary .glb files. Convert .gltf files to .glb first.");
    const assetBase64=await fileToBase64(file);
    const usedAssetData=allObjects().reduce((total,object)=>total+(object.assetBase64?.length||0),0);
    if(usedAssetData+assetBase64.length>1.6*1024*1024)throw new Error("This place can hold up to about 1.2 MB of imported model files. Remove a model before importing another.");
    const selected=currentObject();
    const parent=selected?.className==="Model"?selected:model.root;
    const node=model.create("ImportedModel",file.name.replace(/\.glb$/i,""),{type:"model",assetBase64},parent);
    selectedId=node.id;selectedUIId=null;
    refreshSceneUI();saveStored();pushHistory();
    status("Imported model: "+file.name);
  }catch(error){status("Model import failed: "+(error?.message||String(error)));}
}

function setup(){
  const canvas=$("#studioBuilderCanvas");
  scene=new THREE.Scene();
  scene.background=new THREE.Color("#151b2b");
  camera=new THREE.PerspectiveCamera(48,1,.1,500);
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight(0xeaf3ff,0x526078,2.1));
  const keyLight=new THREE.DirectionalLight(0xffffff,2.1);
  keyLight.position.set(8,14,10);
  keyLight.castShadow=true;
  scene.add(keyLight);
  const grid=new THREE.GridHelper(80,80,0x66708f,0x333b51);
  grid.position.y=-.04;
  scene.add(grid);
  raycaster=new THREE.Raycaster();
  transformGizmo=new TransformControls(camera,renderer.domElement);
  scene.add(transformGizmo);
  transformGizmo.addEventListener("objectChange",()=>{
    const object=currentObject();
    if(!object?._group)return;
    object.x=object._group.position.x;object.y=object._group.position.y;object.z=object._group.position.z;
    object.rx=THREE.MathUtils.radToDeg(object._group.rotation.x);
    object.ry=THREE.MathUtils.radToDeg(object._group.rotation.y);
    object.rz=THREE.MathUtils.radToDeg(object._group.rotation.z);
    object.sx=object._group.scale.x;object.sy=object._group.scale.y;object.sz=object._group.scale.z;
    outline?.update();renderProperties();
  });
  transformGizmo.addEventListener("mouseUp",()=>{
    saveStored();pushHistory();renderProperties();
  });
  cameraTarget=new THREE.Vector3(0,.8,0);
  updateCamera();resizeRenderer();
  const observer=new ResizeObserver(resizeRenderer);
  observer.observe($("#visualSceneStage"));
  canvas.addEventListener("contextmenu",event=>event.preventDefault());
  canvas.addEventListener("pointerdown",pointerDown);
  canvas.addEventListener("pointermove",pointerMove);
  canvas.addEventListener("pointerup",pointerUp);
  canvas.addEventListener("pointercancel",pointerUp);
  canvas.addEventListener("wheel",event=>{
    cameraDistance=Math.max(4,Math.min(70,cameraDistance+event.deltaY*.012));
    updateCamera();
  },{passive:true});

  $("#studioVisualEditor").addEventListener("click",event=>{
    const add=event.target.closest("[data-visual-add]");
    if(add){addObject(add.dataset.visualAdd);return;}
    const tab=event.target.closest("[data-visual-mode]");
    if(tab){setVisualMode(tab.dataset.visualMode);return;}
    const transform=event.target.closest("[data-visual-transform]");
    if(transform){
      transformMode=transform.dataset.visualTransform;
      transformGizmo?.setMode(transformMode==="rotate"?"rotate":transformMode==="scale"?"scale":"translate");
      $("#studioVisualEditor [data-visual-transform]").forEach(button=>button.classList.toggle("active",button===transform));
      return;
    }
    const uiAdd=event.target.closest("[data-visual-ui-add]");
    if(uiAdd)addUI(uiAdd.dataset.visualUiAdd);
  });
  $("#visualExplorer").addEventListener("click",event=>{
    const ui=event.target.closest("[data-ui-explorer]");
    if(ui){
      selectedUIId=ui.dataset.uiExplorer;selectedId=null;
      updateSelection();renderUI();renderExplorer();renderProperties();return;
    }
    const object=event.target.closest("[data-object-id]");
    if(object)selectObject(object.dataset.objectId);
  });
  $("#visualProperties").addEventListener("input",onPropertyInput);
  $("#visualProperties").addEventListener("change",onPropertyInput);
  $("#visualDeleteObject").addEventListener("click",deleteSelected);
  $("#visualApplyCode").addEventListener("click",applyToCode);
  $("#visualFrameAll").addEventListener("click",frameAll);
  $("#studioViewTabs").addEventListener("click",event=>{
    const button=event.target.closest("[data-studio-view]");
    if(button)setView(button.dataset.studioView);
  });
  $("#studioUIArtboard").addEventListener("pointerdown",uiPointerDown);
  document.addEventListener("pointermove",uiPointerMove);
  document.addEventListener("pointerup",pointerUp);
  $("#visualUndo").addEventListener("click",undo);
  $("#visualRedo").addEventListener("click",redo);
  $("#visualPlay").addEventListener("click",startPhysics);
  $("#visualStop").addEventListener("click",()=>stopPhysics(true));
  $("#visualExport").addEventListener("click",exportPlace);
  $("#visualImport").addEventListener("click",()=>$("#visualImportFile").click());
  $("#visualImportFile").addEventListener("change",event=>{
    importPlaceFile(event.target.files?.[0]);event.target.value="";
  });
  $("#visualImportModel").addEventListener("click",()=>$("#visualModelFile").click());
  $("#visualModelFile").addEventListener("change",event=>{
    importModelFile(event.target.files?.[0]);event.target.value="";
  });
  document.addEventListener("keydown",event=>{
    const tag=event.target?.tagName?.toLowerCase();
    if($("#studioVisualEditor").hidden||["input","textarea"].includes(tag)||event.target?.isContentEditable)return;
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="z"){
      event.preventDefault();event.shiftKey?redo():undo();
    }else if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="y"){
      event.preventDefault();redo();
    }else if(event.key==="Delete"){
      deleteSelected();
    }
  });
  animationFrame=requestAnimationFrame(animate);
}
async function boot(){
  try{
    [THREE,{TransformControls},{DataModel,Instance},{SnapshotHistory},{serializePlace,parsePlace,downloadPlace},{PhysicsBridge},{fileToBase64,parseGLB}]=await Promise.all([
      import("https://esm.sh/three@0.160.1"),
      import("https://esm.sh/three@0.160.1/examples/jsm/controls/TransformControls.js?deps=three@0.160.1"),
      import("/engine/datamodel.js"),
      import("/engine/history.js"),
      import("/engine/serializer.js"),
      import("/engine/physics.js"),
      import("/engine/asset-loader.js")
    ]);
    history=new SnapshotHistory(100);
  }catch(error){
    status("Engine modules could not load: "+(error?.message||String(error)));
    return;
  }
  setup();
  physics=new PhysicsBridge(positions=>{
    if(!playing)return;
    for(const position of positions){
      const object=model?.find(position.id);
      if(object){
        object.y=position.y;
        applyTransform(object,object._group);
      }
    }
    outline?.update();
  });
  engineReady=true;
  if(lastProjectDetail)projectOpen({detail:lastProjectDetail});
}
window.addEventListener("av-studio-project-open",projectOpen);
window.addEventListener("av-studio-project-close",projectClose);
window.addEventListener("beforeunload",()=>{
  physics?.stop();
  transformGizmo?.dispose();
  cancelAnimationFrame(animationFrame);
});
boot();
})();