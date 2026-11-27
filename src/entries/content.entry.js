/**
 * content.entry.js — AI Prompt Firewall content script.
 * Bundled by build.mjs together with src/*.js into content/content.js.
 *
 * Responsibilities:
 *  - Detect the active supported site via its adapter.
 *  - Intercept prompt sends (Enter-to-send + Send button), detect & mask
 *    sensitive data, and only then allow the sanitized send.
 *  - Restore placeholders in AI responses locally (display-only).
 *  - Fail safe: if detection errors while protection is ON, block the send.
 *  - Keep all mappings in memory, isolated per conversation; clear on reset.
 */
import { defaultSettings, STORAGE_SETTINGS_KEY } from '../defaults.js';
import { detectSensitive, MODE_PRESETS } from '../detector.js';
import { isExcluded } from '../security.js';
import { ConversationManager, deriveConversationKey, maskText, restoreText, containsKnownPlaceholder } from '../mapper.js';
import { detectSite, SITE_ADAPTERS, findPromptInput, resolvePromptInput, findSendButton, getPromptText, setPromptText, getResponseRoots, isEditableInput } from '../adapters.js';

(function install() {
  const siteId = detectSite(location.hostname);
  if (!siteId) return;
  const adapter = SITE_ADAPTERS[siteId];

  let settings = defaultSettings();
  const manager = new ConversationManager();
  const conversationKey = deriveConversationKey(location.href);
  const store = manager.getStore(conversationKey);
  let bypassOnce = false;
  let observedInput = null;
  let lastEditable = null;
  let restoring = false;

  // --- settings loading (local only) ---
  function loadSettings(cb) {
    try {
      chrome.storage.local.get([STORAGE_SETTINGS_KEY], (res) => {
        if (res && res[STORAGE_SETTINGS_KEY]) settings = { ...settings, ...mergeSettingsForContent(res[STORAGE_SETTINGS_KEY]) };
        if (cb) cb();
        updateBadge();
      });
    } catch { if (cb) cb(); }
  }
  function mergeSettingsForContent(stored) {
    const base = defaultSettings();
    const out = { ...base, ...stored };
    out.categories = { ...base.categories, ...(stored.categories || {}) };
    out.sites = { ...base.sites, ...(stored.sites || {}) };
    out.customRules = Array.isArray(stored.customRules) ? stored.customRules : [];
    return out;
  }
  function isExcludedHost() {
    return isExcluded(location.hostname, settings.exclusions || []);
  }
  function protectionActive() {
    // Gated by the master + masking toggles. `autoMask` only controls whether
    // the sanitized prompt is auto-sent or left for the user to review/send —
    // masking itself still runs when autoMask is off (never silently unmasked).
    // Explicit user exclusions also pause protection (never silent: badge shows OFF).
    if (isExcludedHost()) return false;
    return Boolean(settings.protectionEnabled && settings.maskingEnabled && settings.sites[siteId] !== false);
  }
  function detectorOptions() {
    const preset = MODE_PRESETS[settings.mode] || MODE_PRESETS.standard;
    return {
      enabledCategories: settings.categories,
      customRules: settings.customRules,
      minConfidence: preset.minConfidence,
      strict: preset.strict,
    };
  }

  // --- chrome.storage change listener ---
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[STORAGE_SETTINGS_KEY]) {
        settings = { ...settings, ...mergeSettingsForContent(changes[STORAGE_SETTINGS_KEY].newValue || {}) };
        updateBadge();
      }
    });
  } catch { /* storage unavailable (e.g. in tests) */ }

  // --- runtime messages (background relay: clear mappings etc.) ---
  try {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (!msg || typeof msg !== 'object') return false;
      if (msg.type === 'PF_CLEAR_MAPPINGS') {
        manager.clearAll();
        toast('Protection data cleared for this conversation.', 'info');
        if (sendResponse) sendResponse({ ok: true });
        return true;
      }
      return false;
    });
  } catch { /* ignore */ }

  function recordStats(delta) {
    try { chrome.runtime.sendMessage({ type: 'PF_RECORD_STATS', payload: delta }); } catch { /* ignore */ }
  }

  // --- UI: badge + toasts ---
  function ensureBadge() {
    if (document.getElementById('pf-badge')) return document.getElementById('pf-badge');
    const b = document.createElement('button');
    b.id = 'pf-badge';
    b.type = 'button';
    b.className = 'pf-badge';
    b.setAttribute('aria-label', 'AI Prompt Firewall status. Activate to toggle protection for this site.');
    b.title = 'AI Prompt Firewall';
    b.addEventListener('click', () => toggleProtection());
    document.documentElement.appendChild(b);
    return b;
  }
  function updateBadge() {
    if (!settings.showBadge) {
      document.getElementById('pf-badge')?.remove();
      return;
    }
    const b = ensureBadge();
    b.textContent = 'C';
    b.dataset.active = protectionActive() ? 'on' : 'off';
    b.title = protectionActive() ? 'AI Prompt Firewall: Protection ON (click to disable for this site)' : 'AI Prompt Firewall: Protection OFF (click to enable)';
  }
  function toggleProtection() {
    settings.protectionEnabled = !settings.protectionEnabled;
    try {
      chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: settings }, () => updateBadge());
    } catch { updateBadge(); }
    toast(settings.protectionEnabled ? 'Protection enabled.' : 'Protection disabled for this site.', settings.protectionEnabled ? 'success' : 'warn');
  }

  function ensureToastHost() {
    let host = document.getElementById('pf-toasts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'pf-toasts';
      host.setAttribute('aria-live', 'polite');
      document.documentElement.appendChild(host);
    }
    return host;
  }
  function toast(message, kind = 'info') {
    if (!settings.showToasts) return;
    try {
      const host = ensureToastHost();
      const el = document.createElement('div');
      el.className = `pf-toast pf-toast-${kind}`;
      el.textContent = String(message).slice(0, 300); // textContent only — XSS safe
      host.appendChild(el);
      // Cap simultaneous toasts.
      while (host.children.length > 3) host.firstChild?.remove();
      setTimeout(() => el.remove(), 4200);
    } catch { /* toast failures never break sending */ }
  }

  // --- send interception ---
  function handleSendAttempt(event, inputEl) {
    if (bypassOnce) return; // our own sanitized resend
    if (!protectionActive()) return; // user disabled — allow, no toast spam
    const text = getPromptText(inputEl);
    if (!text || !text.trim()) { recordStats({ checked: 1 }); return; }

    let findings;
    try {
      findings = detectSensitive(text, detectorOptions());
    } catch (err) {
      // FAIL SAFE: block unprotected send.
      event?.preventDefault?.();
      event?.stopImmediatePropagation?.();
      toast('AI Prompt Firewall: detection failed. Send blocked to keep your data safe.', 'error');
      return;
    }

    recordStats({ checked: 1, detected: findings.length });
    if (findings.length === 0) return; // nothing sensitive — allow send silently

    try {
      const result = maskText(text, findings, store);

      if (!result.sanitized || result.sanitized === text) {
        // Masking made no progress — fail safe.
        event?.preventDefault?.();
        event?.stopImmediatePropagation?.();
        toast('AI Prompt Firewall: masking failed. Send blocked.', 'error');
        return;
      }

      // Replace prompt with sanitized text, then resend once.
      event?.preventDefault?.();
      event?.stopImmediatePropagation?.();

      const ok = setPromptText(inputEl, result.sanitized);
      if (!ok) {
        toast('AI Prompt Firewall: could not update the prompt box. Send blocked.', 'error');
        return;
      }

      recordStats({ protectedMessage: 1 });
      try { chrome.runtime.sendMessage({ type: 'PF_RECORD_ACTIVITY', payload: { site: siteId, action: 'masked', detected: findings.length } }); } catch { /* ignore */ }
      const labels = [...new Set(findings.map((f) => f.label))].slice(0, 3).join(', ');

      if (settings.autoMask !== true) {
        // Review mode: sanitized text is in the box; swallow this send and let
        // the user press Enter / click Send on the already-sanitized prompt.
        // (Placeholders are not re-detected, so the next send passes through.)
        toast(`Masked ${findings.length} item${findings.length === 1 ? '' : 's'} (${labels}). Review and press Enter to send the sanitized prompt.`, 'success');
        return;
      }

      toast(`Masked ${findings.length} item${findings.length === 1 ? '' : 's'} (${labels}).`, 'success');

      bypassOnce = true;
      setTimeout(() => {
        try {
          const freshBtn = findSendButton(document, adapter, inputEl);
          if (freshBtn) {
            freshBtn.click();
          } else {
            // Simulate Enter as final fallback.
            inputEl.focus?.();
            inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
          }
        } catch { /* if resend fails, user still sees sanitized text and can send manually */ }
        setTimeout(() => { bypassOnce = false; }, 1500);
      }, 250);
    } catch (err) {
      event?.preventDefault?.();
      event?.stopImmediatePropagation?.();
      toast('AI Prompt Firewall: masking failed. Send blocked.', 'error');
    }
  }

  function attachToInput(inputEl) {
    if (!inputEl || !isEditableInput(inputEl) || observedInput === inputEl) return;
    observedInput = inputEl;
    inputEl.addEventListener('keydown', (e) => {
      // Bare Enter = send. Ctrl/Cmd+Enter = also a send shortcut on several
      // platforms — masking must cover it or it leaks unprotected.
      const isSend = e.key === 'Enter' && !e.shiftKey && !e.altKey
        && (!e.ctrlKey && !e.metaKey || e.ctrlKey || e.metaKey);
      if (isSend) {
        e.__pfFromInput = true;
        // Plain Enter with Ctrl/Meta is a send intent; Shift+Enter stays editing.
        handleSendAttempt(e, inputEl);
      }
    }, { capture: true, passive: false });
    // click interception handled globally for send buttons + forms (below)
  }

  document.addEventListener('click', (e) => {
    if (bypassOnce) return;
    const btn = e.target?.closest?.(adapter.sendSelectors.join(',')) || null;
    if (!btn) return;
    // Only intercept when the click targets the CURRENT composer send button.
    if (btn.disabled) return;
    const input = resolvePromptInput(document, adapter, e.target, lastEditable);
    if (!input) return;
    handleSendAttempt(e, input);
  }, { capture: true, passive: false });

  // Pointerdown safety net for sites that trigger on pointer rather than click.
  document.addEventListener('pointerdown', (e) => {
    if (bypassOnce) return;
    const btn = e.target?.closest?.(adapter.sendSelectors.join(',')) || null;
    if (!btn || btn.disabled) return;
    const input = resolvePromptInput(document, adapter, e.target, lastEditable);
    if (!input) return;
    handleSendAttempt(e, input);
  }, { capture: true, passive: false });

  // Track the most recently focused editable element. If a site redesign makes
  // every selector miss, this keeps masking active instead of sending raw text.
  document.addEventListener('focusin', (e) => {
    if (isEditableInput(e.target)) lastEditable = e.target;
  }, { capture: true, passive: true });

  // Document-level Enter safety net (focus may sit on a wrapper, not input).
  document.addEventListener('keydown', (e) => {
    if (bypassOnce || e.__pfFromInput) return;
    if (e.key !== 'Enter' || e.shiftKey || e.altKey) return;
    const input = resolvePromptInput(document, adapter, e.target, lastEditable);
    if (!input) return;
    try {
      if (e.target !== input && !input.contains?.(e.target) && document.activeElement !== input) return;
    } catch { /* ignore */ }
    handleSendAttempt(e, input);
  }, { capture: true, passive: false });

  // Form-submit net: Enter in a single-line field or a submit button click inside
  // a composer form reaches <form> without our input keydown firing. Intercept
  // submits whose form contains the prompt input.
  document.addEventListener('submit', (e) => {
    if (bypassOnce) return;
    const form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    const input = resolvePromptInput(document, adapter, e.target, lastEditable);
    if (!input) return;
    try {
      if (!form.contains(input)) return;
    } catch { return; }
    handleSendAttempt(e, input);
  }, { capture: true, passive: false });

  // --- response restoration (streaming-aware, display-only) ---
  function restoreInRoots() {
    if (!settings.restorationEnabled || restoring) return;
    if (!store.placeholders().length) return;
    restoring = true;
    try {
      const roots = getResponseRoots(document, adapter);
      let restoredTotal = 0;
      for (const root of roots) {
        // Skip any root inside the composer (never restore inside the prompt box).
        if (root.closest?.('form')) continue;
        walkTextNodes(root, (node) => {
          const text = node.nodeValue || '';
          if (!text.includes('[') || !text.includes(']')) return;
          if (!containsKnownPlaceholder(text, store)) return;
          const { restored, count } = restoreText(text, store);
          if (count > 0 && restored !== text) {
            node.nodeValue = restored;
            restoredTotal += count;
          }
        });
      }
      if (restoredTotal > 0) recordStats({ restored: restoredTotal });
    } finally {
      restoring = false;
    }
  }

  function walkTextNodes(root, fn) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest?.('#pf-badge, #pf-toasts, script, style')) return NodeFilter.FILTER_REJECT;
        if (parent.isContentEditable) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(fn);
  }

  // Debounced observer for both input discovery and streaming responses.
  let observerTimer = null;
  const observer = typeof MutationObserver !== 'undefined'
    ? new MutationObserver(() => {
        if (observerTimer) return;
        observerTimer = setTimeout(() => {
          observerTimer = null;
          try { attachToInput(findPromptInput(document, adapter)); } catch { /* ignore */ }
          restoreInRoots();
        }, 120);
      })
    : null;

  function startObservers() {
    try { observer?.observe(document.documentElement, { childList: true, subtree: true, characterData: true }); } catch { /* ignore */ }
  }

  // Conversation end / page hide → drop in-memory mappings (no disk persistence).
  window.addEventListener('pagehide', () => {
    manager.clearAll();
    try { observer?.disconnect(); } catch { /* ignore */ }
  });

  // Boot immediately with local defaults, then merge stored settings.
  // (Previously boot waited for async storage — a late init could miss the
  // first composer render on fast SPAs. Now the badge + observer exist from
  // the first frame; stored settings only refine the live values.)
  try { updateBadge(); } catch { /* ignore */ }
  try { attachToInput(findPromptInput(document, adapter)); } catch { /* ignore */ }
  startObservers();
  loadSettings(() => { updateBadge(); });
})();
