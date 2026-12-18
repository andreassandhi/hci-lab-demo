/* Mesin simulator. Data skenario ada di sim-data.js. */
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const TOPICS=[["install","1. Instalasi"],["vm","2. VM"],["network","3. Network"],["storage","4. Storage"],["drs","5. DRS / HA"],["migrate","6. Migrasi"]];
const validIp=s=>/^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/.test(s);

let cur={v:"vmware",t:"install",i:0},done={},S,wiz=null,timers=[];

function freshState(v){
  const C=CONSOLES[v];
  return {hosts:C.hosts.map((n,i)=>({name:n,cpu:[35,30,25][i],down:false})),
    vms:[{name:"app-demo-01",host:C.hosts[0],on:true,info:"2 vCPU, 4 GB"},{name:"db-demo-01",host:C.hosts[0],on:true,info:"4 vCPU, 8 GB"},{name:"web-demo-01",host:C.hosts[1],on:true,info:"2 vCPU, 4 GB"}],
    objects:[],tasks:[],topo:[]};
}
const actions=()=>SCENARIOS[cur.v][cur.t];

function start(){
  timers.forEach(clearInterval);timers=[];wiz=null;$("modal").hidden=true;
  S=freshState(cur.v);cur.i=0;done={};render();
}

function render(){
  document.body.dataset.v=cur.v;
  $("vendors").innerHTML=Object.entries(CONSOLES).map(([k,c])=>`<button data-vendor="${k}" class="${k===cur.v?"on":""}">${c.label}</button>`).join("");
  $("topics").innerHTML=TOPICS.map(([k,n])=>`<button data-topic="${k}" class="${k===cur.t?"on":""}">${n}</button>`).join("");
  const C=CONSOLES[cur.v],A=actions(),a=A[cur.i];
  $("top").innerHTML=`<b>${C.title}</b><nav>${C.menu.map(m=>`<span class="${m===C.active[cur.t]?"on":""}">${m}</span>`).join("")}</nav><span class="who">admin · simulasi</span>`;
  $("lab").innerHTML=`<h3>Langkah lab</h3><ol>${A.map((x,i)=>`<li class="${done[i]?"done":""} ${i===cur.i?"now":""}"><button data-step="${i}">${i+1}. ${esc(x.b)}<small>${done[i]?"Selesai":x.approx?"Disederhanakan":"Sesuai layar video"}</small></button></li>`).join("")}</ol><button data-reset>Ulangi dari awal</button>`;
  renderView(a);renderTasks();
}

function renderView(a){
  const A=actions(),all=A.every((_,i)=>done[i]);
  const link=a.at?` <a href="https://www.youtube.com/watch?v=${a.at[0]}&t=${a.at[1]}s" target="_blank" rel="noopener">Lihat di video ${Math.floor(a.at[1]/60)}:${String(a.at[1]%60).padStart(2,"0")}</a>`:"";
  const objs=S.objects.length?`<h4>Objek yang sudah dibuat</h4><div style="overflow-x:auto"><table><tr><th>Jenis</th><th>Nama</th><th>Keterangan</th></tr>${S.objects.map(o=>`<tr><td>${esc(o.kind)}</td><td>${esc(o.name)}</td><td>${esc(o.detail)}</td></tr>`).join("")}</table></div>`:"";
  $("view").innerHTML=`<div class="guide"><strong>${esc(a.b)}.</strong> ${esc(a.g)}${link}</div>
  <button class="go" data-run>${esc(a.btn||a.b)}</button>${all?" <strong>Semua langkah topik ini selesai.</strong>":""}
  <div class="hosts">${S.hosts.map(h=>`<div class="host ${h.down?"down":""}"><strong>${esc(h.name)}</strong> ${h.down?"(mati)":""}<div>CPU ${h.cpu}%</div><div class="bar"><i class="${h.cpu>80?"hot":""}" style="width:${h.cpu}%"></i></div>${S.vms.filter(v=>v.host===h.name).map(v=>`<span class="vm ${v.on?"on":""}" title="${esc(v.info)}">${esc(v.name)}</span>`).join("")}</div>`).join("")}</div>
  ${S.topo.length?topology():""}<div id="ping"></div>${objs}`;
}

