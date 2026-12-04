# PQC guidance research (for the discovery & assessment app)

Reviewed: 4 December 2026, later the same day, Europe/London (UTC+0). This note updates the earlier 4 December afternoon review after a re-read of the NSA 2 December 2026 press release, the linked cybersecurity advisory, and a search for the Frontier SI disclosure and related official reactions.

Method: official agency pages and PDFs were fetched or read on this date. Secondary news was used as a pointer only, then checked against a primary source where one exists. Dates and wording below are only those that were verified. Nothing here is invented. Verified official wording is separated from unverified media accounts.

This note is internal research for the app. It is not a government document and is not affiliated with NCSC, NIST, NSA, CISA or any government department.

## 1. Key finding (updated)

The 2 December 2026 NSA press release is more serious than a routine reminder to keep to existing milestone years.

**Verified official wording (do not downplay this):**

- NSA “advises National Security Systems (NSS) owners, operators, and vendors to **immediately accelerate** the transition to post-quantum cryptography (PQC).”
- “**Frontier SI companies have engaged with the U.S. government to responsibly disclose recent discoveries that impact the security of some cryptographic systems currently in use.**”
- “**This threat, alongside the existing concerns about quantum computing, presents a significant threat** to cryptographic systems protecting sensitive information.”
- “Adversaries are already collecting encrypted information to decrypt once the capabilities become available.”
- Firmware signatures and hardware roots of trust are called out as urgent because algorithms may be difficult or impossible to update after acquisition.
- Organisations must “**implement mitigations now**”: Step 1 inventory cryptographic dependencies; Step 2 assess risk; Step 3 triage and implement.
- A same-day cybersecurity advisory, “Immediate Actions to Push Toward Post-Quantum” (PP-26-4956, December 2026 Ver 1.0), sets out operational steps (inventory; TLS 1.3 with approved / PQC profiles; PQC CAs and roots of trust; certificates, PKI and code signing; software/firmware updates; triage and isolation of what cannot yet be upgraded).

A same-day joint statement by the US Office of the National Cyber Director, NSA and CISA (2 December 2026) confirms that “American SI companies have disclosed discoveries that **impact the security of some cryptography currently in use**.” It also states their “current assessment, in consultation with these technology companies, is that recent SI advances **do not present an immediate and widespread threat** to that cryptography,” while still calling on industry and government to “**expeditiously upgrade**” digital infrastructure. The Administration, it says, has “**further accelerated**” the post-quantum effort as SI capabilities have advanced.

The UK NCSC, on 2 December 2026, said the US advisory “discusses **a threat to certain forms of cryptographic systems currently in use**,” and advised urgent action. It still pointed organisations with high-value data, critical systems or complex dependencies towards the **then-published** NCSC years, with a particular focus on the highest-priority actions by 1 January 2031, and listed start-now work (recommended TLS profiles; understand your cloud provider’s PQC plans). It did not publish replacement UK years.

NIST, on 3 December 2026, said it had assessed Anthropic’s published lattice research and “remains confident in the security of our post-quantum cryptography standards,” asked organisations to “**aggressively accelerate** their planned transition,” and said it “**will soon release a revised and more aggressive deprecation timeline**.” That revised timeline **had still not been published** when this note was updated later on 4 December 2026.

**What official bodies have not done (also verified by absence, not invention):**

- They have **not named** the algorithms, products or parameter sets affected by the unpublished Frontier SI disclosures, and they have **not published a technical paper** that would let a third party reproduce those findings.
- They have **not** stated that a cryptographically relevant quantum computer exists today.
- They have **not** published new, earlier numbered official deadlines that replace UK NCSC 2028 / 1 January 2031 / 2035, NSA CNSA 2.0 dates of 1 January 2027 / 31 December 2030 / 31 December 2031, or NIST IR 8547’s published “deprecate after 2030 / disallow after 2035” window. The October 2026 CNSA 2.0 FAQ, which said NSA did not anticipate timeline changes “at this time,” **predates** the 2 December advisory. NIST has promised a tighter deprecation schedule and has not yet issued it.

