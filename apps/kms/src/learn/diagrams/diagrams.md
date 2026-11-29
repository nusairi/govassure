# Diagrams

Standalone SVG files for the learning tab. Each file has no script, no embedded or external fonts, no external references or links, no foreignObject, and no inline event handlers. Labels are plain SVG text in a generic sans-serif font. Place each diagram in the named section file, immediately after the heading shown below.

| File | Alt text | Where it goes |
| --- | --- | --- |
| three-jobs.svg | Three jobs of cryptography: keep secrets, spot changes, and prove who sent something. | content/02-what-cryptography-is-for.md, after the heading What cryptography is for, following the nutshell and analogy paragraphs |
| same-key-and-two-key-padlocks.svg | Same-key locks versus two-key locks. In a same-key lock, one secret key opens and closes the box. In a two-key lock, anyone can close a public padlock, but only the private key can open it. | content/03-two-kinds-of-keys.md, after the heading Two kinds of keys, following the nutshell and analogy paragraphs and before Same-key locks |
| hash-fingerprints.svg | A hash turns a document into a short fingerprint. Changing one letter produces a completely different fingerprint. | content/04-fingerprints-of-data.md, after the heading Fingerprints of data, following the nutshell and analogy paragraphs and before SHA-2 |
| standards-map.svg | A map of which standard does what: methods need looking after, keys run in a tested product, the product is used by TLS, and UK advice says how to set that up. | content/07-how-the-pieces-fit.md, after the heading How the pieces fit, following the nutshell and analogy paragraphs and before the layers list |
| tls-13-handshake.svg | A simple TLS 1.3 handshake: you and a service say hello, the service shows a certificate and a key share, you check it and send a key share, then both sides share a secret and lock the conversation with AES. | content/08-tls-13.md, after the heading The handshake, before the handshake explanation paragraph |
| key-lifecycle.svg | The life of a key: create, store, use, replace, then destroy. | content/09-looking-after-keys.md, after the heading Looking after keys, following the nutshell and analogy paragraphs and before the five-step list |
| ncsc-pqc-timeline.svg | NCSC post-quantum migration timeline: start now, plan by 2028, do priority work by 2031, and finish by 2035. | content/11-ncsc-guidance-and-dates.md, after the heading The UK post-quantum dates, before the date list |
