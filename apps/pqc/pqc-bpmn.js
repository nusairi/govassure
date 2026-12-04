/* PROCESS VIEW: the assessment as a BPMN-style process model (layout and interaction reused from the DevSecOps model). */
(function(){
"use strict";
var BN = [
 {id:"S1",t:"start",x:100,y:83,l:["Engagement","starts"],code:"Start",title:"The engagement starts",
  d:"A programme asks for a discovery and assessment of cryptography across the estate, so a post-quantum migration can be planned and started.",refs:["Phase 1 Scope"],note:"The same flow applies to a single tenant or a group of them; only the scope statement changes."},
 {id:"T1",t:"task",x:220,y:83,l:["Scope & rules","of engagement"],code:"T1",title:"Agree scope and rules of engagement",
  d:"Agree which services, sites, cloud platforms, devices and suppliers are in the first discovery cut, who owns the inventory, and how the work is done: read-only access, approved tools, where evidence may be stored and who sees it.",refs:["Phase 1 Scope","NCSC CAF"],note:"In secure environments the tools and the evidence store are often decided by the environment owner. Write them down before discovery starts."},
 {id:"T2",t:"task",x:220,y:378,l:["Grant read-only","access"],code:"T2",title:"Owners grant read-only access",
  d:"Owners provide read-only accounts and roles enough to list TLS settings, certificates, vaults and platform configuration. Anything needing more rights is a separate, approved request.",refs:["NCSC secure system administration"],note:"Read-only by default. Anything needing more rights is a separate, approved request."},
 {id:"T3",t:"task",x:380,y:185,l:["Discover","the estate"],code:"T3",title:"Discover the estate",
  d:"Build the cryptographic inventory: TLS and other protocols, certificates, keys, libraries, devices and suppliers. Run the read-only discovery commands, ask suppliers, and note anything that could not be reached.",refs:["Phase 2 Discover","Toolkit: discovery commands"],note:"Facts from systems first, interviews second."},
 {id:"G1",t:"gw",x:505,y:185,lp:"above",l:["R1 · Inventory","owned?"],gate:0,code:"R1",title:"Gate R1: is the inventory started and owned?",
  d:"Is there a named owner and a living list of in-scope services, certificates, keys, devices and suppliers? Unknown or unowned crypto-bearing assets go back to their owners before readiness is judged.",refs:["Gate R1","CIS Control 1"],note:"Blocks if more than 5% of in-scope servers have no owner (illustrative threshold)."},
 {id:"T4",t:"task",x:505,y:378,l:["Confirm unknown","assets & owners"],code:"T4",title:"Owners confirm unknown assets",
  d:"Owners confirm what each unknown service, certificate, key or device is, who owns it, and whether it should be in scope or decommissioned.",refs:["NCSC asset management"],note:"Unowned assets that nobody claims become findings in their own right."},
 {id:"T5",t:"task",x:625,y:185,l:["Prioritise &","map dependencies"],code:"T5",title:"Prioritise and map dependencies",
  d:"Link the layers and apply a conservative longevity view: which long-lived data, exposed paths and hard-to-change roots of trust should come first. See the Risk and dependencies tab.",refs:["Phase 3","Dependency model"],note:"Shared foundations such as DNS and the hybrid link decide the order of remediation."},
 {id:"T6",t:"task",x:765,y:185,l:["Assess readiness","by layer"],code:"T6",title:"Assess readiness, layer by layer",
  d:"Compare what was found with the target state for each item on the crypto estate map, and run the readiness gates, including act-now TLS and the accelerated priority list.",refs:["Phase 4","Estate map","Gates R1 to R7"],note:"Each judgement records the evidence it rests on."},
 {id:"G2",t:"gw",x:895,y:185,lp:"above",l:["R3 · Act-now","TLS path?"],gate:2,code:"R3",title:"Gate R3: is the act-now TLS path under way?",
  d:"Ready here means old TLS versions are off, TLS 1.3 is offered on internet-facing services, and NCSC-recommended key-exchange groups are enabled and tested where the product already supports them. Origin and mail hops should be on the same list.",refs:["Gate R3","NCSC TLS guidance"],note:"The same decision point is re-run after each remediation round."},
 {id:"T7",t:"task",x:895,y:270,l:["Record gaps","& risks"],code:"T7",title:"Record gaps and risks",
  d:"Each gap becomes a finding in the register: what was found, the evidence reference, impact, likelihood, a risk rating and an owner.",refs:["Phase 5","Findings register"],note:"One finding per gap keeps remediation traceable."},
 {id:"G3",t:"gw",x:765,y:270,lp:"below",l:["Fits approved design?"],code:"G",title:"Does the fix fit the approved design?",
  d:"Remediation has to follow the approved technical design and security standards. If a fix needs a design change or an exception, it goes to the Design Authority first.",refs:["Phase 6"],note:"This keeps remediation from creating new, unapproved architecture."},
 {id:"T9",t:"task",x:765,y:378,l:["Plan & carry out","remediation"],code:"T8",title:"Plan and carry out remediation",
  d:"Owners carry out the agreed actions in dependency order, for example enabling recommended TLS profiles and fixing inventory gaps before harder product replacements.",refs:["Phase 6","Remediation plan"],note:"Infrastructure teams own the change; the assessor supports and checks."},
 {id:"T10",t:"task",x:640,y:628,l:["Design Authority","decision"],code:"T9",title:"Design Authority decision or exception",
  d:"The Design Authority approves a design change, or records a time-limited exception with an owner and a review date.",refs:["Governance"],note:"An exception is a decision with an owner, not a way to close a finding."},
 {id:"T12",t:"task",x:1030,y:270,l:["Retest &","capture evidence"],code:"T10",title:"Retest and capture evidence",
  d:"The assessor re-runs the relevant checks and stores fresh evidence. If a retest fails, the item goes back to remediation.",refs:["Phase 4","Evidence complete (R7)"],note:"Evidence after the fix is what lets the finding close."},
 {id:"T8",t:"task",x:1160,y:493,l:["Confirm TLS &","supplier answers"],code:"T11",title:"Confirm TLS changes and supplier answers",
  d:"Owners and assessors confirm that act-now TLS changes and supplier answers are in place, and that evidence has been stored.",refs:["NCSC TLS guidance","Supplier questions"],note:"A platform setting that is available but off is not the same as a completed act-now action."},
 {id:"T13",t:"task",x:1070,y:83,l:["Report","& handover"],code:"T12",title:"Report and hand over",
  d:"Produce the assessment report and the findings register, hand over a living inventory and plan, and leave the organisation able to update the plan if official deprecation dates change.",refs:["Phase 7","Report template"],note:"Handover is complete when every open finding has an owner who has accepted it."},
 {id:"E1",t:"end",x:1190,y:83,l:["Handover","complete"],code:"End",title:"Handover complete",
  d:"The cryptographic estate's readiness position is known, evidenced and owned, with an accelerated plan that treats published official years as outer limits under review.",refs:["Phase 7"],note:""}
];
var BE = [
 {id:"e1",p:[[117,83],[161,83]]},
 {id:"e2",p:[[220,110],[220,351]],lab:"access request",lx:226,ly:240},
 {id:"e3",p:[[279,378],[300,378],[300,185],[321,185]]},
 {id:"e4",p:[[439,185],[481,185]]},
 {id:"e5",p:[[529,185],[566,185]],lab:"Yes",lx:533,ly:178},
 {id:"n1",p:[[505,209],[505,351]],lab:"No: unknown assets",lx:511,ly:245,block:true},
 {id:"e6",p:[[446,378],[380,378],[380,212]],lab:"added to inventory",lx:386,ly:400},
 {id:"e7",p:[[684,185],[706,185]]},
 {id:"e8",p:[[824,185],[871,185]]},
 {id:"e9",p:[[919,185],[1160,185],[1160,466]],lab:"Ready",lx:925,ly:178},
 {id:"n2",p:[[895,209],[895,243]],lab:"Not ready",lx:901,ly:232,block:true},
 {id:"e10",p:[[836,270],[789,270]]},
 {id:"e11",p:[[765,294],[765,351]],lab:"Yes",lx:771,ly:336},
 {id:"m1",p:[[741,270],[640,270],[640,601]],msg:true,lab:"No: needs a design decision",lx:646,ly:560},
 {id:"m2",p:[[699,628],[765,628],[765,405]],msg:true,lab:"decision / exception",lx:771,ly:600},
 {id:"e12",p:[[824,378],[1030,378],[1030,297]]},
 {id:"e13",p:[[1030,243],[1030,152],[895,152],[895,161]],lab:"re-check",lx:960,ly:147},
 {id:"e14",p:[[1101,493],[1095,493],[1095,110]],lab:"data confirmed",lx:1000,ly:440},
 {id:"e15",p:[[1129,83],[1173,83]]}
];
var BSCEN = [
 {c:"SC-1",n:"Ready first time",d:"Inventory is owned and the act-now TLS path passes first time",
  nodes:["S1","T1","T2","T3","G1","T5","T6","G2","T8","T13","E1"],edges:["e1","e2","e3","e4","e5","e7","e8","e9","e14","e15"]},
 {c:"SC-2",n:"Unknown assets found",d:"R1 fails, owners confirm unknown crypto-bearing assets, discovery reruns",
  nodes:["S1","T1","T2","T3","G1","T4"],edges:["e1","e2","e3","e4","n1","e6"]},
 {c:"SC-3",n:"Act-now TLS not ready",d:"Recommended key exchange not yet enabled: record, remediate, retest, re-check",
  nodes:["T6","G2","T7","G3","T9","T12","G2","T8","T13","E1"],edges:["e8","n2","e10","e11","e12","e13","e9","e14","e15"]},
 {c:"SC-4",n:"Fix needs a design change",d:"The fix falls outside the approved design, so the Design Authority decides",
  nodes:["G2","T7","G3","T10","T9","T12"],edges:["n2","e10","m1","m2","e12","e13"]}
];
var NS="http://www.w3.org/2000/svg", svg=document.getElementById("bpmn");
if(!svg) return;
function e(n,a,par){var x=document.createElementNS(NS,n);for(var k in a)x.setAttribute(k,a[k]);(par||svg).appendChild(x);return x;}
function tx(x,y,cls,lines,anchor,par){var t=e("text",{x:x,y:y,"text-anchor":anchor||"middle","class":cls},par);
  lines.forEach(function(L,i){var s=e("tspan",{x:x,dy:i===0?0:11},t);s.textContent=L;});return t;}
var L={bg:e("g",{}),ed:e("g",{}),nd:e("g",{})};
var defs=e("defs",{});
[["ar","#0b3d5c",0],["arB","#9d2235",0],["arM","#5e6a80",1]].forEach(function(m){
  var mk=e("marker",{id:m[0],markerWidth:9,markerHeight:9,refX:7.6,refY:4.5,orient:"auto"},defs);
  e("path",m[2]?{d:"M1 1 L8 4.5 L1 8 Z",fill:"none",stroke:m[1],"stroke-width":1.2}:{d:"M1 1 L8 4.5 L1 8 Z",fill:m[1]},mk); });
var PX=30, PW=1200;
function pool(x,y,w,h,name,gov){
  e("rect",{x:x,y:y,width:w,height:h,"class":"pool-frame"},L.bg);
  e("rect",{x:x,y:y,width:26,height:h,"class":"pool-band"+(gov?" gov":"")},L.bg);
  var t=e("text",{x:x+17,y:y+h/2,"class":"pool-band-text","text-anchor":"middle",transform:"rotate(-90 "+(x+17)+" "+(y+h/2)+")"},L.bg); t.textContent=name; }
function lane(x,y,w,h,name,cls){
  e("rect",{x:x+52,y:y,width:w-52,height:h,"class":cls},L.bg);
  e("rect",{x:x+26,y:y,width:26,height:h,"class":"lane-band"},L.bg);
  var cx=x+39, cy=y+h/2, rows=(Object.prototype.toString.call(name)==="[object Array]")?name:[name];
  var t=e("text",{x:cx,y:cy,"class":"lane-band-text"+(rows.length>1?" multi":""),"text-anchor":"middle",transform:"rotate(-90 "+cx+" "+cy+")"},L.bg);
  rows.forEach(function(row,i){ var sp=e("tspan",{x:cx,dy:(i===0?-(rows.length-1)*5:10)},t); sp.textContent=row; });
  e("line",{x1:x+26,y1:y,x2:x+w,y2:y,"class":"lane-sep"},L.bg); }
lane(PX,28,PW,110,"Assessment lead","lane-a");
lane(PX,138,PW,180,"ASSESSOR","lane-b");
lane(PX,318,PW,120,["INFRASTRUCTURE &","PLATFORM OWNERS"],"lane-c");
lane(PX,438,PW,110,["SECURITY","OPERATIONS"],"lane-d");
pool(PX,28,PW,520,"ASSESSMENT ENGAGEMENT \u2014 TENANT & INFRASTRUCTURE");
lane(PX,578,PW,100,["Design Authority","& programme"],"lane-gov");
pool(PX,578,PW,100,"GOVERNANCE",true);
var eE={};
BE.forEach(function(ed){
  var d=ed.p.map(function(p,i){return (i?"L":"M")+p[0]+" "+p[1];}).join(" ");
  eE[ed.id]=e("path",{d:d,"class":"flow"+(ed.msg?" msg":"")+(ed.block?" blk":""),"marker-end":ed.msg?"url(#arM)":ed.block?"url(#arB)":"url(#ar)","data-eid":ed.id},L.ed);
  if(ed.lab){ var t=e("text",{x:ed.lx,y:ed.ly,"class":"flow-label"+(ed.block?" blk":""),"text-anchor":"start"},L.ed); t.textContent=ed.lab; } });
var nE={}, TW=118, TH=54, GD=24;
BN.forEach(function(n){
  var g=e("g",{"class":"bnode","data-id":n.id,tabindex:0,role:"button","aria-label":n.title},L.nd), sh=e("g",{"class":"shape"},g);
  if(n.t==="task"){ e("rect",{x:n.x-TW/2,y:n.y-TH/2,width:TW,height:TH,rx:7,"class":"task-rect"},sh);
    tx(n.x,n.y-(n.l.length-1)*5.5+1,"task-text",n.l,"middle",sh);
    var r=e("text",{x:n.x+TW/2-6,y:n.y+TH/2-6,"class":"task-ref","text-anchor":"end"},sh); r.textContent=n.code; }
  else if(n.t==="gw"){ e("polygon",{points:[n.x+","+(n.y-GD),(n.x+GD)+","+n.y,n.x+","+(n.y+GD),(n.x-GD)+","+n.y].join(" "),"class":"gw-d"},sh);
    e("path",{d:"M"+(n.x-7)+" "+(n.y-7)+" L"+(n.x+7)+" "+(n.y+7)+" M"+(n.x+7)+" "+(n.y-7)+" L"+(n.x-7)+" "+(n.y+7),"class":"gw-x"},sh);
    if(n.lp==="above") tx(n.x,n.y-GD-9-(n.l.length-1)*11,"gw-label",n.l,"middle",sh); else tx(n.x,n.y+GD+14,"gw-label",n.l,"middle",sh); }
  else { e("circle",{cx:n.x,cy:n.y,r:17,"class":n.t==="start"?"ev-s":"ev-e"},sh); tx(n.x,n.y+30,"ev-label",n.l,"middle",sh); }
  var act=function(){pick(n.id);};
  g.addEventListener("click",act);
  g.addEventListener("keydown",function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();act();}});
  nE[n.id]=g; });
