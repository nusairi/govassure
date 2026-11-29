/* Learn: Crypto Standards tab — term popovers and printable cheat sheet. CSP-safe: no inline handlers. */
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
})();
