import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSensitive, resolveOverlaps } from '../src/detector.js';
import { MappingStore, maskText } from '../src/mapper.js';

describe('overlap resolution', () => {
  it('enclosing secret assignment wins over inner phone-like digits', () => {
    const txt = 'api_key=98765432101234';
    const f = detectSensitive(txt, {});
    assert.equal(f.length, 1);
    assert.equal(f[0].value, '98765432101234');
  });
  it('custom rule inside email span does not double-mask', () => {
    const f = detectSensitive('mail a@x.com', {
      customRules: [{ label: 'Domain', pattern: 'x\\.com', flags: 'g', category: 'CUSTOM' }],
    });
    // Email confidence 0.98 beats custom 0.80 for the overlapping range.
    assert.ok(f.some((x) => x.category === 'email'));
    assert.ok(!f.some((x) => x.value === 'x.com'));
  });
  it('adjacent (non-overlapping) findings are both kept', () => {
    const f = detectSensitive('a@x.com,9876543210', {});
    assert.ok(f.some((x) => x.category === 'email'));
    assert.ok(f.some((x) => x.category === 'phone'));
  });
  it('resolveOverlaps sorts by start and prefers higher confidence', () => {
    const out = resolveOverlaps([
      { id: 'a', category: 'x', label: 'x', start: 0, end: 10, value: '0123456789', confidence: 0.5 },
      { id: 'b', category: 'y', label: 'y', start: 0, end: 5, value: '01234', confidence: 0.9 },
      { id: 'c', category: 'z', label: 'z', start: 4, end: 12, value: '456789AB', confidence: 0.9 },
    ]);
    assert.equal(out.length, 1);
    assert.equal(out[0].id, 'b'); // highest confidence at same start wins
    // Adjacent spans (end == next start) must both be kept.
    const adjacent = resolveOverlaps([
      { id: 'a', category: 'x', label: 'x', start: 0, end: 5, value: '01234', confidence: 0.9 },
      { id: 'b', category: 'y', label: 'y', start: 5, end: 10, value: '56789', confidence: 0.9 },
    ]);
    assert.equal(adjacent.length, 2);
  });
  it('masking overlapping-prone text never corrupts indices', () => {
    const store = new MappingStore('ov');
    const text = 'contact a@x.com or 4111 1111 1111 1111';
    const { sanitized } = maskText(text, detectSensitive(text, {}), store);
    assert.equal(sanitized, 'contact [EMAIL_1] or [CARD_1]');
  });
});