var byId={}; BN.forEach(function(n){byId[n.id]=n;});
var dCode=document.getElementById("d-code"), dTitle=document.getElementById("d-title"), dDesc=document.getElementById("d-desc"), dRefs=document.getElementById("d-refs"),
    dNote=document.getElementById("d-note"), dLink=document.getElementById("d-link"), dSide=document.getElementById("d-side-label"), hint=document.getElementById("modehint");
var curScen=null, linkIdx=null, timers=[];
var noMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function stopTimers(){ timers.forEach(clearTimeout); timers=[]; }
function clearVis(){ stopTimers();
  Object.keys(nE).forEach(function(k){nE[k].classList.remove("dim","trace","sel","pop");});
  Object.keys(eE).forEach(function(k){ var x=eE[k]; x.classList.remove("dim","trace"); x.style.transition=""; x.style.strokeDasharray=""; x.style.strokeDashoffset=""; });
  Array.prototype.forEach.call(svg.querySelectorAll(".flow-label"),function(t){t.classList.remove("dim","trace");}); }
function drawEdge(path,dur){ var len; try{len=path.getTotalLength();}catch(err){len=0;} if(!len||noMotion) return;
  path.style.transition="none"; path.style.strokeDasharray=len+" "+len; path.style.strokeDashoffset=len; path.getBoundingClientRect();
  path.style.transition="stroke-dashoffset "+dur+"ms linear"; path.style.strokeDashoffset="0";
  timers.push(setTimeout(function(){ path.style.transition=""; path.style.strokeDasharray=""; path.style.strokeDashoffset=""; },dur+40)); }