**What this means for the app (changed from the earlier review):**

Do **not** present 2028 / 2031 / 2035, or the CNSA 2.0 / IR 8547 years, as comfortable targets or as “the plan.” Treat them as **published outer limits that predate the 2 December advisory and are under review** (especially given NIST’s promised, still-unpublished tighter deprecation timeline, and the US statement that the PQC effort has been further accelerated). The primary framing is **act now / accelerate**. A shorter **community planning horizon** may be offered only if it is clearly labelled as **GOV Assured suggested planning guidance, not an official deadline**, and no invented official dates are used. Suggested horizon used in the app: a first inventory in **weeks**; TLS 1.3 with recommended hybrid or PQC key exchange, supplier questions, and work on highest-priority / long-lived systems in **months**; firmware signatures and hardware roots of trust **first**, including procurement. Do not tell readers that official statements are “not saying anything is broken”: they do say recent discoveries **impact the security of some cryptographic systems currently in use**. They have not, however, published which systems those are, and the same-day US joint assessment said the advances are not an immediate and widespread threat.

## 2. The Frontier SI disclosure: what is verified, and what is not

### 2.1 What official sources actually say

**NSA press release, 2 December 2026** (labelled “Press Release | Dec. 2, 2026”).  
https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/

The release uses the phrase “Frontier SI companies” (plural). It says they “engaged with the U.S. government to **responsibly disclose** recent discoveries that impact the security of some cryptographic systems currently in use.” It does not name the companies, the algorithms, a CVE, a paper, or a date of discovery. It does not say the discoveries are limited to future quantum attacks, and it does not say they are only about post-quantum standards. It treats the discoveries, together with quantum computing concerns, as a **significant threat**, and it tells NSS owners to accelerate immediately and to implement mitigations now.

**NSA cybersecurity advisory, “Immediate Actions to Push Toward Post-Quantum,” December 2026 Ver 1.0, PP-26-4956.**  
Listed on the NSA PQC Resource Hub with publication date 12/2/2026:  
https://www.nsa.gov/Cybersecurity/Post-Quantum-Cryptography-Resource-Hub/  
Official file URL (content verified by fetch on 4 December 2026; direct anonymous download from this host often returns 403):  
https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF  
Public copy of the same-named December 2026 advisory, used earlier in this review when the official host blocked ordinary curl:  
https://www.aha.org/system/files/media/file/2026/12/national-security-agency-cybersecurity-advisory-immediate-actions-to-push-toward-post-quantum-december-2026.pdf  
Local copy: `research-sources/NSA-CSA-Immediate-Actions-Dec2026-AHA-copy.pdf` and `.txt`.

The advisory itself is an operational playbook. It does **not** describe the Frontier SI findings, name algorithms that were broken, or announce new calendar deadlines. It says the actions “need to be part of the organization’s planned, coordinated effort in **accelerating** PQC transition in line with Executive Order 14412.” It cites the October 2026 CNSA 2.0 FAQ as suite guidance for NSS. The six steps are:

1. Inventory where cryptography is currently used (TLS, IPsec, SSH, PKI, code signing, Wi-Fi, identity credentials; flag long-lived data, mission-critical and internet-facing systems).
2. Move TLS services to TLS 1.3 with approved crypto profiles; enable PQC settings where available; if a hybrid key exchange is needed, follow IETF RFC 10024; otherwise use the strongest approved classical options; fall back to TLS 1.2 with CNSA 1.0 only if TLS 1.3 is not possible.
3. Stand up PQC certificate authorities and roots of trust (or engage the provider).
4. Replace or reconfigure certificates, PKI and code signing, including re-signing software, firmware and update packages.
5. Update and upgrade software and firmware to enable PQC; after upgrade, do not leave non-PQC defaults in place; ask vendors where no update exists.
6. Triage systems that cannot be upgraded, isolate them, and add live detection for residual weak cryptography.

The press release’s “Next Steps” line (“Step 1: Inventory… Step 2: Assess risk. Step 3: Triage and implement”) is a shorter summary of that playbook, not a different policy.

