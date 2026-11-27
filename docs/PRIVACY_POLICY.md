# AI Prompt Firewall — Privacy Policy (draft v1.0.0)

**AI Prompt Firewall is a local-first extension. There is no server.**

## What we collect

**Nothing about you, your prompts, or your browsing leaves your device.**

- Prompts are inspected **locally in your browser tab** (detection, masking).
- Original sensitive values are held **only in memory** for the current
  conversation, and are cleared when you leave the page or reset protection.
- The extension stores **aggregate counters only** (items detected, messages
  protected, messages checked) in `chrome.storage.local` to power the
  dashboard. These counters never contain sensitive values or prompt text.
- The extension makes **no network requests**: no analytics, no telemetry,
  no crash reporting, no remote code, no accounts, no API keys.

## What we don’t do

- No collection, sale or sharing of personal information.
- No tracking across sites, no browsing-history access beyond the five
  supported AI-chat hosts where the content script runs.
- No `innerHTML` rendering of user text (all UI text uses `textContent`).
- No permissions beyond `storage` and host access to ChatGPT, Claude and
  Gemini domains.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Save your settings and aggregate counters locally |
| Host access (5 AI-chat domains) | Run detection/masking in those page inputs only |

## Data retention & deletion

- Mappings (temporary originals ↔ placeholders) exist only in page memory
  and vanish on navigation/page exit.
- Settings + counters can be wiped at any time via Settings →
  **Reset protection data**.

## Contact

For privacy questions, open an issue on the repository. Because there is no
backend, there is nothing to request access to, export, or delete remotely.

*Last updated: 2026-11-06 · Version 1.0.0*
