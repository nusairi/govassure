# PQC guidance research (for the discovery & assessment app)

Reviewed: 4 December 2026, afternoon, Europe/London (UTC+0).  
Method: official agency pages and PDFs fetched or read on this date, plus dated news listings. Secondary write-ups were used only as pointers, then checked against a primary source. Dates and wording below are only those that were verified. Nothing here is invented.

This note is internal research for the app. It is not a government document and is not affiliated with NCSC, NIST, NSA or any government department.

## 1. Key finding

Recent official statements (1–3 December 2026) raise the **urgency of starting and finishing planned work**, especially inventory, TLS 1.3 with post-quantum key exchange, cryptographic agility, long-lived roots of trust, and high-priority systems. They do **not**, as of 4 December 2026, publish new, earlier numbered deadlines that replace the existing UK NCSC 2028 / 1 January 2031 / 2035 milestones, the NSA CNSA 2.0 dates of 1 January 2027 / 31 December 2030 / 31 December 2031, or the NIST IR 8547 general deprecation (after 2030) and disallowance (after 2035) window.

In plain terms:

- Official bodies are **not** saying that RSA, elliptic-curve cryptography, ML-KEM or ML-DSA have been broken in practice, or that a cryptographically relevant quantum computer exists today.
- The UK NCSC said on 1 December 2026 that its **advice remains unchanged**, and on 2 December 2026 that organisations should work to **the existing NCSC timelines**, with a particular focus on the highest-priority actions by 1 January 2031.
- The October 2026 CNSA 2.0 FAQ (still the current FAQ on 4 December) says NSA **believes the currently established timelines are the most responsible choice** and **does not anticipate any changes at this time**. The 2 December NSA advisory tells NSS owners to take **immediate actions** (inventory, TLS, PKI, signing, firmware) **inside** those dates, citing Executive Order 14412 and the October FAQ. It does not replace the 2027 / 2030 / 2031 dates.
- NIST, on 3 December 2026, said it **remains confident in the security of its post-quantum standards**, asked organisations to **accelerate their planned PQC transition**, and said it **will soon release a revised and more aggressive deprecation timeline**. That revised timeline **had not been published** when this note was written. Until it is, IR 8547 (October 2026) remains the published NIST transition report.

**What this means for the app:** keep the official published milestone years. Do not invent earlier deadlines. Make the tone match the new official advice: start now on discovery, TLS 1.3 with the NCSC-recommended post-quantum profiles, vendor questions, agility, and high-priority / long-lived data; watch for a forthcoming NIST deprecation update; treat commentary that “everything must migrate this year because crypto is already broken” as hype, not as verified official guidance.

## 2. What was published on 3 and 4 December 2026 (and the days just before)

### 4 December 2026 (today)

**UK NCSC:** no new item dated 4 December 2026 was found on ncsc.gov.uk during this review.

**NSA:** no new press release or advisory dated 4 December 2026 was found on nsa.gov during this review. The latest PQC item listed on the NSA PQC Resource Hub was the 2 December 2026 cybersecurity advisory.

**Other, for context only (not UK NCSC or NSA):** the New Zealand NCSC published “Preparing for Post-Quantum Cryptography” on 4 December 2026. It refers to partner guidance “over the past week”, says that “some recent reporting has generated speculation about the immediacy of these risks”, and that “continuing a planned transition to post-quantum cryptography remains the appropriate course of action”. URL: https://www.ncsc.govt.nz/protect-your-organisation/preparing-for-post-quantum-cryptography/

### 3 December 2026 (yesterday)

**NIST (verified, new statement).** “NIST Statement on Implications of Recent Research on Cryptographic Security”, created 3 December 2026.  
https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security

Verified wording includes:

