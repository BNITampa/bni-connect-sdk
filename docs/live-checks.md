# Live checks

The tests in this repository run without a network connection. To see whether the SDK still matches BNI Connect, run the live check with your own account.

```bash
npm run build
BNI_USERNAME=... BNI_PASSWORD=... npm run verify:live -- --json ./live-check.json
```

It calls the safe read-only endpoints in all 9 modules, all 5 portals, all 24 Chapter reports and all 6 personal reports, with `allowWrites: false` and `strictValidation: true`. It exits with `0` when everything passes and `1` when anything fails.

- The output and the JSON file describe the structure of the responses. They contain no Member data.
- To read the username and password from files, set `BNI_USER_FILE` and `BNI_PASS_FILE`.
- `--probe-validation-errors` also sends an empty `{}` to the four endpoints that create slips, to confirm that BNI Connect refuses it. Nothing is created.

## The weekly check

[`live-drift-sweep.yml`](../.github/workflows/live-drift-sweep.yml) runs the same check every Monday and on demand. It needs the repository secrets `BNI_USERNAME` and `BNI_PASSWORD`, and skips itself without them.

When something fails, it opens or updates an issue labeled `drift`. When the check passes again, it closes the issue.
