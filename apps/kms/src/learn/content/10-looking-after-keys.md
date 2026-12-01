# Looking after keys

In a nutshell, a strong lock is useless if the [[Key]]s are left on the table.

Analogy: the house rules for a key cabinet. Who may cut a key, how long it may be used, where it is stored, and how it is thrown away.

The life of a key usually follows five steps:

1. Create the key safely.
2. Store it in a safe place.
3. Use it to lock or sign data.
4. Replace it when it is due.
5. Destroy it for good.

[[NIST]] [[SP 800-57]] is the main handbook for this. The current general volume is Part 1 Revision 5, published in May 2020 (Source 5). A Revision 6 draft appeared in December 2025, but Revision 5 is still the current final text. One central idea is the [[Cryptoperiod]]: how long a key may be used.

At work, you will meet this in [[AWS]] [[KMS]] and [[Azure]] Key Vault, in decisions about who holds the keys, and in how often keys and [[Certificate]]s are replaced. How those certificates are issued, checked and replaced is explained in the Public key infrastructure section. The [[NCSC]] also has cloud key-service advice (Source 17). Private keys should be generated from a random source suited to the use case, such as an [[HSM]] or a [[TPM]], and it should be easy to change methods later (Source 16).
