(() => {
"use strict";
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const STORE_KEY = "av_visual_builder_v1";
function animate(now){
  animationFrame=requestAnimationFrame(animate);
  if(!renderer||!scene||!camera)return;
  const dt=Math.min((now-lastFrame)/1000||0,.05);lastFrame=now;
  if(playing&&physics){
    const bodies=allObjects().filter(o=>o.type!=="ground").map(o=>({id:o.id,y:o.y||0,floorY:Math.max(.1,(Number(o.sy)||1)*.5),anchored:o.anchored!==false}));
    physics.step(bodies,dt);
  }
  renderer.render(scene,camera);
}
function frameAll(){
  const roots=model?.root.children||[];
  if(!roots.length){cameraDistance=14;updateCamera();return;}
  const box=new THREE.Box3();for(const o of roots)if(o._group)box.expandByObject(o._group);
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  cameraDistance=Math.max(7,Math.min(45,Math.max(size.x,size.y,size.z)*1.8));
  cameraTarget.copy(center);updateCamera();
}
function startPhysics(){
  if(readOnly||playing)return;
  if(!physics){status("Physics worker is unavailable in this browser.");return;}
  simulationSnapshot=sceneSnapshot();playing=true;lastFrame=0;
  $("#visualPlay").hidden=true;$("#visualStop").hidden=false;
  $("#visualDeleteObject").disabled=true;
  $$("#studioVisualEditor [data-visual-add],#studioVisualEditor [data-visual-transform],#studioVisualEditor [data-visual-ui-add]").forEach(b=>b.disabled=true);
  status("Play mode: unanchored objects fall under gravity. Press Stop to reset.");
}
function stopPhysics(reset=true){
  if(!playing)return;
  playing=false;physics?.reset();
  $("#visualPlay").hidden=false;$("#visualStop").hidden=true;
  $$("#studioVisualEditor [data-visual-add],#studioVisualEditor [data-visual-transform],#studioVisualEditor [data-visual-ui-add]").forEach(b=>b.disabled=readOnly);
  $("#visualDeleteObject").disabled=readOnly||!(visualMode==="ui"?currentUI():currentObject());
  if(reset&&simulationSnapshot)restoreSnapshot(simulationSnapshot);
  simulationSnapshot=null;status("Edit mode restored.");
}
function addUI(type){
  if(readOnly||playing)return;
  const count=uiItems.filter(x=>x.type===type).length+1;
  uiItems.push({id:uid(),type,name:type[0].toUpperCase()+type.slice(1)+" "+count,text:type==="text"?"SCORE 000":type==="button"?"PLAY GAME":"",x:6+(uiItems.length%3)*8,y:8+(uiItems.length%4)*10,w:type==="panel"?34:type==="button"?22:28,h:type==="panel"?22:type==="button"?9:8,color:"#ffffff",background:type==="button"?"#8a5cff":type==="panel"?"#172033cc":"#00000000",fontSize:type==="text"?22:16});
  selectedUIId=uiItems[uiItems.length-1].id;selectedId=null;updateSelection();renderUI();renderExplorer();renderProperties();saveStored();pushHistory();status("UI element added.");
}
function renderUI(){
  const stage=$("#studioUIArtboard");if(!stage)return;
  stage.innerHTML="";
  if(!uiItems.length){const empty=document.createElement("div");empty.className="visual-ui-empty";empty.textContent="Add Text, Button or Panel to start designing your game UI.";stage.appendChild(empty);}
  for(const item of uiItems){
    const el=document.createElement(item.type==="button"?"button":"div");
    el.className="visual-ui-element"+(item.id===selectedUIId?" selected":"")+" type-"+item.type;
    el.dataset.uiId=item.id;if(item.type==="button")el.type="button";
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
  if(el){el.style.left=item.x+"%";el.style.top=item.y+"%";}renderProperties();
}
function renderUIProperties(){
  const wrap=$("#visualProperties"),o=currentUI();if(!wrap)return;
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
    const o=currentObject();if(!o||readOnly||playing)return;
    const key=input.dataset.vprop;
    const value=key==="name"?input.value:key==="color"?input.value:key==="anchored"||key==="collidable"?input.checked:(Number(input.value)||0);
    if(key==="name")o.name=value;else o.set(key,value);
    if(key==="name")renderExplorer();else applyTransform(o,o._group);
    outline?.update();saveStored();
  }
  if(input.dataset.uiprop){
    const o=currentUI();if(!o||readOnly||playing)return;
    const key=input.dataset.uiprop;
    o[key]=["text","color","background"].includes(key)?input.value:(Number(input.value)||0);
    if(key==="text"||key==="x"||key==="y"||key==="w"||key==="h"||key==="fontSize")renderUI();
    else {const el=$("#studioUIArtboard [data-ui-id='"+o.id+"']");if(el){if(key==="color")el.style.color=o.color;else el.style.background=o.background;}}
    saveStored();
  }
  if(e.type==="change")pushHistory();
}
function setVisualMode(mode){
  visualMode=mode;
  if(mode==="ui"){selectedId=null;updateSelection();}else{selectedUIId=null;}
  $("#visualSceneTools").hidden=mode!=="scene";$("#visualUITools").hidden=mode!=="ui";
  $("#visualSceneStage").hidden=mode!=="scene";$("#visualUIStage").hidden=mode!=="ui";
  $("#visualStageTitle").textContent=mode==="scene"?"3D SCENE":"GAME UI";
  $("#visualStageHint").textContent=mode==="scene"?"SELECT · TRANSFORM · BUILD":"DRAG ELEMENTS TO POSITION";
  $$("#studioVisualEditor [data-visual-mode]").forEach(b=>b.classList.toggle("active",b.dataset.visualMode===mode));
  renderExplorer();renderProperties();if(mode==="ui")renderUI();
}
function setView(view){
  const isVisual=view==="visual";$("#studioVisualEditor").hidden=!isVisual;$(".studio-workbench").hidden=isVisual;
  $$("#studioViewTabs [data-studio-view]").forEach(b=>b.classList.toggle("active",b.dataset.studioView===view));
  if(isVisual)resizeRenderer();
}
function projectOpen(event){
  const d=event.detail||{};lastProjectDetail=d;projectId=d.id||"";readOnly=!!d.readOnly;
  stopPhysics(false);selectedId=null;selectedUIId=null;cameraDistance=14;cameraTarget=new THREE.Vector3(0,.8,0);yaw=.72;pitch=.48;
  const hasSaved=loadStored();
  if(!hasSaved){if(d.isStarter)defaultScene();else{model=new DataModel();objects=[];uiItems=[];}}
  objects=allObjects();
  if(renderer)rebuildScene();
  renderExplorer();renderProperties();renderUI();
  history?.reset(sceneSnapshot());updateHistoryButtons();
  $("#visualDeleteObject").disabled=readOnly;
  $("#studioViewTabs").hidden=d.mode!=="3d";$("#studioVisualEditor").hidden=true;$(".studio-workbench").hidden=false;
  $$("#studioViewTabs [data-studio-view]").forEach(b=>b.classList.toggle("active",b.dataset.studioView==="code"));
  $$("#studioVisualEditor button[data-visual-add],#studioVisualEditor button[data-visual-transform],#studioVisualEditor button[data-visual-ui-add],#studioVisualEditor input").forEach(b=>b.disabled=readOnly);
  $("#visualExport").disabled=false;$("#visualImport").disabled=readOnly;$("#visualImportModel").disabled=readOnly;
  status(readOnly?"Read-only community project.":"Ready. Build with objects, organise them in Workspace, and save a .webplace file.");
  if(!hasSaved&&d.isStarter)saveStored();
}
function projectClose(){stopPhysics(false);projectId="";readOnly=false;setView("code");}
function applyToCode(){
  if(readOnly){status("Remix this project before editing it.");return;}
  const lines=["// --- ARCADE VALLEY VISUAL SCENE: START ---",'arcade.setBackground("#111827");'];
  const serializable=allObjects();
  serializable.forEach((o,i)=>{
    const n="avVisual"+(i+1),num=v=>Number(v||0).toFixed(3);
    if(o.type==="cube")lines.push("const "+n+" = arcade.addBox("+[num(o.x),num(o.y),num(o.z),JSON.stringify(o.color),"1"].join(", ")+");");
    else if(o.type==="sphere")lines.push("const "+n+" = arcade.addSphere("+[num(o.x),num(o.y),num(o.z),JSON.stringify(o.color),".55"].join(", ")+");");
    else if(o.type==="ground")lines.push("const "+n+" = arcade.addGround("+JSON.stringify(o.color)+");");
    else if(o.type==="light")lines.push("const "+n+" = arcade.addLight("+JSON.stringify(o.color)+", "+(Number(o.intensity)||1.7)+");");
    else if(o.type==="cylinder")lines.push("const "+n+" = new arcade.THREE.Mesh(new arcade.THREE.CylinderGeometry(.5,.5,1,24),new arcade.THREE.MeshStandardMaterial({color:"+JSON.stringify(o.color)+"}));arcade.scene.add("+n+");");
    else if(o.type==="group")lines.push("const "+n+" = new arcade.THREE.Group();arcade.scene.add("+n+");");
    else if(o.type==="model"&&o.assetBase64){
      lines.push('import("https://esm.sh/three@0.160.1/examples/jsm/loaders/GLTFLoader.js?deps=three@0.160.1").then(({GLTFLoader})=>{const bytes=Uint8Array.from(atob('+JSON.stringify(o.assetBase64)+'),c=>c.charCodeAt(0)).buffer;new GLTFLoader().parse(bytes,"",g=>{const m=g.scene;m.position.set('+[num(o.x),num(o.y),num(o.z)].join(",")+');m.rotation.set('+[num(o.rx),num(o.ry),num(o.rz)].join(",")+');m.scale.set('+[num(o.sx),num(o.sy),num(o.sz)].join(",")+');arcade.scene.add(m);});});');
      return;
    }
    if(o.type!=="group"){
      lines.push(n+".position.set("+[num(o.x),num(o.y),num(o.z)].join(", ")+");");
      lines.push(n+".rotation.set("+[num(o.rx),num(o.ry),num(o.rz)].map(v=>"("+v+"*Math.PI/180)").join(", ")+");");
      lines.push(n+".scale.set("+[num(o.sx),num(o.sy),num(o.sz)].join(", ")+");");
    }
  });
  if(uiItems.length){
    lines.push('const avUIRoot = document.createElement("div");Object.assign(avUIRoot.style,{position:"absolute",inset:"0",zIndex:20,pointerEvents:"none",fontFamily:"system-ui,sans-serif"});document.body.appendChild(avUIRoot);');
    uiItems.forEach((o,i)=>{
      const n="avUI"+(i+1),tag=o.type==="button"?"button":"div";
      lines.push("const "+n+"=document.createElement("+JSON.stringify(tag)+");"+n+".textContent="+JSON.stringify(o.text||o.name)+";");
      lines.push('Object.assign('+n+'.style,{position:"absolute",left:'+JSON.stringify(o.x+"%")+',top:'+JSON.stringify(o.y+"%")+',width:'+JSON.stringify(o.w+"%")+',height:'+JSON.stringify(o.h+"%")+',display:"flex",alignItems:"center",justifyContent:"center",boxSizing:"border-box",padding:"6px 10px",border:"1px solid #ffffff35",borderRadius:"9px",color:'+JSON.stringify(o.color)+',background:'+JSON.stringify(o.background)+',fontSize:'+JSON.stringify(o.fontSize+"px")+',fontWeight:"700",pointerEvents:'+JSON.stringify(o.type==="button"?"auto":"none")+'});'+n+'.style.cursor='+JSON.stringify(o.type==="button"?"pointer":"default")+';avUIRoot.appendChild('+n+');');
    });
  }
  lines.push("// --- ARCADE VALLEY VISUAL SCENE: END ---");
  const ok=window.ArcadeValleyStudio?.applyVisualCode(lines.join("\n"));
  if(ok)status("Scene and UI code added to game.js. Switch to Code editor, then press Run.");
  else status("Could not apply the visual scene. Open an editable 3D project first.");
}
function exportPlace(){
  if(!model)return;
  try{const place=serializePlace({name:$("#studioProjectName")?.value||"My Arcade Valley Place",model,uiItems});downloadPlace(place,(projectId||"my-place")+".webplace");status("Exported .webplace file.");}
  catch(error){status("Export failed: "+error.message);}
}
async function importPlaceFile(file){
  if(!file||readOnly)return;
  try{
    const place=parsePlace(await file.text());
    model=DataModel.fromJSON(place.workspace);objects=allObjects();uiItems=place.uiItems||[];
    selectedId=null;selectedUIId=null;rebuildScene();renderUI();saveStored();history.reset(sceneSnapshot());updateHistoryButtons();
    status("Imported "+(place.metadata?.name||file.name)+".");
  }catch(error){status("Import failed: "+error.message);}
}
async function importModelFile(file){
  if(!file||readOnly)return;
  try{
    if(!/\.glb$/i.test(file.name))throw new Error("For now, import binary .glb files. Convert .gltf files to .glb first.");
    const assetBase64=await fileToBase64(file);
    const parent=currentObject()?.className==="Model"?currentObject():model.root;
    const node=model.create("ImportedModel",file.name.replace(/\.glb$/i,""),{type:"model",assetBase64},parent);
    selectedId=node.id;objects=allObjects();rebuildScene();saveStored();pushHistory();
    status("Imported model: "+file.name);
  }catch(error){status("Model import failed: "+error.message);}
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
  canvas.addEventListener("pointerdown",pointerDown);canvas.addEventListener("pointermove",pointerMove);canvas.addEventListener("pointerup",pointerUp);canvas.addEventListener("pointercancel",pointerUp);
  canvas.addEventListener("wheel",e=>{cameraDistance=Math.max(4,Math.min(70,cameraDistance+e.deltaY*.012));updateCamera();},{passive:true});
  $("#studioVisualEditor").addEventListener("click",e=>{
    const add=e.target.closest("[data-visual-add]");if(add){addObject(add.dataset.visualAdd);return;}
    const tab=e.target.closest("[data-visual-mode]");if(tab){setVisualMode(tab.dataset.visualMode);return;}
    const transform=e.target.closest("[data-visual-transform]");if(transform){transformMode=transform.dataset.visualTransform;$$("#studioVisualEditor [data-visual-transform]").forEach(b=>b.classList.toggle("active",b===transform));return;}
    const uiAdd=e.target.closest("[data-visual-ui-add]");if(uiAdd){addUI(uiAdd.dataset.visualUiAdd);return;}
  });
  $("#visualExplorer").addEventListener("click",e=>{
    const ui=e.target.closest("[data-ui-explorer]");if(ui){selectedUIId=ui.dataset.uiExplorer;selectedId=null;updateSelection();renderUI();renderExplorer();renderProperties();return;}
    const b=e.target.closest("[data-object-id]");if(b)selectObject(b.dataset.objectId);
  });
  $("#visualProperties").addEventListener("input",onPropertyInput);$("#visualProperties").addEventListener("change",onPropertyInput);
  $("#visualDeleteObject").addEventListener("click",deleteSelected);$("#visualApplyCode").addEventListener("click",applyToCode);
  $("#visualFrameAll").addEventListener("click",frameAll);$("#studioViewTabs").addEventListener("click",e=>{const b=e.target.closest("[data-studio-view]");if(b)setView(b.dataset.studioView);});
  $("#studioUIArtboard").addEventListener("pointerdown",uiPointerDown);document.addEventListener("pointermove",uiPointerMove);document.addEventListener("pointerup",pointerUp);
  $("#visualUndo").addEventListener("click",undo);$("#visualRedo").addEventListener("click",redo);
  $("#visualPlay").addEventListener("click",startPhysics);$("#visualStop").addEventListener("click",()=>stopPhysics(true));
  $("#visualExport").addEventListener("click",exportPlace);
  $("#visualImport").addEventListener("click",()=>$("#visualImportFile").click());
  $("#visualImportFile").addEventListener("change",e=>{importPlaceFile(e.target.files?.[0]);e.target.value="";});
  $("#visualImportModel").addEventListener("click",()=>$("#visualModelFile").click());
  $("#visualModelFile").addEventListener("change",e=>{importModelFile(e.target.files?.[0]);e.target.value="";});
  document.addEventListener("keydown",e=>{
    const tag=e.target?.tagName?.toLowerCase();
    if($("#studioVisualEditor").hidden||["input","textarea"].includes(tag)||e.target?.isContentEditable)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();e.shiftKey?redo():undo();}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redo();}
    else if(e.key==="Delete")deleteSelected();
  });
  animationFrame=requestAnimationFrame(animate);
}
async function boot(){
  try{
    [THREE,{DataModel,Instance},{SnapshotHistory},{serializePlace,parsePlace,downloadPlace},{PhysicsBridge},{fileToBase64,parseGLB}]=await Promise.all([
      import("https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js"),
      import("/engine/datamodel.js"),import("/engine/history.js"),import("/engine/serializer.js"),import("/engine/physics.js"),import("/engine/asset-loader.js")
    ]);
    history=new SnapshotHistory(100);
  }catch(error){status("Engine modules could not load: "+error.message);return;}
  setup();
  physics=new PhysicsBridge(positions=>{
    for(const p of positions){const o=model?.find(p.id);if(o){o.y=p.y;applyTransform(o,o._group);}}
    outline?.update();
  });
  if(lastProjectDetail)projectOpen({detail:lastProjectDetail});
}
window.addEventListener("av-studio-project-open",projectOpen);
window.addEventListener("av-studio-project-close",projectClose);
window.addEventListener("beforeunload",()=>{physics?.stop();cancelAnimationFrame(animationFrame);});
boot();
})();function setup(){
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