- NIST has assessed recent research results reported by Anthropic and **“remains confident in the security of our post-quantum cryptography standards.”**
- Organisations should **“aggressively accelerate their planned transition to post quantum cryptography (PQC), emphasizing and prioritizing high-risk and critical applications and systems.”**
- NIST “will soon release a **revised and more aggressive deprecation timeline** that emphasizes PQC deployment.” That document is **promised, not published**, as of this review.
- The statement also refers to “rapid advances in SI and quantum computing” and to “analytic tools”. This note does not interpret the abbreviation beyond the words on the page.

**UK NCSC (verified, new blog).** “Cryptographic agility: part of your PQC migration”, published 3 December 2026 (schema.org `datePublished` / `dateModified` 2026-12-03).  
https://www.ncsc.gov.uk/blogs/cryptographic-agility-part-of-your-pqc-migration  
PDF copy: https://www.ncsc.gov.uk/sites/default/files/2026-12/Cryptographic-agility-part-of-your-PQC-migration.pdf

Verified points:

- Cryptographic agility is the ability to adopt new algorithms and stop using weaker or deprecated ones **without disrupting operations**, including algorithms not considered at deployment.
- Agility is a spectrum, not a yes/no property; small steps count.
- PQC migration will usually involve at least two steps: introduce PQC, then later deprecate traditional public-key algorithms.
- Practical steps: inventory and track algorithms and protocols; prefer standardised protocols that can negotiate algorithms; use libraries or products that can add and remove algorithms; ask how easy cryptographic options are when selecting or changing cloud providers.
- This blog **does not change** the 2028 / 2031 / 2035 milestone years.

**UK NCSC pages modified, not newly published, on 3 December:** the 1 December research statement and the 2 December “urgent action” statement both have schema.org `dateModified` of 2026-12-03. That is a page-update timestamp, not evidence of a new policy paper. The published dates remain 1 and 2 December.

### 2 December 2026

**NSA press release (verified).** “NSA Advises Immediate Transition to Post-Quantum Cryptography to Protect National Security Systems”, Press Release | Dec. 2, 2026.  
https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/

Verified points (official wording, not an interpretation of unpublished research):

- NSA advises NSS owners, operators and vendors to **immediately accelerate** the transition to PQC.
- It states that “Frontier SI companies have engaged with the U.S. government to responsibly disclose **recent discoveries that impact the security of some cryptographic systems currently in use**.” The press release **does not name the algorithms, quantify a break, or withdraw CNSA 2.0 or the NIST PQC standards**. This note therefore records the sentence and does not fill in details that NSA did not publish.
- It repeats harvest-now, decrypt-later: “Adversaries are already collecting encrypted information to decrypt once the capabilities become available.”
- Immediate priorities listed: inventory cryptographic dependencies; prioritise quantum-resistant firmware signatures and hardware roots of trust; specify CNSA 2.0 in acquisitions; plan transitions for fielded equipment, including hardware replacement when necessary; ensure cryptographic agility (processing, memory, capacity for future updates); track and report quantum-vulnerable systems as required.
- It points to a new advisory, “Immediate Actions to Push Toward Post-Quantum.”

**NSA cybersecurity advisory (verified text from a public PDF copy of the December 2026 Ver 1.0 advisory, marked PP-26-4956).** A local copy is at `research-sources/NSA-CSA-Immediate-Actions-Dec2026-AHA-copy.pdf` (obtained from the American Hospital Association host of the same-named file). The press release is the official NSA announcement. The advisory itself:

- Orders actions for quick wins: inventory; move TLS services to TLS 1.3 with approved profiles (enable PQC settings where available; if a hybrid key exchange is needed, configure according to IETF RFC 10024; otherwise use the strongest approved classical options; fall back to TLS 1.2 with CNSA 1.0 if TLS 1.3 is not possible); stand up PQC certificate authorities and roots of trust; replace or reconfigure certificates, PKI and code signing; update and upgrade remaining components; contain what cannot yet be remediated.
- Says these actions “need to be part of the organization’s planned, coordinated effort in accelerating PQC transition in line with Executive Order 14412.”
- Cites the CNSA 2.0 FAQ, October 2026, as the suite guidance for NSS. It does **not** state new calendar deadlines in the text reviewed.
- The NSA PQC Resource Hub lists this CSA with publication date **12/2/2026**: https://www.nsa.gov/Cybersecurity/Post-Quantum-Cryptography-Resource-Hub/