**US joint statement, released 2 December 2026**, Office of the National Cyber Director, NSA and CISA:  
https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities

Verified points: “frontier” SI models have demonstrated the ability to solve some previously unsolved problems in mathematics, with “real implications” for cryptographic systems; “American SI companies have disclosed discoveries that impact the security of some cryptography currently in use”; current assessment is that this is **not an immediate and widespread threat**; industry and government should still **expeditiously upgrade**; EO 14412 (June 2026) accelerated the PQC posture, and “as SI capabilities have advanced, the Administration has **further accelerated** this effort.” The statement does not name companies, algorithms or papers.

**UK NCSC, 2 December 2026:**  
https://www.ncsc.gov.uk/news/ncsc-advises-urgent-action-on-migration-to-post-quantum-cryptography  
(`datePublished` 2026-12-02; `dateModified` 2026-12-03, a page-update timestamp).

Verified: the US advisory “discusses a threat to certain forms of cryptographic systems currently in use”; organisations with high-value data, critical systems or complex technical dependencies “should be working towards the NCSC’s advised timelines… with a particular focus on completing the highest priority actions by 1st January 2031”; “there are activities you can do now,” including recommended PQC TLS profiles and understanding the cloud provider’s PQC plans; “for most users and systems, it remains important to improve their overall cyber resilience, while ensuring a measured approach to PQC migration is taken.” The NCSC did not withdraw or replace 2028 / 2031 / 2035 in this statement. That is not the same as saying those years remain comfortable planning targets after the US call to immediately accelerate.

**NIST, 3 December 2026:**  
https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security

Verified: “Recent reports from Anthropic and the NSA have highlighted the critical need” to use the latest cryptography; NIST assessed “the recent research results reported by Anthropic” and “remains confident in the security of our post-quantum cryptography standards”; organisations should “aggressively accelerate their planned transition,” prioritising high-risk and critical systems; NIST “will soon release a revised and more aggressive deprecation timeline” (unpublished as of this review). NIST’s confidence sentence is about the **published Anthropic lattice research** (see 2.2), not a technical verdict on the unpublished Frontier SI disclosures that NSA announced.

### 2.2 A related, published research track (Anthropic, 30 November 2026) — not the same as the unpublished “currently in use” disclosure

On 30 November 2026 Anthropic published theoretical papers on lattice cryptography, including work that describes galactic (asymptotic, not practical at real parameter sizes) quantum algorithms relevant to structured-lattice problems behind ML-KEM and ML-DSA. Anthropic’s own description (and a same-day assessment by an independent cryptography review group) is that the results **do not have practical, real-world consequences for today’s deployed parameter sets**, while they may lower long-term confidence in structured lattices. NIST’s 3 December statement assessed this published work and remains confident in the NIST PQC standards.

This published track is about **post-quantum standards**, and the authors say it is not a practical break of deployed ML-KEM or ML-DSA. The NSA’s 2 December wording is about discoveries that impact “**cryptographic systems currently in use**.” Those are not obviously the same finding. Official sources have not said they are the same, and have not said they are different. This note therefore keeps them separate.

### 2.3 Industry statement, 2 December 2026 (verified as a statement, not as a technical disclosure)

A joint industry statement dated 2 December 2026 supports the US government guidance to move to NIST PQC standards and to “accelerate the migration as soon as possible.” It does not describe the discoveries or name affected algorithms.

- OpenAI page (lists Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI, and Oracle): https://openai.com/index/joint-statement-post-quantum-cryptography/
- Anthropic page (same date and same core wording; the signatory list on this page also includes Meta): https://www.anthropic.com/news/joint-statement-post-quantum-cryptography/

Because the two official pages do not use an identical signatory list, this note records both URLs rather than inventing a single list.

### 2.4 Unverified media accounts (do not treat as fact)

As of this review, **no official technical disclosure** was found that names the algorithms, key sizes or products affected by the Frontier SI reports referenced in the NSA press release.

