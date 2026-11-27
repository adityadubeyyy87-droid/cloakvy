/**
 * adapters.js — per-site adapters for ChatGPT / Claude / Gemini.
 *
 * Each site ships its OWN selector strategies (no single universal selector).
 * Every helper fails closed: returns null / [] instead of throwing, and the
 * content script blocks unprotected sends when protection is enabled but the
 * input cannot be found or sanitized.
 *
 * Site interfaces change often; keep ordered fallback selectors and pin
 * fallbacks to semantic attributes (role, data-testid, placeholder) rather
 * than brittle generated class names.
 */

import { SUPPORTED_SITES } from './defaults.js';

/** Map hostname (with or without leading www.) to a site id, else null. */
export function detectSite(hostname) {
  const h = String(hostname || '').toLowerCase();
  for (const site of SUPPORTED_SITES) {
    for (const host of site.hosts) {
      if (h === host || h.endsWith('.' + host)) return site.id;
    }
  }
  return null;
}

export const SITE_ADAPTERS = {
  chatgpt: {
    id: 'chatgpt',
    name: 'ChatGPT',
    hosts: ['chatgpt.com', 'chat.openai.com'],
    // Ordered: most specific → most generic. Contenteditable ProseMirror editor
    // inside #prompt-textarea wrapper, then textarea fallbacks.
    inputSelectors: [
      '#prompt-textarea',
      'div[contenteditable="true"][data-testid="prompt-textarea"]',
      'div[role="textbox"][contenteditable="true"]',
      'div[role="textbox"]',
      'textarea[id*="prompt"]',
      'textarea[data-testid="prompt-textarea"]',
      'form textarea',
      'form div[contenteditable="true"]',
      'div[contenteditable="true"]',
      'textarea[placeholder*="Message"]',
      'textarea',
    ],
    sendSelectors: [
      'button[data-testid="send-button"]',
      'button[data-testid="send_button"]',
      '#composer-submit-button',
      'button[aria-label="Send message"]',
      'button[aria-label="Send"]',
      'button[aria-label*="Send" i]',
      'button[type="submit"]',
      'form button[type="submit"]',
    ],
    composerSelectors: ['form', '[data-testid="composer"]', 'main'],
    responseSelectors: [
      '[data-message-id]',
      'article',
      '.markdown',
      'div.dangerous-injected-markdown',
    ],
  },
  claude: {
    id: 'claude',
    name: 'Claude',
    hosts: ['claude.ai'],
    inputSelectors: [
      'div[contenteditable="true"][data-testid="chat-input"]',
      'div[role="textbox"][contenteditable="true"]',
      'div[role="textbox"]',
      'div[aria-label="Message Claude"]',
      'textarea[aria-label*="Message" i]',
      'form div[contenteditable="true"]',
      'textarea[placeholder*="Message"]',
      'div[contenteditable="true"]',
      'textarea',
    ],
    sendSelectors: [
      'button[aria-label="Send message"]',
      'button[aria-label="Send"]',
      'button[aria-label*="Send" i]',
      'button[type="submit"]',
      'form button[type="submit"]',
    ],
    composerSelectors: ['form', '[data-testid="chat-input"]', 'div[data-testid="composer"]'],
    responseSelectors: [
      '[data-status="assistant"]',
      'article',
      '.prose',
      '[data-testid="message-content"]',
    ],
  },
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    hosts: ['gemini.google.com', 'bard.google.com'],
    inputSelectors: [
      'rich-textarea div[contenteditable="true"]',
      'div[contenteditable="true"][aria-label="Prompt"]',
      'rich-textarea[contenteditable="true"]',
      'div[role="textbox"][contenteditable="true"]',
      'div[role="textbox"]',
      'textarea[aria-label="Prompt"]',
      'form div[contenteditable="true"]',
      'div[contenteditable="true"]',
      'textarea',
    ],
    sendSelectors: [
      'button[aria-label="Send message"]',
      'button[aria-label="Send"]',
      'button[aria-label*="Send" i]',
      'button[data-test-id="send-button"]',
      'button[type="submit"]',
      'form button[type="submit"]',
    ],
    composerSelectors: ['form', 'rich-textarea'],
    responseSelectors: [
      'message-content',
      '[data-test-id="message-content"]',
      'article',
      '.model-response',
    ],
  },
  copilot: {
    id: 'copilot',
    name: 'Microsoft Copilot',
    hosts: ['copilot.microsoft.com'],
    inputSelectors: [
      'textarea[data-testid="composer-input"]',
      'div[contenteditable="true"][data-testid="composer-input"]',
      'div[role="textbox"][contenteditable="true"]',
      'div[role="textbox"]',
      'textarea[aria-label="Ask Copilot"]',
      'textarea[aria-label*="Ask" i]',
      'form textarea',
      'form div[contenteditable="true"]',
      'div[contenteditable="true"]',
      'textarea',
    ],
    sendSelectors: [
      'button[data-testid="send-button"]',
      'button[aria-label="Send message"]',
      'button[aria-label="Send"]',
      'button[aria-label*="Send" i]',
      'button[type="submit"]',
      'form button[type="submit"]',
    ],
    composerSelectors: ['form', 'main'],
    responseSelectors: ['.conversation-turn', 'article', '.message-content', 'div[data-testid="message-content"]'],
  },
  perplexity: {
    id: 'perplexity',
    name: 'Perplexity',
    hosts: ['perplexity.ai'],
    inputSelectors: [
      'textarea[data-testid="ask-input"]',
      'textarea#ask',
      'textarea[placeholder*="Ask"]',
      'div[role="textbox"][contenteditable="true"]',
      'div[role="textbox"]',
      'form textarea',
      'form div[contenteditable="true"]',
      'div[contenteditable="true"]',
      'textarea',
    ],
    sendSelectors: [
      'button[aria-label="Submit"]',
      'button[aria-label="Send"]',
      'button[aria-label*="Submit" i]',
      'button[aria-label*="Send" i]',
      'button[type="submit"]',
      'form button[type="submit"]',
    ],
    composerSelectors: ['form', 'main'],
    responseSelectors: ['[data-testid="response-content"]', 'article', '.prose'],
  },
};

