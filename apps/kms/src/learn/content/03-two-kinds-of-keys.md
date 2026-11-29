# Two kinds of keys

In a nutshell, some locks use one shared secret [[Key]], and some use a public-and-private key pair.

Analogy: a house key that you and a colleague both copy, versus a padlock that anyone can snap shut, but only you can open.

## Same-key locks

[[Symmetric cryptography]] uses the same secret key to lock and unlock. [[AES]] works this way. The hard part is sharing that key safely. Anyone who copies the key can open the box.

## Two-key locks

[[Asymmetric cryptography]], or public-key cryptography, uses two keys. The [[Public key]] can be shared. The [[Private key]] must stay secret. [[RSA]] and [[ECC]] work this way. They are also used to make a [[Digital signature]].
