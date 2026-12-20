(() => {
"use strict";
const SUPABASE_URL = "https://azkwgyvtuuaumlhyaycy.supabase.co";
const SUPABASE_KEY = "sb_publishable_roIhOvUanSYQFUvOXclwQg_IQ8n1lRX";
const LOCAL_KEY = "arcade_valley_studio_projects_v1";
const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const $ = (s,root=document) => root.querySelector(s);
let remoteProjects = [];
let authUser = null;
let client = null;

function shareCodeFromUuid(id) {
  const hex = String(id || "").replace(/-/g,"").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return "";
  let value = BigInt("0x" + hex), code = "";
  while (value > 0n) {
    code = ALPHABET[Number(value % 62n)] + code;
    value = value / 62n;
  }
  return code.padStart(22,"0");
}
function uuidFromShareCode(code) {
  if (!/^[0-9A-Za-z]{22}$/.test(String(code||""))) return null;
  let value = 0n;
  for (const char of code) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) return null;
    value = value * 62n + BigInt(digit);
  }
  const hex = value.toString(16).padStart(32,"0");
  if (hex.length !== 32) return null;
  return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
}
function readLocalProjects() {
  try {
    const data = JSON.parse(localStorage.getItem(LOCAL_KEY)||"[]");
    return Array.isArray(data) ? data.filter(p=>p&&p.id&&p.name) : [];
  } catch { return []; }
}
function escapeText(value) {
  return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function gameUrl(project) {
  const code = shareCodeFromUuid(project.id);
  return code ? location.origin + "/watch?v=" + code : "";
}
function addCard(grid, project, own) {
  const url = gameUrl(project);
  if (!url) return;
  const card = document.createElement("article");
  card.className = "game-card av-created-card";

  const link = document.createElement("a");
  link.className = "av-created-main";
  link.href = "/watch?v=" + shareCodeFromUuid(project.id);
  link.setAttribute("aria-label","Play " + project.name);

  const art = document.createElement("div");
  art.className = "game-art av-user-art";
  const emoji = document.createElement("span");
  emoji.className = "art-emoji";
  emoji.textContent = project.mode === "3d" ? "🧊" : "🕹️";
  art.appendChild(emoji);

  const body = document.createElement("div");
  body.className = "game-card-body";
  const top = document.createElement("div");
  top.className = "game-card-top";
  const kind = document.createElement("span");
  kind.className = "game-type";
  kind.textContent = project.mode === "3d" ? "3D CREATION" : "2D CREATION";
  const status = document.createElement("span");
  status.className = "game-tag";
  status.textContent = own ? (project.is_public ? "PUBLISHED" : "PRIVATE") : "COMMUNITY";
  top.append(kind,status);

  const title = document.createElement("h3");
  title.textContent = project.name;
  const description = document.createElement("p");
  description.textContent = own
    ? (project.is_public ? "Your published game. Open it or share its link." : "Your game. Publish it in Studio so everyone can play.")
    : "A game made by an Arcade Valley creator.";
  const footer = document.createElement("div");
  footer.className = "game-card-footer";
  const idLabel = document.createElement("span");
  idLabel.className = "game-best";
  idLabel.textContent = "ID · " + shareCodeFromUuid(project.id);
  const playLabel = document.createElement("span");
  playLabel.className = "game-play";
  playLabel.textContent = "Play ↗";
  footer.append(idLabel,playLabel);
  body.append(top,title,description,footer);
  link.append(art,body);

  const actions = document.createElement("div");
  actions.className = "av-card-actions";
  const info = document.createElement("small");
  info.textContent = own
    ? (project.is_public ? "LINK READY TO SHARE" : "ONLY YOUR ACCOUNT CAN OPEN THIS LINK")
    : "PUBLIC GAME LINK";
  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Copy link";
  copy.addEventListener("click",async()=>{
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = "Copied!";
      setTimeout(()=>copy.textContent="Copy link",1400);
    } catch {
      window.prompt("Copy this game link:",url);
    }
  });
  actions.append(info,copy);
  card.append(link,actions);
  grid.appendChild(card);
}
function renderCatalog() {
  const local = readLocalProjects();
  const mine = new Map(local.map(p=>[p.id,p]));
  for (const p of remoteProjects) {
    if (authUser && p.owner_id === authUser.id) {
      mine.set(p.id,{...mine.get(p.id),...p});
    }
  }
  const myGames = [...mine.values()];
  const mineIds = new Set(myGames.map(p=>p.id));
  const community = remoteProjects.filter(p=>p.is_public && !mineIds.has(p.id));

  const targets = [
    ["homeMyGamesSection","homeMyGamesGrid",myGames],
    ["gamesMyGamesSection","gamesMyGamesGrid",myGames],
    ["homeCommunitySection","homeCommunityGrid",community],
    ["gamesCommunitySection","gamesCommunityGrid",community]
  ];
  for (const [sectionId,gridId,list] of targets) {
    const section=$("#"+sectionId),grid=$("#"+gridId);
    if (!section || !grid) continue;
    grid.replaceChildren();
    section.hidden = list.length === 0;
    list.slice(0,gridId.startsWith("home")?4:100).forEach(p=>addCard(grid,p,mineIds.has(p.id)));
  }
}
let refreshCounter = 0;
async function refreshCatalog() {
  renderCatalog();
  const request = ++refreshCounter;
  if (!client) return;
  try {
    const {data:{session}} = await client.auth.getSession();
    authUser = session?.user || null;
    const {data,error} = await client
      .from("studio_projects")
      .select("id,owner_id,name,mode,code,is_public,created_at,updated_at")
      .order("updated_at",{ascending:false})
      .limit(100);
    if (error) throw error;
    if (request !== refreshCounter) return;
    remoteProjects = data || [];
    renderCatalog();
  } catch {
    // Local creations stay available if cloud access is offline or not configured.
  }
}
async function copyText(text,button) {
  try { await navigator.clipboard.writeText(text); button.textContent="Copied!"; }
  catch { window.prompt("Copy this game link:",text); }
}
function runnerDocument(project) {
  const mode = project.mode === "3d" ? "3d" : "2d";
  const safeCode = String(project.code||"").replace(/<\/script/gi,"<\\/script");
  const start = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#111827}canvas{display:block;width:100%;height:100%}</style></head><body><canvas id="game"></canvas>';
  if (mode === "2d") {
    const lines = [
      'const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");',
      'let bg="#111827",updates=[],clicks=[],keys={},last=0;',
      'const arcade={width:800,height:480,keys,setBackground(c){bg=c},rect(x,y,w,h,c="#a78bfa"){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)},circle(x,y,r,c="#a78bfa"){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()},text(t,x,y,size=20,c="#fff"){ctx.fillStyle=c;ctx.font="600 "+size+"px system-ui";ctx.fillText(String(t),x,y)},onUpdate(fn){if(typeof fn==="function")updates.push(fn)},onClick(fn){if(typeof fn==="function")clicks.push(fn)},log(...args){parent.postMessage({type:"av-watch-log",message:args.map(String).join(" ")},"*")}};',
      'function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(r.width*d));canvas.height=Math.max(1,Math.floor(r.height*d));ctx.setTransform(d,0,0,d,0,0);arcade.width=r.width;arcade.height=r.height;}',
      'resize();new ResizeObserver(resize).observe(canvas);',
      'canvas.addEventListener("click",e=>{const r=canvas.getBoundingClientRect(),p={x:e.clientX-r.left,y:e.clientY-r.top};clicks.forEach(fn=>{try{fn(p)}catch(err){parent.postMessage({type:"av-watch-error",message:err.message||String(err)},"*")}})});',
      'addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true});addEventListener("keyup",e=>{keys[e.key.toLowerCase()]=false});',
      'try{(function(arcade){',
      safeCode,
      '})(arcade);parent.postMessage({type:"av-watch-running"},"*")}catch(err){parent.postMessage({type:"av-watch-error",message:err.message||String(err)},"*")}',
      'function frame(now){const dt=Math.min((now-last)/1000||0,.05);last=now;ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.clientWidth,canvas.clientHeight);for(const fn of updates){try{fn(dt)}catch(err){parent.postMessage({type:"av-watch-error",message:err.message||String(err)},"*");updates=[];break}}requestAnimationFrame(frame)}requestAnimationFrame(frame);'
    ];
    return start + "<script>\n" + lines.join("\n") + "\n</script></body></html>";
  }
  const lines = [
    'const canvas=document.getElementById("game");',
    'try{',
    'const THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js");',
    'const scene=new THREE.Scene();scene.background=new THREE.Color("#111827");',
    'const camera=new THREE.PerspectiveCamera(55,1,.1,100);let distance=7,angle=.65,elevation=.38;',
    'function placeCamera(){camera.position.set(Math.sin(angle)*distance,Math.max(.2,Math.sin(elevation)*distance),Math.cos(angle)*distance);camera.lookAt(0,0,0)}placeCamera();',
    'const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));',
    'scene.add(new THREE.HemisphereLight(0xffffff,0x526078,2));const light=new THREE.DirectionalLight(0xffffff,2.2);light.position.set(4,7,5);scene.add(light);',
    'const updates=[];const arcade={THREE,scene,camera,setBackground(c){scene.background=new THREE.Color(c)},addBox(x=0,y=.5,z=0,color="#a78bfa",size=1){const m=new THREE.Mesh(new THREE.BoxGeometry(size,size,size),new THREE.MeshStandardMaterial({color}));m.position.set(x,y,z);m.castShadow=true;scene.add(m);return m},addSphere(x=0,y=.5,z=0,color="#ffad72",radius=.55){const m=new THREE.Mesh(new THREE.SphereGeometry(radius,24,18),new THREE.MeshStandardMaterial({color,roughness:.5}));m.position.set(x,y,z);scene.add(m);return m},addGround(color="#26334a"){const m=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color}));m.rotation.x=-Math.PI/2;m.position.y=-.02;scene.add(m);return m},addLight(color=0xffffff,intensity=1){const l=new THREE.PointLight(color,intensity,30);l.position.set(2,4,2);scene.add(l);return l},onUpdate(fn){if(typeof fn==="function")updates.push(fn)},log(...args){parent.postMessage({type:"av-watch-log",message:args.map(String).join(" ")},"*")}};',
    'const resize=()=>{const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe(canvas);resize();',
    'let dragging=false,lastX=0,lastY=0;canvas.addEventListener("pointerdown",e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener("pointerup",()=>dragging=false);canvas.addEventListener("pointercancel",()=>dragging=false);canvas.addEventListener("pointermove",e=>{if(!dragging)return;angle-=(e.clientX-lastX)*.008;elevation=Math.max(-.1,Math.min(1.35,elevation+(e.clientY-lastY)*.006));lastX=e.clientX;lastY=e.clientY;placeCamera()});canvas.addEventListener("wheel",e=>{distance=Math.max(3,Math.min(16,distance+e.deltaY*.008));placeCamera()},{passive:true});',
    'try{(function(arcade){',
    safeCode,
    '})(arcade);parent.postMessage({type:"av-watch-running"},"*")}catch(err){parent.postMessage({type:"av-watch-error",message:err.message||String(err)},"*")}',
    'let last=0;function frame(now){const dt=Math.min((now-last)/1000||0,.05);last=now;for(const fn of updates){try{fn(dt)}catch(err){parent.postMessage({type:"av-watch-error",message:err.message||String(err)},"*");updates.length=0;break}}renderer.render(scene,camera);requestAnimationFrame(frame)}requestAnimationFrame(frame);',
    '}catch(err){parent.postMessage({type:"av-watch-error",message:"Could not start the 3D game: "+(err.message||String(err))},"*")}'
  ];
  return start + '<script type="module">\n' + lines.join("\n") + "\n</script></body></html>";
}
function showWatchShell() {
  document.body.classList.add("av-watch-mode");
  const root=document.createElement("div");
  root.className="av-watch-root";
  root.id="avWatchRoot";
  root.innerHTML='<header class="av-watch-header"><a href="/" class="av-watch-brand" style="color:inherit;text-decoration:none">ARCADE <b>VALLEY</b></a><div class="av-watch-actions"><button type="button" id="avWatchCopy">Copy game link</button><a href="/">← Back to arcade</a></div></header><main class="av-watch-content"><div class="av-watch-title-row"><div><h1 id="avWatchTitle">Loading game…</h1><p id="avWatchDescription">Opening this Arcade Valley creation.</p></div></div><div class="av-watch-stage"><iframe id="avWatchFrame" title="Arcade Valley game" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe><div class="av-watch-status" id="avWatchStatus">Loading game…</div></div><footer class="av-watch-footer"><span>Made with Arcade Valley Studio.</span><span>GAME ID · <code id="avWatchId"></code></span></footer></main>';
  document.body.appendChild(root);
}
function showWatchError(message) {
  const status=$("#avWatchStatus");
  if(status){status.hidden=false;status.textContent=message;}
}
async function openSharedGame() {
  const code=new URLSearchParams(location.search).get("v")||"";
  showWatchShell();
  $("#avWatchId").textContent=code||"INVALID";
  $("#avWatchCopy").addEventListener("click",async()=>{
    const b=$("#avWatchCopy");
    try{await navigator.clipboard.writeText(location.href);b.textContent="Copied!";setTimeout(()=>b.textContent="Copy game link",1400);}
    catch{window.prompt("Copy this game link:",location.href);}
  });
  const uuid=uuidFromShareCode(code);
  if(!uuid){showWatchError("That game link is not valid.");return;}
  let project=readLocalProjects().find(p=>String(p.id).toLowerCase()===uuid.toLowerCase())||null;
  const isLocalProject=!!project;
  let sessionUserId=null;
  if(!project){
    try{
      if(!window.supabase?.createClient)throw new Error("The game service is unavailable.");
      const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      const {data:{session}}=await db.auth.getSession();
      sessionUserId=session?.user?.id||null;
      const {data,error}=await db.from("studio_projects").select("id,owner_id,name,mode,code,is_public,created_at").eq("id",uuid).maybeSingle();
      if(error)throw error;
      if(!data)throw new Error("This game was not found. It may be private or unpublished.");
      if(!data.is_public&&data.owner_id!==session?.user?.id)throw new Error("This game is private. Ask its creator to publish it in Studio.");
      project=data;
    }catch(error){showWatchError(error?.message||"Could not load this game.");return;}
  }
  if(!project.is_public&&!isLocalProject&&project.owner_id!==sessionUserId){
    showWatchError("This game is private. Publish it in Studio so other players can open this link.");return;
  }
  $("#avWatchTitle").textContent=project.name||"Untitled game";
  $("#avWatchDescription").textContent=(project.mode==="3d"?"3D game":"2D game")+" · Play this Arcade Valley creation.";
  const frame=$("#avWatchFrame");
  window.addEventListener("message",event=>{
    if(event.source!==frame.contentWindow)return;
    const data=event.data||{};
    if(data.type==="av-watch-error")showWatchError("Game error: "+String(data.message||"Unknown error").slice(0,300));
    if(data.type==="av-watch-running")$("#avWatchStatus").hidden=true;
  });
  frame.srcdoc=runnerDocument(project);
}
function initCatalog() {
  refreshCatalog();
  window.addEventListener("av-projects-changed",refreshCatalog);
  if (window.supabase?.createClient) {
    try { client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}); }
    catch { client=null; }
  }
  if(client) refreshCatalog();
}
if (location.pathname.replace(/\/+$/,"")==="/watch") openSharedGame();
else initCatalog();
})();