"use strict";
(() => {
const THREE_URLS=["https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js","https://unpkg.com/three@0.160.1/build/three.module.js","https://esm.sh/three@0.160.1"];
const $=s=>{const e=document.querySelector(s);if(!e)throw new Error("Missing page element: "+s);return e};
const queryAll=s=>Array.from(document.querySelectorAll(s));
const W=72,H=72,VW=480,VH=300,T=1,SAVE_KEY="pixazy_elderglen_3d_v1";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(x,z,a,b)=>Math.hypot(x-a,z-b);
let THREE,renderer,scene,camera,hemi,sun,waterMaterial,playerModel,lanternLight;
let toastTimer=0,lastFrame=0,audio=null;
const G={seed:0,tiles:[],nodes:[],buildings:[],wisps:[],p:{x:36.5,z:36.5,spirit:100,hunger:100,energy:100,homeX:36.5,homeZ:36.5},bag:{wood:0,fiber:0,stone:0,berries:0,crystals:0,meals:0,lantern:false,mushrooms:0},day:1,hour:8,started:false,paused:false,sound:true,lantern:false,rest:false,keys:Object.create(null),camTarget:null,camOffset:null,cameraMode:"overview",selectedSlot:0,inventorySelection:"wood",facingYaw:0,cameraYaw:0,cameraPitch:.74,cameraZoom:1,overviewCamera:null,walkCamera:null,moveVX:0,moveVZ:0,moveBlend:0,walkPhase:0,jumpY:0,jumpVelocity:0,jumpQueued:false,lookPointerId:null,lastLookX:0,lastLookY:0,wispTimer:0,hud:0,save:0,quests:[false,false,false,false]};
const R=(()=>{let s=1;return{seed(n){s=n>>>0||1},next(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}})();
const colors=["#719b68","#557d65","#c7b17b","#47798b","#8ab49a","#b99b70"];
const mats={};
function say(t){const e=$("#worldMessage");e.textContent=t;e.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove("show"),2300)}
function toast(t){const e=$("#toast");e.textContent=t;e.classList.add("show");setTimeout(()=>e.classList.remove("show"),2200)}
function beep(freq){if(!G.sound)return;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;audio=audio||new A();if(audio.state==="suspended")audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type="square";o.frequency.value=freq||520;g.gain.setValueAtTime(.0001,audio.currentTime);g.gain.exponentialRampToValueAtTime(.022,audio.currentTime+.012);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.09);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.1)}catch(e){}}
function material(color,roughness=1,extra={}){return new THREE.MeshStandardMaterial(Object.assign({color,roughness,flatShading:true},extra))}
function box(parent,x,y,z,sx,sy,sz,mat){const mesh=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);mesh.position.set(x,y,z);mesh.castShadow=false;mesh.receiveShadow=false;parent.add(mesh);return mesh}
function clearGroup(group){while(group.children.length){group.remove(group.children[0])}}
function init3D(){
const canvas=$("#worldCanvas");
renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:"high-performance"});
renderer.setPixelRatio(1);renderer.setSize(VW,VH,false);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
scene=new THREE.Scene();scene.background=new THREE.Color("#8ec1ae");scene.fog=new THREE.Fog("#8ec1ae",23,52);
const aspect=VW/VH,viewHeight=17.5;
G.overviewCamera=new THREE.OrthographicCamera(-viewHeight*aspect/2,viewHeight*aspect/2,viewHeight/2,-viewHeight/2,.1,120);camera=G.overviewCamera;G.walkCamera=new THREE.PerspectiveCamera(68,aspect,.08,120);
hemi=new THREE.HemisphereLight("#d9edce","#496149",1.15);scene.add(hemi);
sun=new THREE.DirectionalLight("#fff0cf",1.25);sun.position.set(-16,28,13);scene.add(sun);
const fill=new THREE.DirectionalLight("#9ec8d0",.28);fill.position.set(10,12,-18);scene.add(fill);
mats.grass=material("#719b68");mats.lush=material("#557d65");mats.sand=material("#c7b17b");mats.water=material("#47798b",.5,{roughness:.55,metalness:.03});mats.path=material("#b99b70");mats.trunk=material("#71543e");mats.leaf=material("#3d684e");mats.leaf2=material("#56845c");mats.rock=material("#687b7b");mats.rockLight=material("#98aaa0");mats.berryLeaf=material("#47764e");mats.berry=material("#d86f7d");mats.crystal=material("#6cc7ca",.35,{emissive:"#225f70",emissiveIntensity:.55});mats.mushroom=material("#d9a2b1");mats.stem=material("#d9c9a8");mats.playerBody=material("#a6c77b");mats.playerCloth=material("#e3d8b4");mats.skin=material("#d5a17d");mats.hair=material("#514235");mats.boot=material("#40576a");mats.fire=material("#ff9b58",.3,{emissive:"#ff6a28",emissiveIntensity:1.4});mats.flameCore=material("#ffe29a",.25,{emissive:"#ffb34e",emissiveIntensity:1.7});mats.tent=material("#a7b978");mats.tentEdge=material("#d7c28e");mats.wisp=material("#9de8dc",.3,{emissive:"#58c8cf",emissiveIntensity:1.5});
G.camTarget=new THREE.Vector3();G.camOffset=new THREE.Vector3(13.5,18,13.5);
lanternLight=new THREE.PointLight("#f5d990",0,7,2);scene.add(lanternLight);
const ground=new THREE.Group();ground.name="terrain";scene.add(ground);G.groundGroup=ground;
G.nodeGroup=new THREE.Group();scene.add(G.nodeGroup);G.buildingGroup=new THREE.Group();scene.add(G.buildingGroup);G.wispGroup=new THREE.Group();scene.add(G.wispGroup);
playerModel=makePlayer();scene.add(playerModel.group);setCameraMode(G.cameraMode,false);
}
function makePlayer(){
const group=new THREE.Group();const legs=new THREE.Group();group.add(legs);
box(group,-.03,.94,0,.54,.67,.38,mats.playerBody);
box(group,-.03,1.48,0,.48,.48,.43,mats.skin);
box(group,-.03,1.72,-.01,.52,.2,.46,mats.hair);
box(group,-.29,1.43,0,.13,.34,.18,mats.hair);
box(group,-.15,1.0,-.205,.23,.34,.035,mats.playerCloth);
const leftLeg=box(legs,-.16,.34,0,.2,.48,.22,mats.boot),rightLeg=box(legs,.1,.34,0,.2,.48,.22,mats.boot);
const leftArm=box(group,-.4,.95,0,.16,.47,.18,mats.skin),rightArm=box(group,.34,.95,0,.16,.47,.18,mats.skin);
return{group,legs,leftLeg,rightLeg,leftArm,rightArm,moving:false};
}
function resetWorldObjects(){clearGroup(G.groundGroup);clearGroup(G.nodeGroup);clearGroup(G.buildingGroup);clearGroup(G.wispGroup);G.nodes=[];G.buildings=[];G.wisps=[]}
function makeTerrain(){
const buckets=[[],[],[],[],[],[]];
for(let z=0;z<H;z++)for(let x=0;x<W;x++)buckets[G.tiles[z][x]].push({x,z});
const geo=new THREE.BoxGeometry(1,.28,1),dummy=new THREE.Object3D();
for(let type=0;type<buckets.length;type++){
const list=buckets[type];if(!list.length)continue;
const mesh=new THREE.InstancedMesh(geo,mats[type===0?"grass":type===1?"sand":type===2?"water":type===3?"lush":type===4?"grass":"path"],list.length);
mesh.receiveShadow=false;
list.forEach((p,i)=>{dummy.position.set(p.x+.5,type===2?-.2:-.14,p.z+.5);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);const base=new THREE.Color(colors[type]||colors[0]);const shade=.88+R.next()*.22;base.multiplyScalar(shade);mesh.setColorAt(i,base)});
mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;G.groundGroup.add(mesh);
}
}
function makeResource(node){
const group=new THREE.Group();group.position.set(node.x+.5,0,node.y+.5);node.group=group;
if(node.type==="tree"){
box(group,0,.48,0,.3,.96,.3,mats.trunk);
box(group,0,1.2,0,1.02,.88,1.02,mats.leaf);
box(group,-.04,1.83,.02,.76,.7,.76,mats.leaf2);
box(group,.15,1.36,-.12,.34,.32,.34,mats.leaf2);
}else if(node.type==="rock"){
box(group,0,.23,0,.78,.46,.7,mats.rock);
box(group,-.12,.48,-.02,.54,.42,.56,mats.rockLight);
box(group,.23,.4,.14,.34,.3,.33,mats.rock);
}else if(node.type==="berry"){
box(group,0,.28,0,.85,.52,.72,mats.berryLeaf);
box(group,-.2,.55,0,.42,.35,.42,mats.leaf2);
box(group,.19,.52,.1,.38,.34,.38,mats.leaf2);
box(group,-.2,.47,-.19,.14,.14,.14,mats.berry);
box(group,.19,.43,.23,.14,.14,.14,mats.berry);
box(group,.04,.26,.29,.13,.13,.13,mats.berry);
}else if(node.type==="crystal"){
const crystalGeo=new THREE.OctahedronGeometry(.38,0);
const crystal=new THREE.Mesh(crystalGeo,mats.crystal);crystal.position.set(0,.48,0);group.add(crystal);
const small=new THREE.Mesh(new THREE.OctahedronGeometry(.22,0),mats.crystal);small.position.set(.27,.29,.12);group.add(small);
}else{
box(group,0,.19,0,.2,.38,.2,mats.stem);
box(group,0,.43,0,.65,.27,.58,mats.mushroom);
box(group,-.13,.54,0,.26,.14,.27,mats.mushroom);
}
G.nodeGroup.add(group);
}
function makeBuilding(building){
const group=new THREE.Group();group.position.set(building.x+.5,0,building.y+.5);building.group=group;
if(building.type==="campfire"){
box(group,-.19,.09,0,.72,.16,.19,mats.trunk).rotation.y=.25;
box(group,.19,.09,0,.72,.16,.19,mats.trunk).rotation.y=-.25;
const flame=new THREE.Mesh(new THREE.ConeGeometry(.2,.65,4),mats.fire);flame.position.y=.47;group.add(flame);building.flame=flame;
const core=new THREE.Mesh(new THREE.ConeGeometry(.1,.38,4),mats.flameCore);core.position.y=.43;group.add(core);
const light=new THREE.PointLight("#ffb867",1.1,6,2);light.position.y=.7;group.add(light);building.light=light;
}else{
const base=box(group,0,.35,0,1.1,.7,.95,mats.tent);
const roof=new THREE.Mesh(new THREE.ConeGeometry(.83,.94,4),mats.tentEdge);roof.rotation.y=Math.PI/4;roof.position.y=.88;group.add(roof);
box(group,0,.25,-.486,.34,.5,.03,mats.trunk);
}
G.buildingGroup.add(group);
}
function makeWisp(){
const group=new THREE.Group();const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.24,0),mats.wisp);group.add(orb);
const glow=new THREE.PointLight("#86e6df",.5,3,2);group.add(glow);
return{group,phase:R.next()*6.28,x:0,z:0};
}
function generateWorld(seed){
resetWorldObjects();G.seed=seed>>>0;R.seed(G.seed);G.tiles=[];
for(let z=0;z<H;z++){const row=[];for(let x=0;x<W;x++){
const dx=(x-36)/37,dz=(z-36)/37,r=Math.hypot(dx,dz),wave=Math.sin(x*.23+seed*.00003)*.035+Math.cos(z*.19-seed*.00002)*.035,n=R.next();let t=0;
if(r>.99+wave)t=2;else if(r>.88+wave)t=1;else if(n>.9)t=4;else if(n<.1)t=3;
const pathX=36+(z-36)*.19+Math.sin(z*.17)*2;if(Math.abs(x-pathX)<.85&&t!==2)t=5;
if((x-17)*(x-17)+(z-18)*(z-18)<12&&t!==1)t=2;
if((x-53)*(x-53)+(z-22)*(z-22)<8&&t!==1)t=2;
row.push(t);
}G.tiles.push(row)}
G.p={x:36.5,z:36.5,spirit:100,hunger:100,energy:100,homeX:36.5,homeZ:36.5};G.facingYaw=0;G.moveVX=0;G.moveVZ=0;G.moveBlend=0;G.jumpY=0;G.jumpVelocity=0;G.jumpQueued=false;G.facingYaw=0;
G.bag={wood:0,fiber:0,stone:0,berries:0,crystals:0,meals:0,lantern:false,mushrooms:0};
G.day=1;G.hour=8;G.quests=[false,false,false,false];G.lantern=false;G.rest=false;G.wispTimer=8;G.camTarget.set(G.p.x,0,G.p.z);
for(let z=0;z<H;z++)for(let x=0;x<W;x++){
if([1,2].includes(G.tiles[z][x])||dist(x,z,36,36)<5)continue;
const n=R.next();let type=null;
if(n<.043)type="tree";else if(n<.062)type="rock";else if(n<.086)type="berry";else if(n<.09&&x>43)type="crystal";else if(n<.105)type="mushroom";
if(type){const node={x,z,type,on:true,respawn:0,phase:R.next()*6.28};G.nodes.push(node);makeResource(node)}
}
makeTerrain();G.camTarget.set(G.p.x,0,G.p.z);updateCamera(0,true);$("#seedLabel").textContent=G.seed.toString(36).toUpperCase().slice(-6);
if(playerModel)playerModel.group.position.set(G.p.x,0,G.p.z);
hud();drawMiniMap();
}
function tileAt(x,z){x=Math.floor(x);z=Math.floor(z);if(x<0||z<0||x>=W||z>=H)return 2;return G.tiles[z][x]}
function blocks(node){return node.on&&["tree","rock","crystal"].includes(node.type)}
function canMove(x,z){if(tileAt(x,z)===2)return false;for(const n of G.nodes)if(blocks(n)&&dist(x,z,n.x+.5,n.y+.5)<.58)return false;return true}
function nearestNode(max=1.55){let found=null,best=max;for(const n of G.nodes){if(!n.on)continue;const d=dist(G.p.x,G.p.z,n.x+.5,n.y+.5);if(d<best){found=n;best=d}}return found}
function nearestBuilding(type,max=2){let found=null,best=max;for(const b of G.buildings){if(type&&b.type!==type)continue;const d=dist(G.p.x,G.p.z,b.x+.5,b.y+.5);if(d<best){found=b;best=d}}return found}
function update(dt){
if(!G.started||G.paused||!$("#craftModal").hidden)return;
const p=G.p;
const side=(G.keys.d||G.keys.arrowright?1:0)-(G.keys.a||G.keys.arrowleft?1:0);
const forward=(G.keys.w||G.keys.arrowup?1:0)-(G.keys.s||G.keys.arrowdown?1:0);
const moveYaw=G.cameraMode==="overview"?Math.PI/4+G.cameraYaw:G.cameraYaw;
let dx=-Math.sin(moveYaw)*forward+Math.cos(moveYaw)*side;
let dz=-Math.cos(moveYaw)*forward-Math.sin(moveYaw)*side;
const inputLength=Math.hypot(dx,dz),hasInput=inputLength>.001;
if(hasInput){dx/=inputLength;dz/=inputLength}
const sprinting=hasInput&&G.keys.shift&&p.energy>1,targetSpeed=sprinting?6.1:4.15;
const response=1-Math.exp(-(hasInput?14:10)*dt);
G.moveVX+=((hasInput?dx*targetSpeed:0)-G.moveVX)*response;
G.moveVZ+=((hasInput?dz*targetSpeed:0)-G.moveVZ)*response;
const nx=p.x+G.moveVX*dt,nz=p.z+G.moveVZ*dt;
if(Math.abs(G.moveVX)>.001){if(canMove(nx,p.z))p.x=nx;else G.moveVX=0}
if(Math.abs(G.moveVZ)>.001){if(canMove(p.x,nz))p.z=nz;else G.moveVZ=0}
const speed=Math.hypot(G.moveVX,G.moveVZ),moving=speed>.18;
if(moving){
const targetYaw=Math.atan2(-G.moveVX,-G.moveVZ);
const yawDelta=Math.atan2(Math.sin(targetYaw-playerModel.group.rotation.y),Math.cos(targetYaw-playerModel.group.rotation.y));
playerModel.group.rotation.y+=yawDelta*(1-Math.exp(-13*dt));G.facingYaw=playerModel.group.rotation.y;G.rest=false;
}
if(sprinting&&moving)p.energy=Math.max(0,p.energy-dt*6.5);
else if(G.rest&&nearestBuilding("campfire",2.5)){p.energy=Math.min(100,p.energy+dt*13);p.spirit=Math.min(100,p.spirit+dt*1.7)}
else{G.rest=false;p.energy=Math.min(100,p.energy+dt*.8)}
if(G.jumpQueued&&G.jumpY<=.001){G.jumpVelocity=5.3;G.jumpQueued=false}
if(G.jumpY>0||G.jumpVelocity>0){G.jumpY+=G.jumpVelocity*dt;G.jumpVelocity-=14*dt;if(G.jumpY<=0){G.jumpY=0;G.jumpVelocity=0}}
if(G.lantern&&night())p.energy=Math.max(0,p.energy-dt*.13);
p.hunger=Math.max(0,p.hunger-dt*.018);if(p.hunger<=0){p.spirit=Math.max(0,p.spirit-dt*.22);p.energy=Math.max(0,p.energy-dt*.4)}
G.hour+=dt*.055;if(G.hour>=24){G.hour-=24;G.day++;say("A new day begins in Elderglen.");G.nodes.forEach(n=>{if(!n.on&&n.respawn&&G.day>=n.respawn){n.on=true;n.group.visible=true}});checkQuests()}
G.nodes.forEach(n=>{if(!n.on&&n.respawn&&G.day>=n.respawn){n.on=true;n.group.visible=true}});
updateWisps(dt);
if(p.spirit<=0){p.spirit=55;p.energy=35;p.x=p.homeX;p.z=p.homeZ;G.jumpY=0;G.jumpVelocity=0;G.wisps.forEach(w=>G.wispGroup.remove(w.group));G.wisps=[];say("The forest guides you safely back to camp. Take a moment to rest.")}
G.moveBlend+=((moving?1:0)-G.moveBlend)*(1-Math.exp(11*dt));G.walkPhase+=dt*(sprinting?12:8);
const stride=Math.sin(G.walkPhase)*.58*G.moveBlend,bob=Math.abs(Math.sin(G.walkPhase*2))*.035*G.moveBlend;
playerModel.group.position.set(p.x,G.jumpY+bob,p.z);playerModel.moving=moving;
playerModel.leftLeg.rotation.x=stride;playerModel.rightLeg.rotation.x=-stride;
playerModel.leftArm.rotation.x=-stride*.55;playerModel.rightArm.rotation.x=stride*.55;
updateCamera(dt);
lanternLight.position.set(p.x+.35,1.2+G.jumpY,p.z+.15);lanternLight.intensity=G.lantern&&G.bag.lantern?1.5:0;
for(const b of G.buildings)if(b.type==="campfire"&&b.flame){b.flame.scale.setScalar(1+Math.sin(performance.now()/110)*.09);b.light.intensity=.85+Math.sin(performance.now()/170)*.2}
G.hud+=dt;G.save+=dt;if(G.hud>.2){hud();G.hud=0}if(G.save>12){saveGame();G.save=0}
}

