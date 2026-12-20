(() => {
"use strict";
const SUPABASE_URL = "https://azkwgyvtuuaumlhyaycy.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_roIhOvUanSYQFUvOXclwQg_IQ8n1lRX";
const LOCAL_KEY = "arcade_valley_studio_projects_v1";
const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const state = {
  client: null, user: null, cloud: false, projects: [], current: null,
  selectedMode: "3d", frameReady: false, pendingRun: false,
  readOnly: false, saveTimer: null, community: [], runId: 0, lastAck: 0
};
const starters = {
  "2d": `// Your first 2D game! Change the code and press Run.
arcade.setBackground("#15172b");

let playerX = 100;
let speed = 110;

arcade.onUpdate((dt) => {
  // Move the player from side to side.
  playerX += speed * dt;
  if (playerX > arcade.width - 28 || playerX < 28) speed *= -1;

  // Draw a floor.
  arcade.rect(0, 300, arcade.width, 180, "#26334a");
  arcade.rect(0, 300, arcade.width, 5, "#a4e3a2");

  // Draw the player.
  arcade.circle(playerX, 265, 22, "#a78bfa");
  arcade.circle(playerX - 7, 259, 3, "#ffffff");
  arcade.circle(playerX + 7, 259, 3, "#ffffff");

  arcade.text("Hello, Arcade Valley!", 25, 48, 25, "#f4f2ff");
  arcade.text("Click the preview to see the coordinates.", 25, 76, 13, "#bdb6d5");
});

arcade.onClick(({ x, y }) => {
  arcade.log("You clicked at " + Math.round(x) + ", " + Math.round(y));
});`,
  "3d": `// Your first 3D world! Drag the preview to look around.
arcade.setBackground("#111827");

const hero = arcade.addBox(0, 0.7, 0, "#a78bfa", 1.2);
arcade.addSphere(-1.8, 0.55, 0, "#ffad72", 0.55);
arcade.addSphere(1.8, 0.55, 0, "#76d6e8", 0.55);
arcade.addGround("#26334a");

arcade.onUpdate((dt) => {
  hero.rotation.y += dt * 0.8;
  hero.rotation.x += dt * 0.25;
});

arcade.log("Welcome to your 3D world!");`
};
const snippets = {
  "2d-player": 'arcade.onUpdate(() => { arcade.circle(120, 210, 22, "#a78bfa"); }); // Player',
  "2d-platform": 'arcade.onUpdate(() => { arcade.rect(70, 260, 220, 18, "#a4e3a2"); }); // Platform',
  "2d-coin": 'arcade.onUpdate(() => { arcade.circle(230, 170, 11, "#ffcf70"); }); // Coin',
  "2d-text": 'arcade.onUpdate(() => { arcade.text("My game!", 30, 45, 24, "#ffffff"); }); // Text',
  "3d-cube": 'arcade.addBox(0, 0.7, 0, "#a78bfa", 1); // Cube',
  "3d-sphere": 'arcade.addSphere(1.5, 0.6, 0, "#ffad72", 0.6); // Sphere',
  "3d-ground": 'arcade.addGround("#26334a"); // Ground',
  "3d-light": 'arcade.addLight(0xffffff, 1.4); // Extra light'
};
function makeId() {
  if(window.crypto?.randomUUID)return window.crypto.randomUUID();
  const bytes=new Uint8Array(16);
  if(window.crypto?.getRandomValues)window.crypto.getRandomValues(bytes);
  else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const hex=[...bytes].map(b=>b.toString(16).padStart(2,"0")).join("");
  return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function readLocal() {
  try { const list = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); return Array.isArray(list) ? list : []; }
  catch { return []; }
}
function writeLocal() {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state.projects)); window.dispatchEvent(new Event("av-projects-changed")); }
  catch { setStatus("This browser could not save your projects.", "error"); }
}
function setStatus(message, kind="") {
  const el=$("#studioCloudStatus");
  if(el) { el.className="studio-cloud-status "+kind; el.innerHTML='<span class="cloud-dot"></span><span>'+escapeHtml(message)+'</span>'; }
  const save=$("#studioSaveStatus");
  if(save) save.textContent=message;
}
function updateLineCount() {
  const area=$("#studioCode"); if(!area)return;
  const count=area.value.split("\n").length;
  $("#studioLineCount").textContent=count+" "+(count===1?"LINE":"LINES");
}
function projectCard(p, community=false) {
  const icon=p.mode==="3d"?"🧊":"🟪";
  return `<article class="studio-project-card">
    <div class="studio-project-art ${p.mode==="3d"?"three":"two"}"><span>${icon}</span><small>${p.mode.toUpperCase()} GAME</small></div>
    <div class="studio-project-card-body"><strong>${escapeHtml(p.name)}</strong><small>${community?"By an Arcade Valley creator":(p.is_public?"Published":"Your project")}</small>
      <div class="studio-project-card-actions">${community
        ? '<button data-fork-project="'+escapeHtml(p.id)+'">Remix this game ↗</button>'
        : '<button data-open-project="'+escapeHtml(p.id)+'">Open project →</button><button class="project-delete" data-delete-project="'+escapeHtml(p.id)+'" aria-label="Delete '+escapeHtml(p.name)+'">×</button>'}
      </div>
    </div>
  </article>`;
}
function renderProjects() {
  const grid=$("#studioProjectGrid");
  if(grid) grid.innerHTML=state.projects.length?state.projects.map(p=>projectCard(p)).join(""):'<div class="studio-empty"><span>🎮</span><strong>Your first game starts here.</strong><p>Create a 2D or 3D project. Your work saves as you go.</p><button class="primary-button" id="emptyStudioCreate">Create your first game <span>→</span></button></div>';
  $("#studioProjectCount").textContent=state.projects.length+" "+(state.projects.length===1?"project":"projects");
  const community=$("#studioCommunityGrid");
  if(community) community.innerHTML=state.community.length?state.community.map(p=>projectCard(p,true)).join(""):'<div class="studio-muted-card">No community games have been published yet. Publish a project to share it here.</div>';
}
function openNewProject() {
  const modal=$("#newProjectModal");
  const name=$("#newProjectName");
  if(!modal||!name){studioToast("The new project window could not load. Refresh the page and try again.");return}
  name.value="My first game";
  state.selectedMode="3d";
  $("[data-project-mode]").forEach(b=>b.classList.toggle("selected",b.dataset.projectMode==="3d"));
  modal.hidden=false;
  modal.setAttribute("aria-hidden","false");
  requestAnimationFrame(()=>name.focus());
}
function makeProject(name,mode,code) {
  const now=new Date().toISOString();
  return {id:makeId(),name:name.trim().slice(0,40)||"My game",mode,code:code||starters[mode],is_public:false,created_at:now,updated_at:now};
}
async function connectCloud() {
  state.projects=readLocal();
  const supaLib=window.supabase;
  if(!supaLib?.createClient) { setStatus("Device saves are ready. Cloud connection is unavailable.", "local"); renderProjects(); return; }
  state.client=supaLib.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  try {
    let {data:{session}}=await state.client.auth.getSession();
    if(!session) {
      const result=await state.client.auth.signInAnonymously();
      if(result.error) throw result.error;
      session=result.data.session;
    }
    state.user=session.user;
    const {data,error}=await state.client.from("studio_projects").select("id,owner_id,name,mode,code,is_public,created_at,updated_at").order("updated_at",{ascending:false});
    if(error) throw error;
    const cloudRows=(data||[]).map(row=>({...row,mode:row.mode==="3d"?"3d":"2d"}));
    const cloudIds=new Set(cloudRows.map(p=>p.id));
    state.projects=[...cloudRows,...state.projects.filter(p=>!cloudIds.has(p.id))];
    state.cloud=true;
    writeLocal();
    setStatus("Cloud saves are on. Your projects sync to your account.", "online");
    renderProjects();
    const syncedIds=new Set(cloudRows.map(p=>p.id));
    const localOnly=state.projects.filter(p=>!syncedIds.has(p.id));
    for (const project of localOnly) await cloudSave(project);
    loadCommunity();
  } catch(error) {
    state.cloud=false;
    const message=String(error?.message||"");
    const setupNeeded=/anonymous|studio_projects|schema cache|relation|permission|row-level|policy/i.test(message);
    setStatus(setupNeeded?"Device saves are on. Finish the one-time Supabase setup to sync projects.":"Device saves are on. Cloud sync could not connect.", "local");
    renderProjects();
    loadCommunity();
  }
}
async function loadCommunity() {
  if(!state.client)return;
  try {
    const {data,error}=await state.client.from("studio_projects").select("id,owner_id,name,mode,code,is_public,updated_at").eq("is_public",true).order("updated_at",{ascending:false}).limit(8);
    if(error)throw error;
    state.community=(data||[]).filter(p=>p.owner_id!==state.user?.id);
    renderProjects();
  } catch { /* Device-only mode is still usable. */ }
}
async function cloudSave(project) {
  if(!state.cloud||!state.client||!state.user)return false;
  const row={id:project.id,owner_id:state.user.id,name:project.name,mode:project.mode,code:project.code,is_public:!!project.is_public,created_at:project.created_at,updated_at:new Date().toISOString()};
  const {error}=await state.client.from("studio_projects").upsert(row,{onConflict:"id"});
  if(error) { state.cloud=false; setStatus("Saved on this device. Cloud sync needs attention.", "local"); return false; }
  return true;
}
function findCurrent() { return state.projects.find(p=>p.id===state.current?.id); }
function syncCurrentFromEditor() {
  if(!state.current||state.readOnly)return;
  const p=findCurrent(); if(!p)return;
  p.name=$("#studioProjectName").value.trim().slice(0,40)||"Untitled game";
  p.code=$("#studioCode").value;
  p.updated_at=new Date().toISOString();
  writeLocal();
  renderProjects();
}
async function saveCurrent(showToast=false) {
  if(!state.current)return;
  syncCurrentFromEditor();
  const p=findCurrent(); if(!p)return;
  setStatus("Saving…");
  const saved=await cloudSave(p);
  if(saved){setStatus("Saved to cloud", "online");if(showToast)studioToast("Project saved to cloud.");}
  else {setStatus("Saved on this device", "local");if(showToast)studioToast("Project saved on this device.");}
}
function debounceSave() {
  if(state.readOnly)return;
  clearTimeout(state.saveTimer);
  setStatus("Unsaved changes…");
  state.saveTimer=setTimeout(()=>saveCurrent(false),1100);
}
function showEditor(project,readOnly=false) {
  document.body.classList.add("studio-focused");
  document.body.classList.toggle("studio-3d-mode",project.mode==="3d");
  state.current={...project};
  state.readOnly=readOnly;
  $("#studioDashboard").hidden=true;
  $("#studioEditor").hidden=false;
  $("#studioProjectName").value=project.name;
  $("#studioCode").value=project.code||starters[project.mode];
  $("#studioModeBadge").textContent=project.mode.toUpperCase()+" GAME";
  $("#studioCode").readOnly=readOnly;
  $("#studioProjectName").readOnly=readOnly;
  $("#studio2DTools").hidden=project.mode!=="2d";
  $("#studio3DTools").hidden=project.mode!=="3d";
  $("#studioPublish").textContent=readOnly?"Remix project":(project.is_public?"Unpublish":"Publish");
  $("#studioSave").hidden=readOnly;
  $("#studioResetCode").hidden=readOnly;
  $$(".studio-tool-group button").forEach(b=>b.disabled=readOnly);
  $("#studioRun").textContent="▶ Run";
  updateLineCount();
  setStatus(readOnly?"Community project · read-only":"Saved on this device", "local");
  const frame=$("#studioPreview");
  state.frameReady=false; state.pendingRun=false;
  $("#studioPreviewPlaceholder").hidden=false;
  $("#studioOutput").textContent="Loading your "+project.mode+" preview…";
  $("#studioPreviewPlaceholder").innerHTML="<span>▶</span><b>Your game will appear here.</b><small>Press Run to bring your scene to life.</small>";
  frame.onload=()=>{state.frameReady=true;$("#studioOutput").textContent="Preview ready. Press Run to start.";if(state.pendingRun){state.pendingRun=false;runCurrent()}};
  frame.srcdoc=runnerDocument(project.mode);
  window.dispatchEvent(new CustomEvent("av-studio-project-open",{detail:{id:project.id,mode:project.mode,readOnly,isStarter:project.mode==="3d"&&project.code===starters["3d"]}}));
  clearTimeout(state.saveTimer);
  if(activeTabIsStudio())window.scrollTo({top:0,behavior:"smooth"});
}
function activeTabIsStudio(){return !$("#page-studio").hidden && $("#page-studio").classList.contains("active")}
function showDashboard() {
  document.body.classList.remove("studio-focused","studio-3d-mode");
  clearTimeout(state.saveTimer);
  if(state.current&&!state.readOnly)saveCurrent(false);
  state.current=null;state.readOnly=false;
  window.dispatchEvent(new CustomEvent("av-studio-project-close"));
  $("#studioEditor").hidden=true;$("#studioDashboard").hidden=false;
  renderProjects();loadCommunity();
}
function addSnippet(type) {
  const snippet=snippets[type];if(!snippet||state.readOnly)return;
  const area=$("#studioCode"),start=area.selectionStart,end=area.selectionEnd;
  const before=area.value.slice(0,start),after=area.value.slice(end);
  const prefix=before&& !before.endsWith("\n")?"\n":"";
  area.value=before+prefix+snippet+"\n"+after;
  const pos=(before+prefix+snippet+"\n").length;
  area.focus();area.setSelectionRange(pos,pos);updateLineCount();debounceSave();
}
function runnerDocument(mode, gameCode="") {
  const safeCode=String(gameCode||"").replace(/<\/script/gi,"<\\/script");
  const common=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
  *{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#111827;color:#f4f2ff;font:13px system-ui}canvas{display:block;width:100%;height:100%}#hint{position:absolute;bottom:9px;left:11px;color:#a8a3bd;font:10px system-ui;pointer-events:none;background:#10121b88;padding:5px 8px;border-radius:7px}
  </style></head><body><canvas id="game"></canvas><div id="hint">${mode==="3d"?"Drag to look around · Scroll to zoom":"Your 2D game preview"}</div>`;
  if(mode==="2d") return common+`<script>
  const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");
  let bg="#111827",updates=[],clicks=[],last=0,keys={};
  const arcade={width:800,height:480,keys,
    setBackground(c){bg=c},
    rect(x,y,w,h,c="#a78bfa"){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)},
    circle(x,y,r,c="#a78bfa"){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()},
    text(t,x,y,size=20,c="#fff"){ctx.fillStyle=c;ctx.font="600 "+size+"px system-ui";ctx.fillText(String(t),x,y)},
    onUpdate(fn){if(typeof fn==="function")updates.push(fn)},
    onClick(fn){if(typeof fn==="function")clicks.push(fn)},
    log(...args){parent.postMessage({type:"av-log",message:args.map(String).join(" ")},"*")}
  };
  function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(r.width*d));canvas.height=Math.max(1,Math.floor(r.height*d));ctx.setTransform(d,0,0,d,0,0);arcade.width=r.width;arcade.height=r.height}
  resize();new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener("click",e=>{const r=canvas.getBoundingClientRect(),p={x:e.clientX-r.left,y:e.clientY-r.top};for(const fn of clicks){try{fn(p)}catch(err){arcade.log(err.message)}}});
  addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true});addEventListener("keyup",e=>{keys[e.key.toLowerCase()]=false});
  addEventListener("message",e=>{if(e.data?.type==="av-key")keys[String(e.data.key).toLowerCase()]=!!e.data.down});
  try {
    (function(arcade){${safeCode}
    })(arcade);
    parent.postMessage({type:"av-ran"},"*");
  } catch(err) { parent.postMessage({type:"av-error",message:err.message||String(err)},"*"); }
  function frame(now){const dt=Math.min((now-last)/1000||0,.05);last=now;ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.clientWidth,canvas.clientHeight);for(const fn of updates){try{fn(dt)}catch(e){parent.postMessage({type:"av-error",message:e.message||String(e)},"*");updates=[];break}}requestAnimationFrame(frame)}
  requestAnimationFrame(frame);
  </script></body></html>`;
  return common+`<script type="module">
  const canvas=document.getElementById("game");
  try {
    const THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js");
    const scene=new THREE.Scene();scene.background=new THREE.Color("#111827");
    const camera=new THREE.PerspectiveCamera(55,1,.1,100);let distance=7,angle=.65,elevation=.38;
    function placeCamera(){camera.position.set(Math.sin(angle)*distance,Math.max(.2,Math.sin(elevation)*distance),Math.cos(angle)*distance);camera.lookAt(0,0,0)}
    placeCamera();
    const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(canvas.clientWidth||600,canvas.clientHeight||420,false);
    scene.add(new THREE.HemisphereLight(0xffffff,0x526078,2));
    const light=new THREE.DirectionalLight(0xffffff,2.2);light.position.set(4,7,5);scene.add(light);
    const objects=[],updates=[];let last=0,dragging=false,lastX=0,lastY=0;
    const arcade={
      THREE,scene,camera,
      setBackground(c){scene.background=new THREE.Color(c)},
      addBox(x=0,y=.5,z=0,color="#a78bfa",size=1){const mesh=new THREE.Mesh(new THREE.BoxGeometry(size,size,size),new THREE.MeshStandardMaterial({color}));mesh.position.set(x,y,z);mesh.castShadow=true;scene.add(mesh);objects.push(mesh);return mesh},
      addSphere(x=0,y=.5,z=0,color="#ffad72",radius=.55){const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,24,18),new THREE.MeshStandardMaterial({color,roughness:.5}));mesh.position.set(x,y,z);scene.add(mesh);objects.push(mesh);return mesh},
      addGround(color="#26334a"){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color}));mesh.rotation.x=-Math.PI/2;mesh.position.y=-.02;scene.add(mesh);return mesh},
      addLight(color=0xffffff,intensity=1){const l=new THREE.PointLight(color,intensity,30);l.position.set(2,4,2);scene.add(l);return l},
      onUpdate(fn){if(typeof fn==="function")updates.push(fn)},
      log(...args){parent.postMessage({type:"av-log",message:args.map(String).join(" ")},"*")}
    };
    const resize=()=>{const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe(canvas);resize();
    canvas.addEventListener("pointerdown",e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});
    canvas.addEventListener("pointerup",()=>dragging=false);canvas.addEventListener("pointercancel",()=>dragging=false);
    canvas.addEventListener("pointermove",e=>{if(!dragging)return;angle-=(e.clientX-lastX)*.008;elevation=Math.max(-.1,Math.min(1.35,elevation+(e.clientY-lastY)*.006));lastX=e.clientX;lastY=e.clientY;placeCamera()});
    canvas.addEventListener("wheel",e=>{distance=Math.max(3,Math.min(16,distance+e.deltaY*.008));placeCamera()},{passive:true});
    try {
      (function(arcade){${safeCode}
      })(arcade);
      parent.postMessage({type:"av-ran"},"*");
    } catch(err) { parent.postMessage({type:"av-error",message:err.message||String(err)},"*"); }
    function frame(now){const dt=Math.min((now-last)/1000||0,.05);last=now;for(const fn of updates){try{fn(dt)}catch(e){parent.postMessage({type:"av-error",message:e.message||String(e)},"*");updates.length=0;break}}renderer.render(scene,camera);requestAnimationFrame(frame)}
    requestAnimationFrame(frame);
  } catch(error) { parent.postMessage({type:"av-error",message:"Could not start the 3D preview: "+(error.message||String(error))},"*"); }
  </script></body></html>`;
}function studioToast(message) {
  const el=$("#toast");if(!el)return;el.textContent=message;el.classList.add("show");
  clearTimeout(studioToast.timer);studioToast.timer=setTimeout(()=>el.classList.remove("show"),2400);
}
function runCurrent() {
  if(!state.current)return;
  if(!state.readOnly){syncCurrentFromEditor();debounceSave();}
  const frame=$("#studioPreview");
  const code=$("#studioCode").value;
  $("#studioOutput").textContent="Starting your game preview…";
  $("#studioPreviewPlaceholder").hidden=true;
  state.frameReady=false;state.pendingRun=false;
  frame.onload=()=>{state.frameReady=true;};
  frame.srcdoc=runnerDocument(state.current.mode,code);
}
function listenFrame() {
  window.addEventListener("message",event=>{
    if(event.source!==$("#studioPreview")?.contentWindow)return;
    const data=event.data||{};
    if(data.type==="av-ready"){
      state.frameReady=true;
      $("#studioOutput").textContent="Preview ready. Press Run to start.";
      if(state.pendingRun){state.pendingRun=false;runCurrent()}
    }
    if(data.type==="av-ran"){
      state.lastAck=data.runId||state.runId;
      $("#studioOutput").textContent="✓ Game is running. Click the preview and use the arrow keys or A / D to play.";
    }
    if(data.type==="av-log"){$("#studioOutput").textContent+=($("#studioOutput").textContent?"\n":"")+String(data.message).slice(0,300)}
    if(data.type==="av-error"){
      state.lastAck=data.runId||state.runId;
      $("#studioOutput").textContent="⚠ "+String(data.message).slice(0,500);
      $("#studioPreviewPlaceholder").hidden=false;
      $("#studioPreviewPlaceholder").querySelector("b").textContent="There's an error in your script.";
      $("#studioPreviewPlaceholder").querySelector("small").textContent="Read the output below, fix the code, and press Run again.";
    }
  });
}
function createFromForm(event) {
  event.preventDefault();
  const name=$("#newProjectName").value.trim();if(!name){$("#newProjectName").focus();return}
  const project=makeProject(name,state.selectedMode,starters[state.selectedMode]);
  state.projects.unshift(project);writeLocal();$("#newProjectModal").hidden=true;renderProjects();showEditor(project);
  cloudSave(project).then(ok=>{if(ok)setStatus("Saved to cloud","online");else setStatus("Saved on this device","local")});
}
async function togglePublish() {
  if(state.readOnly) {
    const original=state.current;
    const copy=makeProject(original.name+" (remix)",original.mode,original.code);
    state.projects.unshift(copy);writeLocal();state.readOnly=false;showEditor(copy);renderProjects();
    await saveCurrent(false);studioToast("Remix created in My projects.");return;
  }
  syncCurrentFromEditor();
  const p=findCurrent();
  if(!p)return;
  const wasPublic=!!p.is_public;
  p.is_public=!wasPublic;
  p.updated_at=new Date().toISOString();
  writeLocal();
  if(!state.cloud) {
    p.is_public=wasPublic;writeLocal();
    studioToast("Connect cloud saves first to publish games.");
    setStatus("Saved on this device","local");
    $("#studioPublish").textContent=wasPublic?"Unpublish":"Publish";
    return;
  }
  setStatus("Publishing…");
  const ok=await cloudSave(p);
  if(ok) {
    window.dispatchEvent(new Event("av-projects-changed"));
    $("#studioPublish").textContent=p.is_public?"Unpublish":"Publish";
    setStatus(p.is_public?"Published to the community":"Removed from the community","online");
    studioToast(p.is_public?"Your game is published!":"Your game is unpublished.");
    loadCommunity();
  } else {
    p.is_public=wasPublic;
    writeLocal();
    $("#studioPublish").textContent=wasPublic?"Unpublish":"Publish";
    setStatus("Saved on this device. Publishing did not complete.","local");
    studioToast("Could not change publishing status. Your previous setting was kept.");
  }
}
function deleteProject(id) {
  const p=state.projects.find(x=>x.id===id);if(!p)return;
  if(!confirm('Delete "'+p.name+'"? This cannot be undone.'))return;
  state.projects=state.projects.filter(x=>x.id!==id);writeLocal();
  if(state.cloud&&state.client)state.client.from("studio_projects").delete().eq("id",id).then(()=>{});
  renderProjects();studioToast("Project deleted.");
}
function updateFullscreenButton() {
  const button=$("#studioFullscreen");
  const viewport=$("#studioPreview")?.closest(".studio-viewport");
  if(!button||!viewport)return;
  const active=document.fullscreenElement===viewport||viewport.classList.contains("is-fullscreen-fallback");
  button.textContent=active?"✕ Exit full screen":"⛶ Full screen";
  button.title=active?"Exit full screen":"Open game preview full screen";
  button.setAttribute("aria-label",button.title);
}
async function togglePreviewFullscreen() {
  const viewport=$("#studioPreview")?.closest(".studio-viewport");
  if(!viewport)return;
  if(document.fullscreenElement===viewport) {
    await document.exitFullscreen();
    return;
  }
  if(viewport.classList.contains("is-fullscreen-fallback")) {
    viewport.classList.remove("is-fullscreen-fallback");
    updateFullscreenButton();
    return;
  }
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    await viewport.requestFullscreen();
  } catch(error) {
    viewport.classList.add("is-fullscreen-fallback");
    updateFullscreenButton();
  }
}
function bindEvents() {
  // Delegate this action from the document so it still works after the project list rerenders.
  document.addEventListener("click",event=>{
    const createButton=event.target.closest("#newStudioProject, #emptyStudioCreate");
    if(!createButton)return;
    event.preventDefault();
    openNewProject();
  },true);
  $("#closeNewProject").addEventListener("click",()=>$("#newProjectModal").hidden=true);
  $("#newProjectModal").addEventListener("click",e=>{if(e.target.id==="newProjectModal")$("#newProjectModal").hidden=true});
  $("#newProjectForm").addEventListener("submit",createFromForm);
  $("#create3DEngineProject")?.addEventListener("click",()=>{openNewProject();state.selectedMode="3d";$("#newProjectName").value="My 3D World";$("[data-project-mode]").forEach(b=>b.classList.toggle("selected",b.dataset.projectMode==="3d"));});
  $$("[data-project-mode]").forEach(b=>b.addEventListener("click",()=>{state.selectedMode=b.dataset.projectMode;$$("[data-project-mode]").forEach(x=>x.classList.toggle("selected",x===b))}));
  $("#studioProjectGrid").addEventListener("click",e=>{
    const open=e.target.closest("[data-open-project]");if(open){const p=state.projects.find(x=>x.id===open.dataset.openProject);if(p)showEditor(p);return}
    const del=e.target.closest("[data-delete-project]");if(del)deleteProject(del.dataset.deleteProject);
    
  });
  $("#studioCommunityGrid").addEventListener("click",e=>{const b=e.target.closest("[data-fork-project]");if(!b)return;const p=state.community.find(x=>x.id===b.dataset.forkProject);if(p)showEditor(p,true)});
  $("#studioBack").addEventListener("click",showDashboard);
  $("#studioRun").addEventListener("click",runCurrent);
  $("#studioRefresh").addEventListener("click",runCurrent);
  $("#studioFullscreen").addEventListener("click",togglePreviewFullscreen);
  document.addEventListener("fullscreenchange",updateFullscreenButton);
  $("#studioSave").addEventListener("click",()=>saveCurrent(true));
  $("#studioPublish").addEventListener("click",togglePublish);
  $("#studioCode").addEventListener("input",()=>{updateLineCount();debounceSave()});
  $("#studioProjectName").addEventListener("input",debounceSave);
  $("#studioProjectName").addEventListener("change",syncCurrentFromEditor);
  $("#studioResetCode").addEventListener("click",()=>{if(!state.current||state.readOnly)return;if(confirm("Reset this script to its starter code? Your changes to the script will be replaced.")){ $("#studioCode").value=starters[state.current.mode];updateLineCount();debounceSave();runCurrent()}});
  $$(".studio-tool-group").forEach(group=>group.addEventListener("click",e=>{const b=e.target.closest("[data-insert]");if(b)addSnippet(b.dataset.insert)}));
  document.addEventListener("keydown",e=>{
    if((e.ctrlKey||e.metaKey)&&e.key==="Enter"&&state.current){e.preventDefault();runCurrent();return}
    if(state.current&&state.current.mode==="2d"&&["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","a","d","w","s"," "].includes(e.key)){
      if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();
      $("#studioPreview").contentWindow?.postMessage({type:"av-key",key:e.key,down:true},"*");
    }
    if(e.key==="Escape"&&!$("#newProjectModal").hidden)$("#newProjectModal").hidden=true;
  });
  document.addEventListener("keyup",e=>{
    if(state.current&&state.current.mode==="2d")$("#studioPreview").contentWindow?.postMessage({type:"av-key",key:e.key,down:false},"*");
  });
}
function initNavigation() {
  const studioNav=$('[data-page="studio"]');
  studioNav?.addEventListener("click",()=>{if($("#studioEditor")&&!$("#studioEditor").hidden){}else{renderProjects()}});
}
function init() {
  bindEvents();listenFrame();initNavigation();
  connectCloud();
  // A small set of examples keeps the creation screen useful even before cloud setup.
  renderProjects();
}
function applyVisualCode(code) {
  if(!state.current || state.current.mode!=="3d" || state.readOnly)return false;
  const area=$("#studioCode");
  const startMarker="// --- ARCADE VALLEY VISUAL SCENE: START ---";
  const endMarker="// --- ARCADE VALLEY VISUAL SCENE: END ---";
  const start=area.value.indexOf(startMarker),end=area.value.indexOf(endMarker);
  if(area.value.trim()===starters["3d"].trim()) area.value=code;
  else if(start>=0&&end>=start) area.value=area.value.slice(0,start)+code+area.value.slice(end+endMarker.length);
  else area.value=area.value.replace(/\s*$/,"")+"\n\n"+code;
  updateLineCount();
  debounceSave();
  return true;
}
window.ArcadeValleyStudio={openNewProject,createFromForm,showEditor,runCurrent,saveCurrent,applyVisualCode};
init();
})();