function topology(){
  const layer={edge:20,router:90,switch:160,vm:230},byLayer={};
  S.topo.forEach(n=>(byLayer[n.type]??=[]).push(n));
  const pos={};Object.entries(byLayer).forEach(([t,list])=>list.forEach((n,i)=>pos[n.name]=[80+i*170,layer[t]]));
  const lines=S.topo.flatMap(n=>(n.to||[]).map(t=>pos[t]&&`<line x1="${pos[n.name][0]}" y1="${pos[n.name][1]+18}" x2="${pos[t][0]}" y2="${pos[t][1]+18}" stroke="#17b3c1" stroke-width="2"/>`)).join("");
  const color={edge:"#44596b",router:"#d9822b",switch:"#12a8b6",vm:"#2e7d32"};
  return `<div class="topo"><svg viewBox="0 0 700 290" width="700" height="290" role="img" aria-label="Topologi jaringan virtual">${lines}${S.topo.map(n=>{const [x,y]=pos[n.name];return `<rect x="${x-70}" y="${y}" width="140" height="36" rx="5" fill="${color[n.type]}"/><text x="${x}" y="${y+23}" text-anchor="middle" fill="#fff" font-size="12">${esc(n.name)}</text>`}).join("")}</svg></div>`;
}

function renderTasks(){
  $("tasks").innerHTML=`<strong>Recent Tasks</strong>`+(S.tasks.length?S.tasks.map(t=>`<div>${esc(t.name)}<span class="bar"><i style="width:${t.p}%"></i></span>${t.p<100?t.p+"%":"Completed"}</div>`).join(""):`<div>Belum ada task.</div>`);
}

function runTask(a,v){
  const i=cur.i,state=S,task={name:a.task||a.b,p:0};
  state.tasks.unshift(task);renderTasks();
  let seq=1;
  const id=setInterval(()=>{
    task.p=Math.min(100,task.p+(a.ping?10:25));
    if(a.ping){const p=$("ping");if(p){if(!p.firstChild)p.innerHTML='<div class="ping"></div>';p.firstChild.insertAdjacentHTML("beforeend",`<div>Reply from 10.10.100.21: bytes=32 time=${task.p===90?14:1}ms TTL=128 (seq ${seq++})</div>`)}}
    if(task.p===100){
      clearInterval(id);
      const ping=$("ping")?.innerHTML;
      a.fx?.(state,v);done[i]=true;
      if(cur.i===i&&i<actions().length-1)cur.i=i+1;
      render();if(ping)$("ping").innerHTML=ping;
    }else renderTasks();
  },280);
  timers.push(id);
}

/* ---------- wizard ---------- */
function openWizard(a){
  wiz={a,p:0,v:{}};
  a.steps.forEach(st=>(st.f||[]).forEach(f=>{if(f.type==="sel"||f.type==="radio")wiz.v[f.k]=f.ex;if(f.type==="check")wiz.v[f.k]=f.ex}));
  drawWizard();$("modal").hidden=false;$("modal").querySelector("input,select,button.primary")?.focus();
}
const closeWizard=()=>{wiz=null;$("modal").hidden=true};
const vmOptions=()=>S.vms.map(v=>v.name);

function field(f,i){
  if(f.type==="sec")return `<div class="sec">${esc(f.k)}</div>`;
  if(f.type==="info")return `<p>${esc(f.k)}</p>`;
  const val=wiz.v[f.k]??"",id="w"+i;
  const opts=f.opts==="vms"?vmOptions():f.opts==="hosts"?S.hosts.filter(h=>!h.down).map(h=>h.name):f.opts;
  let c;
  if(f.type==="sel")c=`<select id="${id}" data-f="${i}">${opts.map(o=>`<option ${o===val?"selected":""}>${esc(o)}</option>`).join("")}</select>`;
  else if(f.type==="radio")c=`<div class="radios" id="${id}">${opts.map(o=>`<label><input type="radio" name="${id}" data-f="${i}" value="${esc(o)}" ${o===val?"checked":""}> ${esc(o)}</label>`).join("")}</div>`;
  else if(f.type==="check")c=`<div><input type="checkbox" id="${id}" data-f="${i}" ${val?"checked":""}></div>`;
  else c=`<input type="text" id="${id}" data-f="${i}" value="${esc(val)}" placeholder="${esc(f.ex)}" autocomplete="off">`;
  return `<div class="row"><label for="${id}">${esc(f.k)}</label>${c}</div>`;
}

