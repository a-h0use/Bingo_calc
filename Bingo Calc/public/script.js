let currentUser = null;
let data = { teams: {}, users: [] };
let currentTab = "red";

// --- Login ---
document.getElementById("loginBtn").addEventListener("click", async ()=>{
  const username = document.getElementById("loginUsername").value.trim();
  await loadData();
  const user = data.users.find(u=>u.username===username);
  if(!user){ alert("User not found"); return; }
  currentUser = user;
  document.getElementById("loginPage").style.display="none";
  document.getElementById("mainApp").style.display="block";
  if(user.admin) document.getElementById("adminPanel").style.display="block";
  renderTabs();
  renderCurrentTab();
});

async function loadData(){
  const res = await fetch("/api/data");
  data = await res.json();
}

async function saveData(){
  await fetch("/api/data",{method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data)});
}

// --- Tabs ---
function renderTabs(){
  const tabButtons = document.getElementById("tabButtons");
  tabButtons.innerHTML="";
  for(const key of Object.keys(data.teams)){
    const btn = document.createElement("button");
    btn.textContent=`${data.teams[key].name} (${calculateTotalPoints(key)})`;
    btn.className="tab-button";
    if(key===currentTab) btn.classList.add("active-tab");
    btn.style.background=data.teams[key].bg;
    btn.addEventListener("click", ()=>{
      currentTab=key;
      renderTabs();
      renderCurrentTab();
    });
    tabButtons.appendChild(btn);
  }
}

// --- Tasks & Calculator ---
const baseTasks = { "tbow":50,"shadow":50,"scythe":50,"fang":20,"lightbearer":20,"enh":30,"masori piece":35,"ancestral piece":35,"justi piece":35,"cox prayer":15 };
const nonRepeatMultipliers = { "nox point":1.08,"nox blade":1.08,"nally":1.12,"odium 1":1.05 };
const repeatableMultipliersList = [["boss pet",1.5],["skilling pet",1.2],["any new clog",1.1]];
const repeatablePenaltiesList = [["pvp death",0.99],["abby dagger",-100],["kodai",-175]];

function createTaskInput(idPrefix,name,value,isMultiplier=false){
  const wrapper=document.createElement("div");
  wrapper.className="task-card";
  wrapper.innerHTML=`<div class="task-name">${name}</div>`;
  if(isMultiplier){
    wrapper.innerHTML+=`<input type="checkbox" id="${idPrefix}_${name}" ${value?"checked":""}>`;
  } else {
    wrapper.innerHTML+=`<input type="number" min="0" value="${value||0}" id="${idPrefix}_${name}">`;
  }
  // Live redraw
  const input=wrapper.querySelector("input");
  input.addEventListener("input",()=>{renderTabs(); updateResult(); saveData();});
  if(input.type==="checkbox") input.addEventListener("change",()=>{renderTabs(); updateResult(); saveData();});
  return wrapper;
}

function renderCurrentTab(){
  const tab = data.teams[currentTab];
  const container=document.getElementById("tabContent");
  container.innerHTML="";
  const section=document.createElement("section");
  section.style.background=tab.bg;
  section.style.padding="10px";

  section.innerHTML=`<h2>Point Tiles</h2>`;
  for(const [task,pts] of Object.entries(baseTasks)){
    const val = tab.tasks[task]?.checked||false;
    section.appendChild(createTaskInput("base",task,val,true));
  }

  section.innerHTML+=`<h2>Multipliers</h2>`;
  for(const [task,mult] of Object.entries(nonRepeatMultipliers)){
    const val = tab.tasks[task]?.checked||false;
    section.appendChild(createTaskInput("nonRepeat",task,val,true));
  }

  section.innerHTML+=`<h2>Repeatable Multipliers</h2>`;
  for(const [name,mult] of repeatableMultipliersList){
    const val = tab.tasks[name]?.value||0;
    section.appendChild(createTaskInput("repeat",name,val));
  }

  section.innerHTML+=`<h2>Penalties</h2>`;
  for(const [name,val] of repeatablePenaltiesList){
    const v = tab.tasks[name]?.value||0;
    section.appendChild(createTaskInput("penalty",name,v));
  }

  container.appendChild(section);
  updateResult();
}

function updateResult(){
  const tab = data.teams[currentTab];
  let total=0;

  // base points
  for(const [task,pts] of Object.entries(baseTasks)){
    const el=document.getElementById(`base_${task}`);
    if(el?.checked){ total+=pts; tab.tasks[task]={checked:true}; } else { tab.tasks[task]={checked:false}; }
  }

  // non-repeat multiplier (only one)
  let nonMult=1;
  for(const task of Object.keys(nonRepeatMultipliers)){
    const el=document.getElementById(`nonRepeat_${task}`);
    if(el?.checked){ nonMult=nonRepeatMultipliers[task]; tab.tasks[task]={checked:true}; } else { tab.tasks[task]={checked:false}; }
  }

  // repeatable multipliers
  let bossTotal=0;
  for(const [name,mult] of repeatableMultipliersList){
    const el=document.getElementById(`repeat_${name}`);
    const val = parseInt(el?.value)||0;
    tab.tasks[name]={value:val};
    if(name==="boss pet"){ bossTotal=val; }
  }

  total *= nonMult;
  total *= Math.pow(1.2, bossTotal); // boss pet

  // penalties
  for(const [name,val] of repeatablePenaltiesList){
    const el=document.getElementById(`penalty_${name}`);
    const num = parseInt(el?.value)||0;
    tab.tasks[name]={value:num};
    if(name==="pvp death"){ total*=Math.pow(0.99,num); }
    else{ total-=val*num; }
  }

  if(total<0) total=0;
  document.getElementById("result").textContent=`Total Points: ${total.toFixed(2)}`;
  renderTabs();
  saveData();
}

// --- Admin Panel ---
document.getElementById("addUserBtn").addEventListener("click",()=>{
  const username=prompt("Enter new username:");
  if(!username) return;
  data.users.push({username,team:null,admin:false});
  saveData();
  renderUserList();
});

function renderUserList(){
  const ul=document.getElementById("userList");
  ul.innerHTML="";
  data.users.forEach(u=>{
    const row=document.createElement("div"); row.className="user-row";
    row.innerHTML=`<span>${u.username}</span><input type="text" value="${u.team||''}" placeholder="team key (red, green...)"> <button>Delete</button>`;
    row.querySelector("input").addEventListener("change",(e)=>{
      u.team=e.target.value||null;
      saveData();
    });
    row.querySelector("button").addEventListener("click",()=>{
      if(confirm(`Delete user ${u.username}?`)){
        data.users = data.users.filter(x=>x!==u);
        saveData();
        renderUserList();
      }
    });
    ul.appendChild(row);
  });
}

function calculateTotalPoints(tabKey){
  const tab = data.teams[tabKey];
  if(!tab) return 0;
  // simple approximation for tab header display
  let t=0;
  for(const [task,pts] of Object.entries(baseTasks)){
    if(tab.tasks[task]?.checked) t+=pts;
  }
  return t.toFixed(0);
}