function chipsOf(list){ dRefs.innerHTML=""; list.forEach(function(r){var s=document.createElement("span");s.className="chip";s.textContent=r;dRefs.appendChild(s);}); }
function pick(id){
  Object.keys(nE).forEach(function(k){nE[k].classList.toggle("sel",k===id);});
  var n=byId[id]; dCode.textContent=n.code; dTitle.textContent=n.title; dDesc.textContent=n.d; chipsOf(n.refs||[]);
  dSide.textContent="References"; dNote.textContent=n.note||"";
  if(typeof n.gate==="number" && window.__gateIndex){ linkIdx=window.__gateIndex(n.gate); dLink.hidden=linkIdx<0; dLink.textContent="Open full gate detail for "+n.code; }
  else { dLink.hidden=true; linkIdx=null; }
  hint.textContent="Showing "+n.code; }
dLink.addEventListener("click",function(){ if(linkIdx!=null && linkIdx>=0 && window.__openItem) window.__openItem(linkIdx); });
var scenBox=document.getElementById("scen");
BSCEN.forEach(function(s,i){ var b=document.createElement("button"); b.type="button"; b.className="scen-btn";
  b.innerHTML='<span class="scode"></span><span class="sname"></span><span class="sdesc"></span>';
  b.querySelector(".scode").textContent=s.c; b.querySelector(".sname").textContent=s.n; b.querySelector(".sdesc").textContent=s.d;
  b.addEventListener("click",function(){ runScen(i); }); scenBox.appendChild(b); });
