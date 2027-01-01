<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/sdk-emblem-dark.svg">
    <img alt="BNI Connect SDK" src=".github/assets/sdk-emblem.svg" width="80">
  </picture>
</p>

<h1 align="center">BNI Connect SDK</h1>

<p align="center">
  The unofficial TypeScript SDK for BNI Connect.<br>
  Chapter rosters, PALMS reports, slips, Visitors and Member profiles, typed and checked at runtime.
</p>

<p align="center">
  <a href="https://github.com/ByteBotSoftware/bni-connect-sdk/actions/workflows/ci.yml"><img alt="CI status" src="https://github.com/ByteBotSoftware/bni-connect-sdk/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <img alt="Strict TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white">
  <img alt="Node.js 20.18.1 or later" src="https://img.shields.io/badge/Node.js-20.18.1%2B-5fa04e?logo=nodedotjs&logoColor=white">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> |
  <a href="#documentation">Documentation</a> |
  <a href="CHANGELOG.md">Changelog</a> |
  <a href="CONTRIBUTING.md">Contributing</a> |
  <a href="https://github.com/ByteBotSoftware/bni-connect-sdk/issues">Issues</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-banner-dark.svg">
    <img alt="Member network flowing through a typed SDK into structured Chapter records" src=".github/assets/hero-banner-light.svg" width="820">
  </picture>
</p>

---

BNI publishes no API. This SDK calls the same endpoints that BNI Connect's own web app uses and gives you typed results, so Chapter tools can read Chapter data without anyone copying it by hand.

> [!IMPORTANT]
> This is an independent project. It is not affiliated with, endorsed by or approved by BNI. Use it only with accounts and data you are authorized to use, and follow the [BNI Terms of Service](https://bnitos.com/tos/).

## Features

- **30 reports.** All 24 Chapter reports and 6 personal reports, with typed rows for the most used ones and XLS export where BNI Connect offers it.
- **Sign-in handled for you.** Password sign-in, token refresh and session storage in the macOS Keychain, a private file or memory.
- **Read-only by default.** Nothing in BNI Connect changes unless you pass `allowWrites: true`.
- **Loud when BNI Connect changes.** Responses are validated with [Zod](https://zod.dev), so a changed field raises a clear error instead of giving you wrong numbers.
- **Small.** Two runtime dependencies, ESM, and the `fetch` that ships with Node.js.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/pipeline-dark.svg">
    <img alt="BNI Connect web endpoints validated through Zod schemas into typed TypeScript records" src=".github/assets/pipeline-light.svg" width="760">
  </picture>
  <br>
  <sub>BNI Connect web endpoints &rarr; Zod runtime validation &amp; read-only guardrails &rarr; typed TypeScript records</sub>
</p>

## Installation

The package is not on npm yet. Install it from GitHub:

```bash
npm install github:ByteBotSoftware/bni-connect-sdk
```

You need Node.js 20.18.1 or later and a project that uses ES modules.

## Quick start

Sign in once. The session is saved in the token store, so later runs don't need the password until it expires.

```ts
import { BniConnectClient, FileTokenStore } from '@bytebot/bni-connect-sdk';

const client = new BniConnectClient({
  tokenStore: new FileTokenStore('./bni-session.local'),
});

await client.auth.loginWithPassword({
  username: process.env.BNI_USERNAME!,
  password: process.env.BNI_PASSWORD!,
});

const { content: stats } = await client.dashboard.getStats('SIX_MONTHS');
console.log(stats.referralsGiven, stats.oneToOnes, stats.visitors);
```

Read a Chapter's roster and its PALMS summary:

```ts
const { menuJsonVO: countries } = await client.dashboard.getFilterMenu();
const chapter = countries[0]?.sub?.[0]?.sub?.[0];
if (!chapter) throw new Error('This account has no Chapter.');

const roster = await client.reports.getChapterRoster({ chapterId: chapter.id });
for (const member of roster.members) {
  console.log(member.memberName, member.classification);
}

const palms = await client.reports.getSummaryPalms({
  chapterId: chapter.id,
  startDate: '01/01/2026',
  endDate: '06/30/2026',
});
for (const row of palms.rows) {
  console.log(row.memberName, row.p, row.a, row.rgi, row.rgo);
}
```

Keep the session file out of version control. It gives access to the account.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Authentication](docs/authentication.md) | Sign-in, token stores, keeping a session alive, portal credentials |
| [Modules](docs/modules.md) | What each namespace on the client does |
| [Reports](docs/reports.md) | Typed and raw reports, sorting, XLS export |
| [Writes and errors](docs/writes-and-errors.md) | Turning on writes, duplicate slips, every error class |
| [Live checks](docs/live-checks.md) | Testing the SDK against BNI Connect with your own account |
| [Glossary](GLOSSARY.md) | The words this project uses |

## Versioning

The SDK follows [semantic versioning](https://semver.org). While it is below 1.0, a minor version can contain breaking changes, and the [changelog](CHANGELOG.md) lists them. BNI can change its endpoints at any time, so pin the commit or version you tested.

## Help and contributing

- Found a bug, or did BNI Connect change? [Open an issue](https://github.com/ByteBotSoftware/bni-connect-sdk/issues/new/choose).
- Want to add an endpoint or fix something? Read the [contributing guide](CONTRIBUTING.md).
- Found a security problem? Report it privately, as described in the [security policy](SECURITY.md).

Never post passwords, tokens or Member data in an issue or pull request.

## Built by Byte Bot

<p>
  <a href="https://bytebot.io">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/byte-bot-logo-dark.svg">
      <img alt="Byte Bot" src=".github/assets/byte-bot-logo.svg" width="160">
    </picture>
  </a>
</p>

[Byte Bot](https://bytebot.io) develops and maintains this SDK. We build new applications, connect existing tools and maintain business software. If you need something built on top of this SDK, write to [info@bytebot.io](mailto:info@bytebot.io).

## License

[MIT](LICENSE) © Byte Bot, LLC. The license covers this code only. It grants no rights to BNI Connect, its data, or the BNI name and logo, which belong to their owners.