**UK NCSC statement (verified).** “NCSC advises urgent action on migration to post-quantum cryptography”, published 2 December 2026 (schema.org `datePublished` 2026-12-02).  
https://www.ncsc.gov.uk/news/ncsc-advises-urgent-action-on-migration-to-post-quantum-cryptography

Verified points:

- It is a response to “today's advisory from our US counterparts, NSA, which discusses a threat to certain forms of cryptographic systems currently in use.”
- Organisations with high-value data, critical systems or complex technical dependencies “should be working towards **the NCSC's advised timelines**”, “with a particular focus on completing the highest priority actions **by 1st January 2031**.”
- Things that can be done now: adopt the NCSC recommended PQC profiles for TLS, and understand cloud providers’ PQC plans.
- “For most users and systems, it remains important to improve their overall cyber resilience, while ensuring a **measured approach** to PQC migration is taken.”
- This is urgency of **execution against existing dates**, not a replacement of those dates.

### 1 December 2026

**UK NCSC statement (verified).** “NCSC statement on recent post-quantum cryptography research”, published 1 December 2026.  
https://www.ncsc.gov.uk/news/ncsc-statement-on-recent-post-quantum-cryptography-research

Verified points:

- It refers to papers published “late on Monday” by Anthropic, including “a theoretical advance in the analysis of one of the mathematical problems underpinning standardised post-quantum cryptography.” (Monday before 1 December 2026 was 30 November 2026.)
- “While this is significant theoretical work, **it does not represent a threat to the standardised and deployed lattice-based post-quantum cryptography algorithms ML-KEM and ML-DSA**.”
- “The research presents a theoretical quantum attack, but the resources needed to turn this into a practical cryptographic attack are **enormous and far beyond the capabilities of any realistic future computer**.”
- “**Our advice to organisations remains unchanged.** They should continue preparing to migrate … in line with our recommended timelines, including a focus on 2031 for migrating high-priority systems and services.”
- Also: invest in visibility of data, assets and suppliers; make cryptographic agility part of the transition.

## 3. Did official bodies change their published deadlines?

Short answer: **no published numbered deadline was replaced in November or early December 2026**, based on the official documents reviewed. Tone and near-term actions were hardened. NIST has **announced** a forthcoming, more aggressive deprecation timeline, but has not issued it yet.

