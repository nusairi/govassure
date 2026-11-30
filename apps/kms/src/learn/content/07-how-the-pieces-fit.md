# How the pieces fit

In a nutshell, each standard answers a different question. They work as layers, not as rivals.

Analogy: a knife, a tin opener and a thermometer are not competing tools. They do different jobs in the same kitchen.

The layers look like this:

- Methods such as [[AES]], [[SHA-2]], [[SHA-3]], [[RSA]], [[ECC]] and [[PQC]] do the mathematical work. These are [[Algorithm]]s.
- Key care, in [[NIST]] [[SP 800-57]], says how those keys are born, stored, used and retired (Source 5).
- A tested [[Module]], rated under [[FIPS 140-3]] and listed by the [[CMVP]], is the actual product that runs the methods (Source 1, Source 2).
- A [[Protocol]] such as [[TLS 1.3]] puts them together on the network (Source 19).
- [[NCSC]] guidance is the UK view of how to configure and migrate all of that (Source 13, Source 14).

| Standard | The question it answers | Published |
| --- | --- | --- |
| FIPS 140-3 | Is this crypto product tested to a set bar? | 22 March 2019 |
| FIPS 197 | What is AES? | 26 November 2001; updated 9 May 2023 |
| SP 800-57 Part 1 Rev. 5 | How should keys be looked after? | May 2020 |
| FIPS 180-4 | What is the SHA-2 family? | March 2012 |
| FIPS 202 | What is SHA-3? | August 2015 |
| FIPS 186-5 | How do RSA and elliptic-curve signatures work? | 3 February 2023 |
| FIPS 203, 204, 205 | What are the first NIST post-quantum methods? | 13 August 2024 |
| RFC 8446 / RFC 9846 | What is TLS 1.3? | August 2018 / July 2026 |
| NCSC TLS and PQC guidance | What does the UK expect, and by when? | See sources 13 to 15 |
