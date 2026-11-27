# Chrome Web Store — Listing Draft

## Name

AI Prompt Firewall — Privacy for AI Chat

## Short description (132 chars)

Mask emails, cards, Aadhaar, PAN, keys & more before ChatGPT/Claude/Gemini
see them. 100% local, no account, no tracking.

## Detailed description

**Stop leaking private data to AI chat — automatically and locally.**

AI Prompt Firewall protects you from accidentally pasting sensitive
information into AI platforms. It detects sensitive data in your prompt,
replaces it with a secure placeholder, sends only the sanitized text to the
model, and restores your original values in the reply — right on your screen.

**What it protects:** email addresses, phone numbers, credit/debit cards
(Luhn-validated), Aadhaar (Verhoeff-validated), PAN, IP addresses, IBAN
(mod-97 validated), crypto wallets, API keys, JWTs, Bearer/Basic tokens,
passwords/secrets, SSNs and database credentials.

**Supported platforms:** ChatGPT, Claude, Gemini, Microsoft Copilot and
Perplexity.

**Why trust it:**

- 100% local-first — detection, masking and restoration run in your browser.
  No servers, no accounts, no analytics, no telemetry.
- Minimal permissions (storage + 7 explicit AI-chat hosts), strict Content
  Security Policy, Manifest V3.
- Built-in **Test detection** playground in Settings — verify masking locally
  without sending a prompt.
- Fail-safe: if masking ever fails, the send is blocked with a warning
  instead of leaking unprotected data.
- Original values live only in memory, per conversation, and are cleared on
  exit or reset.

**In your control:** protection toggle, per-category and per-site controls,
custom detection rules, review-before-send mode, light/dark themes.

**Try it:** open ChatGPT, type a prompt containing an email address, press
Enter — watch it become `[EMAIL_1]` before the model sees it.

*No prompts or personal data are ever collected, stored beyond your device, or
shared. See the in-extension Settings → Privacy notes.*

## Categories & metadata (suggested)

- Category: Productivity / Privacy & Security
- Languages: English
- Version: 1.0.0

## Privacy disclosures (fill these exact answers in the dashboard)

- **Data collected:** None. (Extension processes data locally in the browser;
  only aggregate counters — number of items detected / messages protected —
  are stored in `chrome.storage.local` on the user’s device.)
- **Data use:** Not applicable — no data is transmitted to the developer or
  any third party.
- **Remote code:** No. All code is bundled locally; CSP is
  `script-src 'self'; object-src 'self';`.
- **Host permissions:** chatgpt.com, chat.openai.com, claude.ai,
  gemini.google.com, bard.google.com — required to run detection/masking in
  those page inputs.

## Screenshots (to capture before submission)

1. Popup dashboard with protection ON and sample counts.
2. Settings page (categories + sites + theme).
3. ChatGP prompt showing `[EMAIL_1]` / `[PHONE_1]` placeholders + toast.
4. Restored AI reply (use a non-sensitive demo value for the screenshot).
5. Icons: 128×128 store icon from `icons/icon128.png`.

## Submission checklist

- [ ] `node build.mjs --prod` → `prompt-firewall.zip` (root `dist/` contents
  zipped, NOT the whole repo).
- [ ] Upload zip; complete Privacy disclosures per above.
- [ ] Paste detailed description; upload 1–5 screenshots (≥1280×800
  recommended) + 128×128 icon.
- [ ] Reviewer note: *“This is a local-only extension. It makes zero network
  requests. Test by typing an email address in a ChatGPT prompt and pressing
  Enter — the prompt is sanitized to `[EMAIL_1]` before sending, and restored
  in the reply. No login or API key is required.”*
- [ ] Submit for review.
