# Contributing

Thanks for helping. Bug reports, missing endpoints, fixes and better docs are all welcome.

## Before you start

- **Keep private data private.** Never put passwords, tokens, cookies, session files, HAR files or real Member data in an issue, a pull request, a test or a commit. Use made-up names and IDs in examples and fixtures.
- **Use only accounts you are authorized to use**, and follow the [BNI Terms of Service](https://bnitos.com/tos/).
- **Report security problems privately.** See the [security policy](SECURITY.md).
- For a larger change, open an issue first so we can agree on the approach.

## Set up

Using the SDK takes Node.js 20.18.1 or later. Running its tests takes a little more: 20.19 or later on version 20, or 22.12 or later.

```bash
git clone https://github.com/ByteBotSoftware/bni-connect-sdk.git
cd bni-connect-sdk
npm ci
```

Run these before you open a pull request. CI runs the same checks:

```bash
npm run typecheck
npm test
npm run build
```

The tests don't contact BNI Connect. To check a change against the real thing, use the [live check](docs/live-checks.md) with your own account.

## Where things are

| Path | Contents |
| --- | --- |
| `src/core` | Sign-in, token stores, transports, errors and validation |
| `src/modules` | One file per namespace on the client |
| `src/schemas` | Zod schemas for the responses |
| `tests` | Tests, in the same layout as `src` |
| `scripts/verify-live.mjs` | The live check |
| `docs` | The guides linked from the README |

## Adding an endpoint

1. Add the method to the module it belongs to, with typed parameters and a typed result.
2. Add a Zod schema for the response and pass it to the request.
3. Mark the request as a write if it changes anything, so `allowWrites` protects it.
4. Say how you confirmed it: `@wire LIVE` if you saw the response on BNI Connect, `@wire STATIC` if you only read it in the web app's code.
5. Add tests for a good response and for one that has changed shape. Build the fixtures by hand from made-up data. Don't edit a real capture, because it is easy to miss a name or a token.
6. If the endpoint is read-only, add it to the live check.
7. Update the docs and the `Unreleased` section of the [changelog](CHANGELOG.md).

Use the words in the [glossary](GLOSSARY.md). For example, we write "BNI Connect endpoints" and not "the BNI API", because BNI publishes no API.

## Pull requests

Keep each pull request to one topic and explain why the change is needed. By contributing, you agree that your work is released under the [MIT license](LICENSE), and to follow the [code of conduct](CODE_OF_CONDUCT.md).
