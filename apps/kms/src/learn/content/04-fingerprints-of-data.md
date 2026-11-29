# Fingerprints of data

In a nutshell, a [[Hash function]] turns a file or message into a short fingerprint, so you can tell if it has changed.

Analogy: a unique fingerprint of a document. You cannot rebuild the document from the fingerprint, and changing one letter produces a completely different fingerprint.

## SHA-2

In a nutshell, [[SHA-2]] is the fingerprint family you will see most often, especially [[SHA-256]].

Analogy: the everyday ink pad used to take a file's fingerprint.

It is defined in [[FIPS]] 180-4, published in March 2012 (Source 6). The same standard also includes [[SHA-1]], which should not be used for new work.

At work, you will see these fingerprints on packages, model files, [[Certificate]]s, and [[TLS]] connections. The [[NCSC]] says hash methods such as SHA-256 are not significantly weakened by [[Quantum computer]]s (Source 15).

## SHA-3

In a nutshell, [[SHA-3]] is another fingerprint family, built in a different way from SHA-2.

Analogy: a second, independent ink pad, so the world is not relying on only one design.

It is defined in FIPS 202, published in August 2015 (Source 7). It supplements SHA-2 rather than replacing it. The same standard also defines [[SHAKE]], which can produce a fingerprint of a chosen length.

You will see SHA-3 less often in everyday TLS, but [[SHAKE]] appears inside some newer methods, including some [[SLH-DSA]] options (Source 11).
