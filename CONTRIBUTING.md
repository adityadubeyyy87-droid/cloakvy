# Contributing to Cloakvy

Thanks for taking the time to improve Cloakvy — a privacy tool where a false
negative is much worse than a false positive. Please read this guide before
opening a pull request.

## Ground rules

1. **No network in the extension.** Detection, masking and restoration must
   stay 100% local. Never add a telemetry, analytics or remote-config call.
2. **Fail closed.** If detection or a site adapter is uncertain, block the
   send with a clear message. Never silently send unprotected text.
3. **Never persist secrets.** Only aggregate counters may be written to
   `chrome.storage.local`; plaintext originals must live in memory only.
4. **Source of truth is `src/`.** Edit the ES modules in `src/`, then run
   `npm run build` to regenerate `content/`, `popup/`, `options/` and
   `background/`. Do not hand-edit generated bundles.

## Getting started

```bash
git clone https://github.com/adityadubeyyy87-droid/cloakvy.git
cd cloakvy
npm test          # node:test suites, zero dependencies
npm run build     # regenerate the classic-script bundles
```

Requirements: Node.js 18 or newer (Node 20+ recommended). Python 3 is only
needed if you want to regenerate icons or brand artwork.

## Where to make a change

| Change | File |
|---|---|
| New detector rule / confidence tuning | `src/detector.js` |
| Checksum or format validator | `src/validators.js` |
| Placeholder masking / restoration | `src/mapper.js` |
| Per-site selectors and send interception | `src/adapters.js` |
| Settings defaults / category catalog | `src/defaults.js` |
| Message and custom-rule validation | `src/security.js` |
| Popup / options / content / background wiring | `src/entries/` |
| Tests | `tests/` (add a case for every new rule) |
| Docs and store copy | `docs/` |

## Tests

Every detector change needs a positive case **and** a look-alike negative case
in `tests/accuracy.test.js`, plus focused tests in the matching suite. Run:

```bash
npm test
npm run check
npm run build
```

The accuracy suite prints a per-category precision/recall table. Keep recall
at or above 0.90 for every category and false positives at zero on the
look-alike corpus.

## Commit and PR style

- Imperative commit subjects, e.g. `feat: mask Stripe restricted keys`.
- One logical change per PR; include before/after behaviour for detector work.
- Link the relevant test names in the PR description.
- Screenshots are welcome for UI changes (`store/` already contains examples).

## Reporting bugs

Use the issue tracker and include: browser + version, site, extension version,
steps to reproduce, and **synthetic** example data only. Never paste real
credentials, cards or tokens into an issue.

See [SECURITY.md](SECURITY.md) for vulnerability reports.
