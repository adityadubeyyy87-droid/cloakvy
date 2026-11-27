# AI Prompt Firewall — User Guide

## Getting started

1. Pin the extension to your toolbar.
2. Open **ChatGPT**, **Claude** or **Gemini**. The 🛡 shield badge appears in
   the bottom-right corner — it means protection is active on that tab.
3. Type a prompt that includes something sensitive and press **Enter** (or
   click Send). You’ll see a toast like *“Masked 2 items (Email, Phone)”* and
   the prompt box will briefly show `[EMAIL_1]`, `[PHONE_1]` before sending.
4. When the AI replies, placeholders are restored **on your screen only** —
   the real values never reached the model.

## Example

Type:

> Draft an email to **alice@company.com** and call me on **98765 43210**
> with key **sk-123456789012345678901234567890**.

The AI receives:

> Draft an email to **[EMAIL_1]** and call me on **[PHONE_1]**
> with key **[API_KEY_1]**.

You read the reply with the real values restored.

## Popup dashboard

Click the toolbar icon to see:

- **Protection ON/OFF** toggle and status.
- **Counts** — items detected, messages protected, restored, checked.
- **Supported platforms** (ChatGPT / Claude / Gemini) and whether the
  current tab is one of them.
- **Open settings** and **Clear mappings**.

## Settings

- **Protection / masking / auto-send / restoration / toasts / badge** toggles.
  Turning *Auto-send* off lets you **review the sanitized prompt** and press
  Enter yourself before it sends.
- **Detection categories** — disable any type you don’t want masked.
- **Supported websites** — enable/disable each platform individually.
- **Custom detection rules** — add your own regex (e.g. `EMP-\d{5}` for
  employee IDs). Rules are validated locally; broken patterns are rejected
  with an explanation instead of breaking the extension.
- **Theme** — system, light or dark.
- **Data** — *Restore defaults* or *Reset protection data* (clears settings,
  counters and tells open chats to drop their mappings).

## Tips & behaviour notes

- **Enter vs Shift+Enter:** Enter sends; Shift+Enter stays in the box (normal
  chat behaviour) — no masking needed yet.
- **Repeated values** reuse one placeholder within a conversation, so the AI
  sees consistent references.
- **Blocked sends:** If detection or masking fails, the send is blocked with a
  red toast. This is intentional — it prevents leaking unprotected data.
  Correct the prompt and try again.
- **Protection OFF:** Click the shield badge (or the popup toggle) to pause.
  The badge turns amber. Remember to turn it back on.
- **Restoration is display-only:** Copying a reply may copy restored values —
  treat chat transcripts as sensitive if they contain your restored data.
