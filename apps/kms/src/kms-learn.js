/* Learn: Crypto Standards tab — popovers, one-step guide, sub-views, glossary filter. CSP-safe: no inline handlers. */
(function(){
"use strict";
var root=document.getElementById("learn");
if(!root) return;
var tip=document.getElementById("learn-tip");
var openBtn=null, sticky=false, hideTimer=0;

function defOf(btn){
  var id=btn.getAttribute("aria-describedby");
  var sr=id?document.getElementById(id):null;
  return sr?sr.textContent:"";
}
function place(btn){
  var r=btn.getBoundingClientRect(), tw, th, left, top;
  tip.style.left="0px"; tip.style.top="0px";
  tw=tip.offsetWidth; th=tip.offsetHeight;
  left=r.left; if(left+tw>innerWidth-8) left=Math.max(8, innerWidth-tw-8);
  if(left<8) left=8;
  top=r.bottom+8; if(top+th>innerHeight-8) top=Math.max(8, r.top-th-8);
  tip.style.left=Math.round(left)+"px";
  tip.style.top=Math.round(top)+"px";
}
function show(btn, stick){
  if(!tip) return;
  if(hideTimer){ clearTimeout(hideTimer); hideTimer=0; }
  if(openBtn && openBtn!==btn) openBtn.setAttribute("aria-expanded","false");
  openBtn=btn; sticky=!!stick;
  tip.textContent=defOf(btn);
  tip.hidden=false;
  btn.setAttribute("aria-expanded","true");
  place(btn);
}
function hide(){
  if(!tip||tip.hidden) return;
  tip.hidden=true; tip.textContent="";
  if(openBtn) openBtn.setAttribute("aria-expanded","false");
  openBtn=null; sticky=false;
}
function scheduleHide(){
  if(sticky) return;
  if(hideTimer) clearTimeout(hideTimer);
  hideTimer=setTimeout(hide, 150);
}

root.addEventListener("click", function(e){
  var btn=e.target.closest?e.target.closest(".learn-term"):null;
  if(!btn||!root.contains(btn)) return;
  e.preventDefault();
  if(openBtn===btn && sticky) hide();
  else show(btn, true);
});
root.addEventListener("pointerover", function(e){
  var btn=e.target.closest?e.target.closest(".learn-term"):null;
  if(btn&&root.contains(btn) && !sticky) show(btn, false);
});
root.addEventListener("pointerout", function(e){
  var btn=e.target.closest?e.target.closest(".learn-term"):null;
  if(!btn) return;
  var to=e.relatedTarget;
  if(to && (btn.contains(to) || (tip && tip.contains(to)))) return;
  if(!sticky) scheduleHide();
});
root.addEventListener("focusin", function(e){
  var btn=e.target.closest?e.target.closest(".learn-term"):null;
  if(btn&&root.contains(btn)) show(btn, false);
});
root.addEventListener("focusout", function(e){
  var btn=e.target.closest?e.target.closest(".learn-term"):null;
  if(!btn) return;
  if(!sticky) scheduleHide();
});
if(tip){
  tip.addEventListener("pointerenter", function(){ if(hideTimer){ clearTimeout(hideTimer); hideTimer=0; } });
  tip.addEventListener("pointerleave", function(){ if(!sticky) scheduleHide(); });
}
document.addEventListener("click", function(e){
  if(!sticky) return;
  if(openBtn && (openBtn.contains(e.target) || (tip && tip.contains(e.target)))) return;
  hide();
});
document.addEventListener("keydown", function(e){
  if(e.key==="Escape" && openBtn){ hide(); }
});
window.addEventListener("scroll", function(){ if(openBtn && !tip.hidden) place(openBtn); }, true);
window.addEventListener("resize", function(){ if(openBtn && !tip.hidden) place(openBtn); });

var printBtn=document.getElementById("learn-print-btn");
if(printBtn){
  printBtn.addEventListener("click", function(){
    document.body.classList.add("learn-print-sheet");
    window.print();
  });
}
window.addEventListener("afterprint", function(){ document.body.classList.remove("learn-print-sheet"); });

/* ---- one-step guide, sub-views, hash, glossary filter ---- */
var steps=[].slice.call(root.querySelectorAll(".learn-step"));
var pathLinks=[].slice.call(root.querySelectorAll(".learn-path-step"));
var views=[].slice.call(root.querySelectorAll(".learn-view"));
var panels={
  guide: document.getElementById("learn-panel-guide"),
  cheatsheet: document.getElementById("learn-panel-cheatsheet"),
  glossary: document.getElementById("learn-panel-glossary"),
  sources: document.getElementById("learn-panel-sources")
};
var viewIds={
  "learn-view-guide":"guide",
  "learn-view-cheatsheet":"cheatsheet",
  "learn-view-glossary":"glossary",
  "learn-view-sources":"sources"
};
var viewHash={
  guide:"#learn",
  cheatsheet:"#learn-cheatsheet",
  glossary:"#learn-glossary",
  sources:"#learn-sources"
};
var prevBtn=document.getElementById("learn-prev");
var nextBtn=document.getElementById("learn-next");
var prevEnd=document.getElementById("learn-prev-end");
var nextEnd=document.getElementById("learn-next-end");
var progress=document.getElementById("learn-progress");
var lastGuideHash="#learn";
var applying=false;
var currentStep=0;
var currentPanel="guide";

function stepTitle(i){
  var h=steps[i] && steps[i].querySelector("h2");
  return h?h.textContent.replace(/\s+/g," ").trim():("Step "+(i+1));
}
function panelForHash(h){
  if(!h || h==="#" || h==="#learn") return "guide";
  if(h==="#learn-cheatsheet") return "cheatsheet";
  if(h==="#learn-glossary" || h.indexOf("#learn-g-")===0) return "glossary";
  if(h==="#learn-sources" || /^#learn-src-\d+$/.test(h)) return "sources";
  return "guide";
}
function stepIndexForHash(h){
  if(!h || h==="#" || h==="#learn") return 0;
  var el=document.getElementById(h.slice(1));
  if(!el) return currentStep;
  for(var i=0;i<steps.length;i++){
    if(steps[i]===el || steps[i].contains(el)) return i;
  }
  return currentStep;
}
function setHash(h){
  if((location.hash||"")===h){ showFromHash(false); return; }
  applying=true;
  if(history.replaceState) history.replaceState(null,"",h);
  else location.hash=h;
  applying=false;
  showFromHash(false);
}
function showPanel(name){
  currentPanel=name;
  Object.keys(panels).forEach(function(k){
    if(panels[k]) panels[k].hidden=(k!==name);
  });
  views.forEach(function(btn){
    var sel=viewIds[btn.id]===name;
    btn.setAttribute("aria-selected", sel?"true":"false");
    btn.tabIndex=sel?0:-1;
  });
}
function showStep(i, doScroll){
  if(!steps.length) return;
  if(i<0) i=0;
  if(i>steps.length-1) i=steps.length-1;
  currentStep=i;
  steps.forEach(function(s,n){ s.hidden=n!==i; });
  pathLinks.forEach(function(a,n){
    if(n===i) a.setAttribute("aria-current","step");
    else a.removeAttribute("aria-current");
  });
  var label="Step "+(i+1)+" of "+steps.length;
  var title=stepTitle(i);
  if(title) label+=": "+title;
  if(progress) progress.textContent=label;
  var atStart=i===0, atEnd=i===steps.length-1;
  [prevBtn, prevEnd].forEach(function(b){ if(b){ b.disabled=atStart; b.setAttribute("aria-disabled", atStart?"true":"false"); } });
  [nextBtn, nextEnd].forEach(function(b){ if(b){ b.disabled=atEnd; b.setAttribute("aria-disabled", atEnd?"true":"false"); } });
  lastGuideHash="#"+steps[i].id;
  if(doScroll && steps[i]){
    var head=steps[i].querySelector("h2")||steps[i];
    if(!head.hasAttribute("tabindex")) head.setAttribute("tabindex","-1");
    head.focus({preventScroll:true});
    head.scrollIntoView({block:"start"});
  }
}
function showFromHash(isInit){
  var h=location.hash||"#learn";
  var panel=panelForHash(h);
  showPanel(panel);
  if(panel==="guide"){
    var i=stepIndexForHash(h);
    showStep(i, !isInit);
    if(h && h!=="#learn") lastGuideHash="#"+steps[i].id;
    else lastGuideHash="#learn";
  } else if(!isInit){
    var id=h.slice(1);
    var target=document.getElementById(id);
    if(target) target.scrollIntoView({block:"start"});
  }
}

root.classList.add("learn-js");
showFromHash(true);

window.addEventListener("hashchange", function(){
  if(applying) return;
  if(!/^#learn/.test(location.hash||"")) return;
  showFromHash(false);
});
window.__learnFromHash=function(){ showFromHash(false); };

function goStep(i){
  if(i<0 || i>=steps.length) return;
  setHash("#"+steps[i].id);
}
function onPrev(){ goStep(currentStep-1); }
function onNext(){ goStep(currentStep+1); }
if(prevBtn) prevBtn.addEventListener("click", onPrev);
if(nextBtn) nextBtn.addEventListener("click", onNext);
if(prevEnd) prevEnd.addEventListener("click", onPrev);
if(nextEnd) nextEnd.addEventListener("click", onNext);

views.forEach(function(btn){
  btn.addEventListener("click", function(){
    var name=viewIds[btn.id];
    if(name==="guide") setHash(lastGuideHash || "#learn");
    else setHash(viewHash[name]);
  });
  btn.addEventListener("keydown", function(e){
    var keys={ArrowLeft:-1,ArrowRight:1,Home:"start",End:"end"};
    if(!(e.key in keys)) return;
    e.preventDefault();
    var i=views.indexOf(btn), next;
    if(keys[e.key]==="start") next=0;
    else if(keys[e.key]==="end") next=views.length-1;
    else next=(i+keys[e.key]+views.length)%views.length;
    views[next].focus();
    views[next].click();
  });
});

var q=document.getElementById("learn-glossary-q");
var list=document.getElementById("learn-glossary-list");
var count=document.getElementById("learn-gloss-count");
var empty=document.getElementById("learn-gloss-empty");
if(q && list){
  var dts=[].slice.call(list.querySelectorAll("dt"));
  function filter(){
    var needle=(q.value||"").trim().toLowerCase();
    var shown=0;
    dts.forEach(function(dt){
      var dd=dt.nextElementSibling;
      var hay=(dt.textContent+" "+(dd?dd.textContent:"")).toLowerCase();
      var on=!needle || hay.indexOf(needle)>=0;
      dt.hidden=!on;
      if(dd) dd.hidden=!on;
      if(on) shown++;
    });
    if(count) count.textContent=needle?(shown+" of "+dts.length+" terms"):(dts.length+" terms");
    if(empty) empty.hidden=shown>0;
  }
  q.addEventListener("input", filter);
}

})();