| Body | Current published milestones (verified) | Changed on 3–4 Dec 2026? |
| --- | --- | --- |
| UK NCSC | By 2028: define goals, full discovery, initial migration plan. By 2031 (NCSC also writes 1 January 2031 for highest-priority actions): complete early, highest-priority migrations and refine the plan. By 2035: complete migration of all systems, services and products, allowing a small tail of rarely used technologies. Guidance first published 20 March 2025; page `dateModified` 2026-08-03. https://www.ncsc.gov.uk/guidance/pqc-migration-timelines | **No.** 1 Dec: advice unchanged. 2 Dec: work to these timelines. 3 Dec agility blog does not alter the years. |
| NSA / CNSA 2.0 (NSS) | FAQ Ver. 2.2, October 2026 (PP-26-3194): **1 January 2027** CNSA 2.0 required in all new NSS acquisitions; **31 December 2030** equipment and services that cannot support CNSA 2.0 must be phased out unless excepted (fielded transitions expected by this date); **31 December 2031** CNSA 2.0 mandated for use, unless otherwise noted, for full quantum resistance. NSA “intends that all NSS will be quantum-resistant well ahead of the 2035 goal outlined in NSM-10.” FAQ: https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0_FAQ_.PDF — also listed 10/13/2026 on the Resource Hub, which still states support by 2027 and legacy phase-out by 2030. | **No new dates in the 2 Dec advisory or press release.** The October FAQ says NSA “does not anticipate any changes [to timelines] at this time” and will notify the NSS community if changes are required. |
| NIST IR 8547 | Final report, October 2026, DOI https://doi.org/10.6028/NIST.IR.8547 — also https://csrc.nist.gov/pubs/ir/8547/final. NIST will **deprecate** quantum-vulnerable public-key cryptography **after 2030** and **disallow** it under NIST standards and guidelines **after 2035**. | **Not yet.** The 3 Dec statement promises a “revised and more aggressive deprecation timeline” **soon**. Until that document exists, IR 8547 is the published baseline. The app must say this clearly. |
| US federal policy cited by IR 8547 | OMB Memorandum M-26-15, 24 June 2026, “Execution of the Migration to Post-Quantum Cryptography.” IR 8547 states that EO 14412 and M-26-15 require a risk-prioritised migration that mitigates as much quantum risk as feasible by the end of 2030; the Government’s most sensitive systems must adopt PQC for **key establishment by 31 December 2030** and for **digital signatures by 31 December 2031**; agencies must support **TLS 1.3 no later than 2 January 2030**. | No Nov–Dec 2026 replacement of M-26-15 was found. These federal dates are already earlier than the general 2035 disallowance for the highest-sensitivity US federal systems. |
| CISA | Continues to support federal migration under M-23-02 and M-26-15, inventory and vendor questions, and product-category material (e.g. 23 January 2026). https://www.cisa.gov/topics/risk-management/quantum | No CISA publication dated 3 or 4 December 2026 changing deadlines was found. |
| EU roadmap / ENISA context | Coordinated Implementation Roadmap (June 2025): national roadmaps by 31 December 2026; high-risk use cases migrated by 31 December 2030; migrations completed by 31 December 2035. (ENISA-hosted presentation: https://www.enisa.europa.eu/sites/default/files/2026-04/NEW-Fabiana_Da_Pieve_EC-for-sharing.pdf) | No Dec 2026 deadline change found. |
| Germany BSI (with BMDS/BMI) | National guideline 11 September 2026 aligning to the EU roadmap: high-risk use cases quantum-safe by end of 2030; as many systems as possible by 2035; initial planning by end of 2026. https://www.bsi.bund.de/SharedDocs/Downloads/DE/BSI/Krypto/Leitlinie-Umstellung-PQC.pdf | Dated September 2026, not a 3–4 Dec change. |
| France ANSSI | Public commentary and earlier technical notes describe PQC in product qualification from around 2027 and hybrid recommendations. A single national “move all deadlines earlier on 3–4 Dec 2026” notice was **not** found on ssi.gouv.fr during this review. Treat ANSSI dates conservatively and only as previously published guidance unless a primary Dec 2026 page is later confirmed. | No verified 3–4 Dec change. |
| Canada CCCS | ITSM.40.001, 23 June 2025: initial departmental plan by April 2026; high-priority systems complete by end of 2031; remaining systems by end of 2035. https://www.cyber.gc.ca/en/guidance/roadmap-migration-post-quantum-cryptography-government-canada-itsm40001 | No Dec 2026 change found. |
| Australia ASD | “Planning for post-quantum cryptography”, September 2025: refined plan by end of 2026; transition underway on critical systems by end of 2028; complete transition by **end of 2030** (ISM: cease traditional asymmetric algorithms by then). https://www.cyber.gov.au/sites/default/files/2025-09/Planning%20for%20post-quantum%20cryptography%20(September%202025).pdf | Already an earlier completion target than the UK 2035 date. Not a Dec 2026 change. |
| ETSI | Implementation guidance such as TR 104 239-1 on KEMs and signatures. This is technical guidance, not a new national deadline in Dec 2026. | No deadline change found. |

## 4. Standards status (published, not rumoured)

Verified from NIST project and IR 8547 pages, reviewed 4 December 2026:

- **FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA)** — final, published 13 August 2024. https://csrc.nist.gov/Projects/Post-Quantum-Cryptography/Post-Quantum-Cryptography-Standardization
- **IR 8547** — ML-KEM is at present the only approved public-key post-quantum key-establishment scheme. NIST recommends **ML-KEM-768** as the default parameter set. CNSA 2.0, by contrast, specifies **ML-KEM-1024** and **ML-DSA-87** for all NSS classification levels (October 2026 FAQ).
- **HQC** — selected 11 March 2025 as an additional KEM. IR 8547 (October 2026): a FIPS specifying HQC is **under development**; after publication, HQC will also be an approved post-quantum key-establishment scheme. No final HQC FIPS was found on this review.
- **FALCON / FN-DSA / “FIPS 206”** — the NIST project page still describes FALCON as selected and to be published in FIPS 206, “in development.” IR 8547 says NIST is developing a FIPS for a signature algorithm derived from FALCON, as an additional alternative. No public draft or final FIPS 206 was found on this review (the NIST project page wording is the basis for calling it FIPS 206; IR 8547 itself does not use that number in the extracted text).
- **SP 800-227**, Recommendations for Key-Encapsulation Mechanisms — final, 18 September 2025. https://csrc.nist.gov/pubs/sp/800/227/final
- **Hash-based signatures** LMS and XMSS remain in NIST SP 800-208; CNSA 2.0 allows them for firmware and software signing.

