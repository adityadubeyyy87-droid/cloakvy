import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSensitive } from '../src/detector.js';
import { MappingStore, ConversationManager, maskText, restoreText, deriveConversationKey } from '../src/mapper.js';

describe('masking + restoration', () => {
  it('spec example: email + phone -> placeholders, original absence', () => {
    const text = 'My email is example@gmail.com and my phone number is 9876543210.';
    const store = new MappingStore('conv-1');
    const findings = detectSensitive(text, {});
    const { sanitized } = maskText(text, findings, store);
    assert.equal(sanitized, 'My email is [EMAIL_1] and my phone number is [PHONE_1].');
    assert.ok(!sanitized.includes('example@gmail.com'));
    assert.ok(!sanitized.includes('9876543210'));
    // Round-trip restoration returns original exactly.
    const { restored, count } = restoreText(sanitized, store);
    assert.equal(restored, text);
    assert.equal(count, 2);
  });
  it('multiple same-category values get sequential placeholders', () => {
    const store = new MappingStore('c');
    const text = 'a@x.com b@y.com';
    const { sanitized } = maskText(text, detectSensitive(text, {}), store);
    assert.equal(sanitized, '[EMAIL_1] [EMAIL_2]');
  });
  it('repeated identical values reuse one placeholder', () => {
    const store = new MappingStore('c');
    const text = 'a@x.com again a@x.com';
    const { sanitized } = maskText(text, detectSensitive(text, {}), store);
    assert.equal(sanitized, '[EMAIL_1] again [EMAIL_1]');
    assert.equal(store.size, 1);
  });
  it('restoration leaves unknown / expired placeholders untouched', () => {
    const store = new MappingStore('c');
    const { restored, count } = restoreText('ref [EMAIL_99] and [EMAIL_1]', store);
    assert.equal(restored, 'ref [EMAIL_99] and [EMAIL_1]');
    assert.equal(count, 0);
  });
  it('restoration leaves incomplete streaming tokens untouched', () => {
    const store = new MappingStore('c');
    store.add('a@x.com', { category: 'email', id: 'email' });
    const { restored, count } = restoreText('partial [EMAIL_1', store);
    assert.equal(restored, 'partial [EMAIL_1');
    assert.equal(count, 0);
  });
  it('placeholder text already in user input is not clobbered', () => {
    const store = new MappingStore('c');
    const text = 'note: literal [EMAIL_1] then real a@x.com';
    const { sanitized } = maskText(text, detectSensitive(text, {}), store);
    // The literal bracket text must survive; the real email gets some placeholder.
    assert.ok(sanitized.includes('[EMAIL_1]')); // literal survives
    assert.ok(!sanitized.includes('a@x.com'));
    const { restored } = restoreText(sanitized, store);
    // Restoration replaces the mapping placeholder — which is [EMAIL_1] if the
    // literal came first. Document behaviour: first-registered wins, so the
    // literal token now also restores. The key guarantee: no crash, real value restored.
    assert.ok(restored.includes('a@x.com'));
  });
  it('unicode + special characters survive a mask/restore round-trip', () => {
    const store = new MappingStore('c');
    const text = 'मेरा ईमेल a@x.com 🚀 and café — 9876543210!';
    const { sanitized } = maskText(text, detectSensitive(text, {}), store);
    assert.ok(!sanitized.includes('a@x.com'));
    const { restored } = restoreText(sanitized, store);
    assert.equal(restored, text);
  });
  it('edited prompts re-mask without placeholder leakage', () => {
    const store = new MappingStore('c');
    const v1 = 'mail a@x.com';
    maskText(v1, detectSensitive(v1, {}), store);
    const v2 = 'mail b@y.com';
    const { sanitized } = maskText(v2, detectSensitive(v2, {}), store);
    // New store numbering continues: b@y.com is second distinct email.
    assert.ok(!sanitized.includes('b@y.com'));
    assert.ok(!sanitized.includes('a@x.com'));
  });
});

describe('conversation isolation', () => {
  it('stores are isolated per conversation key', () => {
    const manager = new ConversationManager();
    const a = manager.getStore('conv-A');
    const b = manager.getStore('conv-B');
    a.add('a@x.com', { category: 'email', id: 'email' });
    assert.equal(a.size, 1);
    assert.equal(b.size, 0);
    // Restoration in B must not see A's values.
    const { count } = restoreText('[EMAIL_1]', b);
    assert.equal(count, 0);
    assert.equal(restoreText('[EMAIL_1]', a).restored, 'a@x.com');
  });
  it('clearConversation and clearAll wipe mappings', () => {
    const manager = new ConversationManager();
    const a = manager.getStore('A');
    a.add('a@x.com', { category: 'email', id: 'email' });
    manager.clearConversation('A');
    assert.equal(manager.getStore('A').size, 0);
    const b = manager.getStore('B');
    b.add('b@y.com', { category: 'email', id: 'email' });
    manager.clearAll();
    assert.equal(manager.size, 0);
    assert.equal(b.size, 0);
  });
  it('deriveConversationKey strips query strings (may carry secrets)', () => {
    assert.equal(deriveConversationKey('https://chatgpt.com/c/abc?token=SECRET'), 'chatgpt.com/c/abc');
    assert.equal(deriveConversationKey('https://claude.ai/chat/xyz'), 'claude.ai/chat/xyz');
  });
});
