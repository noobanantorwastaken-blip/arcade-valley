"use strict";
(() => {
const $=s=>document.querySelector(s);
const feed=$("#chatFeed"),input=$("#messageInput"),toast=$("#toast");
const demoMessages=[
{user:"Nova",initial:"N",time:"Today at 10:42",text:"Welcome to PIXAZY! This is the start of something big ✨"},
{user:"PixelPilot",initial:"P",time:"Today at 10:44",text:"The new community space is looking clean. What should we build first?"},
{user:"Nova",initial:"N",time:"Today at 10:46",text:"Channels, profiles, server discovery and proper live chat. One piece at a time."}
];
let activeChannel="general";
function showToast(message){toast.textContent=message;toast.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove("show"),2100)}
function renderMessage(m){const article=document.createElement("article");article.className="message";const avatar=document.createElement("div");avatar.className="avatar";avatar.textContent=m.initial||m.user.slice(0,1).toUpperCase();const body=document.createElement("div");body.className="message-body";const meta=document.createElement("div");meta.className="message-meta";const name=document.createElement("strong");name.textContent=m.user;const time=document.createElement("time");time.textContent=m.time;const text=document.createElement("p");text.textContent=m.text;meta.append(name,time);body.append(meta,text);article.append(avatar,body);feed.append(article)}
function loadChannel(name){activeChannel=name;$("#channelTitle").textContent=name;$("#channelHash").textContent=name==="announcements"?"✦":"#";document.querySelectorAll(".channel").forEach(b=>b.classList.toggle("active",b.dataset.channel===name));feed.querySelectorAll(".message").forEach(n=>n.remove());demoMessages.forEach(renderMessage);feed.scrollTop=feed.scrollHeight}
function sendMessage(){const value=input.value.trim();if(!value)return;renderMessage({user:"You",initial:"Y",time:"Just now",text:value});input.value="";input.style.height="auto";feed.scrollTop=feed.scrollHeight;showToast("Message added to this preview")}
document.querySelectorAll(".channel").forEach(b=>b.addEventListener("click",()=>loadChannel(b.dataset.channel)));
$("#sendButton").addEventListener("click",sendMessage);
input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage()}});
input.addEventListener("input",()=>{input.style.height="auto";input.style.height=Math.min(input.scrollHeight,120)+"px"});
$("#newServer").addEventListener("click",()=>showToast("Server creation is coming in the next build"));
$("#inviteButton").addEventListener("click",()=>showToast("Invite links are coming soon"));
$("#profileButton").addEventListener("click",()=>showToast("Profile settings are coming soon"));
$("#searchButton").addEventListener("click",()=>showToast("Search is on the roadmap"));
loadChannel("general");
})();
