/* Nine-stage PQC migration lifecycle. Stages are community guidance in our own words.
   Official years are published outer limits that predate the 2 December 2026 advisories and are under review. */
(function(){
"use strict";
var ROOT=document.getElementById("life-app");
if(!ROOT) return;
var STAGES=[
  {id:"goals",n:1,name:"Set goals",
    goal:"Agree why you are migrating, who owns the work, and what “done” should look like.",
    why:"This is a programme that will outlast a single project and a single budget cycle. It needs a named owner, a sponsor, and money for discovery as well as delivery.",
    when:"Start now. The published 2028 discovery-and-plan year is one of the official outer limits that predate the 2 December 2026 advisories and are under review — not a date to wait for. GOV Assured suggested planning horizon (not an official deadline): name an owner and put the work on the risk register this week.",
    caf:"A1 Governance, A2 Risk management",
    actions:[
      ["Name an owner and a sponsor","Treat it as a resilience programme with asset, supplier and change owners, not as a one-off swap of algorithms."],
      ["Write down the end state","Include the ability to change algorithms again, and a simpler estate, alongside any sector duties."],
      ["Budget for finding the work as well as doing it","A first inventory is a real cost, not overhead."],
      ["Put quantum risk on the risk register","Record it in the same place as other enduring risks."],
      ["Tell suppliers what you will need","A clear statement of intent helps them plan."]
    ],
    checks:["A named owner and a funded line for discovery exist.","Quantum risk is on the organisational risk register.","Near-term plans do not treat 2028, 2031 or 2035 as comfortable targets.","Suppliers will be asked for their post-quantum plans."],
    pits:["Treating this as a problem for later, while long-lived data can already be recorded.","Scoping it as a narrow cryptography project.","Waiting for every standard before starting discovery."]
  },
  {id:"discover",n:2,name:"Discover",
    goal:"Know where public-key cryptography is used, by what, and which data it protects.",
    why:"You cannot prioritise or test what you cannot see. Official UK and US guidance both start with a cryptographic inventory.",
    when:"GOV Assured suggested planning horizon (not an official deadline): a first usable inventory in weeks. The published 2028 year for completing discovery is an official outer limit under review, not the plan.",
    caf:"A3 Asset management, A4 Supply chain",
    actions:[
      ["Map key services and data","Note how long the data must stay secret, why it would matter to an adversary, and how it is protected in transit and at rest."],
      ["Cover the whole estate","Systems, products, network and VPN equipment, phones, servers, industrial and field devices, tokens and firmware."],
      ["Work from both ends","Start with the important services, then look at how cryptography actually appears on the network."],
      ["Record versions, patch levels and dependencies","It does not have to be a perfect register; it has to be enough to plan."],
      ["Ask your providers for theirs","Managed services should do the same assessment for what they run for you."]
    ],
    checks:["Critical services list their protocols and key types.","Important data sets have a confidentiality lifetime.","Long-lived roots of trust and firmware signing keys are identified.","Suppliers holding your data have been asked for a post-quantum plan."],
    pits:["Building a perfect line-by-line register before any planning starts.","Missing tokens, field devices and products that cannot be updated remotely.","Missing cryptography inside cloud and third-party services."]
  },
  {id:"prioritise",n:3,name:"Prioritise",
    goal:"Decide what moves first, and by which route.",
    why:"Priority work is the most valuable or long-lived data, plus things that are hard to change later — firmware, hardware roots of trust, and constrained supply chains.",
    when:"GOV Assured suggested planning horizon (not an official deadline): an initial plan in weeks, not a plan that waits for 2028. That year remains a published outer limit under review.",
    caf:"A2 Risk management, B3 Data security",
    actions:[
      ["Rank harvest-now, decrypt-later exposure","Long-lived confidentiality is urgent even if a quantum computer is not here yet."],
      ["Rank signature and trust risk","Forged firmware or a broken root of trust can be very hard to recover from."],
      ["Choose a route per system","Replace, hybrid, isolate, or replace the product."],
      ["Separate commodity from bespoke","Browsers and mainstream cloud often move faster than specialist or operational technology."],
      ["Write the first plan","Name the first wave, the owners, and what you will measure."]
    ],
    checks:["The first wave is written down and owned.","Firmware and roots of trust are in the first wave or have a justified exception.","Each priority system has a route, not only a wish."],
    pits:["Starting with the easiest system rather than the one that is hardest to change later.","Planning only for data in transit and ignoring signing and boot trust."]
  },
  {id:"design",n:4,name:"Design",
    goal:"Choose standard algorithms and protocols, in an architecture that can change again.",
    why:"Home-grown cryptography is not the job. Use published standards, and leave room for larger keys, certificates and handshakes.",
    when:"Before you buy or build. New IT should use post-quantum algorithms or be able to take them later.",
    caf:"B4 System security, C1 Security monitoring",
    actions:[
      ["Use the published standards","ML-KEM for key establishment, ML-DSA or SLH-DSA for signatures, and the hash-based schemes where firmware needs a long-lived signature."],
      ["Treat hybrid as a stepping stone","Combining a current method with a post-quantum one is a way to move now, not the end state."],
      ["Plan the certificate and key model","Larger objects and new algorithm identifiers need space in issuance, storage and validation."],
      ["Do not invent your own schemes","Use validated libraries and modules."]
    ],
    checks:["The design names standard algorithms, not a private design.","New purchases have a path to post-quantum algorithms.","There is room in protocols and hardware for larger objects."],
    pits:["Designing only for one algorithm with no way to change it.","Buying equipment whose cryptography cannot be updated."]
  },
  {id:"build",n:5,name:"Build",
    goal:"Bring post-quantum cryptography in through validated components and supplier updates.",
    why:"Most organisations will enable this through products they already buy, not by writing new primitives.",
    when:"As products become available, folded into the normal refresh — and sooner for anything already able to turn it on.",
    caf:"B4 System security, A4 Supply chain",
    actions:[
      ["Prefer validated libraries and modules","Ask suppliers what they have actually shipped, not only what is on a roadmap."],
      ["Turn it on where the platform already can","Configuration is often the first move, especially for TLS."],
      ["Track supplier roadmaps","Record dates and gaps; do not assume a slide means a release."],
      ["Make room for bigger objects","Certificates, handshakes and stored keys may grow."]
    ],
    checks:["Priority products have a named version or feature flag.","A fallback exists if a supplier slips."],
    pits:["Waiting for a perfect product while a good-enough hybrid path is already in the platform.","Assuming a vendor roadmap is a contract."]
  },
  {id:"test",n:6,name:"Test",
    goal:"Prove it works, inter-operates, and is actually negotiated.",
    why:"A setting that exists but is never chosen is not a migration.",
    when:"Every cycle. Migration is iterative: deploy, test, fix, deploy again.",
    caf:"C1 Security monitoring, B4 System security",
    actions:[
      ["Test integration and inter-operation","Clients, servers, middleboxes and appliances must agree."],
      ["Check what was actually negotiated","Look at the live handshake, not only the configuration file."],
      ["Test performance and size","Larger handshakes and signatures can surprise constrained links and devices."],
      ["Rehearse rollback","Know how to step back without losing the ability to step forward again."]
    ],
    checks:["Priority paths have a recorded handshake that uses the intended group or signature.","Rollback has been rehearsed once."],
    pits:["Testing only in a lab with no middleboxes.","Trusting a tick-box on a vendor datasheet."]
  },
  {id:"deploy",n:7,name:"Deploy",
    goal:"Roll out in waves, with dual running where you still need it.",
    why:"A big-bang cutover is rarely possible. Commodity paths can move first; specialist and fielded kit often cannot.",
    when:"For data in transit, official UK advice is already to adopt the recommended TLS 1.3 profiles, including hybrid post-quantum groups, now. The published 1 January 2031 year for highest-priority activities is an official outer limit that predates the 2 December 2026 advisories and is under review. GOV Assured suggested planning horizon (not an official deadline): priority systems and TLS hybrid in months.",
    caf:"B4 System security, B3 Data security",
    actions:[
      ["Adopt TLS 1.3 and prefer hybrid post-quantum groups where they are available","This is work you can do now on many platforms."],
      ["Move SSH, certificates, messaging and VPNs in planned waves","Use current standard hybrid and signature profiles as they are supported."],
      ["Keep compatibility only where you must","A dual-running period should be time-bound and owned."],
      ["Replace or isolate what cannot be updated","Fielded devices may need a hardware plan, not only a patch."]
    ],
    checks:["The first wave is in production or has a dated start.","TLS hybrid is on for the priority internet-facing services that already support it.","Exceptions are time-bound."],
    pits:["Leaving hybrid optional forever.","Deploying without watching whether the new groups are actually used."]
  },
  {id:"monitor",n:8,name:"Monitor",
    goal:"Measure progress and keep cryptography current.",
    why:"The estate and the standards will keep moving. Monitoring feeds back into discovery.",
    when:"Continuous, through to completion. Re-inventory as systems change.",
    caf:"C1 Security monitoring, A3 Asset management",
    actions:[
      ["Track adoption","Which services have moved, which are hybrid, which are still only on classical public-key methods."],
      ["Patch promptly","New implementations will have defects; treat them like any other urgent fix."],
      ["Refresh the inventory","New systems appear; old ones linger."],
      ["Watch the standards","A tighter official deprecation timeline has been promised and had not been published at the last review of this page."]
    ],
    checks:["There is a simple progress measure that leadership can read.","The inventory has a review date."],
    pits:["Treating the first wave as the end of the programme."]
  },
  {id:"retire",n:9,name:"Retire legacy",
    goal:"Remove any sole dependence on quantum-vulnerable public-key cryptography.",
    why:"A hybrid path that never drops the old-only option leaves the original problem in place.",
    when:"The published 2035 year for completing migration is an official outer limit that predates the 2 December 2026 advisories and is under review, not a date to aim for slowly. Retire as each wave can stand without the old-only path.",
    caf:"A3 Asset management, B4 System security",
    actions:[
      ["Set end-of-support criteria","Know what “old-only” means, and when it will be refused."],
      ["Expire or revoke certificates that can only use the old algorithms","Do not let them quietly renew."],
      ["Move hybrid to post-quantum-only when the path is safe","That decision should be explicit."],
      ["Keep any remaining legacy use tightly controlled","Time-bound, owned, and visible."]
    ],
    checks:["There is a dated plan to turn off old-only paths.","Exceptions are listed and owned."],
    pits:["Leaving a classical-only fallback “just in case” with no end date."]
  }
];

function el(t,c,txt){ var n=document.createElement(t); if(c) n.className=c; if(txt!=null) n.textContent=txt; return n; }
function paint(i){
  var s=STAGES[i];
  ROOT.querySelectorAll(".life-step").forEach(function(b,j){
    if(j===i) b.setAttribute("aria-current","step"); else b.removeAttribute("aria-current");
    b.classList.toggle("on", j===i);
  });
  var d=document.getElementById("life-detail");
  d.innerHTML="";
  d.appendChild(el("p","life-when","When: "+s.when));
  d.appendChild(el("h3",null,s.n+". "+s.name));
  d.appendChild(el("p","life-goal",s.goal));
  d.appendChild(el("p",null,s.why));
  var hA=el("h4",null,"What to do"); d.appendChild(hA);
  var ul=el("ul","life-actions");
  s.actions.forEach(function(a){ var li=el("li"); li.appendChild(el("strong",null,a[0])); li.appendChild(document.createTextNode(" — "+a[1])); ul.appendChild(li); });
  d.appendChild(ul);
  var cols=el("div","life-cols");
  var c1=el("div"); c1.appendChild(el("h4",null,"Checks")); var u1=el("ul"); s.checks.forEach(function(t){ u1.appendChild(el("li",null,t)); }); c1.appendChild(u1);
  var c2=el("div"); c2.appendChild(el("h4",null,"Pitfalls")); var u2=el("ul"); s.pits.forEach(function(t){ u2.appendChild(el("li",null,t)); }); c2.appendChild(u2);
  cols.appendChild(c1); cols.appendChild(c2); d.appendChild(cols);
  d.appendChild(el("p","life-caf","CAF mapping: "+s.caf));
  var nav=el("div","life-nav");
  var prev=el("button","life-btn","Previous stage"); prev.type="button"; prev.disabled=i===0;
  prev.addEventListener("click",function(){ paint(i-1); ROOT.querySelectorAll(".life-step")[i-1].focus(); });
  var next=el("button","life-btn","Next stage"); next.type="button"; next.disabled=i===STAGES.length-1;
  next.addEventListener("click",function(){ paint(i+1); ROOT.querySelectorAll(".life-step")[i+1].focus(); });
  nav.appendChild(prev); nav.appendChild(next); d.appendChild(nav);
}
function build(){
  var path=el("ol","life-path");
  path.setAttribute("aria-label","Migration stages");
  STAGES.forEach(function(s,i){
    var li=el("li");
    var b=el("button","life-step"); b.type="button";
    b.appendChild(el("span","life-n",String(s.n)));
    b.appendChild(el("span","life-nm",s.name));
    b.addEventListener("click",function(){ paint(i); });
    li.appendChild(b);
    path.appendChild(li);
  });
  ROOT.appendChild(path);
  var det=el("div","life-detail"); det.id="life-detail"; ROOT.appendChild(det);
  paint(0);
}
build();
})();
