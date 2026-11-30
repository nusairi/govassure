# FIPS 140-3 and CMVP

In a nutshell, [[FIPS 140-3]] rates the product that does the locking, not just the lock design on paper.

Analogy: a good lock design is one thing. A tested lock, from a named factory, that stores its keys safely and shows if it has been tampered with, is another.

FIPS 140-3 was published on 22 March 2019 and replaces FIPS 140-2 (Source 1). It has four rising levels, from Level 1 to Level 4. The [[CMVP]] is the testing programme, run jointly by [[NIST]] and the Canadian Centre for Cyber Security (Source 2). You can search the validated list of modules (Source 3).

This is a United States and Canadian testing scheme, not a UK law. You will still meet it often in [[AWS]] and [[Azure]] [[KMS]] services and [[HSM]]s. Ask for the certificate number and check it on the official list. A marketing sentence is not enough. After 21 September 2026, FIPS 140-2 certificates were due to move to the Historical list and be used only on existing systems (Source 2). New work should look for an active FIPS 140-3 validation of the exact [[Module]] and configuration in use.
