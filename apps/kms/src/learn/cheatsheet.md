# Cryptography standards cheat sheet

A one-page desk reference for the main [[NIST]], [[NCSC]] and [[IETF]] cryptography standards, with status, rules of thumb and the UK post-quantum dates. The full guide in this learning set has the plain-language explanations and analogies. Facts and dates were checked against the official sources in [sources.md](sources.md) on 27 November 2026 (Europe/London). Public key infrastructure rows and sources 22 to 27 were added on 1 December 2026 (Europe/London).

Words marked like [[TLS]] have a short meaning in the glossary.

## Standards and algorithms

| Name | What it is | For | Status | Where |
| --- | --- | --- | --- | --- |
| [[FIPS 140-3]] | Security requirements for cryptographic [[Module]]s | Test the product that performs crypto, not just the [[Algorithm]] on paper | Current final standard, 22 March 2019 (Source 1). Look for active [[CMVP]] validations (Source 2). | [[AWS]] [[KMS]], [[Azure]] Key Vault, [[HSM]]s, and vendor claims that a product is FIPS validated |
| FIPS 140-2 modules | Previous module standard, superseded by 140-3 | Older CMVP-validated modules still found in some products | After 21 September 2026, Historical list, existing systems only (Source 2). | Legacy cloud or appliance modules; check the live CMVP lists (Source 3) |
| [[FIPS 197]] [[AES]] | [[Symmetric cryptography]] block [[Cipher]] (128-[[Bit]] blocks; 128, 192 or 256-bit keys) | [[Confidentiality]], usually in a mode that also protects [[Integrity]] | Approved (26 November 2001; updated 9 May 2023, no algorithm change) (Source 4). NCSC: keys of at least 128 bits remain appropriate after [[PQC]] (Source 15). | Data at rest, [[TLS]] records, cloud storage and databases |
| [[SP 800-57]] | NIST recommendation for key management, in three parts | Key types, protection, [[Cryptoperiod]]s and comparable key sizes | Part 1 Rev. 5 (May 2020) is the current final; Rev. 6 is a draft (Source 5). | KMS rotation, customer-managed keys, [[Certificate]] lifetimes |
| FIPS 180-4 [[SHA-2]] | [[Hash function]] family, including [[SHA-256]] and SHA-512 | Integrity, [[Digital signature]]s, TLS key derivation | Approved, March 2012 (Source 6). NCSC recommended TLS profiles use SHA-256 (Source 13); do not choose [[SHA-1]] for new work. | Checksums, certificates, model and package integrity |
| FIPS 202 [[SHA-3]] | Hash family plus [[SHAKE]] extendable-output functions | Integrity, key derivation, and some post-quantum parameter sets | Approved, August 2015 (Source 7). Supplements SHA-2; it does not replace it. | Newer protocols; SHAKE appears in some [[SLH-DSA]] sets (Source 11) |
| [[FIPS 186-5]] | Digital Signature Standard | [[RSA]], [[ECDSA]] and [[EdDSA]] signatures | Current, 3 February 2023 (Source 8). | TLS certificates, code and document signing |
| [[RSA]] | Public-key algorithm | Signatures, and in older designs wrapping keys | Approved today. NCSC: breakable by a future [[CRQC]], so it is in scope for PQC migration (Source 15). SP 800-57 Table 2 lists 2048-bit RSA at 112-bit classical strength, and 3072-bit RSA at 128 bits (Source 5). | TLS certificates, service identity, code signing |
| [[ECC]] | Public-key algorithms on elliptic curves | Signatures (ECDSA, EdDSA) and key agreement ([[ECDHE]]) | Approved today. NCSC: also breakable by a future CRQC (Source 15). SP 800-57 Table 2 places 256-383-bit ECC keys at 128-bit classical strength (Source 5). | TLS key exchange and certificates, workload identity |
| FIPS 203 [[ML-KEM]] | A post-quantum [[KEM]] | Agree a shared secret over a public channel | Approved 13 August 2024 (Source 9). Sets: `ML-KEM-512`, `ML-KEM-768`, `ML-KEM-1024`. NCSC: `ML-KEM-768` for most use cases; all three are acceptable for personal, enterprise and routine government information (Source 15). | [[TLS 1.3]] post-quantum and [[Hybrid scheme]] key agreement |
| FIPS 204 [[ML-DSA]] | Post-quantum digital signatures | General-purpose signatures that should resist a CRQC | Approved 13 August 2024 (Source 10). Sets: `ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87`. NCSC: `ML-DSA-65` for most use cases (Source 15). TLS authentication still depends on wider certificate adoption (Source 13). | Future certificates and software signing |
| FIPS 205 [[SLH-DSA]] | Hash-based post-quantum signatures | Signatures built from hash functions, with large signatures | Approved 13 August 2024 (Source 11). Twelve SHA-2 and SHAKE parameter sets. NCSC: not for general-purpose use; a better fit for firmware and software signing (Source 15). | Secure boot, firmware and some hardware roots of trust |
| RFC 9846 [[TLS 1.3]] | Current TLS 1.3 [[Protocol]] specification | Confidentiality, integrity and authentication in transit | Current, July 2026 (Source 19). Replaces [[RFC]] 8446 (August 2018), which first specified TLS 1.3 (Source 18). | HTTPS, APIs and analytics platform connections |
| [[TLS 1.2]] | Previous TLS version | In-transit protection on systems not yet on 1.3 | NCSC: still strong against classical attacks if configured to the recommended profiles, but it will not gain PQC features. Plan a move to TLS 1.3 (Source 13). | Older clients, some third-party and legacy services |
| TLS 1.0, 1.1 and [[SSL]] | Older transport-security protocols | No longer acceptable for protecting traffic | Must be disabled. TLS 1.0 and 1.1 are deprecated in RFC 8996 (Source 21); NCSC says all SSL must not be used (Source 13). | Legacy endpoints that need a migration plan |
| RFC 10024 | Hybrid key agreement for TLS 1.3 | Combine ML-KEM with ECDHE in TLS 1.3 | Proposed Standard, August 2026 (Source 20). Groups: `X25519MLKEM768`, `SecP256r1MLKEM768`, `SecP384r1MLKEM1024`. | New TLS 1.3 load-balancer, browser and cloud policies |
| NCSC TLS guidance | UK recommended TLS profiles | How to configure TLS and start PQC in UK systems | Current version 1.2, 15 October 2026 (Source 13). | Platform TLS policy and design reviews |
| NCSC PQC timelines | UK migration target dates | Discovery, priority migration and completion | Published 20 March 2025. Dates: 2028, 2031 and 2035 (Source 14). | Programme plans and supplier conversations |
| RFC 5280 [[X.509]] | Internet profile of X.509 certificates and [[CRL]]s | How a [[Certificate]] is formed and how a [[Chain of trust]] is checked | Proposed Standard, May 2008 (Source 22). Covers signature paths, validity dates and [[Revocation]]. | [[TLS]] certificates and other public-key identity |
| RFC 6960 [[OCSP]] | Protocol for asking whether a certificate has been revoked | Check status without downloading a full CRL | Proposed Standard, June 2013 (Source 23). | Browsers and services that check certificate status |
| NCSC Web PKI guidance | How to issue, protect and renew certificates in the public [[Web PKI]] | Private-key protection, renewal and revocation for public websites and APIs | Current version 1.0, 10 December 2025 (Source 25). | Public websites, APIs and cloud certificate services |

