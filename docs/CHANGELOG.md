# Changelog

## 1.3.0 — 2026-11-08

### Added
- **Bitcoin Base58Check** detection (`1…` P2PKH, `3…` P2SH) with a pure-JS
  double-SHA-256 checksum, and **bech32/bech32m** checksum validation for
  `bc1…` / `tb1…` addresses (BIP-173 / BIP-350).
- **EIP-55 Ethereum checksum** validation (pure-JS Keccak-256). Mixed-case
  addresses with a bad checksum are rejected; all-lower/all-upper remain valid.
- **IBAN country-length enforcement** (ISO 13616) on top of mod-97.
- **URL-embedded credentials** (`https://user:pass@host`) and domestic
  **bank account numbers** with explicit context.
- IDN email support (`user@例子.中国`, `xn--…` domains).
- IPv6 with an embedded IPv4 tail (`::ffff:192.168.1.1`) and zone/bracket
  handling.
- Provider formats: Discord tokens, Twilio `SK…` API keys.
- New automated suites: per-category precision/recall/F1, independent checksum
  vectors, cross-category stress/idempotency, ReDoS/performance (146 tests).

### Fixed
- `DB_PASSWORD=`, `MY_API_KEY=`, `DATABASE_PASSWORD=` and quoted JSON keys
  (`"client_secret": "…"`) were not detected because of a word-boundary bug.
- A URL with embedded credentials was partially masked as an email, leaving
  `user:` visible.
- IPv6 with an embedded IPv4 tail was **partially masked** (`::ffff:192`),
  leaking the rest of the address.
- Placeholders inside assignments (`DB_PASSWORD=[PASSWORD_1]`) were re-masked on
  a second send, creating `[PASSWORD_2]` and breaking restoration.
- Quadratic regex on long digit runs (50k digits took ~5 s) and quadratic
  overlap resolution (1M chars took ~3.7 s). Both are now linear/log-linear:
  1M chars in ~0.4–0.6 s.
- `version 1.2.3.4` was masked as an IP; `ISBN 9783161484100` as a phone.
- `pass = true` was masked as a password.
- If a site redesign made every selector miss, the send was allowed unmasked
  (fail-open). The content script now falls back to the focused editor and
  cancels the send when no input can be resolved, so protection fails closed.

## 1.2.0 — 2026-11-08

### Added
- IBAN detection (mod-97 validated) and crypto wallet detection (Ethereum
  `0x…` + Bitcoin bech32 `bc1…`) — two new categories in Settings.
- Expanded API-key formats: Anthropic, Stripe live/test, AWS `ASIA`, GitHub
  app/user/server/refresh tokens, Google, Slack, GitLab, npm, SendGrid,
  Twilio, Shopify, DigitalOcean and webhook signing secrets.
- Expanded token/password rules: quoted secrets with spaces, Basic auth,
  AWS secret access keys and more credential-URL schemes (MSSQL, FTP, LDAP…).
- Context-aware detection for bare Aadhaar and SSN values (e.g. “SSN 123456789”).
- **Settings → Test detection** playground: paste text to see every finding and
  the masked preview locally, with no storage or network use.
- Safe-sided shape fallbacks for card and Aadhaar numbers with mistyped
  checksums, plus year-list guards (`2024 2025 2026 2027` is not a card).

### Fixed
- Lowercase PANs were missed.
- SSNs written with spaces (`123 45 6789`) were missed.
- International phone numbers with a country code (e.g. `+1 (415) 555-2671`,
  `+44 …`) were missed.
- Stripe `sk_test_` keys and `aws_secret_access_key` assignments were missed.

## 1.0.0 — 2026-11-06 (initial production release)

### Added
- Local-first detection engine: email, phone (Indian + international),
  credit/debit cards (Luhn), Aadhaar (Verhoeff), PAN, IPv4/IPv6, API-key
  formats, JWT/Bearer tokens, password/secret assignments, database
  credential URLs, SSN and private-key blocks, with modular rules and
  confidence-scored overlap resolution.
- Automatic masking with sequential per-category placeholders
  (`[EMAIL_1]`, `[CARD_1]`, …) and repeated-value deduplication.
- Streaming-aware, display-only restoration in AI replies.
- Per-site adapters for ChatGPT, Claude and Gemini with independent selector
  strategies and fail-closed sends.
- Background service worker with validated message passing and aggregate-only
  stats storage.
- Popup dashboard: protection toggle, status, counts, supported platforms,
  clear-mappings.
- Settings page: category toggles, masking/restoration/review-mode controls,
  per-site toggles, custom regex rules, theme, reset tools.
- On-page shield badge and toast notifications.
- Manifest V3 with minimal permissions, strict CSP, PNG icons (std-lib generated).
- `build.mjs` zero-dependency bundler + production packager (`dist/` + zip).
- 75 `node:test` tests: detection, masking, restoration, overlaps,
  false positives/negatives, conversation isolation, adapters, security,
  packaging and performance smoke tests.

### Security
- No network access, telemetry, remote code, or secrets anywhere.
- No `innerHTML` sinks; all dynamic UI text via `textContent`;
  `replaceChildren()` for clearing.
- Validated runtime messages; settings merge drops unknown keys.
- Conversation keys strip query strings to avoid persisting secrets.

### Known limitations
- Four-group numeric strings (e.g. `1.2.3.4`) are indistinguishable from
  IPv4 and will be masked (safe-sided).
- Restoration requires the exact placeholder text; if the model rewrites it,
  that token stays raw.
- If a supported site changes its DOM radically, the prompt input may not be
  found — the extension then blocks sends with a warning (fail-closed)
  until selectors are updated.
- Firefox / Edge manifests are architected for but shipped targets: Chrome
  (MV3) primarily; Edge compatible as Chromium-MV3.

## Unreleased

- Planned: Firefox manifest + `browser.*` API shim; per-rule confidence
  tuning via UI; export/import settings.