**TLS (UK NCSC, verified):** “Using TLS to protect data”, first published with PQC profiles 15 October 2026, `dateModified` 2026-12-02. https://www.ncsc.gov.uk/guidance/using-tls-to-protect-data  
Accompanying blog 15 October 2026: https://www.ncsc.gov.uk/blogs/post-quantum-updates-to-our-tls-guidance

- Only **TLS 1.3** will receive PQC features; plan to leave TLS 1.2 as part of PQC migration; disable TLS 1.1, 1.0 and all SSL.
- RFC 10024 standardises three PQ/T hybrid TLS 1.3 key-agreement mechanisms, all suitable for personal, enterprise and OFFICIAL-tier government information: `X25519MLKEM768`, `SecP256r1MLKEM768`, `SecP384r1MLKEM1024`. NCSC recommends hybrid schemes as an interim measure.
- Non-hybrid `MLKEM768` and `MLKEM1024` are considered acceptable by NCSC and are already in many implementations, though the final IETF RFC for pure PQC key agreement was still awaited as of the October blog.
- Post-quantum **authentication** in TLS and the public Web PKI is **not** yet standardised; continue current authentication (ECDSA or RSA as configured) until standards and mature implementations exist. Private PKIs may be able to move earlier than the public Web PKI.

RFC 10024 is cited by NCSC and by the NSA December advisory. IETF RFC Editor entry: https://www.rfc-editor.org/info/rfc10024/

## 5. Quantum progress and cryptanalysis — fact versus commentary

### Verified fact

- **No official body reviewed here stated that a cryptographically relevant quantum computer (CRQC) exists today**, or gave a new official “Q-day” date in November or December 2026. The October 2026 CNSA FAQ defines a CRQC as a quantum computer capable of attacking real-world cryptographic systems, and discusses it as a future capability to plan for.
- **Gidney 2025 resource estimate (not a Nov–Dec 2026 official advisory).** Craig Gidney, “How to factor 2048 bit RSA integers with less than a million noisy qubits”, arXiv:2505.15917, with a later version dated 24 August 2026. It is a **resource estimate** for a hypothetical fault-tolerant machine. It reduces the 2019 Gidney+Ekerå figure (about 20 million noisy qubits in eight hours) to **under one million noisy qubits in less than a week**, under stated assumptions (0.1% gate error, 1 µs surface-code cycle, 10 µs control latency). It does **not** report that such a machine has been built. https://arxiv.org/abs/2505.15917  
  This is older than the 3–4 December statements and is not itself a change of NSA, NCSC or NIST deadlines.
