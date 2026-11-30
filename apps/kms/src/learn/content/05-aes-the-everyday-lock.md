# AES, the everyday lock

In a nutshell, [[AES]] is the usual method for keeping data secret.

Analogy: a strong lockbox that uses the same [[Key]] to close it and to open it. Anyone who has that key can read what is inside, so the key must be looked after.

AES is a [[Cipher]]. It is defined in [[FIPS 197]], published on 26 November 2001 and updated on 9 May 2023 with no change to the method itself (Source 4).

It can use a key of 128, 192 or 256 [[Bit]]s. In real systems it is usually used in a mode that also spots tampering. The [[NCSC]] recommended [[TLS 1.3]] [[Cipher suite]] is `TLS_AES_128_GCM_SHA256` (Source 13). The NCSC also says that [[Symmetric cryptography]] methods with at least a 128-bit key, such as AES, can continue to be used even when [[Quantum computer]]s arrive (Source 15).

At work, you will meet AES in cloud storage, databases, disk [[Encryption]], and the traffic inside a [[TLS]] connection, including links into analytics tools.
