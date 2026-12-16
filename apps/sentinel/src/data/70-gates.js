X.gates = [
 {t:"Source approved?", s:"Use case, owner, handling", sev:"H",
  p:"Before any build work, a new source needs a reason to collect it, an owner, a destination and agreed data handling.",
  c:["Use case and detections the source supports recorded","Source owner and connector owner named","Destination workspace, table plan and retention agreed","Sensitive fields and handling agreed"],
  th:[["No named source owner","BLOCK"],["No use case recorded","BLOCK"],["Volume estimate missing","WARN"]],
  r:"Sources collected with no purpose or owner add cost and noise, and nobody fixes them when they break.", refs:["log10","logging","cis8"]},
 {t:"Ready for ingestion?", s:"Path, identity, agent, rule", sev:"C",
  p:"Collection can be switched on when the network path is open, the identities and permissions are in place, the agent or forwarder is deployed and the DCR has been reviewed.",
  c:["Agent endpoints reachable on 443 from the source zone with no TLS inspection","Arc connected for non-Azure machines","AMA or forwarder deployed and reporting heartbeats","DCR reviewed: event set or facilities, transformation, destination"],
  th:[["Endpoint connectivity test fails","BLOCK"],["Machine has the agent but no DCR association","BLOCK"],["Single forwarder with no failover","WARN"],["DCR not held as code","WARN"]],
  r:"Switching on collection before the path is ready produces connectors that look healthy and send nothing.", refs:["amanet","arcnet","dcr","cefama"]},
 {t:"Data validated?", s:"Right events, right fields, right time", sev:"C",
  p:"A source is not live until a known test event has been followed from source to table, the key fields are complete, times are right and there are no duplicates.",
  c:["Test event found in the expected table","Key fields populated","Latency and time zone checked","No duplicates; parser and a sample detection work"],
  th:[["Test event not found","BLOCK"],["Duplicate events above 1%","BLOCK"],["Key field empty in more than 5% of records","WARN"],["95th percentile latency above 10 minutes","WARN"]],
  r:"Data that is present but wrong gives the SOC false confidence and broken detections.", refs:["latency","asim","logging"]},
 {t:"Ingestion healthy?", s:"Monitored, alerted, within baseline", sev:"C",
  p:"Stabilised means the source has stayed healthy for an agreed period with monitoring and alerts in place, so failures are found by alerts rather than by analysts.",
  c:["Health monitoring or last-record check in place for the source","Heartbeat alerting for its machines","Volume baseline and drop alert set","Seven days within baseline with no unresolved failures"],
  th:[["No health or last-record alert for the source","BLOCK"],["Critical table silent for over 1 hour","BLOCK"],["Volume more than 50% below baseline","WARN"],["Unresolved Operation table errors","WARN"]],
  r:"Without monitoring, the first sign of a broken pipeline is a missed attack.", refs:["senthealth","connhealth","heartbeat","usage"]},
 {t:"Cost within plan?", s:"Volume, plan, tier", sev:"M",
  p:"The source's real daily volume is known, it is on the right table plan, and the workspace pricing tier still fits.",
  c:["Actual daily volume compared with the estimate","Table plan and retention set by use","Noisy data filtered at the source where agreed","Pricing tier reviewed against total volume"],
  th:[["Volume more than double the estimate with no explanation","BLOCK"],["Verbose table on Analytics with no rule using it","WARN"]],
  r:"Unplanned cost leads to rushed cuts that remove the wrong data.", refs:["billing","costs","tableplans"]},
 {t:"Documented & handed over?", s:"Register, data flow, runbook", sev:"M",
  p:"The source is handed to operations with everything needed to run and fix it.",
  c:["Connector register entry complete","Data flow diagram and DCR recorded","Runbook linked from the health alert","Validation record stored"],
  th:[["No runbook linked from the alert","BLOCK"],["Register entry incomplete","WARN"]],
  r:"Undocumented pipelines depend on whoever built them and fail badly when that person is away.", refs:["dcrbp","soc"]}
];
X.cadence = [
 ["Daily","Health alerts and failed connectors · silent machines · Operation table errors"],
 ["Weekly","Volume and latency trends · new source requests · open ingestion faults with other teams"],
 ["Monthly","Coverage review with the SOC · cost against budget · solution and agent updates"],
 ["Per change","Validation record · documentation update · change record"],
 ["Quarterly","Table plans and retention · credential expiry · access review · runbook test"]
];
X.phases = [
 {t:"Plan & approve",s:"Use case, owner, estimate",sev:"H",p:"Agree why the source is needed, who owns it, how it will be collected, where it goes and roughly how much data it will produce.",c:["Source request with use case","Owner and data handling agreed","Volume and cost estimate","Gate G1: source approved"],r:"Starting without a use case or owner produces data nobody uses and nobody fixes.",refs:["log10","logging"]},
 {t:"Prepare the path",s:"Network, Arc, permissions",sev:"C",p:"Work with infrastructure and network teams to open the agent endpoints, onboard machines to Arc, build forwarders and grant the identities the connector needs.",c:["Firewall and proxy requests raised with endpoint details","Arc onboarding for non-Azure machines","Forwarders built and sized","Least-privilege roles and managed identities"],r:"Most failed onboardings trace back to a path or permission that was never confirmed.",refs:["amanet","arcnet","ampls"]},
 {t:"Deploy collection",s:"Connector, agent, forwarder",sev:"C",p:"Install the Content hub solution, configure the connector, or deploy AMA and DCR associations by policy.",c:["Solution and connector deployed from templates","AMA and DCR association policies assigned","Heartbeats seen from every machine","Gate G2: ready for ingestion"],r:"Hand-deployed collection drifts and is hard to repeat or fix.",refs:["contenthub","amapolicy","ama"]},
 {t:"DCRs & transforms",s:"Filter and shape",sev:"H",p:"Set the event set, XPath filters or syslog facilities, add any transformation and confirm the destination table and plan.",c:["Event list built from detections","Filters tested on sample data","Transformation reviewed","DCR held as code"],r:"Collection rules decide what evidence exists; mistakes here are silent.",refs:["dcr","winevt","transform"]},
 {t:"Validate data",s:"Test event to detection",sev:"C",p:"Generate a known test event with the owner's agreement, find it in the table, check fields, time and duplicates, and run a sample detection.",c:["Test event found","Field completeness and duplicates checked","Latency measured","Gate G3: data validated"],r:"A connected source is not the same as a useful one.",refs:["asim","latency"]},
 {t:"Monitor & stabilise",s:"Health, alerts, baseline",sev:"C",p:"Turn on health checks and alerts, set the volume baseline, and fix early faults with the owning teams until the source runs cleanly.",c:["Health and heartbeat alerts","Volume baseline and drop alert","Faults fixed with the owning team","Gate G4: ingestion healthy"],r:"Sources fail most often in their first weeks; unmonitored ones fail silently.",refs:["senthealth","heartbeat","usage"]},
 {t:"Optimise & document",s:"Cost, performance, handover",sev:"M",p:"Tune filters and plans for cost, record the data flow and configuration, write the runbook and hand the source to operations.",c:["Plan and filter review","Register, data flow and runbook complete","Gate G5: cost within plan","Gate G6: documented and handed over"],r:"Without this step, the pipeline costs more than it should and only its builder can run it.",refs:["costs","dcrbp"]}
];
X.flow = [
 {t:"Source",s:"Server, cloud service, device, app",sev:"C",p:"The system that produces the event. What it records is set at the source: audit policy on Windows, syslog configuration on Linux and appliances, log types selected in a cloud service, logging profile on a device.",c:["Audit policy or logging profile generates the needed events","Clock and time zone correct","Owner agreed what is sent"],r:"If the source does not record the event, nothing later in the pipeline can recover it.",refs:["auditrec","logging"]},
 {t:"Collector",s:"Connector, AMA, forwarder, API",sev:"C",p:"What picks the data up: a service-to-service connector, the Azure Monitor Agent on a server, a Linux forwarder for syslog and CEF, a CCF or function connector polling an API, or an application using the Logs Ingestion API.",c:["Agent or connector running and authorised","Forwarder receiving and passing on messages","Heartbeat or health status reported"],r:"A stopped or unauthorised collector silently ends the flow for every source behind it.",refs:["ama","cefover","ccf","logsapi"]},
 {t:"Network path",s:"443 outbound, proxy, private link",sev:"C",p:"Outbound HTTPS from the collector to the Azure Monitor control and ingestion endpoints, directly, through a proxy or through private link.",c:["Endpoints allowed with no TLS inspection","Proxy configured on the agent","Private DNS and DCE where private link is used"],r:"A blocked or inspected path makes agents look healthy while sending nothing.",refs:["amanet","ampls","dce"]},
 {t:"DCR & transform",s:"Filter, shape, route",sev:"H",p:"The data collection rule selects what to keep, runs any KQL transformation and routes the result to a destination table.",c:["Right event set or facilities","Transformation tested and error-free","Correct destination table"],r:"A bad rule or transformation removes evidence with no visible failure.",refs:["dcr","transform","winevt"]},
 {t:"Workspace table",s:"Plan, retention, access",sev:"H",p:"The data lands in a Log Analytics table with a plan (Analytics, Basic or Auxiliary / Lake), a retention period and access controls.",c:["Table plan matches how the data is used","Retention meets the logging policy","Access limited to those who need it"],r:"The wrong plan can disable alerts on a table; short retention loses the start of slow attacks.",refs:["tableplans","retention","access"]},
 {t:"Detections & response",s:"Rules, hunting, incidents",sev:"C",p:"Analytics rules, hunting queries and workbooks use the data, and incidents reach the SOC. This is the reason for everything upstream.",c:["Rules mapped to the tables they need","Sample detection tested on new data","Coverage gaps fed back to the source register"],r:"Data that never feeds a detection or investigation is cost without benefit.",refs:["mitre","soc"]}
];
