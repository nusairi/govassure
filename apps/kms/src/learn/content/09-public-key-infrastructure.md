# Public key infrastructure

In a nutshell, [[PKI]] is the system that issues, checks and retires [[Digital signature]] [[Certificate]]s, so that you can trust a [[Public key]] belongs to a particular website, person or device.

Analogy: think of a passport office. A passport is only useful because a trusted office issued it, it has an expiry date, and it can be cancelled if it is lost or stolen. Other offices can issue passports only if they are authorised by a higher authority that everyone already trusts.

This section builds on the two-key methods in the [[RSA]] and [[ECC]] section, and on the [[Certificate]] shown during a [[TLS 1.3]] [[Handshake]]. Looking after the keys themselves is covered in the later section on [[SP 800-57]].

## Key pairs and certificates

A certificate binds a public key to an identity, such as a domain name or a device. Only the holder of the matching [[Private key]] can make a signature that will check correctly against that public key. Other people trust a [[CA]] to have checked that the right party holds that private key before the certificate is issued (Source 22, Source 25).

The usual format for these certificates on the internet is [[X.509]], profiled for internet use in [[RFC]] 5280 (Source 22).

## Certificate authorities and the chain of trust

A [[Certificate authority]] is the trusted office in this system. Most certificates you meet are not signed directly by a [[Root CA]]. Instead, a root CA signs an [[Intermediate CA]], and that intermediate CA signs the [[Leaf certificate]] used by a website or service. That stack is the [[Chain of trust]].

In the public [[Web PKI]], web browsers and operating systems already hold a [[Trust store]] of public root CAs. A certificate can only be trusted if it can be linked, step by step, back to one of those roots, and if it also passes the other checks below, including that it names the service you meant to reach (Source 25, Source 27). For users, devices and services on a private network, organisations often run a private PKI instead (Source 26).

## How a certificate is checked

When your browser or app is shown a certificate, it carries out a set of checks. Path validation is described in RFC 5280 (Source 22). Checking that the certificate names the intended service is described in RFC 9525 (Source 27). In plain terms it asks:

1. Does the signature chain lead back to a root CA that I already trust?
2. Does the name on the certificate match the website or service you meant to reach? A certificate for a different name should not be accepted, even if it is otherwise valid (Source 27).
3. Are the dates still valid? A certificate has a start time and an end time.
4. Has it been cancelled early? This is called [[Revocation]].

Revocation can be checked in two main ways. A [[CRL]] is a list, published by the CA, of certificates that have been cancelled before they expire (Source 22). [[OCSP]] is a protocol that asks a responder whether a particular certificate is still in good standing, without the client having to download the whole list (Source 23).

The [[NCSC]] notes that, in the [[Web PKI]], neither CRLs nor OCSP as they are widely deployed are a perfect answer for every client. Even so, if a private key is compromised, or a certificate is no longer needed, the service owner should still revoke it through the CA (Source 25).

## The certificate lifecycle

A certificate has a life, much like a key in [[SP 800-57]] (Source 5):

1. Request: you create a key pair and send a [[CSR]] to a CA. A common format for that request is described in RFC 2986. It includes your public key and is signed with your private key (Source 24).
2. Issue: the CA checks the request and, if satisfied, issues an X.509 certificate (Source 22, Source 25).
3. Renew: certificates are issued for a fixed period. You must obtain a new one before the old one expires. The NCSC recommends automating this, and it is good practice to generate a new private key when you renew (Source 25).
4. Revoke: cancel the certificate early if the private key may have been copied, or if the service is no longer in use (Source 25).
5. Expire: once the end date has passed, the certificate should no longer be trusted (Source 22).

Validity periods in the public [[Web PKI]] are getting shorter, so reliable renewal matters more, not less (Source 25).

## Protecting private keys

The value of a certificate depends on the secrecy of its private key. If someone else obtains that key, they can impersonate the service (Source 25).

Protect private keys in an [[HSM]] or, for cloud services, in the platform's own [[KMS]], and reduce how many people can use them. The NCSC recommends using a native cloud KMS to create and protect [[Web PKI]] keys, and avoiding export or backup copies of those keys. If a key is lost, it is usually safer to get a new certificate than to restore a spare key (Source 16, Source 17, Source 25).

## Where you meet PKI at work

- [[TLS]] on public websites and APIs, using certificates from the [[Web PKI]] (Source 13, Source 25)
- Private certificates for users, devices and internal services, including smart cards and device certificates (Source 26)
- Signed email and signed software
- Some VPNs
- Cloud certificate and key services, such as [[Azure]] Key Vault (which stores both keys and certificates) and, on [[AWS]], AWS Certificate Manager for certificates and [[AWS]] KMS for keys. (Source 17, Source 25)

## A short note on post-quantum change

The methods that sign certificates today, such as RSA and ECC, could be broken by a future [[CRQC]] (Source 15). The NCSC has said that PKI systems, including CAs and hardware-backed storage, will need to move to quantum-resistant signature methods (Source 26). Moving [[TLS]] authentication to [[PQC]] also depends on the wider certificate system, and the public [[Web PKI]] is one of the harder parts of that change (Source 13, Source 14). The NCSC prefers a single move to a fully post-quantum PKI, rather than adopting an intermediate hybrid PKI, because changing signature methods inside a PKI is complex (Source 15). Long-lived roots of trust should be part of the 2028 discovery and planning work (Source 14).
