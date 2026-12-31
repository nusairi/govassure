"""S-codes for the PQC discovery app. Only NCSC, NIST, Microsoft and CIS URLs."""
SOURCES = [
 # NCSC — timelines, TLS, December 2026 statements, agility, earlier paper
 ('timelines', 'NCSC: Timelines for migration to post-quantum cryptography', 'https://www.ncsc.gov.uk/guidance/pqc-migration-timelines'),
 ('tlsdata', 'NCSC: Using TLS to protect data', 'https://www.ncsc.gov.uk/guidance/using-tls-to-protect-data'),
 ('tlsblog', 'NCSC: Post-quantum updates to our TLS guidance', 'https://www.ncsc.gov.uk/blogs/post-quantum-updates-to-our-tls-guidance'),
 ('urgent', 'NCSC: Advises urgent action on migration to post-quantum cryptography (2 December 2026)', 'https://www.ncsc.gov.uk/news/ncsc-advises-urgent-action-on-migration-to-post-quantum-cryptography'),
 ('researchstmt', 'NCSC: Statement on recent post-quantum cryptography research (1 December 2026)', 'https://www.ncsc.gov.uk/news/ncsc-statement-on-recent-post-quantum-cryptography-research'),
 ('agility', 'NCSC: Cryptographic agility — part of your PQC migration (3 December 2026)', 'https://www.ncsc.gov.uk/blogs/cryptographic-agility-part-of-your-pqc-migration'),
 ('nextsteps', 'NCSC: Next steps in preparing for post-quantum cryptography', 'https://www.ncsc.gov.uk/paper/next-steps-in-preparing-for-post-quantum-cryptography'),
 ('caf', 'NCSC: Cyber Assessment Framework', 'https://www.ncsc.gov.uk/collection/cyber-assessment-framework'),
 # NIST — standards, transition, December 2026 statement
 ('fips203', 'NIST: FIPS 203 — ML-KEM (Module-Lattice-Based Key-Encapsulation Mechanism)', 'https://csrc.nist.gov/pubs/fips/203/final'),
 ('fips204', 'NIST: FIPS 204 — ML-DSA (Module-Lattice-Based Digital Signature Algorithm)', 'https://csrc.nist.gov/pubs/fips/204/final'),
 ('fips205', 'NIST: FIPS 205 — SLH-DSA (Stateless Hash-Based Digital Signature Algorithm)', 'https://csrc.nist.gov/pubs/fips/205/final'),
 ('pqcproj', 'NIST: Post-Quantum Cryptography standardization project', 'https://csrc.nist.gov/Projects/Post-Quantum-Cryptography/Post-Quantum-Cryptography-Standardization'),
 ('hqcnews', 'NIST: HQC selected as an additional post-quantum encryption algorithm (11 March 2025)', 'https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption'),
 ('ir8547', 'NIST IR 8547: Transition to Post-Quantum Cryptography Standards (October 2026)', 'https://csrc.nist.gov/pubs/ir/8547/final'),
 ('sp227', 'NIST SP 800-227: Recommendations for Key-Encapsulation Mechanisms', 'https://csrc.nist.gov/pubs/sp/800/227/final'),
 ('sp208', 'NIST SP 800-208: Recommendation for Stateful Hash-Based Signature Schemes', 'https://csrc.nist.gov/pubs/sp/800/208/final'),
 ('niststmt', 'NIST: Statement on implications of recent research on cryptographic security (3 December 2026)', 'https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security'),
 # Microsoft — TLS, PQC key exchange, keys
 ('azapptls', 'Microsoft Learn: TLS in Azure App Service (including post-quantum hybrid key exchange)', 'https://learn.microsoft.com/en-us/azure/app-service/overview-tls'),
 ('azfdke', 'Microsoft Learn: Azure Front Door TLS key exchange policy', 'https://learn.microsoft.com/en-us/azure/frontdoor/tls-key-exchange-policy'),
 ('w11groups', 'Microsoft Learn: TLS supported groups in Windows 11 24H2, Windows Server 2025 and later', 'https://learn.microsoft.com/en-us/windows/win32/secauthn/tls-supported-groups-in-windows-11-24h2-and-later'),
 ('w11ciphers', 'Microsoft Learn: TLS cipher suites in Windows 11', 'https://learn.microsoft.com/en-us/windows/win32/secauthn/tls-cipher-suites-in-windows-11'),
 ('gettls', 'Microsoft Learn: Get-TlsCipherSuite', 'https://learn.microsoft.com/en-us/powershell/module/tls/get-tlsciphersuite'),
 ('certutil', 'Microsoft Learn: certutil', 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/certutil'),
 ('keyvault', 'Microsoft Learn: Azure Key Vault overview', 'https://learn.microsoft.com/en-us/azure/key-vault/general/overview'),
 ('azenc', 'Microsoft Learn: Azure encryption overview', 'https://learn.microsoft.com/en-us/azure/security/fundamentals/encryption-overview'),
 ('azmintls', 'Microsoft Learn: Minimum TLS versions for Azure App Service', 'https://learn.microsoft.com/en-us/azure/app-service/tls-minimum-version'),
 # CIS
 ('cisctrl', 'CIS Controls', 'https://www.cisecurity.org/controls'),
 ('cisdata', 'CIS Controls: Data protection', 'https://www.cisecurity.org/controls/data-protection'),
 ('cisconfig', 'CIS Controls: Secure configuration of enterprise assets and software', 'https://www.cisecurity.org/controls/secure-configuration-of-enterprise-assets-and-software'),
 # 30 December 2026 statements
 ('nist3012', 'NIST: US follow-up joint statement on post-quantum cryptography (30 December 2026)', 'https://www.nist.gov/news-events/news/2026/12/usg-follow-joint-statement-post-quantum-cryptography'),
 ('ncsc3012', 'NCSC: Statement on algorithms requiring post-quantum cryptography migration (30 December 2026)', 'https://www.ncsc.gov.uk/news/statement-on-algorithms-requiring-post-quantum-cryptography-migration'),
]
