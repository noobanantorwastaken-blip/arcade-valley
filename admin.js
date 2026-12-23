const loginForm=document.getElementById('loginForm');
const loginNotice=document.getElementById('loginNotice');
const loginView=document.getElementById('loginView');
const appView=document.getElementById('appView');
const routes={overview:'/admin/overview',users:'/admin/users',moderation:'/admin/moderation',servers:'/admin/servers',logs:'/admin/logs',staff:'/admin/staff',chat:'/admin/chat'};
const titles={overview:'Overview',users:'Users',moderation:'Moderation',servers:'Servers',logs:'Audit logs',staff:'Staff',chat:'Admin chat'};
function showLogin(){loginView.hidden=false;appView.hidden=true;}
function showPage(name,writeHistory=true){
 if(!routes[name])name='overview';
 loginView.hidden=true;appView.hidden=false;
 document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+name));
 document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===name));
 document.getElementById('pageTitle').textContent=titles[name];
 document.getElementById('crumbPage').textContent=titles[name].toUpperCase();
 if(writeHistory&&location.pathname!==routes[name])history.pushState({page:name},'',routes[name]);
}
function pageFromPath(){return Object.keys(routes).find(k=>routes[k]===location.pathname.replace(/\/$/,''))||'overview';}
async function checkSession(){
 try{
  const response=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});
  if(!response.ok){showLogin();return false;}
  showPage(pageFromPath(),false);return true;
 }catch{showLogin();return false;}
}
loginForm.addEventListener('submit',async e=>{
 e.preventDefault();
 const button=loginForm.querySelector('button[type="submit"]');
 button.disabled=true;loginNotice.textContent='Signing in…';
 try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({username:document.getElementById('username').value.trim(),password:document.getElementById('password').value})});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'Sign-in failed.');
  loginForm.reset();loginNotice.textContent='';showPage('overview');
 }catch(error){loginNotice.textContent=error.message||'Could not connect. Please try again.';}
 finally{button.disabled=false;}
});
document.getElementById('nav').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b){e.preventDefault();showPage(b.dataset.page);}});
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.go)));
document.getElementById('signOut').addEventListener('click',async()=>{
 try{await fetch('/api/logout',{method:'POST',credentials:'same-origin'});}finally{history.pushState({},'','/admin/login');showLogin();loginForm.reset();}
});
window.addEventListener('popstate',()=>{checkSession();});
checkSession();