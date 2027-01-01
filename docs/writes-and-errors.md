# Writes and errors

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../.github/assets/pipeline-dark.svg">
    <img alt="BNI Connect web endpoints validated through Zod schemas into typed TypeScript records" src="../.github/assets/pipeline-light.svg" width="720">
  </picture>
</p>

## Turning on writes

The client is read-only. A request that would change data raises `BniWriteNotAllowedError` before anything is sent. To allow changes, create the client with `allowWrites: true`:

```ts
import { BniConnectClient } from '@bytebot/bni-connect-sdk';

const client = new BniConnectClient({ allowWrites: true, tokenStore });
```

Public invitations send a real email, so they need their own permission on each call:

```ts
await client.public.sendInvitation(invitation, { allowWrites: true });
```

Use separate clients for reading and writing where you can. Slips and messages reach other Members, and the SDK can't undo them.

## Duplicate slips

When BNI Connect thinks a slip was already entered, it answers with HTTP 428 and the SDK raises `BniDuplicateSlipError`. Treat it as "already there", not as a failure to retry.

```ts
import { BniDuplicateSlipError } from '@bytebot/bni-connect-sdk';

try {
  await client.slips.createOneToOne(slip);
} catch (error) {
  if (!(error instanceof BniDuplicateSlipError)) throw error;
  console.log('This one-to-one is already in BNI Connect.');
}
```

## Error classes

Every error extends `BniError`.

| Class | When it is raised | Useful fields |
| --- | --- | --- |
| `BniAuthError` | Sign-in or refresh failed | `code`, `portal` |
| `BniLegacySessionExpiredError` | The legacy cookie has expired | |
| `BniWriteNotAllowedError` | A write was blocked before it was sent | `method` |
| `BniHttpError` | BNI Connect answered with an error status | `status`, `url`, `method`, `body`, `apiErrors` |
| `BniDuplicateSlipError` | HTTP 428, a duplicate slip | the same, and `bypassHint` |
| `BniSchemaValidationError` | A response doesn't match its schema | `endpoint`, `issues`, `receivedType` |
| `BniReportIntegrityError` | A report is incomplete or contradicts itself | `integrityIssues` |

`BniAuthError.code` is one of `invalidcredentials`, `blockedaccount`, `toomanyattempts`, `session_expired`, `missing_client_credentials` or `authentication_failed`.

The messages of `BniHttpError` and `BniSchemaValidationError` leave out query strings and response values. Be careful with the rest: `BniHttpError.body` and `url`, and everything in a `BniReportIntegrityError`, can contain names and IDs. Keep them out of logs.

## When validation fails

A `BniSchemaValidationError` usually means BNI Connect changed something. Please [open an issue](https://github.com/ByteBotSoftware/bni-connect-sdk/issues/new/choose) with the endpoint and the `issues` list.

Until a fix is out, `strictValidation: false` accepts responses that don't match and relaxes the header checks on reports. Check the results before you rely on them.