function drawWizard(){
  const {a,p}=wiz,st=a.steps[p],many=a.steps.length>1,last=p===a.steps.length-1;
  const review=st.review?`<table>${a.steps.flatMap(s=>s.f||[]).filter(f=>!["sec","info"].includes(f.type)).map(f=>`<tr><th>${esc(f.k)}</th><td>${esc(f.type==="check"?(wiz.v[f.k]?"Enabled":"Disabled"):wiz.v[f.k])}</td></tr>`).join("")}</table>`:"";
  $("modal").innerHTML=`<div class="win ${a.ui==="term"?"term":""}" role="dialog" aria-modal="true" aria-label="${esc(a.title)}">
  <h2>${esc(a.title)}<button type="button" data-close aria-label="Tutup">×</button></h2>
  <form id="wform" novalidate><div class="wcols">
  ${many&&a.ui!=="term"?`<div class="wsteps">${a.steps.map((s,i)=>`<div class="${i<p?"done":i===p?"on":""}">${i+1}. ${esc(s.n)}</div>`).join("")}</div>`:""}
  <div class="wbody"><h4>${many?esc(st.n):""}</h4>${st.t?`<p>${esc(st.t)}</p>`:""}${(st.f||[]).map(field).join("")}${review}</div></div>
  <div class="wfoot"><button type="button" data-example>Isi contoh</button><span>
  <button type="button" data-close>Cancel</button> ${many?`<button type="button" data-back ${p?"":"disabled"}>Back</button>`:""}
  <button class="primary">${last?esc(a.ok||"Finish"):"Next"}</button></span></div></form></div>`;
}

function problem(f){
  const val=wiz.v[f.k];
  if(f.type==="check")return f.must&&!val?"Harus dicentang untuk lanjut":"";
  if(["sel","radio","sec","info"].includes(f.type))return "";
  if(f.optional&&!val)return "";
  if(!val)return "Wajib diisi (atau klik Isi contoh)";
  if(f.type==="ip"&&!validIp(val))return "Format IP salah";
  if(f.type==="num"&&!/^\d+$/.test(val))return "Harus angka";
  return "";
}

document.addEventListener("input",e=>{
  if(!wiz||e.target.dataset.f===undefined)return;
  const f=wiz.a.steps[wiz.p].f[+e.target.dataset.f];
  wiz.v[f.k]=e.target.type==="checkbox"?e.target.checked:e.target.value.trim();
});
document.addEventListener("submit",e=>{
  e.preventDefault();if(!wiz)return;
  let first=null;
  (wiz.a.steps[wiz.p].f||[]).forEach((f,i)=>{
    const msg=problem(f),el=$("w"+i);if(!el)return;
    const row=el.closest(".row");row.classList.toggle("bad",!!msg);row.querySelector(".err")?.remove();
    if(msg){row.insertAdjacentHTML("beforeend",`<span class="err">${msg}</span>`);first??=el}
  });
  if(first){first.focus?.();return}
  if(wiz.p<wiz.a.steps.length-1){wiz.p++;drawWizard();return}
  const {a,v}=wiz;closeWizard();runTask(a,v);
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&wiz)closeWizard()});
document.addEventListener("click",e=>{
  const t=e.target.closest("button");if(!t)return;
  const d=t.dataset;
  if(d.vendor){cur.v=d.vendor;start()}
  else if(d.topic){cur.t=d.topic;start()}
  else if(d.step!==undefined){cur.i=+d.step;render()}
  else if("reset" in d)start();
  else if("run" in d){const a=actions()[cur.i];if(S.tasks.some(x=>x.p<100))return;a.steps?openWizard(a):runTask(a,{})}
  else if("close" in d)closeWizard();
  else if("back" in d){wiz.p--;drawWizard()}
  else if("example" in d){(wiz.a.steps[wiz.p].f||[]).forEach(f=>{if(["text","ip","num"].includes(f.type)&&!wiz.v[f.k])wiz.v[f.k]=f.ex;if(f.type==="check"&&f.must)wiz.v[f.k]=true});drawWizard()}
});

const q=new URLSearchParams(location.search);
if(CONSOLES[q.get("v")])cur.v=q.get("v");
if(TOPICS.some(x=>x[0]===q.get("t")))cur.t=q.get("t");
start();
