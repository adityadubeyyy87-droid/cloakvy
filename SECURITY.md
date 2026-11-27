# Security Policy

## Threat model

Cloakvy protects text you paste into AI chat UIs. It assumes the browser
extension itself is trusted and the website is untrusted. The privacy policy
is in [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md) and the full threat
model in [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

Guarantees we design for:

- **No network calls** from any extension context; no analytics, no remote
  rules, no API keys.
- **No plaintext persistence.** Originals are memory-only, scoped per
  conversation, and cleared on navigation/reset. Only anonymous counters are
  stored.
- **Fail closed.** Detection errors, unknown selectors or layout drift block
  the send instead of leaking raw text.
- **Strict CSP**, minimal permissions (`storage` plus explicit AI hosts), no
  `innerHTML` sinks, no remote code.

## Supported versions

| Version | Status |
|---|---|
| 1.3.x | Supported |
| < 1.3 | Not supported — please upgrade |

## Reporting a vulnerability

Please **do not** open a public issue for a security bug.

1. Use GitHub's private **Report a vulnerability** flow on this repository
   (Security tab → Report a vulnerability), or contact the maintainer via
   the email on their GitHub profile.
2. Include: affected version, browser, reproduction steps, and a synthetic
   payload. Never include real secrets.
3. You should receive an acknowledgement within 7 days. We will coordinate a
   fix and disclosure timeline with you.

## What we consider in scope

- Any path that causes sensitive text to leave the browser unmasked.
- Persistence or logging of plaintext originals.
- Unintended network requests or permission expansion.
- Selector bypasses on the supported AI sites.

Out of scope: browser/vendor vulnerabilities, malicious extensions already
installed by the user, and screenshots the user voluntarily shares.
