/* DEPENDENCY MODEL: how the ingestion pipeline depends on its parts (AND tree, rendering reused from the DevSecOps model).
   A node with its own state (p = as-is, p2 = to-be) is also held back by everything it depends on:
   its score is the weakest of its own state and its dependencies. Figures are illustrative. */
(function(){
"use strict";
var DEP = {
root:{t:"Complete, reliable security monitoring",d:"Every in-scope source reaches Sentinel, correctly and on time, and failures are seen fast",c:0,g:"AND",ch:["srcs","coll","pipe","store","mon"],
  refs:["log10","caf"],note:"The top event. Read the five stages rather than this one figure: it reports the weakest point in the whole pipeline."},
srcs:{t:"Sources generate the right events",d:"Audit policy, log types and device logging set at source",c:1,g:"AND",ch:["auditp","cloudlog","devlog"],refs:["auditrec","logging"]},
coll:{t:"Collectors running everywhere in scope",d:"Agents, forwarders and connectors all sending",c:1,g:"AND",ch:["amacov","fwdok","connok"],refs:["ama","sentconn"],
  note:"This branch is the 'Ready for ingestion?' gate (G2) as a tree. It depends on the network path and Azure Arc as much as on the agent itself."},
pipe:{t:"Pipeline filters and routes correctly",d:"DCRs, transformations and parsers do what they should",c:1,g:"AND",ch:["dcrok","xform","normok"],refs:["dcr","transform"]},
store:{t:"Workspace stores and keeps it",d:"Right table plans, retention and access",c:1,g:"AND",ch:["planok","retok","accessok"],refs:["tableplans","retention"]},
mon:{t:"Failures are seen and fixed fast",d:"Health alerts, validation and runbooks in place",c:1,g:"AND",ch:["healthmon","hbmon","valrec","runbk"],refs:["senthealth","connhealth"],
  note:"This branch is the 'Ingestion healthy?' gate (G4) as a tree."},
auditp:{t:"Audit policy on DCs and servers",d:"Recommended advanced audit policy, logs sized",c:2,own:"INT",p:.45,p2:.9,st:"gap",ch:["gpo"],refs:["auditrec"],
  note:"Owned by the infrastructure team, not the ingestion engineer: the events the agent collects only exist if the audit policy creates them. See the infrastructure discovery model for the audit policy checks."},
cloudlog:{t:"Cloud log types selected",d:"All needed Entra ID, Azure and Microsoft 365 log types",c:2,own:"SHR",p:.65,p2:.95,st:"partial",ch:["lic"],refs:["entraconn","xdrconn"]},
devlog:{t:"Device logging profiles & time",d:"Firewalls and appliances log what is needed, on correct time",c:2,own:"EXT",p:.55,p2:.9,st:"partial",ch:["ntp"],refs:["cefover"]},
amacov:{t:"AMA & DCR association on every machine",d:"Agent installed, rule associated, heartbeats seen",c:2,own:"SHR",p:.4,p2:.93,st:"gap",ch:["arcb","path","policy"],refs:["ama","amapolicy"],
  kri:[["In-scope machines with no heartbeat","Above 0"],["Machines with the agent but no DCR","Above 0"]],kci:[["In-scope machines sending security data","100%"]]},
fwdok:{t:"Resilient log forwarders",d:"Paired, sized, monitored",c:2,own:"INT",p:.35,p2:.92,st:"gap",ch:["path","arcb"],refs:["cefama"],
  note:"On-premises forwarders need Arc and the network path, so they inherit both weaknesses.",
  kri:[["UDP receive errors rising","Any sustained rise"],["Forwarder CPU above 85% at peak","WARN"]],kci:[["Sites with two or more forwarders","100%"]]},
connok:{t:"Connectors authorised & current",d:"Valid credentials, consent and solution versions",c:2,own:"SHR",p:.6,p2:.92,st:"partial",ch:["creds"],refs:["contenthub","ccf"],
  kri:[["Credentials expiring within 30 days","Above 0"]],kci:[["Connectors with an owner and expiry date recorded","100%"]]},
dcrok:{t:"Purpose-based DCRs, no overlap",d:"Small set of rules, clear associations",c:2,own:"INT",p:.4,p2:.92,st:"gap",ch:["iac"],refs:["dcr","dcrbp"]},
xform:{t:"Transformations tested",d:"Reviewed, error-free, cost understood",c:2,own:"INT",p:.6,p2:.92,st:"partial",ch:["iac"],refs:["transform","logop"]},
normok:{t:"Parsers match the data",d:"ASIM parsers validated after device changes",c:2,own:"SHR",p:.6,p2:.9,st:"partial",refs:["asim"]},
planok:{t:"Table plans set by use",d:"Analytics where rules need it, cheaper plans elsewhere",c:2,own:"INT",p:.5,p2:.92,st:"gap",ch:["rulemap"],refs:["tableplans","lake"],
  note:"A plan change is only safe when you know which rules query the table, hence the dependency on the rule-to-table map."},
retok:{t:"Retention to policy",d:"Per-table retention, long-term storage where needed",c:2,own:"INT",p:.6,p2:.93,st:"partial",refs:["retention","lake"]},
accessok:{t:"Access limited & reviewed",d:"Read and change rights by role",c:2,own:"SHR",p:.6,p2:.9,st:"partial",refs:["access"]},
healthmon:{t:"Health & last-record alerts",d:"SentinelHealth plus checks for unsupported connectors",c:2,own:"INT",p:.3,p2:.93,st:"gap",ch:["rulemap"],refs:["senthealth","connhealth"],
  kri:[["Critical table silent","Over 1 hour"]],kci:[["Critical tables with a last-record alert","100%"]]},
hbmon:{t:"Heartbeat alerts by tier",d:"Silent machines found within minutes",c:2,own:"INT",p:.5,p2:.94,st:"partial",refs:["heartbeat"]},
valrec:{t:"Validation record per source",d:"Test event, fields, time, duplicates",c:2,own:"INT",p:.25,p2:.9,st:"gap",ch:["rulemap"],refs:["asim","latency"]},
runbk:{t:"Runbooks & team contacts",d:"Steps and escalation for each common failure",c:2,own:"INT",p:.5,p2:.9,st:"partial",ch:["raci"],refs:["soc"]},
gpo:{t:"Group Policy delivery",d:"Audit policy reaches every server through GPO",c:3,own:"INT",p:.7,p2:.93,st:"partial",refs:["auditrec"]},
lic:{t:"Licences for log types",d:"For example Entra ID P1 or P2 for sign-in logs",c:3,own:"SHR",p:.9,p2:.95,st:"ok",refs:["entraconn"]},
ntp:{t:"Shared time source",d:"Devices and servers on one time hierarchy",c:3,own:"EXT",p:.7,p2:.95,st:"partial",refs:["latency"]},
arcb:{t:"Azure Arc on non-Azure machines",d:"Connected Machine agent on servers and forwarders",c:3,own:"SHR",p:.15,p2:.9,st:"gap",ch:["egress"],refs:["arc","arcnet"],
  note:"Not started on-premises in the example environment, which is why the collection branch scores so low as-is."},
path:{t:"Network path to Azure Monitor",d:"Outbound 443 to control and ingestion endpoints",c:3,own:"SHR",p:.55,p2:.93,st:"partial",ch:["egress","dns"],refs:["amanet"]},
policy:{t:"Azure Policy assignments",d:"AMA and DCR association policies with remediation",c:3,own:"INT",p:.7,p2:.95,st:"partial",refs:["amapolicy"]},
creds:{t:"Credentials & identities managed",d:"Managed identities, secrets in a vault, expiry alerts",c:3,own:"SHR",p:.45,p2:.92,st:"gap",ch:["kv"],refs:["access"]},
iac:{t:"Ingestion as code",d:"Templates, peer review, rollback",c:3,own:"INT",p:.3,p2:.9,st:"gap",ch:["repo"],refs:["cicd","dcrbp"]},
rulemap:{t:"Rule-to-table map",d:"Which detections depend on which tables",c:3,own:"SHR",p:.35,p2:.9,st:"gap",refs:["mitre"],
  note:"A shared foundation: table plans, health priorities and validation all lean on it. Building it lifts three branches at once."},
raci:{t:"Responsibilities agreed",d:"Infrastructure, network, SOC and suppliers know their part",c:3,own:"SHR",p:.6,p2:.9,st:"partial",refs:["soc"]},
egress:{t:"Firewall & proxy rules",d:"Endpoints allowed, no HTTPS inspection",c:4,own:"EXT",p:.5,p2:.95,st:"partial",refs:["amanet","arcnet"],
  note:"Usually owned by the network team. One complete request with every endpoint saves weeks.",
  kri:[["Zones where the endpoint test fails","Above 0"]],kci:[["Zones tested before onboarding","100%"]]},
dns:{t:"DNS & private link zones",d:"Endpoints resolve correctly, including private link",c:4,own:"INT",p:.85,p2:.95,st:"ok",refs:["ampls"]},
kv:{t:"Key vault & expiry tracking",d:"Secrets stored centrally with expiry alerts",c:4,own:"SHR",p:.4,p2:.93,st:"gap",refs:["access"]},
repo:{t:"Source control & test workspace",d:"Repository, pipeline and a non-production workspace",c:4,own:"INT",p:.3,p2:.9,st:"gap",refs:["cicd"]}
};
window.__DEP=DEP;
var svg=document.getElementById("dsvg"); if(!svg) return;
var MODE="asis";
function val(n){ return (MODE==="tobe" && n.p2!==undefined) ? n.p2 : n.p; }
function recalc(){
  var wm={};
  function w(id){ if(wm[id]) return wm[id]; var n=DEP[id], best=null;
    if(n.p!==undefined) best={wk:val(n),wkid:id};
    (n.ch||[]).forEach(function(k){ var r=w(k); if(!best||r.wk<best.wk) best=r; });
    wm[id]=best; n.wk=best.wk; n.wkid=best.wkid; return best; }
  var pm={};
  function prod(id){ if(pm[id]!==undefined) return pm[id]; var n=DEP[id], v=(n.p!==undefined)?val(n):1;
    (n.ch||[]).forEach(function(k){ v*=prod(k); }); pm[id]=v; return v; }
  Object.keys(DEP).forEach(function(id){ w(id); DEP[id].pv=prod(id); }); }
recalc();
var STC={ok:["#1f6b2b","Meets target"],partial:["#7a5f00","Partial"],gap:["#a3221f","Gap"]};
function pct(p){ var s=(p*100).toFixed(0); if(s==="100"&&p<1) s="99"; return s+"%"; }
function colour(p){ var v=p*100; if(v>=93) return ["#4db35a","#2e7d3a"]; if(v>=82) return ["#d9efd9","#569a60"]; if(v>=70) return ["#ffd24d","#b28f1e"]; if(v>=40) return ["#f29a9a","#c05050"]; return ["#e8433f","#9c1f1c"]; }
var OWNC={INT:"#1467c6",EXT:"#e8590c",SHR:"#6f42c1"};
var W=2340,H=1760,TOP=40,BOT=25,COLX=[40,500,960,1460,1940],COLW=360,BOXH=53, pos={};
function colOrder(c){ return Object.keys(DEP).filter(function(id){return DEP[id].c===c;}); }
[2,3,4].forEach(function(c){ var ids=colOrder(c), slot=(H-TOP-BOT)/ids.length; ids.forEach(function(id,i){ pos[id]=TOP+slot*(i+0.5); }); });
(function(){ var c1=colOrder(1), ys=c1.map(function(id){ var ch=DEP[id].ch; return ch.reduce(function(a,k){return a+pos[k];},0)/ch.length; });
  var minsep=BOXH+34, i; for(i=1;i<ys.length;i++) if(ys[i]-ys[i-1]<minsep) ys[i]=ys[i-1]+minsep;
  c1.forEach(function(id,i){ pos[id]=ys[i]; }); pos.root=ys.reduce(function(a,b){return a+b;},0)/ys.length; })();
var NS="http://www.w3.org/2000/svg"; svg.setAttribute("viewBox","0 0 "+W+" "+H);
function el(tag,attrs,parent){ var x=document.createElementNS(NS,tag); for(var k in attrs) x.setAttribute(k,attrs[k]); (parent||svg).appendChild(x); return x; }
var REFS={}, edgeIndex={};
Object.keys(DEP).forEach(function(pid){ (DEP[pid].ch||[]).forEach(function(cid){ var p=DEP[pid], c=DEP[cid];
  var x0=COLX[p.c]+COLW, y0=pos[pid], x1=COLX[c.c], y1=pos[cid], dx=(x1-x0)*0.5;
  var path=el("path",{d:"M "+x0+" "+y0+" C "+(x0+dx)+" "+y0+", "+(x1-dx)+" "+y1+", "+x1+" "+y1,"class":"dedge",stroke:"#8a8aa0","stroke-width":1.2,opacity:0.75,fill:"none"});
  (edgeIndex[pid]=edgeIndex[pid]||[]).push(path); (edgeIndex[cid]=edgeIndex[cid]||[]).push(path); }); });
[["PIPELINE STAGE",1],["CAPABILITY",2],["SHARED FOUNDATION",3],["BASE SERVICE",4]].forEach(function(h){ el("text",{x:COLX[h[1]],y:22,"font-size":12,"font-weight":800,fill:"#c9a15d","letter-spacing":1.5,"class":"dcol"}).textContent=h[0]; });
function wrap(s,n){ var out=[],line=""; s.split(" ").forEach(function(w){ if((line+" "+w).trim().length>n){ out.push(line.trim()); line=w; } else line+=" "+w; }); if(line.trim()) out.push(line.trim()); return out.slice(0,2); }
function score(n){ return n.wk; }
Object.keys(DEP).forEach(function(id){
  var n=DEP[id], x=COLX[n.c], y=pos[id]-BOXH/2, col=colour(score(n));
  var g=el("g",{"class":"dnode",tabindex:0,role:"button","aria-label":n.t+", "+pct(score(n))}), R=(REFS[id]={g:g});
  g.addEventListener("click",function(){ dopen(id); });
  g.addEventListener("keydown",function(ev){ if(ev.key==="Enter"||ev.key===" "){ ev.preventDefault(); dopen(id); } });
  g.addEventListener("mouseenter",function(){ Array.prototype.forEach.call(svg.querySelectorAll(".dedge"),function(x){ x.classList.add("dim"); }); (edgeIndex[id]||[]).forEach(function(x){ x.classList.remove("dim"); x.classList.add("hot"); }); });
  g.addEventListener("mouseleave",function(){ Array.prototype.forEach.call(svg.querySelectorAll(".dedge"),function(x){ x.classList.remove("dim","hot"); }); });
  R.rect=el("rect",{x:x,y:y,width:COLW,height:BOXH,rx:7,"class":"dbody",fill:col[0],stroke:col[1],"stroke-width":1.6},g);
  if(n.own) el("rect",{x:x-1.6,y:y+3,width:7,height:BOXH-6,rx:3,fill:OWNC[n.own]},g);
  var tx=x+11, ty=y+16;
  if(n.own){ el("rect",{x:tx,y:ty-10,width:31,height:14,rx:3,fill:"#fff",stroke:OWNC[n.own],"stroke-width":1},g);
    el("text",{x:tx+15.5,y:ty+1,"text-anchor":"middle","font-size":9,"font-weight":700,fill:OWNC[n.own]},g).textContent=n.own; tx+=37; }
  el("text",{x:tx,y:ty+1,"font-size":13,"font-weight":700,fill:"#111"},g).textContent=n.t.length>36?n.t.slice(0,35)+"\u2026":n.t;
  R.pct=el("text",{x:x+COLW-11,y:ty+1,"text-anchor":"end","font-size":13,"font-weight":800,fill:"#111"},g); R.pct.textContent=pct(score(n));
  R.sub=el("text",{x:x+COLW-11,y:y+BOXH-7,"text-anchor":"end","font-size":8.6,"font-weight":700,fill:"#3d4048"},g);
  wrap(n.d,44).forEach(function(ln,i){ el("text",{x:x+11,y:y+30+i*11.5,"font-size":9.5,fill:"#26282e"},g).textContent=ln; });
});
function repaint(){ recalc();
  Object.keys(DEP).forEach(function(id){ var n=DEP[id], R=REFS[id], col=colour(score(n));
    R.rect.setAttribute("fill",col[0]); R.rect.setAttribute("stroke",col[1]); R.pct.textContent=pct(score(n));
    var sl = n.wkid===id ? (n.st?STC[n.st][1]:"") : ("held by "+(DEP[n.wkid].t.length>34?DEP[n.wkid].t.slice(0,33)+"\u2026":DEP[n.wkid].t));
    R.sub.textContent=sl; R.sub.setAttribute("fill","#26282e");
    R.g.removeAttribute("aria-label"); });
  document.getElementById("dtop").textContent=pct(DEP.root.wk)+" \u00b7 "+DEP[DEP.root.wkid].t;
  document.getElementById("dtoplab").textContent=(MODE==="tobe"?"Weakest link, to-be":"Weakest link, as-is"); }
window.__depMode=function(m){ MODE=m; document.getElementById("dmodeA").setAttribute("aria-pressed",String(m==="asis")); document.getElementById("dmodeB").setAttribute("aria-pressed",String(m==="tobe")); repaint(); };
[["dmodeA","asis"],["dmodeB","tobe"]].forEach(function(b){ document.getElementById(b[0]).addEventListener("click",function(){ if(window.__setMode) window.__setMode(b[1]); else window.__depMode(b[1]); }); });
var dback=document.getElementById("dback"), dlast=null;
function chip(txt,cls){ var s=document.createElement("span"); s.className=cls||"chip"; s.textContent=txt; return s; }
function dopen(id){
  var n=DEP[id]; if(!dback.classList.contains("on")) dlast=document.activeElement; /* keep the diagram node as the return target while drilling down */
  document.getElementById("dm-title").textContent=n.t; document.getElementById("dm-pct").textContent=pct(score(n));
  var stl=document.getElementById("dm-state");
  if(n.st){ stl.textContent=STC[n.st][1]+"  \u00b7  as-is "+pct(n.p)+"  \u2192  to-be "+pct(n.p2); stl.style.background=STC[n.st][0]; stl.hidden=false; } else stl.hidden=true;
  var wk=document.getElementById("dm-weak");
  if(n.ch){ wk.textContent="Weakest point: "+DEP[n.wkid].t+" at "+pct(n.wk)+". All dependencies combined: "+pct(n.pv)+"."; wk.parentNode.hidden=false; } else wk.parentNode.hidden=true;
  var gate=document.getElementById("dm-gate"); gate.textContent=n.g?n.g+" gate":(n.own?({INT:"Internal",EXT:"External",SHR:"Shared"})[n.own]+" ownership":""); gate.hidden=!gate.textContent;
  document.getElementById("dm-desc").textContent=n.d;
  var note=document.getElementById("dm-note"); note.textContent=n.note||""; note.parentNode.hidden=!n.note;
  function indicators(elId,rows,cls){ var box=document.getElementById(elId); box.innerHTML="";
    (rows||[]).forEach(function(r){ var d=document.createElement("div"); d.className="irow"; var t=document.createElement("span"); t.className="itext"; t.textContent=r[0];
      var v=document.createElement("span"); v.className="ithr "+cls; v.textContent=r[1]; d.appendChild(t); d.appendChild(v); box.appendChild(d); });
    box.parentNode.hidden=!(rows&&rows.length); }
  indicators("dm-kri",n.kri,"risk"); indicators("dm-kci",n.kci,"ctrl");
  var deps=document.getElementById("dm-deps"); deps.innerHTML="";
  if(n.ch&&n.ch.length){ n.ch.forEach(function(k){ var b=document.createElement("button"); b.type="button"; b.className="deplink"; b.textContent=DEP[k].t+"  "+pct(DEP[k].wk); b.addEventListener("click",function(){ dopen(k); }); deps.appendChild(b); }); deps.parentNode.hidden=false; }
  else deps.parentNode.hidden=true;
  var users=Object.keys(DEP).filter(function(k){ return (DEP[k].ch||[]).indexOf(id)>=0; }), ub=document.getElementById("dm-users"); ub.innerHTML="";
  users.forEach(function(k){ var b=document.createElement("button"); b.type="button"; b.className="deplink"; b.textContent=DEP[k].t; b.addEventListener("click",function(){ dopen(k); }); ub.appendChild(b); });
  ub.parentNode.hidden=!users.length;
  var rf=document.getElementById("dm-refs"); rf.innerHTML=""; (n.refs||[]).forEach(function(r){ rf.appendChild(window.__refLink?window.__refLink(r,dclose):chip(r)); }); rf.parentNode.hidden=!(n.refs&&n.refs.length);
  dback.classList.add("on"); document.getElementById("dm-close").focus(); }
function dclose(){ dback.classList.remove("on"); if(dlast) dlast.focus(); }
window.__depOpen=dopen;
document.getElementById("dm-close").addEventListener("click",dclose);
dback.addEventListener("click",function(ev){ if(ev.target===dback) dclose(); });
document.addEventListener("keydown",function(ev){ if(ev.key==="Escape" && dback.classList.contains("on")) dclose(); });
var wrapEl=document.getElementById("dwrap"), zoom=1;
function applyZoom(){ var w=wrapEl.clientWidth; if(!w) return; svg.style.width=(Math.max(w,760)*zoom)+"px"; }
window.__depFit=applyZoom;
function zoomBy(f){ var nz=Math.min(4,Math.max(0.5,zoom*f)), r=nz/zoom; if(r===1) return; var cx=wrapEl.scrollLeft+wrapEl.clientWidth/2; zoom=nz; applyZoom(); wrapEl.scrollLeft=cx*r-wrapEl.clientWidth/2; }
document.getElementById("dzin").addEventListener("click",function(){ zoomBy(1.25); });
document.getElementById("dzout").addEventListener("click",function(){ zoomBy(0.8); });
document.getElementById("dzfit").addEventListener("click",function(){ zoom=1; applyZoom(); wrapEl.scrollLeft=0; });
window.addEventListener("resize",applyZoom); applyZoom(); repaint();
})();