function updateWisps(dt){
if(!night()){G.wisps.forEach(w=>G.wispGroup.remove(w.group));G.wisps=[];return}
G.wispTimer-=dt;if(G.wispTimer<=0&&G.wisps.length<4){G.wispTimer=8+R.next()*9;for(let i=0;i<15;i++){const a=R.next()*Math.PI*2,r=9+R.next()*5,x=clamp(Math.floor(G.p.x+Math.cos(a)*r),2,W-3),z=clamp(Math.floor(G.p.z+Math.sin(a)*r),2,H-3);if(tileAt(x,z)!==2){const w=makeWisp();w.x=x+.5;w.z=z+.5;w.group.position.set(w.x,.75,w.z);G.wisps.push(w);G.wispGroup.add(w.group);break}}}
for(let i=G.wisps.length-1;i>=0;i--){const w=G.wisps[i],dx=G.p.x-w.x,dz=G.p.z-w.z,d=Math.hypot(dx,dz)||1;w.phase+=dt*2;const lit=(G.lantern&&G.bag.lantern&&d<6)||G.buildings.some(b=>b.type==="campfire"&&dist(b.x+.5,b.y+.5,w.x,w.z)<4);const dir=lit?-1:d<13?1:0,speed=lit?2.1:.7;w.x+=dx/d*speed*dir*dt+Math.sin(w.phase)*.18*dt;w.z+=dz/d*speed*dir*dt+Math.cos(w.phase*.7)*.18*dt;w.group.position.set(w.x,.8+Math.sin(w.phase*2)*.12,w.z);if(d<.62&&!lit){G.wispGroup.remove(w.group);G.wisps.splice(i,1);G.p.spirit=Math.max(0,G.p.spirit-18);G.p.energy=Math.max(0,G.p.energy-13);G.p.x=G.p.homeX;G.p.z=G.p.homeZ;say("A dusk wisp startled you. Your camp is a safe place to recover.")}}
}
function interact(){
if(!G.started||G.paused||!$("#craftModal").hidden)return;
const n=nearestNode();
if(n){if(G.p.energy<3){say("You're tired. Rest near a campfire first.");return}
G.p.energy=Math.max(0,G.p.energy-3);n.on=false;n.group.visible=false;n.respawn=G.day+(n.type==="berry"?1:3);
const drops={tree:{wood:3,fiber:1},rock:{stone:3},berry:{berries:2},crystal:{crystals:1},mushroom:{mushrooms:1}}[n.type];Object.entries(drops).forEach(([k,v])=>G.bag[k]+=v);
say(({tree:"Gathered 3 wood and 1 fiber.",rock:"Collected 3 stone.",berry:"Picked 2 sweet berries.",crystal:"Found a glowing shard!",mushroom:"Found a mooncap mushroom."})[n.type]);beep(620);checkQuests();hud();saveGame();return}
if(nearestBuilding("campfire",2.3)){G.rest=!G.rest;say(G.rest?"Resting by the fire. Your spirit and energy are returning.":"You leave the warmth of the campfire.");hud();return}
const tent=nearestBuilding("tent",2.1);if(tent){G.p.homeX=tent.x+.5;G.p.homeZ=tent.y+.5;G.hour=7;G.day++;G.p.energy=100;G.p.spirit=100;G.p.hunger=Math.max(25,G.p.hunger);G.wisps.forEach(w=>G.wispGroup.remove(w.group));G.wisps=[];say("You had a peaceful rest. A fresh morning awaits.");checkQuests();saveGame();hud();return}
say("Nothing close enough. Look for trees, rocks and berry bushes.")
}
const recipes=[
{id:"campfire",name:"Campfire",icon:"♨",desc:"A warm home base. Rest nearby to restore spirit and energy.",cost:{wood:5,stone:3},once:true},
{id:"tent",name:"Cozy tent",icon:"⌂",desc:"Set a home point and sleep safely through the night.",cost:{wood:8,fiber:5},once:true},
{id:"lantern",name:"Glow lantern",icon:"✧",desc:"Its gentle light keeps dusk wisps at a distance.",cost:{wood:2,crystals:2},once:true},
{id:"meal",name:"Forest picnic",icon:"✿",desc:"A hearty snack. Eat it to restore hunger and energy.",cost:{berries:3},repeat:true}
];
function canCraft(r){if(r.once&&(r.id==="lantern"?G.bag.lantern:G.buildings.some(b=>b.type===r.id)))return false;return Object.entries(r.cost).every(([k,v])=>G.bag[k]>=v)}
function renderRecipes(){const root=$("#recipeGrid");root.innerHTML="";recipes.forEach(r=>{const card=document.createElement("article");card.className="recipe-card";const icon=document.createElement("div");icon.className="recipe-art";icon.textContent=r.icon;const info=document.createElement("div");info.className="recipe-info";const title=document.createElement("h3"),desc=document.createElement("p"),cost=document.createElement("div");title.textContent=r.name;desc.textContent=r.desc;cost.className="recipe-cost";Object.entries(r.cost).forEach(([k,v])=>{const owned=Number(G.bag[k])||0,chip=document.createElement("span");chip.className=owned>=v?"cost-ready":"cost-missing";chip.textContent=v+" "+k.toUpperCase()+" · HAVE "+owned;cost.appendChild(chip)});info.append(title,desc,cost);const button=document.createElement("button");button.textContent=canCraft(r)?(r.repeat?"MAKE ONE":"CRAFT & PLACE"):(r.once&&(r.id==="lantern"?G.bag.lantern:G.buildings.some(b=>b.type===r.id))?"ALREADY MADE":"NEED MORE SUPPLIES");button.disabled=!canCraft(r);button.addEventListener("click",()=>craft(r.id));card.append(icon,info,button);root.appendChild(card)})}
function findBuildSpot(){const offsets=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1],[2,0],[-2,0],[0,2],[0,-2]];for(const [dx,dz] of offsets){const x=clamp(Math.floor(G.p.x)+dx,1,W-2),z=clamp(Math.floor(G.p.z)+dz,1,H-2);if(tileAt(x,z)===2||G.nodes.some(n=>n.on&&dist(n.x+.5,n.y+.5,x+.5,z+.5)<.75)||G.buildings.some(b=>b.x===x&&b.y===z))continue;return{x,z}}return null}
function craft(id){const recipe=recipes.find(r=>r.id===id);if(!recipe||!canCraft(recipe))return;Object.entries(recipe.cost).forEach(([k,v])=>G.bag[k]-=v);
if(id==="lantern")G.bag.lantern=true;else if(id==="meal")G.bag.meals++;else{const spot=findBuildSpot();if(!spot){say("There isn't a clear place to build nearby.");Object.entries(recipe.cost).forEach(([k,v])=>G.bag[k]+=v);return}const building={type:id,x:spot.x,y:spot.z};G.buildings.push(building);makeBuilding(building);if(id==="tent"){G.p.homeX=spot.x+.5;G.p.homeZ=spot.z+.5}}
$("#craftModal").hidden=true;say(({campfire:"Campfire placed! Rest nearby to recover.",tent:"A cozy tent! This is now your home.",lantern:"Glow lantern crafted. Press L to light it.",meal:"A forest picnic is ready. Press Q to eat."})[id]);beep(760);checkQuests();hud();saveGame()}
function consumeFood(kind){if(kind==="meals"&&G.bag.meals>0){G.bag.meals--;G.p.hunger=Math.min(100,G.p.hunger+38);G.p.energy=Math.min(100,G.p.energy+22);say("A lovely forest picnic. You feel better.");beep(540)}else if(kind==="berries"&&G.bag.berries>0){G.bag.berries--;G.p.hunger=Math.min(100,G.p.hunger+12);say("You ate a handful of sweet berries.");beep(420)}else{say("You do not have any "+(kind==="meals"?"meals":"berries")+" to use.");return false}hud();saveGame();return true}
function eatMeal(){const key=QUICK_ITEMS[G.selectedSlot];if((key==="meals"||key==="berries")&&G.bag[key]>0){consumeFood(key);return}if(G.bag.meals>0)consumeFood("meals");else if(G.bag.berries>0)consumeFood("berries");else say("No snacks in your pockets. Look for berry bushes or craft a picnic.")}
function toggleLantern(){if(!G.bag.lantern){say("You need to craft a glow lantern first.");return}G.lantern=!G.lantern;say(G.lantern?"Lantern on. The dusk wisps keep their distance.":"Lantern tucked away.");beep(G.lantern?700:430)}
function checkQuests(){const b=G.bag,fire=G.buildings.some(x=>x.type==="campfire"),tent=G.buildings.some(x=>x.type==="tent"),sets=[[b.wood>=5,b.stone>=3],[fire],[b.crystals>=2,!!b.lantern],[tent]];sets.forEach((list,i)=>{if(list.every(Boolean)&&!G.quests[i]){G.quests[i]=true;b.berries+=i===0?3:i===1?2:i===2?3:0;if(i===3)b.meals++;say("Journal chapter complete! A little reward is yours.");beep(880)}});renderQuest()}
function renderQuest(){const b=G.bag,fire=G.buildings.some(x=>x.type==="campfire"),tent=G.buildings.some(x=>x.type==="tent"),all=[["Gather 5 wood",b.wood>=5],["Collect 3 stone",b.stone>=3],["Build your first campfire",fire],["Find 2 glowshards",b.crystals>=2],["Craft a glow lantern",b.lantern],["Build a cozy tent",tent]],next=G.quests.findIndex(x=>!x),i=next<0?3:next,names=["A humble beginning","A place to rest","A little light","Home among the trees"],tasks=i===0?all.slice(0,2):i===1?all.slice(2,3):i===2?all.slice(3,5):all.slice(5);$("#questStep").textContent="0"+(i+1);$("#questStepName").textContent=names[i];$("#questProgressBar").style.width=(tasks.filter(t=>t[1]).length/tasks.length*100)+"%";$("#questList").innerHTML=tasks.map(t=>'<div class="quest-item '+(t[1]?"done":"")+'"><span class="quest-check">'+(t[1]?"✓":"")+'</span><span>'+t[0]+'</span></div>').join("");$("#campStatus").innerHTML=fire?'<span>♨</span><div><b>Campfire built</b><small>'+(G.rest?"Resting by the fire...":"Your camp is ready. Rest nearby.")+'</small></div>':'<span>♨</span><div><b>No camp yet</b><small>Craft a campfire to make a safe place.</small></div>';$("#restButton").disabled=!fire;$("#restButton").textContent=G.rest?"STOP RESTING":"REST AT CAMP →"}
const QUICK_ITEMS=["wood","stone","berries","crystals","meals"];
const INVENTORY_INFO={
wood:{name:"Wood",icon:"🪵",type:"Material",description:"Sturdy pieces gathered from trees. Used to build your camp."},
fiber:{name:"Fiber",icon:"♧",type:"Material",description:"Soft plant fiber gathered in the forest. Used in crafting."},
stone:{name:"Stone",icon:"◆",type:"Material",description:"Solid stones collected from rocky patches. Used for camp supplies."},
berries:{name:"Berries",icon:"🫐",type:"Food",description:"A quick forest snack. Restores a little hunger."},
crystals:{name:"Glowshards",icon:"✧",type:"Rare material",description:"Glowing crystal fragments found deeper in the wilderness."},
meals:{name:"Forest picnic",icon:"♨",type:"Food",description:"A prepared meal that restores hunger and a little energy."}
};
function updateQuickbar(){queryAll("[data-quick-slot]").forEach(button=>{const index=Number(button.dataset.quickSlot),key=QUICK_ITEMS[index];if(!key)return;button.classList.toggle("selected",index===G.selectedSlot);button.classList.toggle("empty",!(G.bag[key]>0));button.setAttribute("aria-pressed",index===G.selectedSlot?"true":"false");const count=button.querySelector("[data-slot-count]");if(count)count.textContent=G.bag[key]||0})}
function selectQuickSlot(index){if(index<0||index>4)return;G.selectedSlot=index;updateQuickbar();if(!$("#inventoryModal").hidden){G.inventorySelection=QUICK_ITEMS[index];renderInventoryDetails()}}
function renderInventoryDetails(){
const key=G.inventorySelection,info=INVENTORY_INFO[key];if(!info)return;
$("#inventoryItemIcon").textContent=info.icon;$("#inventoryItemName").textContent=info.name;$("#inventoryItemType").textContent=info.type;$("#inventoryItemDescription").textContent=info.description;$("#inventoryItemAmount").textContent=String(G.bag[key]||0);
const use=$("#inventoryUseButton"),food=key==="berries"||key==="meals";use.disabled=!food||!(G.bag[key]>0);use.textContent=food?"USE ITEM":"MATERIAL";
queryAll("[data-inventory-item]").forEach(button=>{const active=button.dataset.inventoryItem===key;button.classList.toggle("selected",active);button.setAttribute("aria-pressed",active?"true":"false")});
}
function renderInventory(){renderInventoryDetails();updateQuickbar()}
function useInventorySelection(){const key=G.inventorySelection;if(key==="berries"||key==="meals")consumeFood(key);else toast("That is a crafting material.")}
function openInventory(){if(!G.started||G.paused)return;G.keys=Object.create(null);G.moveVX=0;G.moveVZ=0;renderInventory();$("#inventoryModal").hidden=false}
function hud(){const p=G.p,b=G.bag;[["spirit",p.spirit],["hunger",p.hunger],["energy",p.energy]].forEach(([k,v])=>{$("#"+k+"Meter").style.width=v+"%";$("#"+k+"Value").textContent=Math.round(v)});$("#dayNumber").textContent=String(G.day).padStart(2,"0");const h=Math.floor(G.hour),m=Math.floor((G.hour-h)*60);$("#clockText").textContent=String(h).padStart(2,"0")+":"+String(m).padStart(2,"0");$("#timeIcon").textContent=night()?"☾":G.hour>17?"☼":"☀";$("#weatherLabel").textContent=night()?"FIREFLIES & DUSK":G.hour>17?"GOLDEN EVENING":"CLEAR SKIES";["wood","fiber","stone","berries","crystals","meals"].forEach(k=>$("#"+k+"Count").textContent=b[k]);updateQuickbar();if(!$("#inventoryModal").hidden)renderInventoryDetails();const t=tileAt(p.x,p.z),biome=t===1?"SUNLIT SHORE":p.x>49?"MOONSTONE GLADE":p.z<20?"WHISPERWOOD":"SUNMEADOW";$("#biomeName").textContent=biome;$("#locationLabel").textContent=biome;$("#saveLabel").textContent="WORLD SAVED LOCALLY";renderQuest()}
function night(){return G.hour<6||G.hour>=19}
function hash(x,z){let n=(x*374761393+z*668265263+G.seed*1442695041)|0;n=Math.imul(n^(n>>>13),1274126177);return(n^(n>>>16))>>>0}
function updateLighting(){const daylight=clamp((Math.sin((G.hour-6)/24*Math.PI*2)+1)/2,0,1),nightFactor=1-daylight;hemi.intensity=.48+daylight*.78;sun.intensity=.16+daylight*1.2;sun.color.set(daylight>.45?"#fff0ce":"#8b9bc9");const sky=new THREE.Color().lerpColors(new THREE.Color("#18263f"),new THREE.Color("#91c4ad"),daylight);scene.background.copy(sky);scene.fog.color.copy(sky);scene.fog.near=22;scene.fog.far=52;scene.fog.density=undefined;renderer.setClearColor(sky);if(G.lantern&&G.bag.lantern)lanternLight.intensity=1.35;else lanternLight.intensity=0}
function drawMiniMap(){const c=$("#minimap"),m=c.getContext("2d"),s=2;m.clearRect(0,0,144,144);for(let z=0;z<H;z++)for(let x=0;x<W;x++){m.fillStyle=colors[G.tiles[z][x]]||colors[0];m.fillRect(x*s,z*s,s,s)}G.buildings.forEach(b=>{m.fillStyle=b.type==="campfire"?"#ffd27e":"#d7c48d";m.fillRect(b.x*s,b.y*s,3,3)});m.fillStyle="#f7e8a6";m.fillRect(G.p.x*s-2,G.p.z*s-2,4,4)}
function render(){if(!renderer)return;updateLighting();renderer.render(scene,camera);drawMiniMap();const n=nearestNode(),f=nearestBuilding("campfire",2.3),t=nearestBuilding("tent",2.1);if(G.started&&!G.paused&&(n||f||t)){$("#interactionPrompt").hidden=false;$("#interactionText").textContent=n?"Gather "+n.type:f?"Rest by fire":"Sleep in tent"}else $("#interactionPrompt").hidden=true}
function saveData(){return{seed:G.seed,nodes:G.nodes.map(n=>({on:n.on,respawn:n.respawn})),buildings:G.buildings.map(b=>({type:b.type,x:b.x,y:b.y})),p:G.p,bag:G.bag,day:G.day,hour:G.hour,quests:G.quests,lantern:G.lantern}}
function saveGame(){try{if(!G.seed)return;localStorage.setItem(SAVE_KEY,JSON.stringify(saveData()));$("#saveLabel").textContent="WORLD SAVED LOCALLY"}catch(e){$("#saveLabel").textContent="SAVE STORAGE FULL"}}
function loadGame(){try{const d=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");return d&&d.seed?d:null}catch(e){return null}}
function applySave(d){generateWorld(d.seed);if(Array.isArray(d.nodes))d.nodes.forEach((s,i)=>{const n=G.nodes[i];if(n){n.on=s.on!==false;n.respawn=Number(s.respawn)||0;n.group.visible=n.on}});G.buildings=Array.isArray(d.buildings)?d.buildings.filter(b=>["campfire","tent"].includes(b.type)&&Number.isFinite(b.x)&&Number.isFinite(b.y)):[];G.buildings.forEach(makeBuilding);Object.assign(G.p,d.p||{});Object.assign(G.bag,d.bag||{});G.day=Math.max(1,Number(d.day)||1);G.hour=clamp(Number(d.hour)||8,0,23.99);G.quests=Array.isArray(d.quests)?d.quests.slice(0,4):[false,false,false,false];G.lantern=!!d.lantern;G.keys=Object.create(null);G.p.homeZ=Number.isFinite(G.p.homeZ)?G.p.homeZ:G.p.z;hud();drawMiniMap()}
function newWorld(){if(!G.ready){toast(G.initError?"World failed to load: "+G.initError:"The 3D world is still loading. Please wait a moment.");return}if(loadGame()&&G.seed&&!window.confirm("Start a brand-new world? Your saved world will be replaced."))return;generateWorld(Math.floor(Math.random()*0xffffffff));G.started=true;G.paused=false;G.keys=Object.create(null);$("#startOverlay").hidden=true;$("#pauseOverlay").hidden=true;say("Welcome to Elderglen. Gather wood and stone to begin.");saveGame()}
function continueWorld(){if(!G.ready){toast(G.initError?"World failed to load: "+G.initError:"The 3D world is still loading. Please wait a moment.");return}const saved=loadGame();if(!saved){newWorld();return}applySave(saved);G.started=true;G.paused=false;$("#startOverlay").hidden=true;$("#pauseOverlay").hidden=true;say("Welcome back, adventurer.");saveGame()}
function openCraft(){if(!G.started||G.paused)return;G.keys=Object.create(null);G.moveVX=0;G.moveVZ=0;renderRecipes();$("#craftModal").hidden=false}
function pauseGame(){if(!G.started)return;G.paused=true;G.keys=Object.create(null);G.moveVX=0;G.moveVZ=0;$("#pauseOverlay").hidden=false;$("#pauseButton").textContent="▶"}
function resumeGame(){G.paused=false;$("#pauseOverlay").hidden=true;$("#pauseButton").textContent="Ⅱ";lastFrame=performance.now()}
function setCameraMode(mode,notify=true){
const allowed=["overview","first","front","right"];if(!allowed.includes(mode))return;
const previous=G.cameraMode;G.cameraMode=mode;
if(mode==="overview"){if(previous!=="overview"){G.cameraYaw=0;G.cameraPitch=.74}}
else if(mode==="front"){G.cameraYaw=0;G.cameraPitch=.12}
else if(mode==="right"){G.cameraYaw=-Math.PI/2;G.cameraPitch=.12}
else{if(previous==="overview")G.cameraYaw=0;G.cameraPitch=0}
if(G.overviewCamera&&G.walkCamera){camera=mode==="overview"?G.overviewCamera:G.walkCamera;if(playerModel)playerModel.group.visible=mode!=="first";G.walkCamera.fov=68*G.cameraZoom;G.walkCamera.updateProjectionMatrix();updateCamera(0,true)}
$("#cameraModeSelect").value=mode;
if(notify&&G.started)toast(({overview:"Isometric view · drag to orbit",first:"First-person view · drag to look",front:"Third-person front · drag to orbit",right:"Third-person right · drag to orbit"})[mode]);
}
function resetCameraView(){
if(G.cameraMode==="overview"){G.cameraYaw=0;G.cameraPitch=.74}
else if(G.cameraMode==="right"){G.cameraYaw=-Math.PI/2;G.cameraPitch=.12}
else{G.cameraYaw=0;G.cameraPitch=G.cameraMode==="first"?0:.12}
G.cameraZoom=1;if(G.walkCamera){G.walkCamera.fov=68;G.walkCamera.updateProjectionMatrix()}updateCamera(0,true);toast("Camera view reset.");
}
function updateCamera(dt=0,snap=false){
if(!camera||!G.camTarget)return;
const p=G.p,target=new THREE.Vector3(p.x,0,p.z);G.camTarget.lerp(target,Math.min(1,dt*5));
if(G.cameraMode==="overview"){
const radius=26.5*G.cameraZoom,horizontal=Math.cos(G.cameraPitch)*radius,vertical=Math.sin(G.cameraPitch)*radius,angle=Math.PI/4+G.cameraYaw;
const desired=G.camTarget.clone().add(new THREE.Vector3(Math.sin(angle)*horizontal,vertical,Math.cos(angle)*horizontal));
camera.position.lerp(desired,snap?1:Math.min(1,dt*4));camera.lookAt(G.camTarget);return;
}
const fx=-Math.sin(G.cameraYaw),fz=-Math.cos(G.cameraYaw),distance=5.2*G.cameraZoom;
if(G.cameraMode==="first"){
const eye=new THREE.Vector3(p.x,G.jumpY+1.48,p.z),pitch=G.cameraPitch,cosPitch=Math.cos(pitch);
const look=eye.clone().add(new THREE.Vector3(fx*cosPitch,Math.sin(pitch),fz*cosPitch).multiplyScalar(12));
camera.position.lerp(eye,snap?1:Math.min(1,dt*12));camera.lookAt(look);
}else{
const desired=new THREE.Vector3(p.x+fx*distance,G.jumpY+1.2+Math.sin(G.cameraPitch)*distance,p.z+fz*distance);
const look=new THREE.Vector3(p.x,G.jumpY+1.0,p.z);
camera.position.lerp(desired,snap?1:Math.min(1,dt*7));camera.lookAt(look);
}
}

function initEvents(){
$("#cameraModeSelect").addEventListener("change",e=>setCameraMode(e.target.value));$("#journalToggleButton").addEventListener("click",()=>{const layout=$("#gameLayout"),button=$("#journalToggleButton"),open=layout.classList.toggle("journal-open");button.setAttribute("aria-expanded",String(open));button.classList.toggle("active",open)});
const worldCanvas=$("#worldCanvas"),worldWrap=$("#worldWrap");
worldCanvas.addEventListener("contextmenu",e=>e.preventDefault());
worldCanvas.addEventListener("pointerdown",e=>{if(!G.started||G.paused||!$("#craftModal").hidden)return;if(e.pointerType==="mouse"&&e.button!==0&&e.button!==2)return;G.lookPointerId=e.pointerId;G.lastLookX=e.clientX;G.lastLookY=e.clientY;try{worldCanvas.setPointerCapture(e.pointerId)}catch(error){}worldWrap.classList.add("is-looking");e.preventDefault()});
worldCanvas.addEventListener("pointermove",e=>{if(G.lookPointerId!==e.pointerId)return;const dx=e.clientX-G.lastLookX,dy=e.clientY-G.lastLookY;G.lastLookX=e.clientX;G.lastLookY=e.clientY;G.cameraYaw-=dx*.01;const minPitch=G.cameraMode==="overview"?.3:-1.05,maxPitch=G.cameraMode==="overview"?1.38:1.0;G.cameraPitch=clamp(G.cameraPitch-dy*.008,minPitch,maxPitch)});
const stopLook=e=>{if(G.lookPointerId===null||(e&&e.pointerId!==G.lookPointerId))return;G.lookPointerId=null;worldWrap.classList.remove("is-looking")};
worldCanvas.addEventListener("pointerup",stopLook);worldCanvas.addEventListener("pointercancel",stopLook);window.addEventListener("blur",()=>stopLook());
worldCanvas.addEventListener("wheel",e=>{if(!G.started)return;e.preventDefault();G.cameraZoom=clamp(G.cameraZoom+Math.sign(e.deltaY)*.09,.65,1.8);if(G.cameraMode==="first"&&camera){camera.fov=clamp(68*G.cameraZoom,48,82);camera.updateProjectionMatrix()}},{passive:false});
$("#startButton").addEventListener("click",newWorld);$("#continueButton").addEventListener("click",continueWorld);$("#pauseButton").addEventListener("click",()=>G.paused?resumeGame():pauseGame());$("#resumeButton").addEventListener("click",resumeGame);
$("#saveQuitButton").addEventListener("click",()=>{saveGame();G.started=false;G.paused=false;$("#pauseOverlay").hidden=true;$("#startOverlay").hidden=false;$("#continueButton").hidden=!loadGame();$("#startButton").textContent="NEW ADVENTURE"});
const headerFullscreen=$("#fullscreenButton");const syncFullscreen=()=>{const active=!!document.fullscreenElement;headerFullscreen.textContent=active?"⤢ EXIT FULLSCREEN":"⛶ FULLSCREEN";headerFullscreen.title=active?"Exit fullscreen":"Enter fullscreen";headerFullscreen.setAttribute("aria-label",headerFullscreen.title)};const toggleFullscreen=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch(error){toast("Fullscreen is not available in this browser window.")}};headerFullscreen.addEventListener("click",toggleFullscreen);document.addEventListener("fullscreenchange",()=>{syncFullscreen();if(renderer){const rect=$("#worldCanvas").getBoundingClientRect();if(rect.width&&rect.height)renderer.setSize(VW,VH,false)}});syncFullscreen();
$("#soundButton").addEventListener("click",()=>{G.sound=!G.sound;$("#soundButton").textContent=G.sound?"♫":"♪";toast(G.sound?"Sound effects on.":"Sound effects off.");if(G.sound)beep(700)});
$("#inventoryOpen").addEventListener("click",openInventory);$("#craftOpen").addEventListener("click",openCraft);$("#touchInteract").addEventListener("click",interact);queryAll("[data-quick-slot]").forEach(button=>button.addEventListener("click",()=>selectQuickSlot(Number(button.dataset.quickSlot))));queryAll("[data-inventory-item]").forEach(button=>button.addEventListener("click",()=>{G.inventorySelection=button.dataset.inventoryItem;const slot=QUICK_ITEMS.indexOf(G.inventorySelection);if(slot>=0)G.selectedSlot=slot;renderInventoryDetails();updateQuickbar()}));$("#inventoryUseButton").addEventListener("click",useInventorySelection);
$("#restButton").addEventListener("click",()=>{if(!nearestBuilding("campfire",2.6)){toast("Your campfire needs to be nearby.");return}G.rest=!G.rest;say(G.rest?"Resting by the campfire...":"Back to exploring.");renderQuest()});
queryAll("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>$("#"+b.dataset.closeModal).hidden=true));$("#craftModal").addEventListener("click",e=>{if(e.target.id==="craftModal")$("#craftModal").hidden=true});$("#inventoryModal").addEventListener("click",e=>{if(e.target.id==="inventoryModal")$("#inventoryModal").hidden=true});
document.addEventListener("keydown",e=>{
const k=e.key===" "?"space":e.key.toLowerCase();
if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(e.key))e.preventDefault();
if(k==="escape"){if(!$("#inventoryModal").hidden)$("#inventoryModal").hidden=true;else if(!$("#craftModal").hidden)$("#craftModal").hidden=true;else if(!G.paused)pauseGame();else resumeGame();return}
if(!G.started||G.paused||!$("#craftModal").hidden)return;
G.keys[k]=true;if(k==="space"&&!e.repeat)G.jumpQueued=true;if(k==="r"&&!e.repeat)resetCameraView();
if(k>="1"&&k<="5")selectQuickSlot(Number(k)-1);if(k==="i"&&!e.repeat)openInventory();if(k==="e"&&!e.repeat)interact();if(k==="c"&&!e.repeat)openCraft();if(k==="q"&&!e.repeat)eatMeal();if(k==="l"&&!e.repeat)toggleLantern()
});
document.addEventListener("keyup",e=>{const k=e.key===" "?"space":e.key.toLowerCase();G.keys[k]=false});
window.addEventListener("blur",()=>{G.keys=Object.create(null);G.lookPointerId=null;$("#worldWrap").classList.remove("is-looking")});

queryAll("[data-dir]").forEach(b=>{const k=({up:"w",down:"s",left:"a",right:"d"})[b.dataset.dir];b.addEventListener("pointerdown",e=>{e.preventDefault();if(G.started&&!G.paused)G.keys[k]=true});["pointerup","pointerleave","pointercancel"].forEach(t=>b.addEventListener(t,()=>{G.keys[k]=false}))});
window.addEventListener("beforeunload",saveGame)
}
function frame(now){const dt=Math.min(.05,Math.max(0,(now-(lastFrame||now))/1000));lastFrame=now;if(G.started&&!G.paused)update(dt);render();requestAnimationFrame(frame)}
async function loadThree(){let lastError;for(const url of THREE_URLS){try{return await import(url)}catch(error){lastError=error;console.warn("Three.js source failed:",url,error)}}throw lastError||new Error("No Three.js source could be loaded")}
async function init(){initEvents();try{THREE=await loadThree();init3D();const saved=loadGame();if(saved){$("#continueButton").hidden=false;$("#startButton").textContent="NEW ADVENTURE";applySave(saved)}else{generateWorld(Math.floor(Math.random()*0xffffffff));G.started=false;$("#startButton").textContent="BEGIN ADVENTURE"}G.ready=true;hud();render();requestAnimationFrame(frame)}catch(error){G.ready=false;G.initError=String(error&&error.message||error);console.error("Pixazy 3D failed to initialize:",error);$("#startOverlay").hidden=false;$("#startButton").textContent="WORLD FAILED TO LOAD";$("#startButton").disabled=false;$("#startButton").title=G.initError;$("#startOverlay").querySelector("p").textContent="The 3D world could not start: "+G.initError+". Check your connection and reload.";$("#continueButton").disabled=false}}
init();
})();