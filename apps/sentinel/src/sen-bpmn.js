/* PROCESS VIEW: onboarding and stabilising a log source as a BPMN-style process model (layout and interaction reused from the DevSecOps model). */
(function(){
"use strict";
var BN = [
 {id:"S1",t:"start",x:100,y:83,l:["Source","requested"],code:"Start",title:"A new source is requested",
  d:"The SOC, a system owner or a gap review asks for a new log source, or for an existing one to be fixed or extended.",refs:["Phase 1 Plan & approve"],note:"The same flow applies to a brand-new source and to re-onboarding a broken one."},
 {id:"T1",t:"task",x:220,y:83,l:["Approve source","& use case"],code:"T1",title:"Approve the source and its use case",
  d:"Record why the source is needed (the detections and investigations it supports), its owner, the collection method, destination table, plan, retention and a volume estimate. This is gate G1.",refs:["Gate G1","Source register"],note:"No use case, no build: it keeps effort on sources that matter."},
 {id:"T2",t:"task",x:220,y:378,l:["Open path, Arc","& permissions"],code:"T2",title:"Owning teams prepare the path",
  d:"The network team opens the agent endpoints on 443 and turns off HTTPS inspection for them, server owners onboard machines to Azure Arc, and identity owners grant the roles or consent the connector needs.",refs:["Phase 2","AMA network configuration"],note:"One complete request with the endpoint list and ports saves rounds of back and forth."},
 {id:"T3",t:"task",x:380,y:185,l:["Deploy connector","agent / forwarder"],code:"T3",title:"Deploy the connector, agent or forwarder",
  d:"Install the Content hub solution and configure the connector, or assign the AMA and DCR association policies, or build the log forwarders. Deploy from templates where possible.",refs:["Phase 3","Content hub","Azure Policy"],note:"Heartbeats from every machine are the first sign the agent and path work."},
 {id:"G1",t:"gw",x:505,y:185,lp:"above",l:["G2 · Ready for","ingestion?"],gate:1,code:"G2",title:"Gate G2: ready for ingestion?",
  d:"Endpoints reachable with no TLS inspection, Arc connected where needed, agent or forwarder reporting, DCR reviewed. If not, the blocking item goes back to the team that owns it.",refs:["Gate G2","Troubleshooting: connectivity"],note:"Blocks if the endpoint test fails or a machine has the agent but no DCR (illustrative thresholds)."},
 {id:"T4",t:"task",x:505,y:378,l:["Fix path or","access blocker"],code:"T4",title:"Owning team fixes the blocker",
  d:"For example a firewall rule, a proxy exception, a disconnected Arc agent, a missing role or consent. The ingestion engineer gives the evidence: the failed test and what is needed.",refs:["Troubleshooting playbook"],note:"Give the owning team the test output, the endpoint and the port, not just 'it doesn't work'."},
 {id:"T5",t:"task",x:625,y:185,l:["Configure DCR","& transform"],code:"T5",title:"Configure the DCR and any transformation",
  d:"Set the event set or XPath filter, syslog facilities and levels, any KQL transformation and the destination table. Keep the DCR as code.",refs:["Phase 4","DCRs & transformation layer"],note:"Filter from the detections backwards: collect what the rules need."},
 {id:"T6",t:"task",x:765,y:185,l:["Validate","ingested data"],code:"T6",title:"Validate the data",
  d:"Generate a known test event with the owner's agreement and follow it into the table. Check key fields, time, latency, duplicates and that a sample detection works. This is gate G3.",refs:["Phase 5","Gate G3"],note:"Connected is not the same as validated."},
 {id:"G2",t:"gw",x:895,y:185,lp:"above",l:["G4 · Ingestion","healthy?"],gate:3,code:"G4",title:"Gate G4: is ingestion healthy?",
  d:"Health or last-record alerts in place, heartbeat alerts for its machines, a volume baseline, and an agreed period inside that baseline with no unresolved faults.",refs:["Gate G4","Health & validation layer"],note:"The same decision is re-run after every fix."},
 {id:"T7",t:"task",x:895,y:270,l:["Triage with","playbook"],code:"T7",title:"Triage with the troubleshooting playbook",
  d:"Work through the matching symptom: no data, late data, missing events or fields, duplicates, a connector failure, connectivity or a forwarder bottleneck. Record the cause.",refs:["Troubleshooting tab"],note:"One fault record per cause keeps fixes traceable."},
 {id:"G3",t:"gw",x:765,y:270,lp:"below",l:["Fits approved design?"],code:"G",title:"Does the fix fit the approved design?",
  d:"Most fixes are routine changes. Anything that alters the design, such as a new workspace, private link, a new forwarder site or a change to data handling, goes to the Design Authority first.",refs:["Change control"],note:"This stops quick fixes creating unapproved architecture."},
 {id:"T9",t:"task",x:765,y:378,l:["Fix with infra","network, security"],code:"T8",title:"Fix with the owning teams",
  d:"The owning team makes the change, for example an audit policy, a device logging profile, a proxy rule or a credential renewal, with the ingestion engineer supporting and checking.",refs:["Working with other teams"],note:"Teams own their systems; the engineer owns the evidence that the fix worked."},
 {id:"T10",t:"task",x:640,y:628,l:["Design Authority","decision"],code:"T9",title:"Design Authority decision or exception",
  d:"The Design Authority approves a design change, or records a time-limited exception with an owner and a review date.",refs:["Governance"],note:"An exception is a decision with an owner, not a way to close a fault."},
 {id:"T12",t:"task",x:1030,y:270,l:["Retest &","re-validate"],code:"T10",title:"Retest and re-validate",
  d:"Re-run the validation checks and the health queries. If the fault is still there, it goes back to the owning team.",refs:["Gate G3","Validation record"],note:"Fresh evidence after the fix is what closes the fault."},
 {id:"T8",t:"task",x:1160,y:493,l:["SOC confirms","detections"],code:"T11",title:"SOC confirms detections work",
  d:"Security operations confirm the data supports the detections and investigations it was approved for, and accept the source into monitoring.",refs:["Detection coverage","NCSC building a SOC"],note:"The SOC is the customer: its sign-off ends the build."},
 {id:"T13",t:"task",x:1070,y:83,l:["Document","& hand over"],code:"T12",title:"Document and hand over",
  d:"Complete the connector register entry, the data flow and DCR record and the runbook, link the runbook from the health alert, and hand the source to operations. Gates G5 and G6.",refs:["Phase 7","Toolkit"],note:"Handover is complete when someone else could fix it at 3am."},
 {id:"E1",t:"end",x:1190,y:83,l:["Source live","& monitored"],code:"End",title:"Source live and monitored",
  d:"The source is ingesting, validated, monitored and documented.",refs:["Phase 7"],note:""}
];
var BE = [
 {id:"e1",p:[[117,83],[161,83]]},
 {id:"e2",p:[[220,110],[220,351]],lab:"path request",lx:226,ly:240},
 {id:"e3",p:[[279,378],[300,378],[300,185],[321,185]]},
 {id:"e4",p:[[439,185],[481,185]]},
 {id:"e5",p:[[529,185],[566,185]],lab:"Yes",lx:533,ly:178},
 {id:"n1",p:[[505,209],[505,351]],lab:"No: blocked",lx:511,ly:245,block:true},
 {id:"e6",p:[[446,378],[380,378],[380,212]],lab:"path fixed",lx:386,ly:400},
 {id:"e7",p:[[684,185],[706,185]]},
 {id:"e8",p:[[824,185],[871,185]]},
 {id:"e9",p:[[919,185],[1160,185],[1160,466]],lab:"Healthy",lx:925,ly:178},
 {id:"n2",p:[[895,209],[895,243]],lab:"Not healthy",lx:901,ly:232,block:true},
 {id:"e10",p:[[836,270],[789,270]]},
 {id:"e11",p:[[765,294],[765,351]],lab:"Yes",lx:771,ly:336},
 {id:"m1",p:[[741,270],[640,270],[640,601]],msg:true,lab:"No: needs a design decision",lx:646,ly:560},
 {id:"m2",p:[[699,628],[765,628],[765,405]],msg:true,lab:"decision / exception",lx:771,ly:600},
 {id:"e12",p:[[824,378],[1030,378],[1030,297]]},
 {id:"e13",p:[[1030,243],[1030,152],[895,152],[895,161]],lab:"re-check",lx:960,ly:147},
 {id:"e14",p:[[1101,493],[1095,493],[1095,110]],lab:"SOC sign-off",lx:1000,ly:440},
 {id:"e15",p:[[1129,83],[1173,83]]}
];
var BSCEN = [
 {c:"SC-1",n:"Clean onboarding",d:"Path ready, data validates and stays healthy first time",
  nodes:["S1","T1","T2","T3","G1","T5","T6","G2","T8","T13","E1"],edges:["e1","e2","e3","e4","e5","e7","e8","e9","e14","e15"]},
 {c:"SC-2",n:"Proxy blocks the agent",d:"G2 fails on the endpoint test, the network team fixes the proxy, deployment resumes",
  nodes:["S1","T1","T2","T3","G1","T4"],edges:["e1","e2","e3","e4","n1","e6"]},
 {c:"SC-3",n:"Duplicates after go-live",d:"G4 fails: CEF also collected as syslog. Triage, fix, re-validate, re-check",
  nodes:["T6","G2","T7","G3","T9","T12","G2","T8","T13","E1"],edges:["e8","n2","e10","e11","e12","e13","e9","e14","e15"]},
 {c:"SC-4",n:"Fix needs private link",d:"The fix changes the design, so the Design Authority decides first",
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
lane(PX,28,PW,110,["SECURITY","ENGINEERING LEAD"],"lane-a");
lane(PX,138,PW,180,["INGESTION","ENGINEER"],"lane-b");
lane(PX,318,PW,120,["INFRA, NETWORK &","SOURCE OWNERS"],"lane-c");
lane(PX,438,PW,110,["SECURITY","OPERATIONS"],"lane-d");
pool(PX,28,PW,520,"SOURCE ONBOARDING \u2014 MICROSOFT SENTINEL INGESTION");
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
  hint.textContent="Click a shape, or run a scenario to trace a path"; dCode.textContent="Overview"; dTitle.textContent="Onboarding a log source, as a process";
  dDesc.textContent="From request to a monitored, documented source, with the decisions shown where they actually sit. Gateways G2 and G4 are gates from the ingestion model tab; red flows are the routes back when a gate fails.";
  chipsOf(["7 phases","6 ingestion gates"]); dSide.textContent="Model reference"; dNote.textContent="Every failed gate goes through the same loop: triage, fix with the owning team within the design, re-validate, re-check."; dLink.hidden=true; });
})();
/* accessible name comes from the text shown on each shape (no aria-label), so speech users can say what they see */
(function(){ "use strict"; Array.prototype.forEach.call(document.querySelectorAll("#bpmn .bnode"),function(g){
  var t=Array.prototype.map.call(g.querySelectorAll("text"),function(x){ return x.textContent; }).join(" ").replace(/\s+/g," ").trim(); if(t) g.removeAttribute("aria-label"); }); })();
