const $ = (id) => document.getElementById(id);
const API_ORIGIN = ["3000", "3001"].includes(location.port) ? "" : "http://localhost:3000";
const today = new Date();
$("today").textContent = today.toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"});

let data = {members:[],training:[],events:[],announcements:[],messages:[]};
const token = localStorage.getItem("sportshub_token");
let currentUser = JSON.parse(localStorage.getItem("sportshub_user") || "null");
if (!token || !currentUser) window.location.replace("login.html");

async function api(path, options={}) {
  const response = await fetch(API_ORIGIN + "/api" + path, {
    ...options,
    headers: {"Content-Type":"application/json", "Authorization":"Bearer "+token, ...(options.headers||{})}
  });
  const result = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(result.error || "Request failed");
  return result;
}
let editing = null, currentType = null;

function updateCurrentUser(user){
  currentUser={...currentUser,...user};
  localStorage.setItem("sportshub_user",JSON.stringify(currentUser));
  document.querySelectorAll(".profile strong").forEach(el=>el.textContent=currentUser.name);
  document.querySelectorAll(".profile small").forEach(el=>el.textContent=currentUser.role);
  document.querySelectorAll(".avatar,.mini-avatar").forEach(el=>el.textContent=initials(currentUser.name));
  const isAdmin=currentUser.role==="admin";
  ["addMemberBtn","quickAdd","quickAddTraining","quickAddEvent","quickAddAnnouncement","addTrainingBtn","addEventBtn","addAnnouncementBtn"].forEach(id=>{const el=$(id);if(el)el.hidden=!isAdmin;});
  const quickActions=$("quickActions");if(quickActions)quickActions.hidden=!isAdmin;
}

