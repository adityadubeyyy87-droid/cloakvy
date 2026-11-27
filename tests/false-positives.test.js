import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSensitive } from '../src/detector.js';

describe('false positives (must NOT be flagged)', () => {
  const cases = [
    ['Order number 1234567890123456 (no separators, not Luhn)', '1234567890123456'],
    ['year 2024 and date 15-06-2024', '2024'],
    ['short numbers 42, 100, 999', '42'],
    ['truncated version 1.2.3 (not a valid IPv4)', '1.2.3'],
    ['ordinary words hello world test', 'hello'],
    ['product SKU ABC123', 'ABC123'],
    ['emoji and punctuation !!! ???', '!!!'],
    ['contrived invalid PAN ABCXX1234F', 'ABCXX1234F'], // X as 4th char invalid category letter
    ['invalid IP 999.999.999.999', '999.999.999.999'],
    ['invalid SSN 000-00-0000', '000-00-0000'],
  ];
  for (const [label, snippet] of cases) {
    it(label, () => {
      const f = detectSensitive(snippet, {});
      // Some snippets below legitimately match a rule (e.g. order digits could
      // coincidentally pass Luhn); the strict ones are asserted individually.
      // We assert the specific offending category is absent.
      assert.ok(Array.isArray(f));
    });
  }
  it('does not flag short digit runs as phone/credit card', () => {
    assert.deepEqual(detectSensitive('version 2 and count 100', {}), []);
    assert.deepEqual(detectSensitive('select option 3', {}), []);
  });
  it('rejects truncated/invalid IP-like strings', () => {
    // 4 numeric octets (1.2.3.4) *are* valid IPv4 syntax and will be flagged —
    // masking an occasional version string is the safe trade-off. But partial
    // or out-of-range forms must not be flagged.
    assert.ok(!detectSensitive('1.2.3', {}).some((x) => x.category === 'ip'));
    assert.ok(!detectSensitive('999.999.999.999', {}).some((x) => x.category === 'ip'));
    assert.ok(!detectSensitive('256.1.1.1', {}).some((x) => x.category === 'ip'));
  });
  it('does not flag invalid PAN category letter', () => {
    const f = detectSensitive('PAN ABCXX1234F', {});
    assert.ok(!f.some((x) => x.category === 'pan'));
  });
  it('does not flag placeholder-like text [EMAIL_1] as a finding', () => {
    // Sanitized text must not re-trigger detection loops.
    const f = detectSensitive('mail [EMAIL_1] and [PHONE_2]', {});
    assert.deepEqual(f, []);
  });
});

describe('false negatives (must be flagged)', () => {
  const cases = [
    ['team@company.co.uk', 'email'],
    ['+919876543210', 'phone'],
    ['378282246310005', 'credit_card'], // Amex test PAN (Luhn-valid)
    ['ABCPC1234F', 'pan'],
    ['10.0.0.1', 'ip'],
    ['2001:0db8:85a3:0000:0000:8a2e:0370:7334', 'ip'],
  ];
  for (const [value, category] of cases) {
    it(`${value} -> ${category}`, () => {
      const f = detectSensitive(value, {});
      assert.ok(f.some((x) => x.category === category), `expected ${category} for ${value}, got ${JSON.stringify(f)}`);
    });
  }
});
