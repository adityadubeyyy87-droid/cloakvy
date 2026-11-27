import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSite, SITE_ADAPTERS, queryFirst, getPromptText, resolvePromptInput } from '../src/adapters.js';

/** Minimal DOM stub for adapter unit tests (no browser needed). */
class FakeEl {
  constructor(tag = 'div') {
    this.tagName = tag; this.value = undefined; this.textContent = ''; this.innerText = '';
    this.children = []; this.attributes = {};
  }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  getAttribute(k) { return this.attributes[k] ?? null; }
  closest() { return null; }
}
class FakeDoc {
  constructor(map) { this.map = map; }
  querySelector(sel) { return this.map[sel] ?? this.map[sel.split(',')[0]] ?? null; }
  querySelectorAll() { return []; }
}

describe('site detection', () => {
  it('maps known hosts to adapters', () => {
    assert.equal(detectSite('chatgpt.com'), 'chatgpt');
    assert.equal(detectSite('chat.openai.com'), 'chatgpt');
    assert.equal(detectSite('www.chatgpt.com'), 'chatgpt');
    assert.equal(detectSite('claude.ai'), 'claude');
    assert.equal(detectSite('gemini.google.com'), 'gemini');
    assert.equal(detectSite('bard.google.com'), 'gemini');
    assert.equal(detectSite('copilot.microsoft.com'), 'copilot');
    assert.equal(detectSite('perplexity.ai'), 'perplexity');
  });
  it('returns null for unsupported hosts', () => {
    assert.equal(detectSite('example.com'), null);
    assert.equal(detectSite('evil-chatgpt.example.com'), null); // suffix attacks must not match
    assert.equal(detectSite('notchatgpt.com'), null);
    assert.equal(detectSite('attackerchatgpt.com'), null);
  });
  it('each adapter has independent selector strategy', () => {
    for (const id of ['chatgpt', 'claude', 'gemini', 'copilot', 'perplexity']) {
      const a = SITE_ADAPTERS[id];
      assert.ok(Array.isArray(a.inputSelectors) && a.inputSelectors.length >= 3);
      assert.ok(Array.isArray(a.sendSelectors) && a.sendSelectors.length >= 2);
    }
    // No single universal selector required: first selectors differ per site.
    const first = new Set(['chatgpt', 'claude', 'gemini', 'copilot', 'perplexity'].map((id) => SITE_ADAPTERS[id].inputSelectors[0]));
    assert.equal(first.size, 5);
  });
  it('queryFirst returns null instead of throwing on bad selectors', () => {
    const doc = new FakeDoc({});
    assert.equal(queryFirst(doc, ['???invalid!!!']), null);
    assert.equal(queryFirst(null, ['div']), null);
  });
  it('getPromptText handles textarea and contenteditable', () => {
    const ta = new FakeEl('textarea'); ta.value = 'hello';
    assert.equal(getPromptText(ta), 'hello');
    const div = new FakeEl('div'); div.innerText = 'world';
    assert.equal(getPromptText(div), 'world');
    assert.equal(getPromptText(null), '');
  });
  it('resolvePromptInput falls back to the focused editor when selectors miss', () => {
    const adapter = SITE_ADAPTERS.chatgpt;
    // Selector lookup fails on this stub document.
    const doc = new FakeDoc({});
    const focused = new FakeEl('div');
    focused.attributes.contenteditable = 'true';
    focused.value = undefined;
    // Event target is the editable composer itself.
    assert.equal(resolvePromptInput(doc, adapter, focused, null), focused);
    // Send-button click: target is a button, fall back to last focused editor.
    const button = new FakeEl('button');
    assert.equal(resolvePromptInput(doc, adapter, button, focused), focused);
    // Nothing editable anywhere: no input, caller fails safe.
    assert.equal(resolvePromptInput(doc, adapter, button, null), null);
  });
});
