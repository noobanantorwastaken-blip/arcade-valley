(() => {
"use strict";
const $ = (selector,root=document) => root.querySelector(selector);
const $$ = (selector,root=document) => [...root.querySelectorAll(selector)];
const STORAGE_KEY="arcade_valley_player_v1";
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const yesterday=()=>{const d=new Date();d.setDate(d.getDate()-1);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const defaults=()=>({profile:{name:"Player",avatar:"🎮"},theme:"valley",xp:0,gamesPlayed:0,bestStreak:0,bests:{},scores:[],unlocked:[],streak:0,lastPlayed:"",daily:{date:today(),games:0,xp:0,reaction:false,claimed:[]} ,sound:true});
function loadState(){try{const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");return {...defaults(),...(saved||{}),profile:{...defaults().profile,...(saved?.profile||{})},daily:{...defaults().daily,...(saved?.daily||{})},bests:saved?.bests||{},scores:saved?.scores||[],unlocked:saved?.unlocked||[]}}catch{return defaults()}}
let state=loadState();
function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state))}catch{toast("Your browser could not save progress. Check storage settings.")}}
function ensureDaily(){if(state.daily.date!==today())state.daily={date:today(),games:0,xp:0,reaction:false,claimed:[]};}
ensureDaily();
const games=[
 {id:"memory",name:"Memory Match",tag:"PUZZLE",type:"puzzle",desc:"Flip the cards, find the pairs, and trust your brain.",art:"🧠",artClass:"art-memory",reward:"+35 XP",category:"PUZZLE"},
 {id:"reaction",name:"Reaction Rush",tag:"QUICK PLAY",type:"quick",desc:"Wait for green. Then tap faster than your friends.",art:"⚡",artClass:"art-reaction",reward:"+20 XP",category:"SPEED TEST"},
 {id:"tap",name:"Tap Sprint",tag:"QUICK PLAY",type:"quick",desc:"Ten seconds. One button. How fast can you go?",art:"👆",artClass:"art-tap",reward:"+20 XP",category:"SPEED TEST"},
 {id:"snake",name:"Neon Snake",tag:"SKILL",type:"skill",desc:"Grab the glowing fruit. Don't run into yourself.",art:"🐍",artClass:"art-snake",reward:"+25 XP",category:"ARCADE CLASSIC"}
];
const themes=[
 {id:"valley",name:"Valley Nights",subtitle:"The original arcade glow",minLevel:1,swatches:["#a78bfa","#ffad72","#171725"]},
 {id:"lavender",name:"Lavender Haze",subtitle:"Soft purple dreamscape",minLevel:2,swatches:["#d7a8ff","#9c85f4","#211a35"]},
 {id:"sunset",name:"Pixel Sunset",subtitle:"Warm arcade afterglow",minLevel:3,swatches:["#ff9b75","#f26c9b","#271b31"]},
 {id:"neon",name:"Neon Circuit",subtitle:"Electric green and cyan",minLevel:5,swatches:["#b8f36a","#5ee5df","#142326"]},
 {id:"deepsea",name:"Deep Sea",subtitle:"Cool blues from the deep",minLevel:7,swatches:["#7bd8ee","#7a9bff","#121f35"]}
];
const quests=[
 {id:"play2",icon:"🎮",title:"Warm up",description:"Finish 2 games today.",goal:2,reward:30,progress:()=>state.daily.games},
 {id:"xp80",icon:"⚡",title:"Stack the XP",description:"Earn 80 XP from games today.",goal:80,reward:40,progress:()=>state.daily.xp},
 {id:"reaction",icon:"🎯",title:"Quick reflexes",description:"Play Reaction Rush at least once.",goal:1,reward:30,progress:()=>state.daily.reaction?1:0}
];
const achievements=[
 {id:"first",icon:"🌱",name:"First Steps",desc:"Finish your first arcade game.",test:()=>state.gamesPlayed>=1},
 {id:"five",icon:"🕹️",name:"Getting Warm",desc:"Play 5 games in total.",test:()=>state.gamesPlayed>=5},
 {id:"twenty",icon:"🔥",name:"Arcade Regular",desc:"Play 20 games in total.",test:()=>state.gamesPlayed>=20},
 {id:"xp250",icon:"✨",name:"Bright Start",desc:"Earn 250 total XP.",test:()=>state.xp>=250},
 {id:"xp1000",icon:"💎",name:"XP Collector",desc:"Earn 1,000 total XP.",test:()=>state.xp>=1000},
 {id:"reaction-fast",icon:"⚡",name:"Lightning Reflexes",desc:"React in under 300 milliseconds.",test:()=>state.bests.reaction>=700},
 {id:"tap20",icon:"👆",name:"Fast Fingers",desc:"Get 20 or more taps in Tap Sprint.",test:()=>state.bests.tap>=20},
 {id:"snake5",icon:"🐍",name:"Snack Time",desc:"Eat 5 fruits in Neon Snake.",test:()=>state.bests.snake>=5},
 {id:"memory",icon:"🧩",name:"Mind Palace",desc:"Find every pair in Memory Match.",test:()=>state.bests.memory>0}
];
let activePage="home",activeFilter="all",activeGame=null,selectedAvatar=state.profile.avatar||"🎮",gameCleanup=null,toastTimer=null;
function playBeep(freq=520,duration=.055){if(!state.sound)return;try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;const ctx=playBeep.ctx||(playBeep.ctx=new Ctx());if(ctx.state==="suspended")ctx.resume();const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type="sine";osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.045,ctx.currentTime+.012);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration)}catch{}}
function toast(message){const el=$("#toast");if(!el)return;el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600)}
function levelInfo(){const level=Math.floor(state.xp/250)+1;return {level,into:state.xp%250,remaining:250-(state.xp%250),percent:(state.xp%250)/250*100}}
function gameById(id){return games.find(g=>g.id===id)}
function bestFor(id){return Number(state.bests[id]||0)}
function scoreLabel(id,score){if(id==="reaction")return Math.max(0,1000-score)+" ms";return score.toLocaleString()}
function xpAdd(amount,countForDaily=true){state.xp+=amount;if(countForDaily)state.daily.xp+=amount}
function updateStreak(){const t=today();if(state.lastPlayed!==t){state.streak=state.lastPlayed===yesterday()?state.streak+1:1;state.bestStreak=Math.max(state.bestStreak||0,state.streak);state.lastPlayed=t}}
function checkQuests(){
 ensureDaily();
 for(const q of quests){const progress=Math.min(q.goal,q.progress());if(progress>=q.goal&&!state.daily.claimed.includes(q.id)){state.daily.claimed.push(q.id);xpAdd(q.reward,false);toast("Daily quest complete: "+q.title+" (+"+q.reward+" XP)")}}
}
function unlockAchievements(){for(const a of achievements){if(!state.unlocked.includes(a.id)&&a.test()){state.unlocked.push(a.id);toast("Achievement unlocked: "+a.name+" ✦")}}}
function finishRun(id,score,xp){updateStreak();state.gamesPlayed++;state.daily.games++;if(id==="reaction")state.daily.reaction=true;if(score>bestFor(id))state.bests[id]=score;state.scores.unshift({id,score,name:state.profile.name,avatar:state.profile.avatar,date:today(),at:Date.now()});state.scores=state.scores.slice(0,30);xpAdd(xp);checkQuests();unlockAchievements();save();renderAll()}
function xpFor(gameId,score){if(gameId==="memory")return 35;if(gameId==="reaction")return 20+Math.max(0,Math.floor((score-700)/70));if(gameId==="tap")return Math.min(55,20+Math.floor(score/2));if(gameId==="snake")return Math.min(65,25+score*3);return 20}
function gameCard(g){const best=bestFor(g.id);return `<button class="game-card" data-play="${g.id}"><div class="game-art ${g.artClass}"><span class="art-emoji">${g.art}</span></div><div class="game-card-body"><div class="game-card-top"><span class="game-type">${g.tag}</span><span class="game-tag">${g.reward}</span></div><h3>${g.name}</h3><p>${g.desc}</p><div class="game-card-footer"><span class="game-best">${best?("BEST · "+scoreLabel(g.id,best)):"NO RECORD YET"}</span><span class="game-play">Play <span>↗</span></span></div></div></button>`}
function questProgress(q){return Math.min(q.goal,q.progress())}
function renderQuests(){
 ensureDaily();
 const compact=$("#homeChallenges"),full=$("#challengePageList");
 const row=q=>{const p=questProgress(q),done=p>=q.goal;return `<div class="challenge-row ${done?"completed":""}"><span class="challenge-icon">${done?"✓":q.icon}</span><div class="challenge-copy"><strong>${q.title}</strong><small>${q.description} · ${p}/${q.goal}</small></div><b class="challenge-reward">${done?"DONE":"+"+q.reward+" XP"}</b></div>`};
 const card=q=>{const p=questProgress(q),done=p>=q.goal;return `<article class="challenge-card ${done?"completed":""}"><div class="challenge-card-icon">${done?"✓":q.icon}</div><h3>${q.title}</h3><p>${q.description}</p><div class="progress-track"><i style="width:${p/q.goal*100}%"></i></div><div class="challenge-card-bottom"><span>${p}/${q.goal} COMPLETE</span><b>${done?"✓ CLAIMED":"+"+q.reward+" XP"}</b></div></article>`};
 if(compact)compact.innerHTML=quests.map(row).join("");
 if(full)full.innerHTML=quests.map(card).join("");
 const finished=quests.filter(q=>questProgress(q)>=q.goal).length;
 $("#missionCount").textContent=finished+"/3";$("#missionBar").style.width=(finished/3*100)+"%";
 $("#dailyDate").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"});
}
function renderRecords(){
 const entries=games.filter(g=>bestFor(g.id)>0).sort((a,b)=>bestFor(b.id)-bestFor(a.id));
 const target=$("#homeRecords"),rows=$("#leaderboardRows");
 if(target)target.innerHTML=entries.length?entries.slice(0,4).map((g,i)=>`<div class="record-line"><span class="record-rank">0${i+1}</span><div><strong>${g.name}</strong><small>${g.tag}</small></div><b>${scoreLabel(g.id,bestFor(g.id))}</b></div>`).join(""):'<div class="empty-state">No records yet. Your first high score is waiting.</div>';
 if(rows){const scores=state.scores.slice().sort((a,b)=>b.score-a.score).slice(0,15);rows.innerHTML=scores.length?scores.map((s,i)=>{const g=gameById(s.id);return `<div class="leaderboard-row"><span class="rank-number">#${String(i+1).padStart(2,"0")}</span><span class="leader-game"><span>${g?.art||"🎮"}</span>${g?.name||s.id}</span><span class="leader-player"><i>${safeText(s.avatar)}</i>${safeText(s.name)}</span><b class="score-value">${scoreLabel(s.id,s.score)}</b></div>`}).join(""):'<div class="empty-state">Play a game and your best runs will appear here.</div>'}
}
function renderAchievements(){const grid=$("#achievementGrid");if(!grid)return;grid.innerHTML=achievements.map(a=>{const yes=state.unlocked.includes(a.id);return `<article class="achievement-card ${yes?"unlocked":""}"><div class="achievement-emblem">${a.icon}</div><h3>${a.name}</h3><p>${a.desc}</p><span class="achievement-state">${yes?"UNLOCKED":"LOCKED"}</span></article>`}).join("");$("#achievementCount").textContent=state.unlocked.length}
function renderProfile(){const level=levelInfo();document.documentElement.dataset.theme=themes.some(t=>t.id===state.theme&&level.level>=t.minLevel)?state.theme:"valley";$("#topAvatar").textContent=state.profile.avatar;$("#sideAvatar").textContent=state.profile.avatar;$("#topName").textContent=state.profile.name;$("#sideName").textContent=state.profile.name;$("#sideLevel").textContent="Level "+level.level+" player";$("#sideXp").textContent=level.into+" / 250";$("#sideXpBar").style.width=level.percent+"%";$("#heroLevel").textContent=String(level.level).padStart(2,"0");$("#homeLevel").textContent="Level "+level.level;$("#homeXp").textContent=state.xp+" XP";$("#homeGames").textContent=state.gamesPlayed;$("#homeStreak").textContent=(state.bestStreak||state.streak)+" "+((state.bestStreak||state.streak)===1?"day":"days")}
function renderGames(){const home=$("#homeGameGrid"),all=$("#allGameGrid");if(home)home.innerHTML=games.map(gameCard).join("");if(all){const q=($("#gameSearch")?.value||"").toLowerCase();const filtered=games.filter(g=>(activeFilter==="all"||g.type===activeFilter)&&(!q||(g.name+" "+g.desc+" "+g.tag).toLowerCase().includes(q)));all.innerHTML=filtered.length?filtered.map(gameCard).join(""):'<div class="empty-state">No games found. Try a different search.</div>'}}
function renderThemes(){
 const grid=$("#themeChoices");if(!grid)return;const level=levelInfo().level;
 grid.innerHTML=themes.map(t=>{const unlocked=level>=t.minLevel,active=state.theme===t.id;return `<button class="theme-choice ${active?"active":""} ${unlocked?"":"locked"}" data-theme-choice="${t.id}" ${unlocked?"":"disabled"}><span class="theme-preview" style="--sw1:${t.swatches[0]};--sw2:${t.swatches[1]};--sw3:${t.swatches[2]}"><i></i><i></i><i></i></span><span class="theme-choice-copy"><strong>${t.name}</strong><small>${t.subtitle}</small></span><span class="theme-status">${active?"ACTIVE":unlocked?"UNLOCKED":"LEVEL "+t.minLevel+" 🔒"}</span></button>`}).join("");
}
function renderAll(){renderProfile();renderGames();renderQuests();renderRecords();renderAchievements();renderThemes()}
function safeText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function showPage(page){if(!$("#page-"+page))return;activePage=page;$$(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+page));$$(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));window.scrollTo({top:0,behavior:"smooth"});if(page==="leaderboard")renderRecords();if(page==="challenges")renderQuests()}
function cleanupGame(){if(gameCleanup){gameCleanup();gameCleanup=null}activeGame=null}
function closeGame(){cleanupGame();$("#gameModal").hidden=true}
function modalStart(g){return `<div class="game-start-screen"><div class="game-start-art">${g.art}</div><h3>Ready, ${safeText(state.profile.name)}?</h3><p>${g.desc} Your best score is ${bestFor(g.id)?scoreLabel(g.id,bestFor(g.id)):"waiting to be set"}.</p><button class="primary-button" id="startGame">Start playing <span>→</span></button></div>`}
function openGame(id){const g=gameById(id);if(!g)return;playBeep(470);cleanupGame();activeGame=id;$("#gameTitle").textContent=g.name;$("#gameCategory").textContent=g.category;$("#gameBest").textContent=bestFor(id)?scoreLabel(id,bestFor(id)):"—";$("#gameReward").textContent=g.reward;$("#gameMount").innerHTML=modalStart(g);$("#gameModal").hidden=false;$("#startGame").addEventListener("click",()=>{playBeep(650);startGame(id)});}
function startGame(id){if(gameCleanup){gameCleanup();gameCleanup=null}activeGame=id;const mount=$("#gameMount");if(id==="memory")startMemory(mount);if(id==="reaction")startReaction(mount);if(id==="tap")startTap(mount);if(id==="snake")startSnake(mount)}
function gameOverPanel(title,subtitle,score,id,xp){const mount=$("#gameMount");mount.innerHTML=`<div class="game-start-screen"><div class="game-start-art">🏆</div><h3>${title}</h3><p>${subtitle}</p><div class="game-hud"><div><small>YOUR SCORE</small><strong>${scoreLabel(id,score)}</strong></div><div><small>XP EARNED</small><strong>+${xp} XP</strong></div></div><button class="primary-button" id="playAgain">Play again <span>↻</span></button></div>`;$("#playAgain").addEventListener("click",()=>startGame(id))}
function startMemory(mount){
 const icons=["🍒","🍋","🍇","🍉","🍊","🥝"];let deck=[...icons,...icons].sort(()=>Math.random()-.5),opened=[],matched=0,moves=0,locked=false,done=false;
 mount.innerHTML=`<div><div class="game-hud"><div><small>MOVES</small><strong id="memoryMoves">0</strong></div><div><small>PAIRS</small><strong id="memoryPairs">0 / 6</strong></div></div><div class="memory-board">${deck.map((v,i)=>`<button class="memory-tile" data-card="${i}" aria-label="Hidden card">✦</button>`).join("")}</div><p class="game-hint">Find all 6 matching pairs. Fewer moves = a better score.</p></div>`;
 const tiles=$$(".memory-tile",mount);
 const click=e=>{const tile=e.currentTarget,index=Number(tile.dataset.card);if(locked||done||tile.classList.contains("flipped")||tile.classList.contains("matched"))return;tile.classList.add("flipped");tile.textContent=deck[index];opened.push({tile,index});if(opened.length===2){moves++;$("#memoryMoves",mount).textContent=moves;if(deck[opened[0].index]===deck[opened[1].index]){opened.forEach(x=>x.tile.classList.add("matched"));matched++;$("#memoryPairs",mount).textContent=matched+" / 6";opened=[];if(matched===6){done=true;const score=Math.max(100,1000-moves*35);const xp=xpFor("memory",score);finishRun("memory",score,xp);gameOverPanel("All pairs found!","You cleared the board in "+moves+" moves. Nice memory.",score,"memory",xp)}}else{locked=true;const pair=opened;setTimeout(()=>{pair.forEach(x=>{x.tile.classList.remove("flipped");x.tile.textContent="✦"});opened=[];locked=false},650)}}};
 tiles.forEach(t=>t.addEventListener("click",click));
 gameCleanup=()=>{done=true};
}
function startReaction(mount){
 mount.innerHTML=`<div class="reaction-wrap"><div class="game-hud"><div><small>YOUR BEST</small><strong id="reactionBest">${bestFor("reaction")?scoreLabel("reaction",bestFor("reaction")):"—"}</strong></div><div><small>GOAL</small><strong>UNDER 300 MS</strong></div></div><button class="reaction-pad" id="reactionPad">TAP TO START</button><p class="game-hint" id="reactionHint">Tap the panel. Wait for it to turn green, then react.</p></div>`;
 const pad=$("#reactionPad"),hint=$("#reactionHint");let phase="idle",timer=null,start=0,done=false;
 pad.addEventListener("click",()=>{
  if(done)return;
  if(phase==="idle"||phase==="early"){phase="waiting";pad.className="reaction-pad waiting";pad.textContent="WAIT FOR GREEN…";hint.textContent="Don't tap yet!";clearTimeout(timer);timer=setTimeout(()=>{if(done)return;phase="go";start=performance.now();pad.className="reaction-pad go";pad.textContent="TAP NOW!";hint.textContent="GO GO GO!"},1200+Math.random()*2500)}
  else if(phase==="waiting"){clearTimeout(timer);phase="early";pad.className="reaction-pad";pad.textContent="TOO SOON!";hint.textContent="False start. Tap to try again."}
  else if(phase==="go"){const ms=Math.round(performance.now()-start);done=true;phase="done";const score=Math.max(0,1000-ms);const xp=xpFor("reaction",score);finishRun("reaction",score,xp);gameOverPanel(ms<220?"Insanely quick!":ms<350?"Great reflexes!":"Nice try!","Your reaction time was "+ms+" milliseconds.",score,"reaction",xp)}
 });
 gameCleanup=()=>{done=true;clearTimeout(timer)};
}
function startTap(mount){
 mount.innerHTML=`<div class="tap-wrap"><div class="game-hud"><div><small>TIME LEFT</small><strong id="tapTime">10.0s</strong></div><div><small>YOUR TAPS</small><strong id="tapScore">0</strong></div></div><div class="tap-counter" id="tapCounter">0</div><button class="tap-button" id="tapButton">TAP!</button><p class="tap-clock">10 SECONDS ON THE CLOCK</p><p class="game-hint">Press start, then tap as fast as you can.</p><button class="primary-button" id="tapStart">Start sprint <span>→</span></button></div>`;
 let score=0,started=false,finished=false,remaining=10,timer=null;
 const btn=$("#tapButton"),startBtn=$("#tapStart");
 btn.disabled=true;
 btn.addEventListener("click",()=>{if(!started||finished)return;score++;$("#tapScore").textContent=score;$("#tapCounter").textContent=score});
 startBtn.addEventListener("click",()=>{if(started)return;started=true;btn.disabled=false;startBtn.hidden=true;const end=Date.now()+10000;timer=setInterval(()=>{remaining=Math.max(0,(end-Date.now())/1000);$("#tapTime").textContent=remaining.toFixed(1)+"s";if(remaining<=0){clearInterval(timer);finished=true;btn.disabled=true;const xp=xpFor("tap",score);finishRun("tap",score,xp);gameOverPanel(score>=25?"Tap legend!":score>=15?"Nice tapping!":"Sprint complete!", "You landed "+score+" taps in ten seconds.",score,"tap",xp)}},80)});
 gameCleanup=()=>clearInterval(timer);
}
function startSnake(mount){
 mount.innerHTML=`<div class="snake-wrap"><div class="game-hud"><div><small>FRUIT</small><strong id="snakeScore">0</strong></div><div><small>BEST</small><strong>${bestFor("snake")}</strong></div></div><canvas class="snake-canvas" id="snakeCanvas" width="400" height="400" aria-label="Snake game board"></canvas><div class="snake-controls"><button data-dir="up" aria-label="Up">↑</button><button data-dir="left" aria-label="Left">←</button><button data-dir="down" aria-label="Down">↓</button><button data-dir="right" aria-label="Right">→</button></div><p class="game-hint">Use arrow keys or the buttons. Don't hit the wall or yourself.</p><button class="primary-button snake-start" id="snakeStart">Start snake <span>→</span></button></div>`;
 const canvas=$("#snakeCanvas"),ctx=canvas.getContext("2d");let snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}],dir={x:1,y:0},next={x:1,y:0},food={x:15,y:10},score=0,loop=null,running=false,done=false;
 const randomFood=()=>{let p;do{p={x:Math.floor(Math.random()*20),y:Math.floor(Math.random()*20)}}while(snake.some(s=>s.x===p.x&&s.y===p.y));return p};
 function draw(){ctx.fillStyle="#121e20";ctx.fillRect(0,0,400,400);ctx.strokeStyle="#ffffff08";ctx.lineWidth=1;for(let i=0;i<=400;i+=20){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,400);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(400,i);ctx.stroke()}ctx.fillStyle="#ffb37b";ctx.shadowColor="#ff8a52";ctx.shadowBlur=13;ctx.beginPath();ctx.arc(food.x*20+10,food.y*20+10,7,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;snake.forEach((s,i)=>{ctx.fillStyle=i===0?"#c9f5ad":"#7fbd88";ctx.beginPath();ctx.roundRect(s.x*20+2,s.y*20+2,16,16,5);ctx.fill();if(i===0){ctx.fillStyle="#1c3229";ctx.fillRect(s.x*20+5,s.y*20+6,3,3);ctx.fillRect(s.x*20+12,s.y*20+6,3,3)}})}
 function tick(){dir=next;const head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};if(head.x<0||head.y<0||head.x>=20||head.y>=20||snake.some((s,i)=>i>0&&s.x===head.x&&s.y===head.y)){end();return}snake.unshift(head);if(head.x===food.x&&head.y===food.y){score++;$("#snakeScore").textContent=score;food=randomFood()}else snake.pop();draw()}
 function end(){clearInterval(loop);running=false;done=true;const xp=xpFor("snake",score);finishRun("snake",score,xp);gameOverPanel("Game over!","You collected "+score+" "+(score===1?"fruit":"fruits")+". Fancy another run?",score,"snake",xp)}
 function start(){if(running)return;snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];dir={x:1,y:0};next={x:1,y:0};food={x:15,y:10};score=0;done=false;running=true;$("#snakeScore").textContent="0";$("#snakeStart").hidden=true;draw();loop=setInterval(tick,125)}
 const change=d=>{const map={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};const v=map[d];if(!v||!running)return;if(v.x===-dir.x&&v.y===-dir.y)return;next=v};
 const key=e=>{if(activeGame!=="snake")return;const map={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",w:"up",s:"down",a:"left",d:"right"};if(map[e.key]){e.preventDefault();change(map[e.key])}};
 const controls=$$(".snake-controls button",mount);controls.forEach(b=>b.addEventListener("click",()=>change(b.dataset.dir)));$("#snakeStart").addEventListener("click",start);document.addEventListener("keydown",key);draw();
 gameCleanup=()=>{clearInterval(loop);document.removeEventListener("keydown",key);running=false;done=true};
}
function profileOpen(){selectedAvatar=state.profile.avatar;$("#playerName").value=state.profile.name;$("#profilePreview").textContent=selectedAvatar;$$("[data-avatar]").forEach(b=>b.classList.toggle("selected",b.dataset.avatar===selectedAvatar));$("#profileModal").hidden=false}
function renderAvatarPick(){ $("#profilePreview").textContent=selectedAvatar;$$("[data-avatar]").forEach(b=>b.classList.toggle("selected",b.dataset.avatar===selectedAvatar))}
function initEvents(){
 $$("[data-page]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
 $$("[data-page-link]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.pageLink)));
 document.addEventListener("click",e=>{const card=e.target.closest("[data-play]");if(card)openGame(card.dataset.play)});
 $("#closeGame").addEventListener("click",closeGame);$("#gameModal").addEventListener("click",e=>{if(e.target.id==="gameModal")closeGame()});
 $("#restartGame").addEventListener("click",()=>{if(activeGame)startGame(activeGame)});
 $("#openProfile").addEventListener("click",profileOpen);
 $("#openThemes").addEventListener("click",()=>{$("#themesModal").hidden=false;renderThemes()});
 $("#closeThemes").addEventListener("click",()=>$("#themesModal").hidden=true);
 $("#themesModal").addEventListener("click",e=>{if(e.target.id==="themesModal")$("#themesModal").hidden=true});
 $("#themeChoices").addEventListener("click",e=>{const b=e.target.closest("[data-theme-choice]");if(!b)return;const theme=themes.find(t=>t.id===b.dataset.themeChoice);if(!theme||levelInfo().level<theme.minLevel)return;state.theme=theme.id;save();renderProfile();renderThemes();playBeep(700);toast(theme.name+" theme applied")});$("#sideProfile").addEventListener("click",profileOpen);
 $$("[data-close-profile]").forEach(b=>b.addEventListener("click",()=>$("#profileModal").hidden=true));
 $("#profileModal").addEventListener("click",e=>{if(e.target.id==="profileModal")$("#profileModal").hidden=true});
 $$("[data-avatar]").forEach(b=>b.addEventListener("click",()=>{selectedAvatar=b.dataset.avatar;renderAvatarPick()}));
 $("#profileForm").addEventListener("submit",e=>{e.preventDefault();const name=$("#playerName").value.trim();if(name.length<2)return;state.profile={name:name.slice(0,18),avatar:selectedAvatar};save();renderAll();$("#profileModal").hidden=true;toast("Player card saved. Looking good!")});
 $("#gameSearch").addEventListener("input",renderGames);
 $$(".filter-chip").forEach(b=>b.addEventListener("click",()=>{activeFilter=b.dataset.filter;$$(".filter-chip").forEach(x=>x.classList.toggle("active",x===b));renderGames()}));
 $("#soundToggle").addEventListener("click",()=>{state.sound=!state.sound;$("#soundToggle").classList.toggle("muted",!state.sound);$("#soundToggle").setAttribute("aria-label",state.sound?"Mute sound":"Enable sound");save();if(state.sound)playBeep(740);toast(state.sound?"Sound on":"Sound off")});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("#gameModal").hidden)closeGame();if(!$("#profileModal").hidden)$("#profileModal").hidden=true;if(!$("#themesModal").hidden)$("#themesModal").hidden=true}});
}
function init(){initEvents();renderAll();$("#soundToggle").classList.toggle("muted",!state.sound);$("#dailyDate").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"});save()}
init();
})();