/** Try each selector in order; return first visible match or null. */
export function queryFirst(doc, selectors) {
  if (!doc || typeof doc.querySelector !== 'function') return null;
  for (const sel of Array.isArray(selectors) ? selectors : [selectors]) {
    try {
      const el = doc.querySelector(sel);
      if (el && isVisible(el)) return el;
    } catch {
      continue; // invalid selector in list — skip, never throw
    }
  }
  return null;
}

export function queryAllSafe(doc, selectors) {
  const out = [];
  if (!doc || typeof doc.querySelectorAll !== 'function') return out;
  for (const sel of Array.isArray(selectors) ? selectors : [selectors]) {
    try {
      const nodes = doc.querySelectorAll(sel);
      for (const el of nodes) {
        if (isVisible(el) || el.getAttribute?.('data-message-id')) out.push(el);
      }
    } catch {
      continue;
    }
  }
  return out;
}

/** Heuristic visibility: non-zero size and not display:none / visibility hidden. */
export function isVisible(el) {
  if (!el || typeof el.getBoundingClientRect !== 'function') return false;
  try {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      // Some editors report zero height when collapsed but are still functional.
      if (el.tagName !== 'DIV' && el.tagName !== 'TEXTAREA') return false;
    }
    const style = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    return true;
  } catch {
    return false;
  }
}