function runScen(i){
  var s=BSCEN[i], replay=(curScen===i); curScen=i;
  Array.prototype.forEach.call(scenBox.children,function(b,k){b.classList.toggle("active",k===i);});
  clearVis(); var ns={}, es={};
  s.nodes.forEach(function(x){ns[x]=1;}); s.edges.forEach(function(x){es[x]=1;});
  Object.keys(nE).forEach(function(k){ if(!ns[k]) nE[k].classList.add("dim"); });
  Object.keys(eE).forEach(function(k){ if(!es[k]) eE[k].classList.add("dim"); });
  Array.prototype.forEach.call(svg.querySelectorAll(".flow-label"),function(t){t.classList.add("dim");});
  var seq=[], n=Math.max(s.nodes.length,s.edges.length), k;
  for(k=0;k<n;k++){ if(s.nodes[k]) seq.push(["n",s.nodes[k]]); if(s.edges[k]) seq.push(["e",s.edges[k]]); }
  var STEP=noMotion?0:Math.max(70,Math.min(170,Math.round(2600/seq.length))), DUR=420;
  seq.forEach(function(item,idx){ var run=function(){
      if(item[0]==="n"){ var g=nE[item[1]]; if(g){ g.classList.add("trace"); if(!noMotion){ g.classList.remove("pop"); void g.getBBox(); g.classList.add("pop"); } } }
      else { var x=eE[item[1]]; if(x){ x.classList.add("trace"); drawEdge(x,DUR); } } };
    if(STEP) timers.push(setTimeout(run,idx*STEP)); else run(); });
  var showLabels=function(){ Array.prototype.forEach.call(svg.querySelectorAll(".flow-label"),function(t){t.classList.remove("dim");}); };
  if(!noMotion) timers.push(setTimeout(showLabels,seq.length*STEP+DUR)); else showLabels();
  hint.textContent=s.c+" \u00b7 "+s.n+(replay?" \u00b7 replaying":"");
  dCode.textContent=s.c; dTitle.textContent=s.n; dDesc.textContent=s.d+". Shapes outside this path are dimmed. Select any highlighted shape for its detail.";
  dRefs.innerHTML=""; dSide.textContent="Scenario"; dNote.textContent=s.nodes.length+" steps \u00b7 "+s.edges.length+" flows traced. Select the scenario again to replay it."; dLink.hidden=true; }
