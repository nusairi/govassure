/* DEPENDENCY MODEL: how PQC migration is held back (AND tree). Scores are illustrative. */
(function(){
"use strict";
var DEP = {
root:{t:"Estate ready for a managed PQC migration",d:"Inventory, act-now TLS work, accelerated priority migrations and a path for the remaining estate",c:0,g:"AND",ch:["trans","acc","pki","sig","key","dat"],
  refs:["timelines"],note:"The top event reports the weakest branch. Act now. Published official years are outer limits under review, not comfortable targets."},
trans:{t:"Transport cryptography ready",d:"TLS versions, recommended key exchange, every hop",c:1,g:"AND",ch:["tls13","hybrid","hops"],refs:["tlsdata","tlsblog"]},
acc:{t:"Access paths understood",d:"VPN, IPsec, SSH and management interfaces",c:1,g:"AND",ch:["vpnpath","sshpath"],refs:["timelines"]},
pki:{t:"PKI and certificates known",d:"Inventory of CAs and certificates, private CA path",c:1,g:"AND",ch:["certinv","capath"],refs:["timelines","tlsdata"]},
sig:{t:"Signing and roots of trust planned",d:"Code signing, firmware, hardware anchors",c:1,g:"AND",ch:["signkeys","rot"],refs:["sp208","agility"]},
key:{t:"Keys and agility in place",d:"Modules, key stores and the ability to change algorithms",c:1,g:"AND",ch:["modules","agility"],refs:["agility","keyvault"]},
dat:{t:"Data and supply chain prioritised",d:"Long-lived data, devices, cloud and suppliers",c:1,g:"AND",ch:["longevity","supply"],refs:["ir8547","urgent"]},
tls13:{t:"TLS 1.3 offered",d:"Old versions off; TLS 1.3 on internet-facing services",c:2,own:"INT",p:.55,p2:.93,st:"partial",ch:["inventory"],refs:["tlsdata","azmintls"],
  kri:[["Internet-facing service offering TLS 1.0 or 1.1","Above 0"]],kci:[["Internet-facing services offering TLS 1.3","All except owned exceptions"]]},
hybrid:{t:"Recommended TLS key exchange enabled",d:"Hybrid or acceptable ML-KEM groups, tested",c:2,own:"SHR",p:.2,p2:.9,st:"gap",ch:["products","inventory"],refs:["tlsdata","w11groups","azapptls"],
  note:"Some platforms offer these groups automatically; others, including current Windows Schannel builds, ship them disabled by default.",
  kri:[["Product that already supports recommended groups but has them off","Above 0"]],kci:[["Test handshakes showing a recommended group","On in-scope internet-facing services"]]},
hops:{t:"Every TLS hop listed",d:"Edge, origin, mail and internal terminators",c:2,own:"SHR",p:.3,p2:.9,st:"gap",ch:["inventory"],refs:["azfdke","tlsdata"]},
vpnpath:{t:"VPN and IPsec path known",d:"Gateways, algorithms and upgrade or replace plan",c:2,own:"INT",p:.45,p2:.88,st:"partial",ch:["inventory","products"],refs:["timelines"]},
sshpath:{t:"SSH inventory and modern key exchange",d:"Daemons, keys and offered algorithms",c:2,own:"INT",p:.5,p2:.9,st:"partial",ch:["inventory"],refs:["agility"]},
certinv:{t:"Certificate and CA inventory",d:"Public, private and embedded certificates with owners",c:2,own:"INT",p:.4,p2:.92,st:"partial",ch:["inventory"],refs:["cisctrl","timelines"],
  kri:[["Internet-facing certificate with no owner","Above 0"]],kci:[["In-scope CAs listed","100%"]]},
capath:{t:"Private CA can take new algorithms later",d:"CA and HSM products, test hierarchy",c:2,own:"INT",p:.25,p2:.85,st:"gap",ch:["products"],refs:["tlsdata","fips204"],note:"This also depends, in practice, on HSM and KMS capability in the Keys branch."},
signkeys:{t:"Signing keys under control",d:"Code and document signing keys in managed modules",c:2,own:"INT",p:.3,p2:.88,st:"gap",ch:["products"],refs:["fips204","cisdata"],note:"Signing keys also depend on module capability, shown in the Keys branch."},
rot:{t:"Firmware and hardware roots of trust",d:"Update path, or isolation and replacement",c:2,own:"SHR",p:.2,p2:.8,st:"gap",ch:["procurement"],refs:["sp208","timelines","agility"],
  kri:[["New long-lived device bought with no update path and no exception","Above 0"]],kci:[["Roots of trust inventoried","100% of known platforms"]]},
modules:{t:"HSM and KMS capability",d:"Firmware, key types and capacity for a transition",c:2,own:"SHR",p:.45,p2:.9,st:"partial",ch:["inventory"],refs:["keyvault","sp227"]},
agility:{t:"Cryptographic agility",d:"Negotiable protocols, updatable libraries, procurement",c:2,own:"INT",p:.25,p2:.85,st:"gap",ch:["procurement","libs"],refs:["agility","niststmt"]},
longevity:{t:"Long-lived data prioritised",d:"Confidentiality life matched to crypto protection",c:2,own:"INT",p:.2,p2:.88,st:"gap",ch:["inventory"],refs:["ir8547","cisdata"],
  note:"This is a conservative longevity view, not a prediction of when a cryptographically relevant quantum computer will exist."},
supply:{t:"Cloud and suppliers asked",d:"Written plans, dates and contract cover",c:2,own:"EXT",p:.2,p2:.85,st:"gap",ch:["procurement"],refs:["urgent","timelines"]},
inventory:{t:"Living cryptographic inventory",d:"Services, certificates, keys, devices, suppliers",c:3,own:"INT",p:.35,p2:.93,st:"partial",refs:["timelines","agility","cisctrl"],
  note:"A shared foundation: almost every other branch is only as good as the inventory.",
  kri:[["Named inventory owner","Missing"]],kci:[["Internet-facing TLS services on the inventory","100%"]]},
products:{t:"Product and platform support known",d:"What already offers PQC or hybrid, and what does not",c:3,own:"SHR",p:.4,p2:.9,st:"partial",refs:["azapptls","w11groups","tlsblog"]},
procurement:{t:"Procurement and refresh",d:"New buys require an update path; refresh dates known",c:3,own:"INT",p:.2,p2:.9,st:"gap",refs:["timelines","agility"]},
libs:{t:"Libraries can be updated",d:"TLS and crypto libraries are current and patchable",c:3,own:"INT",p:.5,p2:.9,st:"partial",refs:["agility","cisconfig"]}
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