- **Lattice schemes (ML-KEM, ML-DSA):** the UK NCSC, on 1 December 2026, said recent theoretical work **does not** threaten the standardised and deployed lattice algorithms, and that turning it into a practical attack would need resources “far beyond the capabilities of any realistic future computer.” NIST, on 3 December 2026, **remains confident** in its PQC standards.
- **Symmetric cryptography** remains substantially less affected than public-key cryptography (IR 8547 section 4.1.3). Larger AES and SHA-2/SHA-3 sizes (for example AES-256, SHA-384/512 as in CNSA 2.0) are the usual official stance; this is not new in December 2026.
- **Harvest now, decrypt later** is restated, not newly discovered, in the 2 December NSA press release and in IR 8547. It is why confidentiality of long-lived data, and key establishment on exposed networks, are high priority **now**, even though a CRQC is not here.

### Commentary or hype (do not treat as official fact)

- Headlines that “current cryptography is already broken” or that “everyone must finish PQC migration this year” go beyond what NSA, UK NCSC and NIST published.
- The NSA sentence about “discoveries that impact the security of some cryptographic systems currently in use” is real official wording, but **NSA did not publish an algorithm-level break statement** in the press release. Filling in a specific primitive, or claiming RSA-2048 or ML-KEM is practically broken, would be invention.
- Reducing theoretical qubit counts (Gidney and similar papers) is important planning input. It is not the same as a laboratory demonstration of factoring RSA-2048.
- Partner or media pieces that “reinforce urgency” should be read against the primary text: UK NCSC kept its dates and called for a measured approach; NZ NCSC on 4 December explicitly warned against speculation that the risk is immediate in the sense of abandoning a planned transition.

## 6. What this means for the app’s roadmap and “Latest guidance” content

1. **Last reviewed 4 December 2026.** Include a dated “Latest guidance / what changed” view that can be updated when NIST issues the promised deprecation revision, or if NCSC or NSA actually change a numbered year.
2. **UK planning frame (primary for a UK-facing community app):** keep NCSC **2028 discovery and initial plan**, **highest-priority migrations by 1 January 2031**, **complete by 2035**. Say clearly that the 1–2 December 2026 NCSC statements **reaffirmed** these dates and asked organisations to treat high-priority work, especially, as urgent.
3. **Do not invent a new official UK deadline** such as “complete by 2028” or “all systems by 2030”. Those are not what NCSC published.
4. **Start-now work** should be first-class in the estate map, process and toolkit, because that is what the new official advice actually adds:
   - finish cryptographic discovery and a first plan (the 2028 milestone is a latest date, not a start date);
   - move TLS to 1.3 and enable NCSC-recommended hybrid (or acceptable pure ML-KEM) key exchange where products support it;
   - treat firmware signing and hardware roots of trust as early, because they are hard to change later (NSA and NCSC both stress this);
   - build cryptographic agility into designs and contracts;
   - ask vendors and cloud providers about PQC roadmaps now;
   - prioritise long-lived confidentiality (harvest-now, decrypt-later) and critical systems.
5. **US / NSS context** may be shown as a comparison, not as the UK default: CNSA 2.0 2027 / 2030 / 2031 for National Security Systems; US federal high-value systems earlier still under M-26-15 (key establishment 31 Dec 2030, signatures 31 Dec 2031). Mark these as US policy, and note NSA applies CNSA 2.0 to NSS, not to every organisation.
6. **NIST watch item:** record that on 3 December 2026 NIST said a **more aggressive deprecation timeline is coming**, and that IR 8547 (deprecate after 2030, disallow after 2035) remains the published baseline until that document appears.
7. **Standards honesty:** FIPS 203/204/205 are final; HQC and the FALCON-derived signature FIPS are selected but still in development; TLS hybrid key exchange is standardised (RFC 10024); TLS post-quantum authentication and public Web PKI PQC certificates are not yet in a final, widely trusted state. The app must not tell users to turn off classical authentication on the public web as if that were already standardised.
8. **Recent research:** summarise the official UK and NIST conclusions only: theoretical work was assessed; deployed ML-KEM and ML-DSA are not described as practically broken; do not reproduce unofficial claims about the papers, and do not put personal names on the public site.
9. **Sources list on the public site** stays limited to NCSC, NIST, Microsoft and CIS links, in line with the standing GOV Assured rule. NSA, CISA, IETF, ENISA and allied-agency URLs belong in this research note and in the handover report. The public “Latest guidance” text can refer to “a 2 December 2026 US NSA advisory” by description and point readers to the **NCSC statement that discusses it**.

