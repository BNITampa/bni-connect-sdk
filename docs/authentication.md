# Authentication

- [Signing in](#signing-in)
- [Token stores](#token-stores)
- [How long a session lasts](#how-long-a-session-lasts)
- [Keeping a session alive](#keeping-a-session-alive)
- [The legacy session](#the-legacy-session)
- [Portal credentials](#portal-credentials)
- [Client options](#client-options)

## Signing in

```ts
import { BniConnectClient, MacOSKeychainTokenStore } from '@bytebot/bni-connect-sdk';

const client = new BniConnectClient({ tokenStore: new MacOSKeychainTokenStore() });

if (!(await client.isAuthenticated())) {
  await client.auth.loginWithPassword({ username, password });
}
```

`client.isAuthenticated(portal?)` only checks that a session is stored on this machine. A successful request confirms that BNI Connect still accepts it.

`client.auth.authenticateWithMasterToken(masterToken, portal)` opens a session for another portal with an authorized master token.

`await client.logout()` clears the stored sessions for every portal, signs out of the legacy session if there is one, and empties the cookie jar.

## Token stores

| Store | Where the session lives |
| --- | --- |
| `MemoryTokenStore` | In memory, gone when the process ends. This is the default |
| `FileTokenStore(path)` | A JSON file with `0600` permissions |
| `MacOSKeychainTokenStore(service?)` | The macOS Keychain |

To keep sessions somewhere else, implement the `TokenStore` interface. A stored session gives access to the account, so protect it like a password. This repository ignores files that end in `.local`.

## How long a session lasts

BNI Connect issues an access token that usually lasts two hours and a refresh token that lasts four. The refresh token changes each time it is used, so keep using the same store.

The SDK refreshes on demand, starting 120 seconds before the access token expires. Refreshes that happen at the same time for one portal on one client share a single request.

If the refresh token has expired, sign in with the password again.

## Keeping a session alive

`startKeepalive()` refreshes in the background, inside the four-hour window. It never keeps the Node.js process running by itself.

```ts
const keepalive = client.auth.startKeepalive({
  intervalMs: 2 * 60 * 60 * 1000,
  onError: (error) => console.error('Session refresh failed:', error),
});

// When shutting down:
keepalive.stop();
```

It refreshes the `identity` portal unless you pass another `portal`.

## The legacy session

Reports and some older screens use a cookie instead of a token. Password sign-in sets up that cookie by default. Keep the same client for legacy calls, and call `await client.legacy.keepalive()` while you need the session. Token stores don't save the cookie, so sign in again after a restart.

If you only create slips, you don't need the legacy session. Skip it with `bridgeLegacySession: false`:

```ts
await client.auth.loginWithPassword({ username, password, bridgeLegacySession: false });
```

## Portal credentials

BNI Connect has five portals: `identity`, `visitor`, `groups`, `connections` and `testimonials`. Each one expects a client ID and secret that BNI Connect's own web app sends from the browser. This repository contains none of them. The SDK reads them at runtime from BNI Connect's public pages and keeps them in memory.

You can set them yourself in the `clientCredentials` option, or with `BNI_<PORTAL>_CLIENT_ID` and `BNI_<PORTAL>_CLIENT_SECRET`. To switch the lookup off, pass `autoDiscoverClientCredentials: false`.

## Client options

| Option | Default | Meaning |
| --- | --- | --- |
| `tokenStore` | `MemoryTokenStore` | Where sessions are kept |
| `allowWrites` | `false` | Allow requests that change data. See [Writes and errors](writes-and-errors.md) |
| `strictValidation` | `true` | Raise an error when a response doesn't match its schema |
| `timeoutMs` | `10_000` | Time limit for one request |
| `concept` | `'CONNECT'` | `'CORPORATE'` uses the Corporate Connections site |
| `clientCredentials` | none | Client ID and secret per portal |
| `autoDiscoverClientCredentials` | `true` | Read portal credentials from BNI Connect's public pages |
| `onSessionChange` | none | Called when a session is stored or cleared |
| `cookieJar` | a new one | Cookies shared by sign-in and legacy calls |
| `fetch` | `globalThis.fetch` | Your own `fetch`, for a proxy or for tests |
| `apiBaseUrl`, `webBaseUrl` | BNI Connect | Other servers, for tests |
