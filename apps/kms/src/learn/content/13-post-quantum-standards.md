# Post-quantum standards

In a nutshell, new methods have been published so that a future [[Quantum computer]] should not be able to break the way we agree keys and sign data.

Analogy: some of today's padlocks would be pickable by a new kind of lock-pick that does not exist at scale yet. The new padlocks are designed so that this future tool should not open them. [[AES]] lockboxes and [[SHA-256]] fingerprints can stay.

The [[NCSC]] explains that [[Symmetric cryptography]] with at least a 128-bit key, such as AES, is not significantly weakened by quantum computers, and that hash methods such as SHA-256 can also continue to be used (Source 15).

[[NIST]] published three new [[FIPS]] on 13 August 2024 (Source 9, Source 10, Source 11, Source 12). The NCSC says operational systems should use solid implementations of these final standards, not earlier drafts (Source 15). There is also a risk that someone may copy data today and try to read it later, once a [[CRQC]] exists. That matters most for very high-value information that must stay secret for a long time.

## FIPS 203: ML-KEM

In a nutshell, [[ML-KEM]] is a new way for two parties to agree a shared secret, designed to resist a quantum computer. It is a [[KEM]].

Analogy: two people agree a secret in a public place, in a way that even a future quantum computer should not be able to overhear. They can then use that secret with AES.

The approved options are `ML-KEM-512`, `ML-KEM-768` and `ML-KEM-1024` (Source 9). The NCSC recommends `ML-KEM-768` for most uses, and says all three are acceptable for personal, enterprise and routine government information (Source 15). You will first meet this in [[TLS 1.3]], often as a temporary [[Hybrid scheme]] with today's elliptic-curve method (Source 13, Source 20).

## FIPS 204: ML-DSA

In a nutshell, [[ML-DSA]] is a new [[Digital signature]] method, designed to resist a quantum computer.

Analogy: a new design of wax seal, whose stamp should remain hard to forge even if the attacker has a quantum computer.

The approved options are `ML-DSA-44`, `ML-DSA-65` and `ML-DSA-87` (Source 10). The NCSC recommends `ML-DSA-65` for most uses, and sees ML-DSA as suitable for general-purpose signing (Source 15). Moving TLS identity onto these signatures still depends on wider [[Certificate]] adoption, which is lagging behind key agreement (Source 13).

## FIPS 205: SLH-DSA

In a nutshell, [[SLH-DSA]] is another post-quantum signature method, built from [[Hash function]]s, and meant for special jobs such as signing firmware.

Analogy: a spare design of wax seal. It is slower and the seal is much larger, but it rests on different maths, which is useful as a backup style.

The NCSC says it is not for general-purpose use, because the signatures are large and it is much slower than ML-DSA (Source 11, Source 15). It may be a good fit for firmware and software signing, and for some hardware roots of trust. Some of its options use [[SHA-2]] or [[SHAKE]].