async function save(){
  try { await api("/data", {method:"PUT", body:JSON.stringify(data)}); renderAll(); }
  catch(error) { showToast(error.message); }
}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function initials(name){return name.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();}
function prettyDate(date){if(!date)return "—";return new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});}
function showToast(message){const t=$("toast");t.textContent=message;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300);}
function navigate(page){
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+page));
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  const labels={dashboard:"Dashboard",members:"Members",training:"Training schedule",events:"Events & tournaments",announcements:"Announcements",community:"Member community"};
  $("crumb").textContent=labels[page]||"Dashboard";
  $("sidebar").classList.remove("open");
}
document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.go)));
$("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("topNotice").addEventListener("click",()=>navigate("announcements"));
$("helpBtn").addEventListener("click",()=>showToast("Use the sidebar to manage members, training, events and updates."));
$("logoutBtn").addEventListener("click",()=>{localStorage.removeItem("sportshub_token");localStorage.removeItem("sportshub_user");window.location.href="login.html";});
if(currentUser)updateCurrentUser(currentUser);


const fields = {
  member:[
    {name:"name",label:"Full name",placeholder:"e.g. Ananya Rao",required:true},
    {name:"sport",label:"Sport",type:"select",options:["Football","Basketball","Cricket","Badminton","Volleyball","Athletics","Tennis","Swimming"],required:true},
    {name:"email",label:"Email address",type:"email",placeholder:"member@example.com",required:true},
    {name:"joined",label:"Date joined",type:"date",required:true},
    {name:"status",label:"Membership status",type:"select",options:["Active","Inactive"],required:true}
  ],
  training:[
    {name:"title",label:"Session title",placeholder:"e.g. Football team practice",required:true},
    {name:"sport",label:"Sport",type:"select",options:["Football","Basketball","Cricket","Badminton","Volleyball","Athletics","Tennis","Swimming"],required:true},
    {name:"date",label:"Date",type:"date",required:true},
    {name:"time",label:"Start time",type:"time",required:true},
    {name:"venue",label:"Venue",placeholder:"e.g. Main Ground",required:true},
    {name:"coach",label:"Coach / trainer",placeholder:"Coach name"}
  ],
  event:[
    {name:"title",label:"Event name",placeholder:"e.g. Inter-Club Cup",required:true},
    {name:"date",label:"Event date",type:"date",required:true},
    {name:"venue",label:"Venue",placeholder:"Event location",required:true},
    {name:"description",label:"Description",type:"textarea",full:true,placeholder:"Add event details..."}
  ],
  announcement:[
    {name:"title",label:"Announcement title",placeholder:"What is the update about?",required:true},
    {name:"body",label:"Message",type:"textarea",full:true,placeholder:"Write your announcement...",required:true}
  ]
};
function openModal(type,id=null){
  currentType=type;editing=id;
  const item=id?data[type==="member"?"members":type==="training"?"training":type==="event"?"events":"announcements"].find(x=>x.id===id):{};
  const title={member:"member",training:"training session",event:"event",announcement:"announcement"}[type];
  $("modalTitle").textContent=(id?"Edit ":"Add ")+title;
  $("modalFields").innerHTML=fields[type].map(f=>{
    const val=item?.[f.name]||"";
    let control;
    if(f.type==="select") control=`<select name="${f.name}" ${f.required?"required":""}>${f.options.map(o=>`<option ${val===o?"selected":""}>${o}</option>`).join("")}</select>`;
    else if(f.type==="textarea") control=`<textarea name="${f.name}" placeholder="${f.placeholder||""}" ${f.required?"required":""}>${escapeHTML(val)}</textarea>`;
    else control=`<input name="${f.name}" type="${f.type||"text"}" value="${escapeHTML(val)}" placeholder="${f.placeholder||""}" ${f.required?"required":""}>`;
    return `<div class="field ${f.full?"full":""}"><label>${f.label}</label>${control}</div>`;
  }).join("");
  if(type==="member"&&!id)$("modalFields").querySelector('[name="joined"]').value=today.toISOString().slice(0,10);
  if(type==="announcement"&&!id){} 
  $("modalBackdrop").classList.add("show");
}
function closeModal(){$("modalBackdrop").classList.remove("show");$("modalForm").reset();editing=null;}
$("closeModal").addEventListener("click",closeModal);$("cancelModal").addEventListener("click",closeModal);
$("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))closeModal();});
$("modalForm").addEventListener("submit",e=>{
  e.preventDefault();
  const obj=Object.fromEntries(new FormData(e.target).entries());
  const key={member:"members",training:"training",event:"events",announcement:"announcements"}[currentType];
  if(currentType==="announcement"&&!editing)obj.date=today.toISOString().slice(0,10);
  if(editing){const index=data[key].findIndex(x=>x.id===editing);data[key][index]={...data[key][index],...obj};}
  else data[key].unshift({id:Date.now(),...obj});
  save();closeModal();showToast(editing?"Changes saved":"Added successfully");
});
$("addMemberBtn").addEventListener("click",()=>openModal("member"));
$("quickAdd").addEventListener("click",()=>openModal("member"));
$("quickAddTraining").addEventListener("click",()=>openModal("training"));
$("quickAddEvent").addEventListener("click",()=>openModal("event"));
$("quickAddAnnouncement").addEventListener("click",()=>openModal("announcement"));
$("addTrainingBtn").addEventListener("click",()=>openModal("training"));
$("addEventBtn").addEventListener("click",()=>openModal("event"));
$("addAnnouncementBtn").addEventListener("click",()=>openModal("announcement"));

function removeItem(type,id){
  if(!confirm("Are you sure you want to delete this item?"))return;
  data[type]=data[type].filter(x=>x.id!==id);save();showToast("Item deleted");
}
function renderMembers(){
  const query=$("memberSearch").value.toLowerCase(),filter=$("memberFilter").value;
  const list=data.members.filter(m=>(filter==="all"||m.status===filter)&&[m.name,m.sport,m.email].some(v=>v.toLowerCase().includes(query)));
  $("membersTable").innerHTML=list.map(m=>`<tr><td><div class="member-cell"><span class="member-avatar">${initials(escapeHTML(m.name))}</span>${escapeHTML(m.name)}</div></td><td>${escapeHTML(m.sport)}</td><td>${escapeHTML(m.email)}</td><td>${prettyDate(m.joined)}</td><td><span class="status ${m.status==="Inactive"?"inactive":""}">${m.status}</span></td><td><button class="action-btn" data-edit="member" data-id="${m.id}" title="Edit">✎</button><button class="action-btn" data-delete="members" data-id="${m.id}" title="Delete">×</button></td></tr>`).join("");
  $("membersEmpty").hidden=list.length>0;
}
function renderTraining(){
  const q=$("trainingSearch").value.toLowerCase(),sport=$("trainingSportFilter").value;
  const list=data.training.filter(x=>(sport==="all"||x.sport===sport)&&[x.title,x.sport,x.venue,x.coach||""].some(v=>v.toLowerCase().includes(q)));
  $("trainingCards").innerHTML=list.map(x=>`<article class="info-card"><div class="card-top"><span class="sport-badge">◷</span><span class="event-date">${prettyDate(x.date)}</span></div><h3>${escapeHTML(x.title)}</h3><p class="description">${escapeHTML(x.sport)} training session</p><div class="detail-line"><span>Time</span><b>${escapeHTML(x.time)}</b></div><div class="detail-line"><span>Venue</span><b>${escapeHTML(x.venue)}</b></div><div class="detail-line"><span>Coach</span><b>${escapeHTML(x.coach||"Not assigned")}</b></div><div class="card-actions"><button class="action-btn" data-edit="training" data-id="${x.id}">Edit</button><button class="action-btn" data-delete="training" data-id="${x.id}">Delete</button></div></article>`).join("");
  $("trainingEmpty").hidden=list.length>0;
}
function renderEvents(){
  $("eventCards").innerHTML=data.events.map(x=>`<article class="info-card"><div class="card-top"><span class="sport-badge">⚑</span><span class="event-date">${prettyDate(x.date)}</span></div><h3>${escapeHTML(x.title)}</h3><p class="description">${escapeHTML(x.description||"Club event")}</p><div class="detail-line"><span>Venue</span><b>${escapeHTML(x.venue)}</b></div><div class="card-actions"><button class="action-btn" data-edit="event" data-id="${x.id}">Edit</button><button class="action-btn" data-delete="events" data-id="${x.id}">Delete</button></div></article>`).join("");
  $("eventsEmpty").hidden=data.events.length>0;
}
function renderAnnouncements(){
  $("announcementCards").innerHTML=data.announcements.map(x=>`<article class="announcement-full"><h3>${escapeHTML(x.title)}</h3><p>${escapeHTML(x.body)}</p><small>Posted ${prettyDate(x.date)}</small><div class="card-actions"><button class="action-btn" data-edit="announcement" data-id="${x.id}">Edit</button><button class="action-btn" data-delete="announcements" data-id="${x.id}">Delete</button></div></article>`).join("");
  $("announcementsEmpty").hidden=data.announcements.length>0;
}
function renderDashboard(){
  $("statMembers").textContent=data.members.length;$("statTraining").textContent=data.training.length;$("statEvents").textContent=data.events.length;$("statAnnouncements").textContent=data.announcements.length;
  $("dashboardTraining").innerHTML=data.training.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,3).map(x=>`<div class="compact-row"><div class="date-tile"><b>${new Date(x.date+"T00:00:00").getDate()}</b><small>${new Date(x.date+"T00:00:00").toLocaleDateString("en",{month:"short"})}</small></div><div class="compact-info"><strong>${escapeHTML(x.title)}</strong><small>${escapeHTML(x.time)} · ${escapeHTML(x.venue)}</small></div><span class="pill">${escapeHTML(x.sport)}</span></div>`).join("")||'<p class="subheading">No training sessions scheduled.</p>';
  $("dashboardAnnouncements").innerHTML=data.announcements.slice(0,3).map(x=>`<div class="announcement-item"><strong>${escapeHTML(x.title)}</strong><p>${escapeHTML(x.body)}</p><small>${prettyDate(x.date)}</small></div>`).join("")||'<p class="subheading">No announcements posted.</p>';
  $("dashboardEvents").innerHTML=data.events.slice(0,3).map(x=>`<div class="event-mini"><span class="sport-badge">⚑</span><div><strong>${escapeHTML(x.title)}</strong><small>${prettyDate(x.date)} · ${escapeHTML(x.venue)}</small></div></div>`).join("")||'<p class="subheading">No upcoming events.</p>';
}
function renderAll(){renderMembers();renderTraining();renderEvents();renderAnnouncements();renderDashboard();renderCommunity();}
let activeChannel = "All";
function renderCommunity(){
  const list = data.messages.filter(m=>activeChannel==="All"||m.channel===activeChannel);
  $("channelTitle").textContent=activeChannel==="All"?"All messages":"# "+activeChannel;
  $("messageCount").textContent=list.length+" message"+(list.length===1?"":"s");
  $("allCount").textContent=data.messages.length;
  $("chatMessages").innerHTML=list.map(m=>`<article class="chat-message"><div class="chat-avatar">${initials(escapeHTML(m.name))}</div><div class="chat-bubble-wrap"><div class="chat-meta"><strong>${escapeHTML(m.name)}</strong><span class="chat-channel"># ${escapeHTML(m.channel)}</span><time>${escapeHTML(m.time)}</time><button class="chat-delete" data-message-delete="${m.id}" title="Delete message">×</button></div><div class="chat-bubble">${escapeHTML(m.text)}</div></div></article>`).join("")||'<div class="chat-empty">No messages in this channel yet. Start the conversation.</div>';
  $("chatMessages").scrollTop=$("chatMessages").scrollHeight;
}
document.querySelectorAll(".channel-btn").forEach(btn=>btn.addEventListener("click",()=>{
  activeChannel=btn.dataset.channel;
  document.querySelectorAll(".channel-btn").forEach(b=>b.classList.toggle("active",b===btn));
  renderCommunity();
}));
$("chatForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const text=$("chatText").value.trim(), channel=$("chatChannel").value;
  if(!text)return;
  try{const message=await api("/messages",{method:"POST",body:JSON.stringify({text,channel})});data.messages.push(message);$("chatText").value="";activeChannel=channel;document.querySelectorAll(".channel-btn").forEach(b=>b.classList.toggle("active",b.dataset.channel===channel));renderCommunity();showToast("Message posted to #"+channel);}
  catch(error){showToast(error.message);}
});
document.addEventListener("click",async e=>{
  const messageDelete=e.target.closest("[data-message-delete]");
  if(messageDelete){
    const id=Number(messageDelete.dataset.messageDelete);
    if(confirm("Delete this message?")){
      try{await api("/messages/"+id,{method:"DELETE"});data.messages=data.messages.filter(m=>m.id!==id);renderCommunity();showToast("Message deleted");}
      catch(error){showToast(error.message);}
    }
  }
});

document.addEventListener("click",e=>{
  const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
  if(edit)openModal(edit.dataset.edit,Number(edit.dataset.id));
  if(del)removeItem(del.dataset.delete,Number(del.dataset.id));
});
$("memberSearch").addEventListener("input",renderMembers);$("memberFilter").addEventListener("change",renderMembers);
$("trainingSearch").addEventListener("input",renderTraining);$("trainingSportFilter").addEventListener("change",renderTraining);
async function initSportsHub(){
  try{const session=await api("/auth/me");updateCurrentUser(session.user);data=await api("/data");renderAll();$("chatName").value=currentUser.name;}
  catch(error){showToast(error.message);if(error.message.toLowerCase().includes("token")||error.message.toLowerCase().includes("unauthorized")){localStorage.clear();window.location.href="login.html";}}
}
initSportsHub();