export function findPromptInput(doc, adapter) {
  if (!adapter) return null;
  const primary = queryFirst(doc, adapter.inputSelectors);
  if (primary) return primary;
  // Resilient fallback: largest visible textarea/contenteditable near the
  // bottom of the viewport (composer pattern) inside any form.
  try {
    const candidates = [];
    for (const el of doc.querySelectorAll?.('form textarea, form div[contenteditable="true"], textarea, div[contenteditable="true"]') || []) {
      if (!isEditableInput(el)) continue;
      try {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        const style = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
        if (style && (style.display === 'none' || style.visibility === 'hidden')) continue;
        // Prefer elements in lower half (composer) and larger area.
        candidates.push({ el, score: rect.bottom + rect.width * rect.height / 10000 });
      } catch { continue; }
    }
    candidates.sort((a, b) => b.score - a.score);
    if (candidates[0]) return candidates[0].el;
  } catch { /* fall through */ }
  return doc.querySelector?.('div[contenteditable="true"], textarea[role="textbox"]') || null;
}

/**
 * Last-resort composer resolution when the site's selectors no longer match.
 * Order: adapter/generic selector match → the element the user interacted with
 * (if editable) → the most recently focused editable element. This keeps the
 * firewall active across a site redesign instead of silently sending raw text.
 */
export function resolvePromptInput(doc, adapter, eventTarget = null, lastEditable = null) {
  const found = findPromptInput(doc, adapter);
  if (found) return found;
  if (isEditableInput(eventTarget)) return eventTarget;
  if (isEditableInput(lastEditable)) return lastEditable;
  return null;
}

export function findSendButton(doc, adapter, inputEl = null) {
  if (!adapter) return null;
  const direct = queryFirst(doc, adapter.sendSelectors);
  if (direct) return direct;
  // Fallback: nearest form's submit button to the input.
  try {
    const scope = inputEl?.closest?.('form, div') || doc;
    for (const sel of adapter.sendSelectors) {
      const el = scope.querySelector?.(sel);
      if (el) return el;
    }
    // Last resort: the last <button> inside the nearest form (composer pattern).
    const form = inputEl?.closest?.('form');
    if (form) {
      const buttons = form.querySelectorAll?.('button');
      for (let i = buttons.length - 1; i >= 0; i--) {
        const b = buttons[i];
        if (!b.disabled && isVisible(b)) return b;
      }
    }
  } catch { /* ignore */ }
  return null;
}

export function getPromptText(el) {
  if (!el) return '';
  if (typeof el.value === 'string') return el.value; // textarea / input
  // contenteditable: prefer innerText, fall back to textContent.
  return el.innerText ?? el.textContent ?? '';
}

export function isEditableInput(el) {
  if (!el) return false;
  return typeof el.value === 'string' || el.getAttribute?.('contenteditable') === 'true' || el.getAttribute?.('role') === 'textbox';
}

/**
 * Replace prompt text in either a textarea or contenteditable element,
 * firing the input events React/Angular editors need to see the change.
 */
export function setPromptText(el, text) {
  if (!el) return false;
  try {
    if (typeof el.value === 'string') {
      const nativeSetter = Object.getOwnPropertyDescriptor(el.__proto__ || HTMLTextAreaElement.prototype, 'value')?.set
        || Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      if (nativeSetter) {
        nativeSetter.call(el, text);
      } else {
        el.value = text;
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    // contenteditable — execCommand-free DOM rebuild + input events.
    // (ProseMirror/Quill derive state from DOM mutations; textContent + input is reliable.)
    el.focus?.();
    const doc = el.ownerDocument;
    el.textContent = '';
    const lines = String(text).split('\n');
    lines.forEach((line, i) => {
      if (i > 0) el.appendChild(doc.createElement('br'));
      if (line) el.appendChild(doc.createTextNode(line));
    });
    try {
      el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: text }));
    } catch { /* older engines omit beforeinput */ }
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    try {
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } catch { /* ignore */ }
    return true;
  } catch {
    return false;
  }
}

/** Get all likely response roots for restoration scanning (deduped). */
export function getResponseRoots(doc, adapter) {
  const roots = queryAllSafe(doc, adapter?.responseSelectors || ['article']);
  const seen = new Set();
  const out = [];
  for (const el of roots) {
    if (!seen.has(el)) { seen.add(el); out.push(el); }
  }
  return out;
}
