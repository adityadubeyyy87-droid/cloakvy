/**
 * stress.test.js — cross-category document, masking integrity, idempotency.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSensitive } from '../src/detector.js';
import { MappingStore, maskText, restoreText } from '../src/mapper.js';

const OPTS = { minConfidence: 0.85, strict: false };

const SENSITIVE = {
  email: 'john.doe@example.com',
  phone: '+1 (415) 555-2671',
  card: '4111 1111 1111 1111',
  aadhaar: '2345 6789 0124',
  pan: 'ABCPE1234F',
  ipv4: '192.168.1.10',
  ipv6: '2001:db8::1',
  iban: 'GB82WEST12345698765432',
  eth: '0x5AEDA56215b167893e80B4fE645BA6d5Bab767DE',
  btc: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
  key: 'sk-proj-abcdefghijklmnopqrstuvwxyz123456',
  jwt: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
  password: 'hunter2secret',
  ssn: '123-45-6789',
  account: '987654321098',
};

const DOC = [
  'Plain: email ' + SENSITIVE.email + ', phone ' + SENSITIVE.phone + '.',
  'JSON: {"card":"' + SENSITIVE.card + '","pan":"' + SENSITIVE.pan + '","ssn":"' + SENSITIVE.ssn + '"}',
  'HTML: <a href="mailto:' + SENSITIVE.email + '">mail</a> <span data-id="' + SENSITIVE.aadhaar + '">x</span>',
  'Config: DB_PASSWORD=' + SENSITIVE.password + ' API_KEY=' + SENSITIVE.key,
  'URL: postgres://admin:supersecret@db.example.com:5432/app and https://admin:s3cr3tpass@example.com/private',
  'Network: ' + SENSITIVE.ipv4 + ' and ' + SENSITIVE.ipv6 + ' via 10.0.0.1',
  'Bank: ' + SENSITIVE.iban + ' account number: ' + SENSITIVE.account,
  'Wallets: ' + SENSITIVE.eth + ' / ' + SENSITIVE.btc,
  'Auth: Bearer abcdef1234567890abcdef token ' + SENSITIVE.jwt,
  'Ordinary: order 1234567890123456, version 1.2.3.4, ISBN 9783161484100, dates 2024-06-15 and 2024 2025 2026 2027.',
].join('\n');

describe('cross-category document', () => {
  const findings = detectSensitive(DOC, OPTS);

  it('finds every sensitive value exactly once or more', () => {
    for (const [name, value] of Object.entries(SENSITIVE)) {
      assert.ok(findings.some((f) => f.value === value), `missing ${name}: ${value}`);
    }
  });

  it('never leaves a raw sensitive value in the masked output', () => {
    const store = new MappingStore('stress');
    const { sanitized } = maskText(DOC, findings, store);
    for (const [name, value] of Object.entries(SENSITIVE)) {
      assert.ok(!sanitized.includes(value), `leaked ${name}`);
    }
    assert.ok(!sanitized.includes('supersecret'));
    assert.ok(!sanitized.includes('s3cr3tpass'));
  });

  it('preserves structure, punctuation and line breaks', () => {
    const store = new MappingStore('stress2');
    const { sanitized } = maskText(DOC, findings, store);
    assert.equal((sanitized.match(/\n/g) || []).length, (DOC.match(/\n/g) || []).length);
    assert.equal((sanitized.match(/</g) || []).length, (DOC.match(/</g) || []).length);
    assert.equal((sanitized.match(/\{/g) || []).length, (DOC.match(/\{/g) || []).length);
    assert.ok(sanitized.includes('Ordinary: order 1234567890123456, version 1.2.3.4, ISBN 9783161484100'));
    assert.ok(sanitized.includes('2024 2025 2026 2027'));
  });

  it('restores the exact original document', () => {
    const store = new MappingStore('stress3');
    const { sanitized } = maskText(DOC, findings, store);
    const { restored, count } = restoreText(sanitized, store);
    assert.ok(count > 0);
    assert.equal(restored, DOC);
  });

  it('is idempotent: re-scanning masked output finds nothing', () => {
    const store = new MappingStore('stress4');
    const { sanitized } = maskText(DOC, findings, store);
    assert.deepEqual(detectSensitive(sanitized, OPTS), []);
  });

  it('masking twice produces identical output and no duplicate placeholders', () => {
    const store = new MappingStore('stress5');
    const first = maskText(DOC, findings, store);
    const second = maskText(DOC, findings, store);
    assert.equal(second.sanitized, first.sanitized);
    assert.equal(second.added, 0);
  });

  it('repeated values reuse one placeholder', () => {
    const store = new MappingStore('stress6');
    const text = `${SENSITIVE.email} and again ${SENSITIVE.email}`;
    const f = detectSensitive(text, OPTS);
    const { sanitized } = maskText(text, f, store);
    assert.equal((sanitized.match(/\[EMAIL_1\]/g) || []).length, 2);
    assert.ok(!sanitized.includes(SENSITIVE.email));
  });

  it('stale findings never corrupt the output', () => {
    const store = new MappingStore('stress7');
    const text = 'email john.doe@example.com';
    const findings = detectSensitive(text, OPTS);
    const edited = 'email someone.else@example.org';
    const { sanitized } = maskText(edited, findings, store);
    assert.equal(sanitized, edited); // offsets no longer match: nothing spliced
  });
});
