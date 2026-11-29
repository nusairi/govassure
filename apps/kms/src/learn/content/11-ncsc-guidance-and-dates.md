# NCSC guidance and dates

In a nutshell, for UK government work, start with [[NCSC]] advice.

Analogy: [[NIST]] and the [[IETF]] design the tools. The NCSC tells you how the UK expects those tools to be used, and by when.

The consistent themes are:

- use current, strong, standard methods
- create keys from a suitable random source, such as an [[HSM]]
- make it easy to change methods later
- set up [[TLS]] from the recommended profiles
- plan the move to [[PQC]] now (Source 13, Source 15, Source 16)

## The UK post-quantum dates

Those dates come from the NCSC guidance Timelines for migration to post-quantum cryptography, published 20 March 2025 (Source 14):

- By 2028, finish discovery and write a first plan, including supplier needs and long-lived hardware roots of trust.
- By 2031, complete the highest-priority work and have a clear route to 2035.
- By 2035, finish the move for all systems, services and products.

The NCSC says a few rarely used technologies may take longer, but organisations should still work to these dates.

For an analytics and cloud estate, that means starting an inventory now: TLS versions, certificates, encryption of stored data, keys in cloud key services, and signing of models and software. Discovery by 2028 is a formal NCSC milestone, not a distant research topic.
