(() => {
"use strict";
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const STORE_KEY = "av_visual_builder_v1";
let THREE = null, scene = null, camera = null, renderer = null, grid = null;
let projectId = "", readOnly = false, visualMode = "scene", transformMode = "move", lastProjectDetail = null;
let objects = [], uiItems = [], selectedId = null, selectedUIId = null, outline = null;
let yaw = .72, pitch = .48, cameraDistance = 14, cameraTarget = null;
let raycaster, pointer = null, dragState = null, orbitState = null;
let lastFrame = 0, animationFrame = 0;

function uid(){return "obj-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8)}
function esc(v){return String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function status(message){const el=$("#visualBuildStatus");if(el)el.textContent=message}
function loadStored(){
  try{
    const all=JSON.parse(localStorage.getItem(STORE_KEY)||"{}");
    const data=all[projectId];
    if(data&&Array.isArray(data.objects)&&Array.isArray(data.uiItems)){objects=data.objects;uiItems=data.uiItems;return true}
  }catch{}
  return false;
}
function saveStored(){
  if(!projectId)return;
  try{
    const all=JSON.parse(localStorage.getItem(STORE_KEY)||"{}");
    const cleanObjects=objects.map(({_group,...data})=>data);
    all[projectId]={objects:cleanObjects,uiItems,updatedAt:Date.now()};
    localStorage.setItem(STORE_KEY,JSON.stringify(all));
    status("Builder changes saved on this device.");
  }catch{status("Could not save builder data in this browser.");}
}
function defaultScene(){
  objects=[
    {id:uid(),name:"Hero cube",type:"cube",x:0,y:.7,z:0,rx:0,ry:0,rz:0,sx:1.2,sy:1.2,sz:1.2,color:"#a78bfa"},
    {id:uid(),name:"Left sphere",type:"sphere",x:-1.8,y:.55,z:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1,color:"#ffad72"},
    {id:uid(),name:"Right sphere",type:"sphere",x:1.8,y:.55,z:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1,color:"#76d6e8"},
    {id:uid(),name:"Ground",type:"ground",x:0,y:-.02,z:0,rx:-90,ry:0,rz:0,sx:.5,sy:1,sz:.5,color:"#26334a"}
  ];
  uiItems=[];
}
function currentObject(){return objects.find(o=>o.id===selectedId)||null}
function currentUI(){return uiItems.find(o=>o.id===selectedUIId)||null}
function makeMesh(o){
  const group=new THREE.Group();
  let mesh, material=new THREE.MeshStandardMaterial({color:o.color||"#a78bfa",roughness:.55,metalness:.08});
  if(o.type==="cube")mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);
  else if(o.type==="sphere")mesh=new THREE.Mesh(new THREE.SphereGeometry(.55,28,20),material);
  else if(o.type==="cylinder")mesh=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,1,24),material);
  else if(o.type==="ground"){mesh=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color:o.color||"#26334a",side:THREE.DoubleSide,roughness:.9}));}
  else if(o.type==="light"){
    const light=new THREE.PointLight(o.color||"#fff0bf",1.7,24);
    light.position.set(0,0,0);group.add(light);
    mesh=new THREE.Mesh(new THREE.SphereGeometry(.16,16,12),new THREE.MeshBasicMaterial({color:o.color||"#fff0bf"}));
  }
  if(mesh){mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.avId=o.id;group.add(mesh);}
  group.userData.avId=o.id;
  scene.add(group);
  applyTransform(o,group);
  o._group=group;
  return group;
}
function applyTransform(o,g){
  if(o.type==="ground")g.rotation.x=THREE.MathUtils.degToRad(Number(o.rx)||-90);
  else g.rotation.set(THREE.MathUtils.degToRad(Number(o.rx)||0),THREE.MathUtils.degToRad(Number(o.ry)||0),THREE.MathUtils.degToRad(Number(o.rz)||0));
  g.position.set(Number(o.x)||0,Number(o.y)||0,Number(o.z)||0);
  g.scale.set(Math.max(.05,Number(o.sx)||1),Math.max(.05,Number(o.sy)||1),Math.max(.05,Number(o.sz)||1));
}
function rebuildScene(){
  if(!scene)return;
  for(const o of objects){if(o._group){scene.remove(o._group);o._group=null;}}
  objects.forEach(o=>makeMesh(o));
  updateSelection();
  renderExplorer();
  renderProperties();
}
function addObject(type){
  if(readOnly)return;
  const names={cube:"Cube",sphere:"Sphere",cylinder:"Cylinder",ground:"Ground",light:"Light"};
  const base={id:uid(),name:names[type]||"Object",type,x:0,y:type==="ground"?-.03:type==="light"?2:.6,z:0,rx:type==="ground"?-90:0,ry:0,rz:0,sx:type==="ground"?.5:1,sy:1,sz:type==="ground"?.5:1,color:type==="ground"?"#34445d":type==="light"?"#fff0bf":"#a78bfa"};
  objects.push(base);selectedId=base.id;rebuildScene();saveStored();status(base.name+" added.");
}
function updateSelection(){
  if(outline){scene.remove(outline);outline.geometry?.dispose();outline=null;}
  const o=currentObject();
  if(o&&o._group){outline=new THREE.BoxHelper(o._group,0xb9a1ff);scene.add(outline);}
  $$("#visualExplorer [data-object-id]").forEach(b=>b.classList.toggle("selected",b.dataset.objectId===selectedId));
  $("#visualDeleteObject").disabled=readOnly||(visualMode==="ui"?!currentUI():!o);
}
function explorerIcon(type){return ({cube:"◈",sphere:"●",cylinder:"⬭",ground:"▱",light:"☼"})[type]||"◇"}
function renderExplorer(){
  const list=$("#visualExplorer"),count=$("#visualObjectCount");
  if(!list)return;
  list.innerHTML="";
  if(visualMode==="ui"){
    count.textContent=uiItems.length+" ELEMENT"+(uiItems.length===1?"":"S");
    if(!uiItems.length){list.innerHTML='<div class="visual-inspector-empty">No UI elements yet.</div>';return;}
    for(const item of uiItems){const b=document.createElement("button");b.type="button";b.className="visual-explorer-item"+(item.id===selectedUIId?" selected":"");b.dataset.uiExplorer=item.id;const icon=document.createElement("span");icon.textContent=item.type==="text"?"T":item.type==="button"?"▣":"▤";const name=document.createElement("span");name.textContent=item.name;const type=document.createElement("small");type.textContent=item.type;b.append(icon,name,type);list.appendChild(b);}return;
  }
  count.textContent=objects.length+" OBJECT"+(objects.length===1?"":"S");
  if(!objects.length){list.innerHTML='<div class="visual-inspector-empty">Your scene is empty.</div>';return;}
  for(const o of objects){
    const b=document.createElement("button");
    b.type="button";b.className="visual-explorer-item"+(o.id===selectedId?" selected":"");
    b.dataset.objectId=o.id;
    const icon=document.createElement("span");icon.textContent=explorerIcon(o.type);
    const name=document.createElement("span");name.textContent=o.name;
    const type=document.createElement("small");type.textContent=o.type;
    b.append(icon,name,type);list.appendChild(b);
  }
}
function propertyField(label,key,value,type="number",step="0.1"){
  return '<label class="visual-property-field"><span>'+label+'</span><input data-vprop="'+key+'" type="'+type+'" value="'+esc(value)+'"'+(type==="number"?' step="'+step+'"':'')+(readOnly?" disabled":"")+'></label>';
}
function renderProperties(){
  const wrap=$("#visualProperties"),o=currentObject();
  if(visualMode==="ui"){
    renderUIProperties();return;
  }
  if(!wrap)return;
  if(!o){wrap.innerHTML='<div class="visual-inspector-empty">Select an object to edit its properties.</div>';return;}
  wrap.innerHTML='<label class="visual-property-field full"><span>NAME</span><input data-vprop="name" type="text" maxlength="32" value="'+esc(o.name)+'"'+(readOnly?" disabled":"")+'></label>'+
    '<div class="visual-property-group-title">POSITION</div><div class="visual-property-grid">'+propertyField("X","x",o.x)+propertyField("Y","y",o.y)+propertyField("Z","z",o.z)+'</div>'+
    '<div class="visual-property-group-title">ROTATION · DEGREES</div><div class="visual-property-grid">'+propertyField("X","rx",o.rx)+propertyField("Y","ry",o.ry)+propertyField("Z","rz",o.rz)+'</div>'+
    '<div class="visual-property-group-title">SCALE</div><div class="visual-property-grid">'+propertyField("X","sx",o.sx)+propertyField("Y","sy",o.sy)+propertyField("Z","sz",o.sz)+'</div>'+
    '<div class="visual-property-group-title">APPEARANCE</div>'+propertyField("COLOUR","color",o.color,"color");
}
function selectObject(id){
  selectedId=id;selectedUIId=null;updateSelection();renderExplorer();renderProperties();
}
function deleteSelected(){
  if(readOnly)return;
  if(visualMode==="ui"){
    uiItems=uiItems.filter(o=>o.id!==selectedUIId);selectedUIId=null;renderUI();renderExplorer();renderProperties();saveStored();return;
  }
  if(!selectedId)return;
  objects=objects.filter(o=>o.id!==selectedId);selectedId=null;rebuildScene();saveStored();status("Object deleted.");
}
function updateCamera(){
  const cp=Math.cos(pitch);
  if(!cameraTarget)cameraTarget=new THREE.Vector3(0,.8,0);
  camera.position.set(
    cameraTarget.x+Math.sin(yaw)*cp*cameraDistance,
    cameraTarget.y+Math.sin(pitch)*cameraDistance,
    cameraTarget.z+Math.cos(yaw)*cp*cameraDistance
  );
  camera.lookAt(cameraTarget);
}
function resizeRenderer(){
  const canvas=$("#studioBuilderCanvas"),wrap=$("#visualSceneStage");
  if(!renderer||!canvas||!wrap)return;
  const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);
  renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();
}
function eventPoint(e){
  const rect=$("#studioBuilderCanvas").getBoundingClientRect();
  return {x:((e.clientX-rect.left)/rect.width)*2-1,y:-((e.clientY-rect.top)/rect.height)*2+1};
}
function pickObject(e){
  const p=eventPoint(e);raycaster.setFromCamera(p,camera);
  const hits=raycaster.intersectObjects(objects.map(o=>o._group).filter(Boolean),true);
  if(!hits.length)return null;
  let node=hits[0].object;
  while(node&&!node.userData.avId)node=node.parent;
  return node?.userData.avId||null;
}
function pointerDown(e){
  if(e.button===2||e.altKey){orbitState={x:e.clientX,y:e.clientY};$("#studioBuilderCanvas").setPointerCapture(e.pointerId);e.preventDefault();return;}
  if(e.button!==0||visualMode!=="scene")return;
  const id=pickObject(e);
  selectObject(id);
  const o=currentObject();
  if(!o||readOnly)return;
  $("#studioBuilderCanvas").setPointerCapture(e.pointerId);
  if(transformMode==="move"){
    const p=eventPoint(e);raycaster.setFromCamera(p,camera);
    const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-o.y);
    const hit=new THREE.Vector3();
    if(raycaster.ray.intersectPlane(plane,hit))dragState={id:o.id,plane,offsetX:o.x-hit.x,offsetZ:o.z-hit.z};
  }else dragState={id:o.id,lastX:e.clientX,lastY:e.clientY};
}
function pointerMove(e){
  if(orbitState){
    yaw-=(e.clientX-orbitState.x)*.008;
    pitch=Math.max(-.05,Math.min(1.25,pitch+(e.clientY-orbitState.y)*.006));
    orbitState={x:e.clientX,y:e.clientY};updateCamera();return;
  }
  if(!dragState)return;
  const o=objects.find(x=>x.id===dragState.id);if(!o)return;
  if(transformMode==="move"&&dragState.plane){
    const p=eventPoint(e);raycaster.setFromCamera(p,camera);
    const hit=new THREE.Vector3();
    if(raycaster.ray.intersectPlane(dragState.plane,hit)){
      o.x=Number((hit.x+dragState.offsetX).toFixed(2));
      o.z=Number((hit.z+dragState.offsetZ).toFixed(2));
    }
  }else if(transformMode==="rotate"){
    o.ry=Number((o.ry+(e.clientX-dragState.lastX)*.8).toFixed(1));
    dragState.lastX=e.clientX;dragState.lastY=e.clientY;
  }else if(transformMode==="scale"){
    const factor=Math.max(.2,Math.min(4,Math.exp(-(e.clientY-dragState.lastY)*.008)));
    o.sx=Number((o.sx*factor).toFixed(2));o.sy=Number((o.sy*factor).toFixed(2));o.sz=Number((o.sz*factor).toFixed(2));
    dragState.lastX=e.clientX;dragState.lastY=e.clientY;
  }
  applyTransform(o,o._group);outline?.update();renderProperties();
}
function pointerUp(){dragState=null;orbitState=null;saveStored();}
function animate(now){
  animationFrame=requestAnimationFrame(animate);
  if(!renderer||!scene||!camera)return;
  renderer.render(scene,camera);
}
function frameAll(){
  if(!objects.length){cameraDistance=14;updateCamera();return;}
  const box=new THREE.Box3();
  for(const o of objects)if(o._group)box.expandByObject(o._group);
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  cameraDistance=Math.max(7,Math.min(35,Math.max(size.x,size.y,size.z)*1.8));
  cameraTarget.copy(center);updateCamera();
}
function addUI(type){
  if(readOnly)return;
  const count=uiItems.filter(x=>x.type===type).length+1;
  uiItems.push({id:uid(),type,name:type[0].toUpperCase()+type.slice(1)+" "+count,text:type==="text"?"SCORE 000":type==="button"?"PLAY GAME":"",x:6+(uiItems.length%3)*8,y:8+(uiItems.length%4)*10,w:type==="panel"?34:type==="button"?22:28,h:type==="panel"?22:type==="button"?9:8,color:"#ffffff",background:type==="button"?"#8a5cff":type==="panel"?"#172033cc":"#00000000",fontSize:type==="text"?22:16});
  selectedUIId=uiItems[uiItems.length-1].id;selectedId=null;updateSelection();renderUI();renderExplorer();renderProperties();saveStored();status("UI element added.");
}
function renderUI(){
  const stage=$("#studioUIArtboard");if(!stage)return;
  stage.innerHTML="";
  if(!uiItems.length){const empty=document.createElement("div");empty.className="visual-ui-empty";empty.textContent="Add Text, Button or Panel to start designing your game UI.";stage.appendChild(empty);}
  for(const item of uiItems){
    const el=document.createElement(item.type==="button"?"button":"div");
    el.className="visual-ui-element"+(item.id===selectedUIId?" selected":"")+" type-"+item.type;
    el.dataset.uiId=item.id;
    if(item.type==="button")el.type="button";
    el.textContent=item.text||item.name;
    Object.assign(el.style,{left:item.x+"%",top:item.y+"%",width:item.w+"%",height:item.h+"%",color:item.color,background:item.background,fontSize:item.fontSize+"px"});
    stage.appendChild(el);
  }
}
function uiPointerDown(e){
  const el=e.target.closest("[data-ui-id]");if(!el)return;
  const item=uiItems.find(x=>x.id===el.dataset.uiId);if(!item)return;
  e.preventDefault();selectedUIId=item.id;selectedId=null;updateSelection();
  dragState={kind:"ui",id:item.id,startX:e.clientX,startY:e.clientY,x:item.x,y:item.y};
  renderUI();renderProperties();renderExplorer();
}
function uiPointerMove(e){
  if(!dragState||dragState.kind!=="ui")return;
  const item=uiItems.find(x=>x.id===dragState.id);if(!item)return;
  const rect=$("#studioUIArtboard").getBoundingClientRect();
  item.x=Math.max(0,Math.min(100-item.w,dragState.x+(e.clientX-dragState.startX)/rect.width*100));
  item.y=Math.max(0,Math.min(100-item.h,dragState.y+(e.clientY-dragState.startY)/rect.height*100));
  const el=$("#studioUIArtboard [data-ui-id='"+item.id+"']");
  if(el){el.style.left=item.x+"%";el.style.top=item.y+"%";}
  renderProperties();
}
function renderUIProperties(){
  const wrap=$("#visualProperties"),o=currentUI();
  if(!wrap)return;
  if(!o){wrap.innerHTML='<div class="visual-inspector-empty">Select a UI element to edit it.</div>';return;}
  wrap.innerHTML='<label class="visual-property-field full"><span>TEXT / LABEL</span><input data-uiprop="text" type="text" maxlength="40" value="'+esc(o.text)+'"'+(readOnly?" disabled":"")+'></label>'+
    '<div class="visual-property-group-title">LAYOUT · PERCENT</div><div class="visual-property-grid">'+propertyField("X","x",o.x)+propertyField("Y","y",o.y)+propertyField("WIDTH","w",o.w)+propertyField("HEIGHT","h",o.h)+'</div>'+
    '<div class="visual-property-group-title">STYLE</div>'+propertyField("TEXT SIZE","fontSize",o.fontSize)+
    '<div class="visual-property-grid">'+propertyField("TEXT COLOUR","color",o.color,"color")+propertyField("BACKGROUND","background",o.background,"text")+'</div>';
  wrap.querySelectorAll("[data-vprop]").forEach(input=>{input.dataset.uiprop=input.dataset.vprop;input.removeAttribute("data-vprop");});
}
function onPropertyInput(e){
  const input=e.target;
  if(input.dataset.vprop){
    const o=currentObject();if(!o||readOnly)return;
    const key=input.dataset.vprop;
    o[key]=key==="name"?input.value:key==="color"?input.value:(Number(input.value)||0);
    if(key==="name")renderExplorer();else applyTransform(o,o._group);
    outline?.update();saveStored();return;
  }
  if(input.dataset.uiprop){
    const o=currentUI();if(!o||readOnly)return;
    const key=input.dataset.uiprop;
    o[key]=["text","color","background"].includes(key)?input.value:(Number(input.value)||0);
    if(key==="text")renderUI();
    else if(key!=="color"&&key!=="background")renderUI();
    else {const el=$("#studioUIArtboard [data-ui-id='"+o.id+"']");if(el){if(key==="color")el.style.color=o.color;else el.style.background=o.background;}}
    saveStored();
  }
}
function setVisualMode(mode){
  visualMode=mode;
  if(mode==="ui"){selectedId=null;updateSelection();}else{selectedUIId=null;}
  $("#visualSceneTools").hidden=mode!=="scene";
  $("#visualUITools").hidden=mode!=="ui";
  $("#visualSceneStage").hidden=mode!=="scene";
  $("#visualUIStage").hidden=mode!=="ui";
  $("#visualStageTitle").textContent=mode==="scene"?"3D SCENE":"GAME UI";
  $("#visualStageHint").textContent=mode==="scene"?"CLICK AN OBJECT TO SELECT":"DRAG ELEMENTS TO POSITION";
  $$("#studioVisualEditor [data-visual-mode]").forEach(b=>b.classList.toggle("active",b.dataset.visualMode===mode));
  renderExplorer();renderProperties();if(mode==="ui")renderUI();
}
function setView(view){
  const isVisual=view==="visual";
  $("#studioVisualEditor").hidden=!isVisual;
  $(".studio-workbench").hidden=isVisual;
  $$("#studioViewTabs [data-studio-view]").forEach(b=>b.classList.toggle("active",b.dataset.studioView===view));
  if(isVisual)resizeRenderer();
}
function projectOpen(event){
  const d=event.detail||{};lastProjectDetail=d;projectId=d.id||"";readOnly=!!d.readOnly;
  selectedId=null;selectedUIId=null;cameraDistance=14;cameraTarget=new THREE.Vector3(0,.8,0);yaw=.72;pitch=.48;
  const hasSaved=loadStored();
  if(!hasSaved){if(d.isStarter)defaultScene();else{objects=[];uiItems=[];}}
  if(renderer)rebuildScene();
  renderExplorer();renderProperties();renderUI();
  $("#visualDeleteObject").disabled=readOnly;
  $("#studioViewTabs").hidden=d.mode!=="3d";
  $("#studioVisualEditor").hidden=true;
  $(".studio-workbench").hidden=false;
  $$("#studioViewTabs [data-studio-view]").forEach(b=>b.classList.toggle("active",b.dataset.studioView==="code"));
  $$("#studioVisualEditor button[data-visual-add], #studioVisualEditor button[data-visual-ui-add], #studioVisualEditor button[data-visual-transform], #studioVisualEditor input").forEach(b=>b.disabled=readOnly);
  if(readOnly)status("Read-only community project.");
  else status("Ready to build. Select an object or add something new.");
}
function projectClose(){projectId="";readOnly=false;setView("code");}
function applyToCode(){
  if(readOnly){status("Remix this project before editing it.");return;}
  const lines=["// --- ARCADE VALLEY VISUAL SCENE: START ---",'arcade.setBackground("#111827");'];
  objects.forEach((o,i)=>{
    const n="avVisual"+(i+1),num=v=>Number(v||0).toFixed(3);
    if(o.type==="cube")lines.push("const "+n+" = arcade.addBox("+[num(o.x),num(o.y),num(o.z),JSON.stringify(o.color),"1"].join(", ")+");");
    else if(o.type==="sphere")lines.push("const "+n+" = arcade.addSphere("+[num(o.x),num(o.y),num(o.z),JSON.stringify(o.color),".55"].join(", ")+");");
    else if(o.type==="ground")lines.push("const "+n+" = arcade.addGround("+JSON.stringify(o.color)+");");
    else if(o.type==="light")lines.push("const "+n+" = arcade.addLight("+JSON.stringify(o.color)+", 1.7);");
    else if(o.type==="cylinder"){
      lines.push("const "+n+" = new arcade.THREE.Mesh(new arcade.THREE.CylinderGeometry(.5,.5,1,24), new arcade.THREE.MeshStandardMaterial({color:"+JSON.stringify(o.color)+"})); arcade.scene.add("+n+");");
    }
    lines.push(n+".position.set("+[num(o.x),num(o.y),num(o.z)].join(", ")+");");
    lines.push(n+".rotation.set("+[num(o.rx),num(o.ry),num(o.rz)].map(v=>"("+v+"*Math.PI/180)").join(", ")+");");
    lines.push(n+".scale.set("+[num(o.sx),num(o.sy),num(o.sz)].join(", ")+");");
  });
  if(uiItems.length){
    lines.push('const avUIRoot = document.createElement("div"); Object.assign(avUIRoot.style,{position:"absolute",inset:"0",zIndex:20,pointerEvents:"none",fontFamily:"system-ui,sans-serif"}); document.body.appendChild(avUIRoot);');
    uiItems.forEach((o,i)=>{
      const n="avUI"+(i+1),tag=o.type==="button"?"button":"div";
      lines.push("const "+n+" = document.createElement("+JSON.stringify(tag)+"); "+n+".textContent="+JSON.stringify(o.text||o.name)+";");
      lines.push('Object.assign('+n+'.style,{position:"absolute",left:'+JSON.stringify(o.x+"%")+',top:'+JSON.stringify(o.y+"%")+',width:'+JSON.stringify(o.w+"%")+',height:'+JSON.stringify(o.h+"%")+',display:"flex",alignItems:"center",justifyContent:"center",boxSizing:"border-box",padding:"6px 10px",border:"1px solid #ffffff35",borderRadius:"9px",color:'+JSON.stringify(o.color)+',background:'+JSON.stringify(o.background)+',fontSize:'+JSON.stringify(o.fontSize+"px")+',fontWeight:"700",pointerEvents:'+JSON.stringify(o.type==="button"?"auto":"none")+'}); '+n+'.style.cursor='+JSON.stringify(o.type==="button"?"pointer":"default")+'; avUIRoot.appendChild('+n+');');
    });
  }
  lines.push("// --- ARCADE VALLEY VISUAL SCENE: END ---");
  const ok=window.ArcadeValleyStudio?.applyVisualCode(lines.join("\n"));
  if(ok)status("Scene and UI code added to game.js. Switch to Code editor, then press Run.");
  else status("Could not apply the visual scene. Open an editable 3D project first.");
}
function setup(){
  const canvas=$("#studioBuilderCanvas");
  scene=new THREE.Scene();scene.background=new THREE.Color("#151b2b");
  camera=new THREE.PerspectiveCamera(48,1,.1,500);
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight(0xeaf3ff,0x526078,2.1));
  const keyLight=new THREE.DirectionalLight(0xffffff,2.1);keyLight.position.set(8,14,10);keyLight.castShadow=true;scene.add(keyLight);
  grid=new THREE.GridHelper(80,80,0x66708f,0x333b51);grid.position.y=-.04;scene.add(grid);
  raycaster=new THREE.Raycaster();cameraTarget=new THREE.Vector3(0,.8,0);updateCamera();resizeRenderer();
  const ro=new ResizeObserver(resizeRenderer);ro.observe($("#visualSceneStage"));
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  canvas.addEventListener("pointerdown",pointerDown);
  canvas.addEventListener("pointermove",pointerMove);
  canvas.addEventListener("pointerup",pointerUp);
  canvas.addEventListener("pointercancel",pointerUp);
  canvas.addEventListener("wheel",e=>{cameraDistance=Math.max(4,Math.min(70,cameraDistance+e.deltaY*.012));updateCamera();},{passive:true});
  $("#studioVisualEditor").addEventListener("click",e=>{
    const add=e.target.closest("[data-visual-add]");if(add){addObject(add.dataset.visualAdd);return;}
    const tab=e.target.closest("[data-visual-mode]");if(tab){setVisualMode(tab.dataset.visualMode);return;}
    const transform=e.target.closest("[data-visual-transform]");if(transform){transformMode=transform.dataset.visualTransform;$$("#studioVisualEditor [data-visual-transform]").forEach(b=>b.classList.toggle("active",b===transform));return;}
    const uiAdd=e.target.closest("[data-visual-ui-add]");if(uiAdd){addUI(uiAdd.dataset.visualUiAdd);return;}
  });
  $("#visualExplorer").addEventListener("click",e=>{const b=e.target.closest("[data-object-id]");if(b)selectObject(b.dataset.objectId);});
  $("#visualProperties").addEventListener("input",onPropertyInput);
  $("#visualProperties").addEventListener("change",onPropertyInput);
  $("#visualDeleteObject").addEventListener("click",deleteSelected);
  $("#visualApplyCode").addEventListener("click",applyToCode);
  $("#visualFrameAll").addEventListener("click",frameAll);
  $("#studioViewTabs").addEventListener("click",e=>{const b=e.target.closest("[data-studio-view]");if(b)setView(b.dataset.studioView);});
  $("#studioUIArtboard").addEventListener("pointerdown",uiPointerDown);
  document.addEventListener("pointermove",uiPointerMove);
  document.addEventListener("pointerup",pointerUp);
  const editTabs=$$("#studioVisualEditor button,#studioViewTabs button");
  editTabs.forEach(b=>b.addEventListener("click",()=>{if(readOnly&&b.matches("[data-visual-add],[data-visual-ui-add]"))status("This project is read-only. Remix it to make changes.");}));
  animationFrame=requestAnimationFrame(animate);
}
async function boot(){
  try{THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js");}
  catch(error){status("The visual editor could not load Three.js. Check your connection and refresh.");return;}
  setup();
  if(lastProjectDetail)projectOpen({detail:lastProjectDetail});
}
window.addEventListener("av-studio-project-open",projectOpen);
window.addEventListener("av-studio-project-close",projectClose);
document.addEventListener("keydown",e=>{const tag=e.target?.tagName?.toLowerCase();if(e.key==="Delete"&&!$("#studioVisualEditor").hidden&&!["input","textarea"].includes(tag)&&!e.target?.isContentEditable)deleteSelected();});
boot();
})();