Secondary coverage (3 December 2026) reported, often from unnamed sources, that more than one US company was involved and that widely used RSA-2048 was not the algorithm described as broken. Those accounts were not confirmed by an official agency paper, a named vendor advisory, or a primary statement from the companies that describes the technical result. Reuters and similar outlets were not usable as a stable primary source in this review (the Reuters item was blocked). This note therefore **does not adopt** those attributions or algorithm claims.

Commentary that the findings might be a classical (non-quantum) cryptanalytic result, or that Q-day has been brought forward by a given number of years, was also opinion or speculation in secondary write-ups, not something NSA, CISA, NCSC or NIST published as a measured date.

### 2.5 Other official reactions, 1–4 December 2026

Already verified in the first 4 December pass, and still accurate:

- **1 December 2026, UK NCSC** research statement: recent theoretical research (the published lattice work) “does not represent a threat to the standardised and deployed lattice algorithms ML-KEM and ML-DSA”; advice on that point unchanged. https://www.ncsc.gov.uk/news/ncsc-statement-on-recent-post-quantum-cryptography-research
- **3 December 2026, UK NCSC** agility blog: https://www.ncsc.gov.uk/blogs/cryptographic-agility-part-of-your-pqc-migration
- **4 December 2026:** no new UK NCSC or NSA item dated 4 December was found. New Zealand NCSC published “Preparing for Post-Quantum Cryptography” the same day, saying a planned transition remains appropriate against speculation that the risk is already immediate in the sense of abandoning that plan. https://www.ncsc.govt.nz/protect-your-organisation/preparing-for-post-quantum-cryptography/ (context only; not used as a public-site source link.)

Published official milestone years (for the “outer limits” box, not as the app’s primary plan):

- UK NCSC timelines (published 20 March 2025, `dateModified` 2026-08-03 at last check): discovery and initial plan by 2028; highest-priority migrations by 1 January 2031; complete by 2035. https://www.ncsc.gov.uk/guidance/pqc-migration-timelines
- NSA CNSA 2.0 FAQ, October 2026 Ver 2.2 (PP-26-3194): 1 January 2027 new NSS acquisitions; 31 December 2030 phase-out of equipment that cannot support CNSA 2.0; 31 December 2031 CNSA 2.0 in use. The FAQ’s “does not anticipate any changes [to timelines] at this time” is an October 2026 statement and predates the 2 December advisory. https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0__FAQ_v2.2.PDF (and the Resource Hub listing of 10/13/2026).
- NIST IR 8547 (October 2026): deprecate quantum-vulnerable public-key cryptography after 2030, disallow after 2035 — still the published NIST transition report until the promised tighter timeline appears. https://csrc.nist.gov/pubs/ir/8547/final

## 3. Implications for wording in the app

Use on the public site:

- Lead with **act now / accelerate**. Inventory, TLS 1.3 with recommended hybrid or PQC profiles, supplier questions, firmware signatures and hardware roots of trust, and long-lived data come first.
- Quote the official point that recent discoveries **impact the security of some cryptographic systems currently in use**, and that this, with quantum risk, is described as a **significant threat**. Do not fill in algorithm names.
- Also state, without using it as a reason to wait, that the same-day US joint assessment said the advances are not an immediate and widespread threat, and that official bodies have not published a practical break of named deployed algorithms, including the NIST PQC standards (NIST remains confident in those standards after the published lattice research).
- Show 2028 / 1 January 2031 / 2035, and any cited CNSA 2.0 / IR 8547 years, as **published outer limits that predate the 2 December 2026 advisory and are under review**. Do not invent earlier official deadlines.
- Offer a **GOV Assured suggested planning horizon** (weeks / months / firmware first) and label it clearly as community planning guidance, not an official deadline.
- Public Sources footer remains NCSC, NIST, Microsoft and CIS only. NSA, CISA, industry statements and NZ material stay in this research note. The public Latest guidance tab may describe the NSA advisory through the NCSC 2 December statement, and may mention a same-day industry statement without linking it.

A first-pass version of this note from earlier on 4 December 2026 leaned too far toward “official years unchanged, nothing is practically broken.” That tone is superseded by this update. The earlier file is kept as `research-sources/research-2026-12-04-afternoon-first-pass.md`.