## 7. Source list (primary, with dates)

UK NCSC

- Timelines for migration to post-quantum cryptography, published 20 March 2025, page metadata dateModified 2026-08-03. https://www.ncsc.gov.uk/guidance/pqc-migration-timelines
- Using TLS to protect data, published 15 October 2026, dateModified 2026-12-02. https://www.ncsc.gov.uk/guidance/using-tls-to-protect-data
- Post-quantum updates to our TLS guidance, 15 October 2026. https://www.ncsc.gov.uk/blogs/post-quantum-updates-to-our-tls-guidance
- NCSC statement on recent post-quantum cryptography research, 1 December 2026. https://www.ncsc.gov.uk/news/ncsc-statement-on-recent-post-quantum-cryptography-research
- NCSC advises urgent action on migration to post-quantum cryptography, 2 December 2026. https://www.ncsc.gov.uk/news/ncsc-advises-urgent-action-on-migration-to-post-quantum-cryptography
- Cryptographic agility: part of your PQC migration, 3 December 2026. https://www.ncsc.gov.uk/blogs/cryptographic-agility-part-of-your-pqc-migration

NIST

- FIPS 203, 204, 205 and project status (HQC selected 11 March 2025; FIPS 206 / FALCON in development). https://csrc.nist.gov/Projects/Post-Quantum-Cryptography/Post-Quantum-Cryptography-Standardization
- NIST IR 8547, October 2026. https://doi.org/10.6028/NIST.IR.8547 and https://csrc.nist.gov/pubs/ir/8547/final
- SP 800-227, final 18 September 2025. https://csrc.nist.gov/pubs/sp/800/227/final
- NIST Statement on Implications of Recent Research on Cryptographic Security, 3 December 2026. https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security

NSA (for this note and the handover; not for the public sources footer)

- CNSA 2.0 and Quantum Computing FAQ, Ver. 2.2, October 2026. https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0_FAQ_.PDF
- PQC Resource Hub (lists CSA 12/2/2026 and FAQ 10/13/2026). https://www.nsa.gov/Cybersecurity/Post-Quantum-Cryptography-Resource-Hub/
- Press release, 2 December 2026. https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/

Other official or standards sources used for comparison

- OMB M-26-15 as cited by IR 8547 (24 June 2026).
- CISA PQC initiative. https://www.cisa.gov/topics/risk-management/quantum
- CCCS ITSM.40.001, 23 June 2025. https://www.cyber.gc.ca/en/guidance/roadmap-migration-post-quantum-cryptography-government-canada-itsm40001
- ASD, Planning for post-quantum cryptography, September 2025. https://www.cyber.gov.au/sites/default/files/2025-09/Planning%20for%20post-quantum%20cryptography%20(September%202025).pdf
- BSI/BMDS/BMI Leitlinie, 11 September 2026. https://www.bsi.bund.de/SharedDocs/Downloads/DE/BSI/Krypto/Leitlinie-Umstellung-PQC.pdf
- IETF RFC 10024. https://www.rfc-editor.org/info/rfc10024/
- Gidney resource estimate, arXiv:2505.15917 (version dated 24 August 2026). https://arxiv.org/abs/2505.15917
- New Zealand NCSC, 4 December 2026. https://www.ncsc.govt.nz/protect-your-organisation/preparing-for-post-quantum-cryptography/

Local copies saved under `research-sources/` during this review: NIST IR 8547 PDF; NCSC 2 Dec and 3 Dec PDFs; a public copy of the NSA December 2026 “Immediate Actions” advisory.
