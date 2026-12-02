/* DEPENDENCY MODEL: how the layers depend on each other (AND tree, rendering reused from the DevSecOps model).
   A node with its own state (p = as-is, p2 = to-be) is also held back by everything it depends on:
   its score is the weakest of its own state and its dependencies. Figures are illustrative. */
(function(){
"use strict";
var DEP = {
root:{t:"Estate ready for secure hybrid operation",d:"Every layer is supportable, secure and visible to the SOC",c:0,g:"AND",ch:["ident","srv","net","virt","m365","mon"],
  refs:["caf"],note:"The top event. Read the six layers rather than this one figure: it simply reports the weakest thing in the whole estate."},
ident:{t:"Identity layer working",d:"Directory, policy, sync and cloud identity all healthy",c:1,g:"AND",ch:["acct","gp","sync","entra"],refs:["secad","iam10"]},
srv:{t:"Servers supportable & hardened",d:"Supported, patched, baselined and recoverable",c:1,g:"AND",ch:["osver","patch","baseline","backup"],refs:["vuln","obsolete"]},
net:{t:"Network carrying the estate",d:"Addressing, filtering and hybrid links fit for purpose",c:1,g:"AND",ch:["dhcp","addr","nsg","hyb"],refs:["antipat","nsg"]},
virt:{t:"Virtualisation platform sound",d:"Hosts supported, DCs safe, no sprawl",c:1,g:"AND",ch:["hostver","vdcok","sprawl"],refs:["vdc"]},
m365:{t:"Microsoft 365 configured",d:"Mail authentication, audit and sharing under control",c:1,g:"AND",ch:["mailauth","ual","sharing"],refs:["email","ual"]},
mon:{t:"Sentinel receiving the right data",d:"Agents, connectors, audit policy and workspace in place",c:1,g:"AND",ch:["ama","conn","auditpol","law"],refs:["sentconn","soc"],
  note:"This branch is the 'Ready for Sentinel?' gate (R5) as a tree. It depends on the network and the directory as much as on Sentinel itself."},
acct:{t:"Privileged & stale accounts controlled",d:"Small Tier 0, no stale or over-trusted accounts",c:2,own:"INT",p:.35,p2:.88,st:"gap",ch:["tier0","adds"],refs:["eam","laps"]},
gp:{t:"Group Policy baseline applied",d:"Policies documented, baseline on every server OU",c:2,own:"INT",p:.6,p2:.92,st:"partial",ch:["adds"],refs:["sct"],
  note:"Group Policy is delivered through SYSVOL and AD replication, so it can be no healthier than AD DS."},
sync:{t:"Hybrid sync healthy",d:"Supported version, Tier 0 server, clean sync",c:2,own:"SHR",p:.7,p2:.93,st:"partial",ch:["adds","tier0"],refs:["protm365","connectver"],
  note:"AD feeds Entra ID through this node. A directory problem on-premises shows up in the cloud as sync errors and wrong access."},
entra:{t:"Entra ID access controls",d:"Conditional Access, MFA, PIM, break-glass",c:2,own:"SHR",p:.62,p2:.92,st:"partial",refs:["ca","breakglass","pim"]},
osver:{t:"Servers on supported OS",d:"Nothing out of support without an exception",c:2,own:"INT",p:.55,p2:.93,st:"gap",refs:["ws2016","ws2012r2"]},
patch:{t:"Patching inside SLA",d:"Every server in a patch tool, high and critical within 14 days",c:2,own:"INT",p:.6,p2:.92,st:"partial",ch:["adds"],refs:["vuln","ce"],
  note:"On-premises patching is usually pointed at servers by Group Policy, so it depends on a healthy directory."},
baseline:{t:"Hardening baseline applied",d:"Microsoft or CIS baseline with an exceptions register",c:2,own:"INT",p:.55,p2:.9,st:"partial",ch:["adds"],refs:["sct","cisbench"]},
backup:{t:"Recoverable from immutable backup",d:"Tested restores, offline copy, AD forest recovery",c:2,own:"EXT",p:.45,p2:.9,st:"partial",ch:["tier0"],refs:["backup","forestrec"],
  note:"Backups that domain admins can delete are only as safe as Tier 0, which is why this depends on it."},
dhcp:{t:"DHCP resilient",d:"Failover pairs, healthy scopes, correct DNS options",c:2,own:"INT",p:.9,p2:.95,st:"ok",ch:["adds"],refs:["dhcpfo"]},
addr:{t:"Address plan without overlaps",d:"On-premises and Azure ranges do not collide",c:2,own:"SHR",p:.5,p2:.95,st:"gap",refs:["asset"]},
nsg:{t:"NSGs deny by default",d:"No open management ports, segmentation between tiers",c:2,own:"EXT",p:.4,p2:.93,st:"gap",refs:["nsg","bastion"]},
hyb:{t:"Hybrid connectivity resilient",d:"Redundant tunnels, explicit IPsec policy, alerts",c:2,own:"SHR",p:.6,p2:.92,st:"partial",ch:["link"],refs:["vpngw","ipsec"]},
hostver:{t:"Hosts supported & Tier 0 managed",d:"Hyper-V and vSphere versions and admin access",c:2,own:"INT",p:.6,p2:.92,st:"partial",ch:["tier0"],refs:["eam","cisbench"]},
vdcok:{t:"Virtualised DCs safe",d:"No snapshot restores, anti-affinity, domain time",c:2,own:"INT",p:.7,p2:.94,st:"partial",ch:["adds"],refs:["vdc"]},
sprawl:{t:"No VM sprawl",d:"Snapshots aged out, every VM owned",c:2,own:"INT",p:.6,p2:.9,st:"partial",refs:["asset"]},
mailauth:{t:"Email authentication enforced",d:"SPF, DKIM and DMARC at reject",c:2,own:"SHR",p:.6,p2:.93,st:"partial",refs:["email"]},
ual:{t:"Microsoft 365 audit on",d:"Unified audit log on, retained, sent to Sentinel",c:2,own:"EXT",p:.92,p2:.96,st:"ok",refs:["ual"]},
sharing:{t:"Sharing under control",d:"External sharing and guests reviewed",c:2,own:"SHR",p:.65,p2:.88,st:"partial",refs:["spsharing"]},
ama:{t:"AMA on every in-scope server",d:"Azure Monitor Agent with security data collection rules",c:2,own:"SHR",p:.3,p2:.92,st:"gap",ch:["arc","link"],refs:["amamig","wsecama"],
  note:"Networks feed Sentinel through this node: an on-premises server's events reach the workspace only if Arc is onboarded and the network path to Azure works.",
  kri:[["In-scope servers with no AMA","Above 0"],["Servers still on the retired MMA agent","Above 0"]],kci:[["Servers with AMA and a security DCR","100% of scope"]]},
conn:{t:"Key sources connected & healthy",d:"Identity, M365, Defender, DC events, firewall, DNS",c:2,own:"SHR",p:.5,p2:.9,st:"partial",ch:["link"],refs:["sentconn","senthealth"],
  note:"Firewall and DNS logs usually travel through a log forwarder on-premises, so they also depend on the hybrid path.",
  kri:[["Connector reporting no data for 24 hours","Any"]],kci:[["Connectors with health monitoring","100%"]]},
auditpol:{t:"Audit policy generates the events",d:"Recommended advanced audit policy on DCs and servers",c:2,own:"INT",p:.35,p2:.9,st:"gap",ch:["adds"],refs:["auditrec"],
  note:"Audit policy is set by Group Policy, so a directory problem here means missing events in Sentinel."},
law:{t:"Workspace design & retention",d:"Planned workspace, retention to policy, limited access",c:2,own:"SHR",p:.7,p2:.92,st:"partial",refs:["lawdesign"]},
tier0:{t:"Tier 0 administration",d:"Small privileged set, admin workstations, no standing service accounts",c:3,own:"INT",p:.3,p2:.9,st:"gap",refs:["eam","sysadmin"],
  note:"A shared foundation: accounts, sync, backups and hosts all lean on it. Fixing Tier 0 lifts several branches at once.",
  kri:[["Members of Domain Admins","Above agreed number"],["Service accounts in Tier 0 groups","Above 0"]],kci:[["Tier 0 accounts using admin workstations","100%"]]},
adds:{t:"AD DS healthy",d:"Supported DCs, clean replication, DFSR SYSVOL",c:3,own:"INT",p:.8,p2:.95,st:"partial",ch:["dns","repl","time"],refs:["secad","frs"],
  note:"The directory sits under Group Policy, patching, sync and audit policy. DNS, replication and time sit under the directory."},
link:{t:"Network path to Azure",d:"VPN or ExpressRoute and internet egress for agents",c:3,own:"SHR",p:.6,p2:.92,st:"partial",refs:["vpngw","arc"]},
arc:{t:"Azure Arc on non-Azure servers",d:"On-premises servers visible to Azure policy and agents",c:3,own:"SHR",p:.1,p2:.9,st:"gap",refs:["arc"],
  note:"Not started in the example estate, which is why the whole Sentinel branch scores so low as-is."},
dns:{t:"DNS resolution",d:"Secure zones, scavenging, hybrid and private names",c:4,own:"INT",p:.7,p2:.94,st:"partial",refs:["dnsres","pdns"],
  note:"DNS feeds AD: domain controllers are found through DNS records, so a DNS fault looks like an AD fault.",
  kri:[["Zones allowing non-secure updates","Above 0"]],kci:[["Private names resolving from on-premises","100%"]]},
repl:{t:"AD replication",d:"No failures between domain controllers",c:4,own:"INT",p:.8,p2:.97,st:"partial",refs:["ps-adreplfail"]},
time:{t:"Time hierarchy",d:"One source, Kerberos within tolerance",c:4,own:"INT",p:.93,p2:.96,st:"ok",refs:["w32time"]}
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
[["LAYER",1],["CAPABILITY",2],["SHARED FOUNDATION",3],["BASE SERVICE",4]].forEach(function(h){ el("text",{x:COLX[h[1]],y:22,"font-size":12,"font-weight":800,fill:"#c9a15d","letter-spacing":1.5,"class":"dcol"}).textContent=h[0]; });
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
