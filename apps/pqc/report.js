/* Print button and optional browser-side assessment summary (no inline script under the CSP). */
(function(){
"use strict";
var b=document.getElementById("printbtn"); if(b) b.addEventListener("click",function(){ window.print(); });
var box=document.getElementById("live-assess");
if(!box || typeof X==="undefined") return;
var STORE="ga-pqc-assess-v1", map={};
try{ map=JSON.parse(localStorage.getItem(STORE)||"{}"); }catch(e){ map={}; }
var keys=Object.keys(map);
if(!keys.length) return;
box.hidden=false;
document.getElementById("live-intro").textContent="These states were recorded on the main assessment page in this browser. They are not sent anywhere. If this is a shared or printed copy, check that it does not include sensitive estate detail.";
var tb=document.querySelector("#live-tbl tbody"), c={gap:0,partial:0,ok:0};
X.layers.forEach(function(L){ L.items.forEach(function(it){ var st=map[it.id]; if(!st) return; c[st]++; var tr=document.createElement("tr");
  function td(s){ var d=document.createElement("td"); d.textContent=s; return d; }
  tr.appendChild(td(L.label.charAt(0)+L.label.slice(1).toLowerCase()));
  tr.appendChild(td(it.t));
  tr.appendChild(td({gap:"Gap",partial:"Partial",ok:"Meets target"}[st]||st));
  tb.appendChild(tr); }); });
document.getElementById("live-sum").textContent="Recorded items: "+c.gap+" gap, "+c.partial+" partial, "+c.ok+" meeting target. Items you have not set still follow the illustrative example on the main page.";
})();
