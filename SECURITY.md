# Security policy

## Supported versions

Security fixes go into the newest version on `main`.

## Reporting a vulnerability

Please don't open a public issue. Use [private vulnerability reporting](https://github.com/ByteBotSoftware/bni-connect-sdk/security/advisories/new) on GitHub. If you can't use it, write to [info@bytebot.io](mailto:info@bytebot.io).

Tell us what you found, how to reproduce it, and which version or commit you used. Leave out real passwords, tokens and Member data. We will confirm that we received your report, keep you informed, and credit you in the release notes if you want.

Examples of what we want to hear about:

- Passwords, tokens or Member data ending up in a log, an error message or a file where they don't belong
- A request that changes data although `allowWrites` is off
- Session files or Keychain entries that other users or programs can read
- Crafted responses that make the SDK run code or hang

## Problems in BNI Connect itself

This project is independent of BNI and can't fix BNI Connect. Report problems in BNI Connect to BNI.

## If you posted a secret by accident

Change your BNI Connect password first. Deleting a comment or a commit doesn't make the secret safe again. Then tell us, so we can remove what is left.
