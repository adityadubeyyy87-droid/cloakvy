# Troubleshooting

## The shield badge doesn’t appear

- You’re not on ChatGPT / Claude / Gemini. Supported hosts:
  `chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com`,
  `bard.google.com`.
- The extension is disabled. Open `chrome://extensions` and enable it.
- The site’s layout changed and the adapter couldn’t find the composer yet —
  refresh the page (this is a graceful failure; protection fails safe, not
  open).
- Badge is hidden in Settings → toggle **Status badge** on.

## My prompt sent without masking

- Protection may be **paused** (amber badge). Click the badge to resume.
- Only **Enter-to-send / Send-button** sends are intercepted. Pasting or
  editing doesn’t send anything. If you triggered the send another way
  (e.g. a site shortcut), report the precise details: site,
  send method, and whether a toast appeared.
- Check **Settings → Supported websites** — the site may be disabled there.
- Check the **category** for your data type is enabled (Settings →
  Detection categories).

## Placeholders stay visible in the reply

- **Restoration** is off (Settings → *Restore in responses*).
- The placeholder belongs to a **different conversation** (mappings are
  isolated; each chat has its own store). It will show raw in this reply.
- The AI **altered the placeholder** (e.g. added punctuation inside
  `[EMAIL_1 ]`). Only exact placeholders are restored — by design, to avoid
  mangling unrelated brackets.
- The conversation was **cleared** (Clear mappings / page reload) after the
  model replied. Restoration needs a live mapping.

## A safe value got masked (false positive)

- Some overlaps are inherent and deliberately safe-sided: e.g. four numeric
  groups like `1.2.3.4` are indistinguishable from IPv4 and get masked.
  Card-shaped (4-4-4-4) and Aadhaar-shaped (4-4-4) numbers are masked even
  when a checksum was mistyped, because leaking is worse than a false
  positive. PAN requires a strict letter pattern — plain numbers/words don’t
  match.
- Use **Settings → Test detection** to see exactly which rule fired for a
  sample; it never sends or stores anything.
- Turn off that category in Settings, or validate that the text is truly
  sensitive. Feedback is welcome via GitHub issues.

## A sensitive value was NOT detected (possible false negative)

- The format may be unusual (custom IDs, shortened tokens, obfuscated
  strings). Add a **Custom detection rule** for your format.
- Check overlap behaviour: if your value sits inside a larger `password=…`
  span, only the secret part is masked — the `password=` label remains.

## Console errors / extension not loading

1. Run `npm run build` after pulling changes (bundles are generated from
   `src/`).
2. Run `npm test` — all 75 tests must pass.
3. In `chrome://extensions`, remove and re-add the unpacked extension.
4. Click *Inspect views: service worker* and share any errors with reproduction
   steps.
