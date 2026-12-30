/* Estate map, item detail, as-is / to-be, current-vs-target table, toolkit and tabs. */
(function(){
"use strict";
var SEVN={C:"Critical",H:"High",M:"Medium"}, SEVC={C:"sev-c",H:"sev-h",M:"sev-m"}, STN={gap:"Gap",partial:"Partial",ok:"Meets target"};
var REG=[], MODE="asis", STORE="ga-pqc-assess-v1";
function loadAssess(){ try{ var m=JSON.parse(localStorage.getItem(STORE)||"{}"); return (m&&typeof m==="object"&&!Array.isArray(m))?m:{}; } catch(e){ return {}; } }
function saveAssess(m){ try{ localStorage.setItem(STORE, JSON.stringify(m)); } catch(e){} }
function validSt(st){ return st==="gap"||st==="partial"||st==="ok"; }
function recSt(it){ var st=loadAssess()[it.id]; return validSt(st)?st:null; }
function effSt(it){ return recSt(it)||it.asis.st; }
function allItems(){ var all=[]; X.layers.forEach(function(L){ all=all.concat(L.items); }); return all; }
function recordedCounts(){ var c={gap:0,partial:0,ok:0}, n=0; allItems().forEach(function(it){ var st=recSt(it); if(st){ c[st]++; n++; } }); return {c:c,n:n,total:allItems().length}; }
function hasAssess(){ return recordedCounts().n>0; }
function el(tag,cls,text){ var e=document.createElement(tag); if(cls) e.className=cls; if(text!==undefined) e.textContent=text; return e; }
function byId(id){ return document.getElementById(id); }
var PSBY={}; PS.forEach(function(c){ PSBY[c.id]=c; });
function refLink(key,onGo){ var s=SRC[key]; if(!s) return el("span","refl","?"+key);
  var a=el("a","refl","S"+s[0]+" "+s[1]); a.href="#src-"+s[0]; a.title="Listed under Sources at the foot of the page";
  a.addEventListener("click",function(){ if(onGo) onGo(true); }); return a; }
window.__refLink=refLink;
ATTRS.forEach(function(a){ byId("attrs").appendChild(el("span",null,a)); });
PHASES.forEach(function(s){ byId("stages").appendChild(el("span","s",s)); });
function mkCell(item,kind,extra){ var b=el("button","cell "+(extra||"")); b.type="button"; b.dataset.i=REG.length; b.classList.add(SEVC[item.sev]);
  REG.push({item:item,kind:kind}); b.addEventListener("click",function(){ open(parseInt(b.dataset.i,10)); }); return b; }
/* layer cards */
X.layers.forEach(function(L,li){
  var b=el("button","cell v-"+L.v); b.type="button"; b.classList.add("lcard");
  var hd=el("div","hd"); hd.appendChild(el("span","num","0"+(li+1))); hd.appendChild(el("span","ct",L.label.charAt(0)+L.label.slice(1).toLowerCase())); b.appendChild(hd);
  var ul=el("ul"); L.items.forEach(function(it){ ul.appendChild(el("li",null,it.t)); }); b.appendChild(ul);
  var ft=el("div","ft"); var r=el("span","r",L.sub); ft.appendChild(r); var o=el("span","o lsum"); o.dataset.layer=li; ft.appendChild(o); b.appendChild(ft);
  b.addEventListener("click",function(){ var row=byId("row-"+L.id); row.scrollIntoView({block:"center"}); var f=row.querySelector(".cell"); if(f) f.focus({preventScroll:true}); });
  byId("domains").appendChild(b); });
/* estate rows */
X.layers.forEach(function(L){
  var row=el("div","prow"); row.id="row-"+L.id; row.appendChild(el("div","ph",L.label+"  \u00b7  "+L.sub));
  var g=el("div","grid10"); g.style.setProperty("--n",L.items.length);
  L.items.forEach(function(it){ var b=mkCell(it,"Estate map \u00b7 "+L.label.charAt(0)+L.label.slice(1).toLowerCase(),"v-"+L.v+" item");
    b.dataset.st=it.asis.st; b.appendChild(el("span","ct",it.t)); b.appendChild(el("span","cs",it.s));
    var sb=el("span","stb st-"+it.asis.st,STN[it.asis.st]); b.appendChild(sb); g.appendChild(b); it._cell=b; it._badge=sb; });
  row.appendChild(g); byId("planes").appendChild(row); });
/* phases */
X.phases.forEach(function(p,i){ var b=mkCell(p,"Assessment phase "+(i+1)); b.appendChild(el("span","ct",p.t)); b.appendChild(el("span","cs",p.s)); byId("life").appendChild(b); });
var cad=byId("cad"); X.cadence.forEach(function(c){ var r=el("span","r"); r.appendChild(el("b",null,c[0])); r.appendChild(document.createTextNode(" "+c[1])); cad.appendChild(r); });
/* gates */
var GATEIDX=[]; byId("gates").style.setProperty("--g",X.gates.length);
X.gates.forEach(function(g,i){ GATEIDX.push(REG.length); var b=mkCell(g,"Readiness gate R"+(i+1),"gate");
  b.appendChild(el("span","gn","R"+(i+1))); b.appendChild(el("span","ct",g.t)); b.appendChild(el("span","cs",g.s));
  var bw=el("span","badges"), seen={}; g.th.forEach(function(t){ var v=/^BLOCK/.test(t[1])?"BLOCK":/^WARN/.test(t[1])?"WARN":null; if(v&&!seen[v]){ seen[v]=1; bw.appendChild(el("span","badge"+(v==="WARN"?" warn":""),v)); } });
  b.appendChild(bw); byId("gates").appendChild(b); });
window.__gateIndex=function(i){ return GATEIDX[i]; };
/* legend */
var TOOL=X.layers.map(function(L){ return [L.v,L.label.charAt(0)+L.label.slice(1).toLowerCase()]; });
function paintLegend(){ var w=byId("legend"); w.innerHTML=""; w.appendChild(el("span","lg","LEGEND"));
  var mode=document.body.classList.contains("risk")?"risk":document.body.classList.contains("state")?"state":"tool";
  var set = mode==="risk"?[["sev-c","Critical if absent"],["sev-h","High if absent"],["sev-m","Medium if absent"]]
          : mode==="state"?[["st-gap","Gap"],["st-partial","Partial"],["st-ok","Meets target"]] : TOOL;
  set.forEach(function(p){ var s=el("span"), sw=el("i","sw-"+p[0]); s.appendChild(sw); s.appendChild(document.createTextNode(p[1])); w.appendChild(s); }); }
paintLegend();
function setColour(m){ document.body.classList.toggle("risk",m==="risk"); document.body.classList.toggle("state",m==="state");
  [["v-tool","tool"],["v-risk","risk"],["v-state","state"]].forEach(function(b){ byId(b[0]).setAttribute("aria-pressed",String(b[1]===m)); }); paintLegend(); }
[["v-tool","tool"],["v-risk","risk"],["v-state","state"]].forEach(function(b){ byId(b[0]).addEventListener("click",function(){ setColour(b[1]); }); });
/* as-is / to-be across the app */
function counts(items,mode){ var c={gap:0,partial:0,ok:0}; items.forEach(function(it){ c[mode==="tobe"?"ok":effSt(it)]++; }); return c; }
function cstr(c){ return [c.gap?c.gap+" gap"+(c.gap>1?"s":""):"",c.partial?c.partial+" partial":"",c.ok?c.ok+" meet"+(c.ok>1?"":"s")+" target":""].filter(Boolean).join(" \u00b7 "); }
function setMode(m){ MODE=m; document.body.classList.toggle("tobe",m==="tobe");
  ["m-asis","s-asis"].forEach(function(id){ var b=byId(id); if(b) b.setAttribute("aria-pressed",String(m==="asis")); });
  ["m-tobe","s-tobe"].forEach(function(id){ var b=byId(id); if(b) b.setAttribute("aria-pressed",String(m==="tobe")); });
  var all=[]; X.layers.forEach(function(L){ all=all.concat(L.items); L.items.forEach(function(it){ var st=m==="tobe"?"ok":effSt(it); it._cell.dataset.st=st; it._badge.className="stb st-"+st; it._badge.textContent=m==="tobe"?"Target":STN[st]; }); });
  Array.prototype.forEach.call(document.querySelectorAll(".lsum"),function(o){ o.textContent=(m==="tobe"?"To-be: ":"As-is: ")+cstr(counts(X.layers[+o.dataset.layer].items,m)); });
  var rec=recordedCounts();
  byId("mode-sum").textContent=(m==="tobe"?"To-be, once the plan lands: ": (!rec.n?"As-is, illustrative example estate: ":("As-is: "+rec.n+" of "+rec.total+" items recorded in this browser ("+cstr(rec.c)+")"+(rec.n<rec.total?("; "+(rec.total-rec.n)+" still using the illustrative example"):"")+". Combined estate view: ")))+cstr(counts(all,m)); paintAssess();
  if(window.__depMode) window.__depMode(m); paintState(); }
window.__setMode=setMode;
[["m-asis","asis"],["m-tobe","tobe"],["s-asis","asis"],["s-tobe","tobe"]].forEach(function(b){ var x=byId(b[0]); if(x) x.addEventListener("click",function(){ setMode(b[1]); }); });
/* modal */
var back=byId("back"), lastFocus=null;
function list(id,arr){ var ul=byId(id); ul.innerHTML=""; (arr||[]).forEach(function(x){ ul.appendChild(el("li",null,x)); }); ul.parentNode.hidden=!(arr&&arr.length); }
function open(i){ var e=REG[i], n=e.item; if(!back.classList.contains("on")) lastFocus=document.activeElement; /* keep the original return target when opening a linked item from inside the dialog */
  byId("mkind").textContent=e.kind; byId("mtitle").textContent=n.t; byId("msub").textContent=n.s||"";
  byId("mpurpose").textContent=n.p;
  list("mchk",n.chk||n.c); byId("mchkh").textContent=n.chk?"What to check":"What it involves";
  list("mev",n.ev); list("mgap",n.gap); list("mfix",n.fix);
  var sw=byId("mstate"); if(n.asis){ sw.hidden=false; var st=effSt(n); byId("mas-st").textContent=STN[st]; byId("mas-st").className="stb st-"+st; byId("mas-f").textContent=(loadAssess()[n.id]?("Recorded in this browser as: "+STN[st]+". "):"Illustrative example: ")+n.asis.f; byId("mtb").textContent=n.tobe;
    var box=byId("m-assess"); if(box){ box.hidden=false; box.dataset.id=n.id; ["gap","partial","ok"].forEach(function(s){ var b=byId("a-"+s); if(b) b.setAttribute("aria-pressed",String(loadAssess()[n.id]===s)); }); }
    var gl=byId("mgate"); if(typeof n.gate==="number"){ gl.hidden=false; gl.textContent="Readiness gate R"+(n.gate+1)+": "+X.gates[n.gate].t; gl.onclick=function(){ open(GATEIDX[n.gate]); }; } else gl.hidden=true; } else sw.hidden=true;
  var thw=byId("mthwrap"), tht=byId("mth"); tht.innerHTML="";
  if(n.th&&n.th.length){ thw.hidden=false; n.th.forEach(function(t){ var tr=el("tr"); tr.appendChild(el("td","c",t[0])); var v=/^BLOCK/.test(t[1])?"b":/^WARN/.test(t[1])?"w":"n"; var td=el("td","v"); td.appendChild(el("span","vchip "+v,t[1])); tr.appendChild(td); tht.appendChild(tr); }); } else thw.hidden=true;
  byId("mriskbox").className="riskbox"+(n.sev==="H"?" h":n.sev==="M"?" m":""); byId("msev").textContent=SEVN[n.sev]; byId("mrisk").textContent=n.r;
  var pw=byId("mps"); pw.innerHTML=""; (n.ps||[]).forEach(function(id){ pw.appendChild(cmdBlock(PSBY[id],true)); }); pw.parentNode.hidden=!(n.ps&&n.ps.length);
  var rf=byId("mrefs"); rf.innerHTML=""; (n.refs||[]).forEach(function(k){ rf.appendChild(refLink(k,function(){ lastFocus=null; close(); })); });
  back.classList.add("on"); byId("close").focus(); byId("modal").scrollTop=0; }
function close(){ back.classList.remove("on"); if(lastFocus) lastFocus.focus(); }
window.__openItem=open;
byId("close").addEventListener("click",function(){ close(); });
back.addEventListener("click",function(ev){ if(ev.target===back) close(); });
document.addEventListener("keydown",function(ev){
  if(ev.key==="Escape" && back.classList.contains("on")) close();
  if(ev.key==="Tab"){ var dlg=back.classList.contains("on")?byId("modal"):byId("dback").classList.contains("on")?byId("dback").querySelector(".modal"):null;
    if(dlg){ var f=dlg.querySelectorAll("button:not([hidden]),a[href]"); f=Array.prototype.filter.call(f,function(x){ return x.offsetParent!==null; }); if(!f.length) return;
      if(ev.shiftKey && document.activeElement===f[0]){ ev.preventDefault(); f[f.length-1].focus(); } else if(!ev.shiftKey && document.activeElement===f[f.length-1]){ ev.preventDefault(); f[0].focus(); } } } });
/* command blocks (modal + toolkit) */
function cmdBlock(c,compact){ var d=el("div","cmd"); var h=el("div","cmdh"); h.appendChild(el("b",null,c.t)); h.appendChild(el("span","cmdm",c.mod));
  var cp=el("button","copy","Copy"); cp.type="button"; cp.setAttribute("aria-label","Copy command: "+c.t);
  cp.addEventListener("click",function(){ var done=function(ok){ cp.textContent=ok?"Copied":"Select and copy"; setTimeout(function(){ cp.textContent="Copy"; },1600); };
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(c.cmd).then(function(){done(true);},function(){done(false);}); else done(false); });
  h.appendChild(cp); d.appendChild(h); var pre=el("pre"); pre.tabIndex=0; pre.setAttribute("aria-label","PowerShell: "+c.t); pre.appendChild(el("code",null,c.cmd)); d.appendChild(pre);
  if(c.note) d.appendChild(el("p","cmdn",c.note));
  if(!compact && c.ref){ var r=el("p","cmdr"); r.appendChild(refLink(c.ref)); d.appendChild(r); }
  return d; }
/* current vs target tab */
function paintState(){ var w=byId("statebody"); if(!w) return; w.innerHTML="";
  X.layers.forEach(function(L){ var sec=el("section","stl"); var hd=el("div","stlh"); hd.appendChild(el("h3",null,L.label.charAt(0)+L.label.slice(1).toLowerCase()));
    var a=counts(L.items,"asis"), n=L.items.length, bars=el("div","stbars");
    [["As-is",a],["To-be",counts(L.items,"tobe")]].forEach(function(r){ var row=el("div","stbar"); row.appendChild(el("span","stbl",r[0]));
      var bar=el("span","stbt"); bar.setAttribute("role","img"); bar.setAttribute("aria-label",r[0]+": "+cstr(r[1]));
      ["ok","partial","gap"].forEach(function(k){ if(r[1][k]){ var s=el("i","seg st-"+k); s.style.width=(100*r[1][k]/n)+"%"; bar.appendChild(s); } }); row.appendChild(bar); row.appendChild(el("span","stbn",cstr(r[1]))); bars.appendChild(row); });
    hd.appendChild(bars); sec.appendChild(hd);
    var wrap=el("div","tblwrap"); wrap.tabIndex=0; wrap.setAttribute("role","region"); wrap.setAttribute("aria-label",L.label+" current versus target table");
    var t=el("table","sttab"); var cap=el("caption",null,L.label.charAt(0)+L.label.slice(1).toLowerCase()+": as found in the example estate versus the target state"); t.appendChild(cap);
    var th=el("thead"), tr=el("tr"); ["Item","Risk if absent","As found (example)","Target state","Gate","Open"].forEach(function(h){ var x=el("th",null,h); x.scope="col"; tr.appendChild(x); }); th.appendChild(tr); t.appendChild(th);
    var tb=el("tbody"); L.items.forEach(function(it){ var r=el("tr"); r.className=MODE==="tobe"?"rt":"ra";
      var c0=el("th"); c0.scope="row"; c0.appendChild(el("span","stn",it.t)); c0.appendChild(el("span","sts",it.s)); r.appendChild(c0);
      var c1=el("td"); c1.appendChild(el("span","sevchip2 "+SEVC[it.sev],SEVN[it.sev])); r.appendChild(c1);
      var c2=el("td","asf"); c2.appendChild(el("span","stb st-"+effSt(it),STN[effSt(it)])); c2.appendChild(el("span","txt",it.asis.f)); r.appendChild(c2);
      var c3=el("td","tbf"); c3.appendChild(el("span","stb st-ok","Target")); c3.appendChild(el("span","txt",it.tobe)); r.appendChild(c3);
      r.appendChild(el("td","gt",typeof it.gate==="number"?"R"+(it.gate+1):"\u2014"));
      var c5=el("td"); var b=el("button","detbtn","Detail"); b.type="button"; b.setAttribute("aria-label","Open detail: "+it.t);
      b.addEventListener("click",function(){ open(parseInt(it._cell.dataset.i,10)); }); c5.appendChild(b); r.appendChild(c5); tb.appendChild(r); });
    t.appendChild(tb); wrap.appendChild(t); sec.appendChild(wrap); w.appendChild(sec); }); }
/* toolkit */
(function(){ var w=byId("kitcmds"); if(!w) return; var groups=[]; PS.forEach(function(c){ if(groups.indexOf(c.g)<0) groups.push(c.g); });
  groups.forEach(function(g){ var det=el("details","kgrp"); if(g==="Transport"||g==="Inventory") det.open=true; var sm=el("summary",null,g+"  ("+PS.filter(function(c){return c.g===g;}).length+" commands)"); det.appendChild(sm);
    var box=el("div","kgrid"); PS.filter(function(c){return c.g===g;}).forEach(function(c){ box.appendChild(cmdBlock(c,false)); }); det.appendChild(box); w.appendChild(det); }); })();
/* tabs */
var tabs=[["tab-intro","view-intro"],["tab-model","view-model"],["tab-news","view-news"],["tab-life","view-life"],["tab-dep","view-dep"],["tab-state","view-state"],["tab-kit","view-kit"]];
var HASH={"#intro":"tab-intro","#estate":"tab-model","#guidance":"tab-news","#lifecycle":"tab-life","#process":"tab-life","#dependency":"tab-dep","#current-vs-target":"tab-state","#toolkit":"tab-kit"};
function showTab(id){ tabs.forEach(function(o){ var sel=o[0]===id; byId(o[0]).setAttribute("aria-selected",String(sel)); byId(o[0]).tabIndex=sel?0:-1; byId(o[1]).hidden=!sel; }); if(window.__depFit) window.__depFit(); }
tabs.forEach(function(t,i){ var b=byId(t[0]);
  b.addEventListener("click",function(){ showTab(t[0]); var h=t[0]==="tab-life"?"#lifecycle":(t[0]==="tab-intro"?"#intro":Object.keys(HASH).filter(function(k){return HASH[k]===t[0] && k!=="#process";})[0]); if(history.replaceState) history.replaceState(null,"",h||"#intro"); });
  b.addEventListener("keydown",function(ev){ var j=null; if(ev.key==="ArrowRight") j=(i+1)%tabs.length; else if(ev.key==="ArrowLeft") j=(i+tabs.length-1)%tabs.length; else if(ev.key==="Home") j=0; else if(ev.key==="End") j=tabs.length-1;
    if(j!==null){ ev.preventDefault(); byId(tabs[j][0]).focus(); byId(tabs[j][0]).click(); } }); });
function fromHash(){ if(HASH[location.hash]) showTab(HASH[location.hash]); else if(!location.hash || location.hash==="#") showTab("tab-intro"); }
var assessFocus=null;
function setItemAssess(id,st){ var m=loadAssess(); if(!st) delete m[id]; else m[id]=st; saveAssess(m); setMode(MODE); }
function paintAssess(){ var w=byId("assess-list"), s=byId("assess-sum"); if(!w) return;
  var rec=recordedCounts(), built=w.querySelector(".alist");
  if(!built){ w.innerHTML="";
    X.layers.forEach(function(L){
      w.appendChild(el("h3",null,L.label.charAt(0)+L.label.slice(1).toLowerCase()));
      var ul=el("ul","alist"); L.items.forEach(function(it){ var li=el("li"); li.dataset.id=it.id;
        li.appendChild(el("span","aname",it.t));
        var tag=el("span","aexlab","Example"); li.appendChild(tag);
        ["gap","partial","ok"].forEach(function(st){ var b=el("button","abtn",STN[st]); b.type="button"; b.dataset.id=it.id; b.dataset.st=st;
          b.addEventListener("click",function(){ var cur=recSt(it); assessFocus={id:it.id,st:st}; setItemAssess(it.id, cur===st?null:st); });
          li.appendChild(b); });
        ul.appendChild(li); }); w.appendChild(ul); });
  }
  Array.prototype.forEach.call(w.querySelectorAll(".alist li"),function(li){
    var id=li.dataset.id, st=loadAssess()[id], recorded=validSt(st);
    li.className=recorded?"arec":"aex";
    var tag=li.querySelector(".aexlab"); if(tag) tag.hidden=!!recorded;
    Array.prototype.forEach.call(li.querySelectorAll(".abtn"),function(b){ b.setAttribute("aria-pressed",String(recorded && b.dataset.st===st)); });
  });
  if(s){ if(!rec.n) s.textContent="Illustrative example (no assessment recorded yet): "+cstr(counts(allItems(),"asis"));
    else s.textContent="Recorded: "+rec.n+" of "+rec.total+" items ("+cstr(rec.c)+")"+(rec.n<rec.total?(" · "+(rec.total-rec.n)+" still using the illustrative example"):""); }
  if(assessFocus){ var fb=w.querySelector('.abtn[data-id="'+assessFocus.id+'"][data-st="'+assessFocus.st+'"]'); if(fb) fb.focus(); assessFocus=null; }
}
function bindAssessBtns(){ function map(id){ return { "a-gap":"gap","a-partial":"partial","a-ok":"ok" }[id]; }
  ["a-gap","a-partial","a-ok","a-clear"].forEach(function(id){ var b=byId(id); if(!b) return;
    b.addEventListener("click",function(){ var box=byId("m-assess"); if(!box||!box.dataset.id) return;
      setItemAssess(box.dataset.id, id==="a-clear"?null:map(id));
      var i=null; REG.forEach(function(e,idx){ if(e.item && e.item.id===box.dataset.id && e.kind && e.kind.indexOf("Estate map")===0) i=idx; });
      if(i!==null) open(i); }); });
  var rst=byId("assess-reset"); if(rst) rst.addEventListener("click",function(){ saveAssess({}); setMode(MODE); });
}
bindAssessBtns();
window.addEventListener("hashchange",fromHash); fromHash(); setMode("asis");
})();
