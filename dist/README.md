# Cloakvy — AI Prompt Firewall

[![CI](https://github.com/adityadubeyyy87-droid/cloakvy/actions/workflows/ci.yml/badge.svg)](https://github.com/adityadubeyyy87-droid/cloakvy/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.3.0-teal.svg)](docs/CHANGELOG.md)
[![Chrome MV3](https://img.shields.io/badge/Chrome-MV3-4285F4.svg)](manifest.json)

**Privacy for AI chat — 100% local.** Cloakvy detects sensitive
information in your prompt, replaces it with a secure placeholder before the
message leaves your browser, and restores the original value in the AI’s
reply right on your screen. No account. No server. No analytics. No API key.

> If you paste a password, card number, Aadhaar, API key or email into
> ChatGPT, Claude, Gemini, Copilot or Perplexity — it gets masked into `[EMAIL_1]` / `[CARD_1]`
> before the model ever sees it. The AI replies with placeholders, and the
> extension puts your real values back locally, for your eyes only.

## Features

- **Local-first detection** (no network, ever): emails, phone numbers
  (national + international), credit/debit cards (Luhn), Aadhaar (Verhoeff),
  PAN, IPv4/IPv6, IBAN (mod-97 + country length), crypto wallets (ETH EIP-55,
  BTC Base58 + bech32/bech32m), API keys (OpenAI,
  Anthropic, AWS, GitHub, Google, Slack, Stripe, GitLab, npm, SendGrid…),
  JWTs, Bearer/Basic tokens, `password=` / `secret=` assignments, database
  and URL credential URLs, SSNs and private-key blocks.
- **Safe-sided shape fallbacks**: card and Aadhaar shapes are still masked
  when a checksum was mistyped — leaking is worse than a false positive.
- **Automatic masking** with per-category placeholders; repeated values reuse
  one placeholder per conversation.
- **Automatic restoration** in AI replies, streaming-aware; incomplete or
  unknown placeholders are left exactly as-is.
- **Per-site adapters** for **ChatGPT**, **Claude**, **Gemini**,
  **Microsoft Copilot** and **Perplexity**, each with independent selector
  strategies that fail closed (blocked send with a clear warning) rather than
  leaking unprotected text when a site’s layout shifts.
- **Conversation isolation**: originals live only in memory, keyed by
  conversation, and are cleared on page exit or reset.
- **Dashboard + settings**: protection toggle, activity counts, per-category
  and per-site controls, a **local “Test detection” playground**, custom regex
  rules, light/dark themes.
- **Chrome Manifest V3**, minimal permissions (`storage` + 7 explicit AI
  hosts), strict CSP, no `innerHTML` sinks, no remote code, no telemetry.

## Install (load unpacked)

1. Clone/download this repo.
2. Rebuild bundles: `npm run build`
3. Open `chrome://extensions`, enable **Developer mode**.
4. Click **Load unpacked** and choose the repo root (the folder containing
   `manifest.json`).
5. Open chatgpt.com, claude.ai, gemini.google.com, copilot.microsoft.com or
   perplexity.ai and send a test prompt containing an email — you should see a
   “Masked …” toast and a sanitized prompt in the input box. You can also pin
   the toolbar icon to open the popup dashboard, or use **Settings → Test
   detection** to preview masking without sending anything.

**Production package:** `node build.mjs --prod` emits `dist/` (loadable
unpacked) and `prompt-firewall.zip` (upload to the Chrome Web Store).

## How it works

```
Prompt ──▶ detect (rules + checksums) ──▶ mask ([EMAIL_1], …)
  ──▶ sanitized prompt sent to AI ──▶ AI replies with placeholders
  ──▶ restore locally (display-only) ──▶ you read the real values
```

- Detection is regex + checksum validation + context rules, with overlap
  resolution (higher confidence / longer span wins).
- Fail-safe: if detection or masking throws while protection is ON, the send
  is blocked with an explicit error toast — the extension never silently
  sends unprotected text.
- The background service worker stores only **aggregate counters** (items
  detected, messages protected) in `chrome.storage.local`. Sensitive values
  are never written to disk.

## Development

Requirements: Node ≥ 18 (Python 3 only for icon regeneration).

```bash
npm test          # 146 unit/integration tests (node:test, zero deps)
npm run build     # regenerate content/content.js, popup/popup.js, etc. from src/
node build.mjs --prod   # also produce dist/ + prompt-firewall.zip
python icons/generate_icons.py   # regenerate PNG icons (optional)
```

### Project layout

```
manifest.json               MV3 manifest (minimal permissions, strict CSP)
src/                        ES-module source of truth (tested directly)
  defaults.js               settings defaults + category catalog
  validators.js             Luhn, Verhoeff, IBAN mod-97, format validators
  detector.js               modular detection engine + overlap resolution
  mapper.js                 masking, restoration, per-conversation stores
  adapters.js               ChatGPT / Claude / Gemini / Copilot / Perplexity
  security.js               message & custom-rule validation
  entries/                  content / background / popup / options entries
content/ popup/ options/ background/   built bundles + HTML/CSS (from src/)
icons/                      PNG icons (stdlib generator)
tests/                      node:test suites (146 tests)
build.mjs                   zero-dep bundler + packager
docs/                       privacy, user guide, store listing, changelog
```

`build.mjs` bundles `src/*.js` + `src/entries/*.entry.js` into the classic
scripts the extension loads — that’s why stack traces point at `src/`.

## Documentation

- [Repository map](docs/REPOSITORY_MAP.md) — what every folder and file is for
- [Privacy policy](docs/PRIVACY_POLICY.md)
- [User guide](docs/USER_GUIDE.md)
- [Threat model](docs/THREAT_MODEL.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Chrome Web Store listing](docs/CHROME_STORE.md)
- [Edge certification notes](docs/EDGE_CERTIFICATION_NOTES.md)
- [Changelog](docs/CHANGELOG.md)
- [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

## Browser support

Chrome/Chromium uses the root `manifest.json` (MV3). A Firefox build is also
included in [`firefox/`](firefox/) and packaged as `cloakvy-firefox.zip`;
regenerate both with `npm run verify`.

## Also in this repository

`doomscroll-short/` contains the complete production material for a separate
vertical short film. It is included as documentation and creative source, and
is not loaded by the extension. See the [repository map](docs/REPOSITORY_MAP.md)
for details.

## License

MIT — see [LICENSE](LICENSE).