window.__runScen=runScen; window.__pickNode=pick;
document.getElementById("clear").addEventListener("click",function(){
  curScen=null; clearVis(); Array.prototype.forEach.call(scenBox.children,function(b){b.classList.remove("active");});
  hint.textContent="Click a shape, or run a scenario to trace a path"; dCode.textContent="Overview"; dTitle.textContent="The post-quantum migration, as a process";
  dDesc.textContent="From scope and discovery to a living plan, with readiness decisions where they actually sit. Gateways R1 and R3 are readiness gates from the crypto estate tab; red flows are the routes back when a gate fails. Published official years are outer limits under review, not the plan.";
  chipsOf(["7 phases","7 readiness gates"]); dSide.textContent="Model reference"; dNote.textContent="Every not-ready outcome goes through the same loop: record, fix within the design, retest, re-check."; dLink.hidden=true; });
})();
/* accessible name comes from the text shown on each shape (no aria-label), so speech users can say what they see */
(function(){ "use strict"; Array.prototype.forEach.call(document.querySelectorAll("#bpmn .bnode"),function(g){
  var t=Array.prototype.map.call(g.querySelectorAll("text"),function(x){ return x.textContent; }).join(" ").replace(/\s+/g," ").trim(); if(t) g.removeAttribute("aria-label"); }); })();
