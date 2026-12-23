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
function routeFromPath(){const path=location.pathname.replace(/\/$/,'');const found=Object.keys(routes).find(k=>routes[k]===path);if(found){showLogin();return;}showLogin();}
loginForm.addEventListener('submit',e=>{e.preventDefault();loginNotice.textContent='Sign-in is not active yet. The secure Orbyte authentication backend must be configured before credentials can be verified. No password was sent or stored.';});
document.getElementById('nav').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b){e.preventDefault();showPage(b.dataset.page);}});
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.go)));
document.getElementById('signOut').addEventListener('click',()=>{history.pushState({},'','/admin/login');showLogin();loginForm.reset();});
window.addEventListener('popstate',routeFromPath);
routeFromPath();