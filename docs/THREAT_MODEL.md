# Cloakvy — Threat Model (v2.0)

Scope: Manifest V3 extension, content scripts on 5 AI-chat hosts, local-only engine.
Last reviewed: 2026-11-07.

## Assets & trust boundaries

| Asset | Lives in | Crosses boundary? |
|---|---|---|
| Raw prompt text | Page memory, content script only | **Never** transmitted by the extension |
| Original values ↔ placeholders | In-memory `MappingStore` per conversation | Never written to disk; cleared on `pagehide` / reset |
| Settings, counters, activity metadata | `chrome.storage.local` | On-device only; activity = timestamp + site + action + count (no values) |
| Custom regex rules | `chrome.storage.local` | Validated (`validateCustomRule`) before use; capped at 30 rules / 500 chars each |

## Threats & mitigations

1. **Malicious webpage steals sanitized text / mappings.** Content scripts run in an isolated world; the page can only see the sanitized prompt, which contains placeholders. Mappings are not exposed to the page. No `window.postMessage` bridge exists.
2. **Spoofed `runtime.onMessage` from a webpage.** Pages cannot send `chrome.runtime` messages to the extension (no externally-connectable origins in the manifest). All internal messages are validated (`validateMessage` allow-list + payload shape/range checks) in the background worker.
3. **DOM-based XSS via toast/popup/options.** All dynamic text uses `textContent` + `replaceChildren()`; no `innerHTML` sinks (bundle scan enforced in tests). Settings merge drops unknown keys and coerces booleans.
4. **Prompt-injection / hostile AI responses.** Restoration replaces only exact placeholder tokens present in the current conversation's store; incomplete streaming tokens (`[EMAIL_1`) and unknown tokens (`[EMAIL_99]`) are left untouched. Placeholders themselves are never re-detected (no loops).
5. **Custom-rule ReDoS / performance abuse.** Patterns capped at 500 chars, large quantifiers rejected (`\{\d{3,}\}`), flags restricted to `g/i/m/s`. Detector input capped at 1M chars; all regexes are linear-time (no nested quantifiers over char classes).
6. **Silent protection bypass.** Fail-closed: detection/masking errors block the send with a blocking toast when protection is on. Site exclusions pause protection only via explicit user config and the badge shows OFF there. `autoMask: false` = review mode — sanitized text is left for the user to send (not silently unmasked).
7. **Data leakage via logs/storage/stats.** No `console.*`, no network calls, no analytics (bundle + source scanned in tests). Stats are aggregate counters only.
8. **Host-permission overreach.** `permissions: ["storage"]` only. Hosts limited to the 5 AI-chat families. No `<all_urls>`, no `tabs` permission, no `scripting`.

## Residual risks (documented, accepted)

- Version strings like `1.2.3.4` match IPv4 syntax and are masked (safe-sided false positive).
- If an AI rewrites placeholders, those tokens stay raw (no data leaked; usability tradeoff).
- Site DOM changes can hide the composer → fail-closed send block until adapters are updated.
- The user can always disable protection (toggle/exclusion); that is a deliberate, visible choice.
