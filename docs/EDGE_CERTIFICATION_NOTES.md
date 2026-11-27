# Cloakvy — Notes for Certification (Microsoft Edge Add-ons)

Paste the section below into **Notes for certification** in Partner Center. It is under 2000 words.

---

## 1. What the extension does

Cloakvy: AI Prompt Firewall is a local-only privacy tool for AI chat sites. When the user sends a prompt to a supported AI chat, Cloakvy detects sensitive values in the text (emails, phone numbers, payment cards, Aadhaar, PAN, SSN, IP addresses, IBAN, crypto wallets, API keys, auth tokens, passwords) and replaces them with stable placeholders such as `[EMAIL_1]` before the text is submitted. If the AI's reply contains those placeholders, Cloakvy restores the original values on screen so the conversation reads normally.

Key point for review: **all detection, masking and restoration happens inside the browser.** There is no backend, no API key, no account, no analytics, no telemetry and no remote code. Original values are held only in the extension's in-memory mapping for the current conversation: they are never written to disk, never logged, and never transmitted anywhere. Only non-sensitive settings and aggregate counters are saved to `chrome.storage.local`. The extension works fully offline.

Supported sites (the only hosts requested): ChatGPT (`chatgpt.com`, `chat.openai.com`), Claude (`claude.ai`), Gemini (`gemini.google.com`, `bard.google.com`), Microsoft Copilot (`copilot.microsoft.com`), Perplexity (`perplexity.ai`).

## 2. Permissions justification

- `storage` — saves the user's category toggles, detection strictness, aggregate masked-item counters and metadata-only activity entries (category name and timestamp; never the detected value). Local device only.
- Host permissions for the 7 AI-chat URLs above — required to read the prompt box, mask text before submit, and restore placeholders in the reply. No other sites are accessed.

No `tabs`, `scripting`, `webRequest`, `cookies`, `history`, `downloads` or `identity` permissions are requested. No `<all_urls>`. There is no remote code: all scripts ship inside the package, and the extension CSP is `script-src 'self'; object-src 'self';`.

## 3. How to test — no AI account required

The reviewer does **not** need to sign in to any AI service to verify detection.

1. Install the extension.
2. Open the extension's **Settings** page (right-click the toolbar icon → **Options**, or chrome-extension://<id>/options/options.html).
3. Scroll to the **Test detection** panel. A **Reviewer quick start** box is at the top of that panel.
4. Click **Load example**, then click **Scan text**.
5. Expected result: the summary reads **Detected 12 items**, the category chips show all 12 supported types, and the preview below shows the sample text with every value replaced by a placeholder. No network request is made.

The example text is fixed and contains one valid sample per category:

`Email john.doe@example.com, phone +1 (415) 555-2671. Card 4111 1111 1111 1111, Aadhaar 2345 6789 0124, PAN ABCPE1234F. SSN 123-45-6789, IP 192.168.1.10, IBAN GB82WEST12345698765432. API key sk-proj-1234567890abcdefghij, password="my secret pass". Wallet 0x52908400098527886E0F7030069857D2E4169EE7. Token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U.`

## 4. Optional end-to-end test on a live site

Only if you want to verify in-page behavior:

1. In **Test detection**, click **Copy test prompt** (this also fills the textarea).
2. Open any supported AI chat, e.g. `https://chatgpt.com/`.
3. Paste into the message box and press **Enter**.
4. Expected: the submitted message shows placeholders instead of the raw values, the extension badge shows **ON**, and the panel reports **Masked 12 items**. In the reply, any placeholder echoed by the AI is restored to the original value on screen only.

A free AI account may be required by the site itself; this step is optional and is not needed for the detection review.

## 5. Expected non-detections (intentional, not bugs)

Cloakvy validates checksums to keep false positives low. The following are deliberately **not** masked:

- PAN with an invalid structure, e.g. `ABCDE1234F` (4th character must be a valid holder type, 5th must be a surname initial).
- SSN with invalid ranges, e.g. `000-00-0000`, `666-…`, `9xx-…`.
- Out-of-range IP addresses, e.g. `999.999.999.999`.
- Year lists such as `2024 2025 2026 2027` (not treated as a card or Aadhaar).
- Text that is already a placeholder, e.g. `[EMAIL_1]` (prevents double-masking).

Conversely, card and Aadhaar **shapes** are still masked when a checksum appears mistyped, because leaking is worse than a false positive. This is documented in the UI.

## 6. Behavior notes

- **Fail closed.** If detection or masking throws, or the prompt box cannot be rewritten, Cloakvy cancels the send and shows an error instead of submitting raw text. Each site has ordered fallback selectors plus a generic composer fallback (and the most recently focused editor), so a layout change degrades detection coverage rather than silently disabling protection. The extension never runs on unsupported sites, so it cannot alter or block traffic there.
- **Conversation isolation.** Placeholder mappings are scoped per conversation/site and cleared when the user starts a new chat or clears the mapping from the popup.
- **No data collection.** Privacy form answers: single purpose = mask sensitive data before it reaches AI chat; remote code = **No**; collects user data = **None**; handles authentication credentials = **No** (the extension detects password-like strings in prompt text but does not collect, store or transmit credentials, and does not access account logins).
- **Manifest.** MV3, `minimum_chrome_version` 116, `default_locale` en, name/short_name/description localized via `_locales`.

## 7. Files in the package

- `manifest.json` (MV3)
- `background/service-worker.js`
- `content/content.js`, `content/content.css`
- `popup/popup.html`, `popup/popup.js`, `popup/popup.css`
- `options/options.html`, `options/options.js`, `options/options.css`
- `icons/*.png`, `_locales/en/messages.json`

No minified third-party libraries, no eval, no external fetches, no `unsafe-inline`/`unsafe-eval` in the extension CSP.

## 8. Contact

For any certification question or to request a screen recording of the test flow above, contact the developer email listed on the Partner Center account. We can respond within one business day.

---

**Word count:** ~780 words (limit 2000).
