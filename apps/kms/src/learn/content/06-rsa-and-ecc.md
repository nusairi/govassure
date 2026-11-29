# RSA and ECC

In a nutshell, [[RSA]] and [[ECC]] are two-key methods used to prove identity and to help agree a secret.

Analogy: RSA is a public padlock that anyone can close, and a private key that only you hold. ECC is the same idea, but a smaller, more efficient lock.

For United States federal use they are specified in [[FIPS 186-5]], published on 3 February 2023 (Source 8). That standard covers [[Digital signature]]s made with RSA, [[ECDSA]] and [[EdDSA]].

These methods work well against today's computers. The [[NCSC]] says a future [[CRQC]] could break them (Source 15). That is why they are in scope for [[PQC]] migration, even though [[AES]] can stay.

[[NIST]] compares key sizes in [[SP 800-57]] Part 1 Revision 5, Table 2 (Source 5):

- A 2048-bit RSA key is listed at 112-bit classical strength.
- A 3072-bit RSA key, or an ECC key of 256 to 383 bits, is listed alongside AES-128 at 128 bits.

The NCSC's current TLS 1.3 profiles still accept 2048-bit RSA signatures, or ECDSA on the P-256 curve, with [[SHA-256]] (Source 13). [[ECDHE]] on curves such as P-256 is the usual traditional way to agree a key in TLS 1.3.

At work, you will meet them in website and service [[Certificate]]s, and in the first moments of a [[TLS]] [[Handshake]]. Make a list of where they are used, because they will need to change over the next few years.
