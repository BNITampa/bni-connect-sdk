# Modules

Every namespace below is a property of `BniConnectClient`.

| Namespace | What it does |
| --- | --- |
| `auth` | Password and master-token sign-in, session status, refresh, keepalive and sign-out |
| `dashboard` | Stats, graphs, flags, permissions, menus, renewal eligibility and upcoming meetings |
| `members` | Profiles, bios, privacy, addresses, gallery, training and Chapter Member lists |
| `slips` | Referral, TYFCB, one-to-one and CEU slips, and referral tracking |
| `search` | Advanced Member search and cross-Chapter search |
| `visitors` | Registration, attendance, Visitor search, and organization and Chapter lookup |
| `social` | Groups, connections and testimonials |
| `legacy` | Menus, messages, notifications, email, user history and keepalive on the older site |
| `reports` | Chapter and personal reports. See [Reports](reports.md) |
| `public` | Chapter finder, profession and country lookup, invitations and Visitor event data |

`public` needs no account. Everything else needs a signed-in session, and BNI Connect decides what that account may see.

## Lower-level requests

For an endpoint the SDK doesn't cover, use `client.api` (token requests) or `client.legacyTransport` (cookie requests). They share the session, the write protection and the error classes with the modules.

## Schemas

The endpoint schemas are exported as `schemas`. The report row schemas are exported by name:

```ts
import { ChapterRosterRowSchema, schemas } from '@bytebot/bni-connect-sdk';
```

## What `@wire` means

Comments in the source mark how an endpoint was confirmed. `@wire LIVE` means its response was observed on BNI Connect. `@wire STATIC` means it was read from the web app's code and has not been observed. Be more careful with the second kind.