## Rules of thumb

These points come from the official sources named in each line, not from invented advice.

- Prefer TLS 1.3 and disable TLS 1.1, TLS 1.0 and all SSL (Source 13, Source 21).
- If you still run TLS 1.2, use a recommended profile and plan the move to TLS 1.3, which is required for PQC in TLS (Source 13).
- The NCSC recommended TLS 1.3 cipher suite is `TLS_AES_128_GCM_SHA256` (Source 13).
- The NCSC recommended TLS 1.3 authentication is `ecdsa_secp256r1_sha256`, or 2048-bit RSA-PSS with SHA-256 (Source 13).
- Enable hybrid key exchange `X25519MLKEM768` or `SecP256r1MLKEM768` as soon as the implementation supports it, and keep traditional algorithms only where compatibility still requires them (Source 13, Source 20).
- Use AES with a key of at least 128 bits. The NCSC says such symmetric algorithms, and hash functions such as SHA-256, can continue to be used in a post-quantum world (Source 15).
- For most post-quantum use cases, the NCSC recommends `ML-KEM-768` and `ML-DSA-65`. Reserve SLH-DSA for firmware and software signing, not general-purpose traffic (Source 15).
- Use only robust implementations of the final FIPS 203, 204 and 205 standards, not earlier drafts (Source 15). Treat hybrid schemes as an interim step towards post-quantum-only.
- NIST SP 800-57 Part 1 Rev. 5, Table 2, comparable classical strengths: AES-128 with RSA-3072 or ECC keys of 256-383 bits sit at 128 bits; RSA-2048 is listed at 112 bits (Source 5). NCSC TLS profiles still accept 2048-bit RSA signatures (Source 13).
- Do not apply new cryptographic protection with strengths below 112 bits, such as RSA-1024 or 2TDEA (Source 5). 3TDEA has been disallowed for applying protection since the end of 2023 (Source 5).
- For new systems, look for active FIPS 140-3 CMVP certificates. FIPS 140-2 modules were only intended for existing systems after 21 September 2026 (Source 2). Check the certificate number on the CMVP list (Source 3).
- Generate [[Private key]]s from a random source suited to the use case, such as an HSM or [[TPM]], and design so algorithms and certificates can be changed with low overhead (Source 16).
- A certificate should be trusted only if its chain leads back to a [[Root CA]] in the [[Trust store]], the name matches the intended service, its dates are still valid, and it has not been revoked (Source 22, Source 25, Source 27).
- Protect certificate private keys in an HSM or a native cloud KMS. The NCSC recommends against backing up [[Web PKI]] private keys, and says it is usually safer to get a new certificate if a key is lost (Source 25).
- Automate certificate issuance and renewal, and generate a new private key when you renew (Source 25).
- If a private key may have been copied, or a certificate is no longer needed, revoke it through the [[CA]] (Source 22, Source 25).

## NCSC post-quantum milestones

From the NCSC guidance Timelines for migration to post-quantum cryptography, published 20 March 2025 (Source 14). The NCSC says a small set of rarely used technologies may be harder to move by 2035, but organisations should still work to these dates.

| By | What to have done |
| --- | --- |
| 2028 | Define migration goals; finish a full discovery of where cryptography is used; build an initial plan, including supplier dependencies, investment and long-lived hardware roots of trust; and tell suppliers what you will need. |
| 2031 | Complete the highest-priority migrations that protect the most critical assets; ready the infrastructure for a PQC future; and refine the roadmap so there is a clear route to finish by 2035. |
| 2035 | Complete migration to PQC of all systems, services and products, and use the work to improve broader cyber resilience. |
