"use strict";
(() => {
  const $ = (s, r=document) => r.querySelector(s), $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const feed=$("#chatFeed"), input=$("#messageInput"), toast=$("#toast");
  if(!feed||!input||!toast) return;
  const store={
    get(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch{return d}},
    set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{notify("Your browser could not save this change.");return false}}
  };
  const themes={violet:["Violet","","linear-gradient(90deg,#171820,#7c5ce7)"],ice:["Cool blue","theme-ice","linear-gradient(90deg,#172532,#2583b9)"],forest:["Forest","theme-forest","linear-gradient(90deg,#17251e,#328357)"],rose:["Rose","theme-rose","linear-gradient(90deg,#2b1b29,#a34c83)"]};
  const starter={
    general:[["Nova","N","Welcome to PIXAZY! This is the start of something big ✨","Today at 10:42"],["PixelPilot","P","The new community space is looking clean. What should we build first?","Today at 10:44"],["Nova","N","Channels, profiles, server discovery and proper live chat. One piece at a time.","Today at 10:46"]],
    announcements:[["Nova","N","Welcome to the announcements channel. Important updates will appear here.","Today at 10:42"]],
    showcase:[["PixelPilot","P","Share your creations and projects here.","Today at 10:44"]],
    hangout:[["Nova","N","The hangout room is ready for your community.","Today at 10:46"]]
  };
  let active="general", activeServer="home";
  let theme=store.get("pixazy-theme","violet"); if(!themes[theme])theme="violet";
  let servers=store.get("pixazy-servers",[]), botIds=store.get("pixazy-bots",[]), saved=store.get("pixazy-messages",{});
  if(!Array.isArray(servers))servers=[]; if(!Array.isArray(botIds))botIds=[];
  if(!saved||typeof saved!=="object"||Array.isArray(saved))saved={};
  function notify(t){toast.textContent=String(t);toast.classList.add("show");clearTimeout(notify.timer);notify.timer=setTimeout(()=>toast.classList.remove("show"),2600)}
  function modal(title,sub,html){
    const root=$("#modalContent");root.replaceChildren();
    const h=document.createElement("h2");h.textContent=title;
    const p=document.createElement("p");p.className="sub";p.textContent=sub;
    const content=document.createElement("div");content.innerHTML=html;
    root.append(h,p,content);$("#modalBackdrop").hidden=false;
    const first=$("input,button",content);if(first)first.focus();
  }
  function close(){ $("#modalBackdrop").hidden=true }
  function addMessage(user,initial,text,time){
    const a=document.createElement("article");a.className="message";
    const av=document.createElement("div");av.className="avatar";av.textContent=initial;
    const body=document.createElement("div");body.className="message-body";
    const meta=document.createElement("div");meta.className="message-meta";
    const n=document.createElement("strong");n.textContent=user;
    const tm=document.createElement("time");tm.textContent=time||"Just now";
    const p=document.createElement("p");p.textContent=text;
    meta.append(n,tm);body.append(meta,p);a.append(av,body);feed.append(a);
  }
  function key(){return activeServer+":"+active}
  function renderMessages(){
    $$(".message",feed).forEach(n=>n.remove());
    const welcome=$(".welcome",feed);
    const base=activeServer==="home"?(starter[active]||[]):[];
    const mine=Array.isArray(saved[key()])?saved[key()]:[];
    [...base,...mine].forEach(row=>{if(Array.isArray(row)&&row.length>=3)addMessage(String(row[0]),String(row[1]),String(row[2]),String(row[3]||"Just now"))});
    if(welcome)welcome.hidden=base.length+mine.length>0;
    feed.scrollTop=feed.scrollHeight;
  }
  function renderChannels(){
    const area=$(".channel-scroll");
    if(activeServer==="home"){
      area.innerHTML="<div class='channel-label'>TEXT CHANNELS</div><button class='channel' data-channel='general'># general</button><button class='channel' data-channel='announcements'>✦ announcements</button><button class='channel' data-channel='showcase'>▧ showcase</button><div class='channel-label'>VOICE CHANNELS</div><button class='channel' data-channel='hangout'>◖ Hangout room</button><div class='channel-label'>DIRECT MESSAGES</div><div class='empty-note'>Your private conversations will appear here.</div>";
    }else{
      area.innerHTML="<div class='channel-label'>TEXT CHANNELS</div><button class='channel' data-channel='general'># general</button><button class='channel' data-channel='announcements'>✦ announcements</button><div class='empty-note'>This server is saved on this device only.</div>";
    }
    $$(".channel",area).forEach(b=>{b.classList.toggle("active",b.dataset.channel===active);b.addEventListener("click",()=>selectChannel(b.dataset.channel))});
  }
  function selectChannel(n){active=n;$("#channelTitle").textContent=n;$("#channelHash").textContent=n==="announcements"?"✦":"#";input.placeholder="Message #"+n;renderChannels();renderMessages()}
  function renderServers(){
    const holder=$("#serverIcons");holder.replaceChildren();
    servers.forEach(s=>{
      const b=document.createElement("button");b.className="server-icon"+(activeServer===s.id?" active":"");b.textContent=s.name.slice(0,1).toUpperCase();b.title=s.name;b.setAttribute("aria-label",s.name);
      b.addEventListener("click",()=>{activeServer=s.id;$("#workspaceName").textContent=s.name;selectChannel("general");renderServers()});holder.append(b);
    });
    $(".server-icon.home").classList.toggle("active",activeServer==="home");
  }
  function send(){
    const v=input.value.trim();if(!v)return;if(v.length>2000){notify("Messages can be up to 2,000 characters.");return}
    if(!Array.isArray(saved[key()]))saved[key()]=[];
    saved[key()].push(["Guest","G",v,"Just now"]);if(!store.set("pixazy-messages",saved))return;
    input.value="";input.style.height="auto";renderMessages();notify("Saved on this device only — not shared yet.");
  }
  function applyTheme(k){
    if(!themes[k])return;Object.values(themes).forEach(t=>{if(t[1])document.body.classList.remove(t[1])});
    theme=k;if(themes[k][1])document.body.classList.add(themes[k][1]);store.set("pixazy-theme",k);
    $$(".theme-choice").forEach(b=>b.classList.toggle("active",b.dataset.theme===k));
  }
  function auth(signup){
    modal(signup?"Create your PIXAZY account":"Welcome back","Username + password. PIXAZY is designed without an email field.",
      (signup?"<label for='uname'>Username</label><input id='uname' minlength='3' maxlength='24' autocomplete='username' placeholder='Choose a username'>":"<label for='uname'>Username</label><input id='uname' autocomplete='username' placeholder='Your username'>")+
      "<label for='pass'>Password</label><input id='pass' type='password' minlength='8' autocomplete='"+(signup?"new-password":"current-password")+"' placeholder='At least 8 characters'>"+
      "<div class='notice'>Accounts are not connected yet. This form does not transmit or save your password. The secure authentication service must be deployed first.</div><button class='primary' id='authGo' type='button'>"+(signup?"Create account":"Log in")+"</button><div class='switchline'>"+(signup?"Already registered? <button id='switchAuth' type='button'>Log in</button>":"New here? <button id='switchAuth' type='button'>Create account</button>")+"</div>");
    $("#switchAuth").onclick=()=>auth(!signup);$("#authGo").onclick=()=>notify("Authentication is not deployed. Your password was not sent.");
  }
  function settings(){
    const choices=Object.entries(themes).map(([k,t])=>"<button class='theme-choice "+(k===theme?"active":"")+"' data-theme='"+k+"' type='button'><div class='theme-swatch' style='background:"+t[2]+"'></div>"+t[0]+"</button>").join("");
    modal("Settings","Personalise PIXAZY on this device.","<div class='feature-row'><strong>Appearance</strong></div><div class='theme-grid'>"+choices+"</div><div class='feature-row'><div><strong>Account</strong><small>Sign in to sync your profile when accounts are ready.</small></div><button class='secondary' id='settingsLogin' type='button'>Log in</button></div><div class='feature-row'><div><strong>Local data</strong><small>Clear preview servers, messages and bot selections.</small></div><button class='secondary' id='clearPreview' type='button'>Clear preview</button></div>");
    $$("[data-theme]").forEach(b=>b.onclick=()=>applyTheme(b.dataset.theme));$("#settingsLogin").onclick=()=>auth(false);
    $("#clearPreview").onclick=()=>{if(!confirm("Clear local preview servers, messages and bot selections from this browser?"))return;servers=[];saved={};botIds=[];store.set("pixazy-servers",servers);store.set("pixazy-messages",saved);store.set("pixazy-bots",botIds);activeServer="home";$("#workspaceName").textContent="PIXAZY";renderServers();selectChannel("general");close();notify("Local preview data cleared.")};
  }
  function createServer(){
    modal("Create a server","Start a space for your friends, team or community.","<label for='serverName'>Server name</label><input id='serverName' maxlength='40' placeholder='The Pixel Club'><label for='serverDesc'>Description</label><input id='serverDesc' maxlength='160' placeholder='What is this server about?'><button class='primary' id='makeServer' type='button'>Create server</button><div class='notice'>Preview mode: saved only in this browser. It is not online or shared.</div>");
    $("#makeServer").onclick=()=>{
      const name=$("#serverName").value.trim();if(name.length<2){notify("Server names need at least 2 characters.");return}if(servers.length>=30){notify("This preview supports up to 30 local servers.");return}
      const id="local-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7);servers.push({id,name,description:$("#serverDesc").value.trim().slice(0,160)});
      if(!store.set("pixazy-servers",servers))return;activeServer=id;$("#workspaceName").textContent=name;renderServers();selectChannel("general");close();notify("Created "+name+" on this device.");
    };
  }
  function plus(){modal("PIXAZY Plus","A future optional upgrade for extra customisation.","<div class='orb-number'>✦ PLUS</div><div class='feature-row'><div><strong>Profile themes</strong><small>More profile and banner options.</small></div></div><div class='feature-row'><div><strong>Server customisation</strong><small>More visual choices for your spaces.</small></div></div><div class='feature-row'><div><strong>Extra upload and emoji perks</strong><small>Planned features; limits are not final.</small></div></div><div class='notice'>Plus is not for sale yet. No payment or subscription is active.</div><button class='primary' id='plusOk' type='button'>Got it</button>");$("#plusOk").onclick=close}
  function orbs(){modal("Your Orbs","PIXAZY's planned virtual points. Not cash and not redeemable.","<div class='orb-number'>◈ 1,200</div><div class='feature-row'><div><strong>Earn Orbs</strong><small>Future community participation rewards.</small></div></div><div class='feature-row'><div><strong>Spend Orbs</strong><small>Planned cosmetics and server decorations.</small></div></div><div class='notice'>Sample balance only. No real wallet or transactions are active.</div><button class='primary' id='orbOk' type='button'>Cool</button>");$("#orbOk").onclick=close}
  function bots(){
    const list=[["welcome","Welcome Bot","Greets new members and shares server rules."],["poll","Poll Bot","Creates quick community polls."],["helper","Helper Bot","Answers simple FAQs."]];
    const cards=list.map(b=>"<div class='bot-card'><strong>🤖 "+b[1]+"</strong><p>"+b[2]+"</p><button type='button' data-bot='"+b[0]+"'>"+(botIds.includes(b[0])?"Added to preview":"Add to preview")+"</button></div>").join("");
    modal("PIXAZY Bots","Automated helpers for your communities.",cards+"<div class='notice'>Catalogue preview only. No bot is installed, running or reading messages.</div>");
    $$("[data-bot]").forEach(b=>b.onclick=()=>{if(!botIds.includes(b.dataset.bot))botIds.push(b.dataset.bot);if(store.set("pixazy-bots",botIds)){b.textContent="Added to preview";notify("Saved bot selection on this device.")}});
  }
  $("#sendButton").addEventListener("click",send);
  input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}});
  input.addEventListener("input",()=>{input.style.height="auto";input.style.height=Math.min(input.scrollHeight,120)+"px"});
  $("#newServer").addEventListener("click",createServer);$("#profileButton").addEventListener("click",settings);
  $("#accountButton").addEventListener("click",()=>auth(false));$("#plusButton").addEventListener("click",plus);
  $("#orbsButton").addEventListener("click",orbs);$("#botsButton").addEventListener("click",bots);
  $(".server-icon.home").addEventListener("click",()=>{activeServer="home";$("#workspaceName").textContent="PIXAZY";renderServers();selectChannel("general")});
  $("#modalClose").addEventListener("click",close);$("#modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")close()});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#modalBackdrop").hidden)close()});
  applyTheme(theme);renderServers();renderChannels();renderMessages();
})();