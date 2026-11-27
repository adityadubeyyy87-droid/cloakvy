import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSensitive } from '../src/detector.js';
import { luhnCheck, verhoeffCheck, isValidAadhaar } from '../src/validators.js';

describe('validators', () => {
  it('Luhn accepts known valid card numbers', () => {
    assert.equal(luhnCheck('4111111111111111'), true); // Visa test PAN
    assert.equal(luhnCheck('5500005555555559'), true); // Mastercard test PAN
    assert.equal(luhnCheck('4111111111111112'), false);
    assert.equal(luhnCheck('1234567890123'), false);
  });
  it('Verhoeff accepts a generated valid number and rejects tampered', () => {
    // 234567890124 is a known Verhoeff-valid number (computed).
    // Verify property generically: a valid number must pass, changing last digit must fail.
    assert.equal(verhoeffCheck('234567890124'), true);
    assert.equal(verhoeffCheck('234567890125'), false);
    assert.equal(isValidAadhaar('234567890124'), true);
    assert.equal(isValidAadhaar('123456789012'), false); // starts with 1
  });
});

describe('detectSensitive — core categories', () => {
  it('detects emails', () => {
    const f = detectSensitive('Reach me at alice@example.co.in today.', {});
    assert.equal(f.length, 1);
    assert.equal(f[0].category, 'email');
    assert.equal(f[0].value, 'alice@example.co.in');
  });
  it('detects multiple emails', () => {
    const f = detectSensitive('a@x.com and b@y.org now', {});
    assert.equal(f.filter((x) => x.category === 'email').length, 2);
  });
  it('detects Indian phone numbers (spaced, +91, bare)', () => {
    for (const txt of ['call 9876543210', 'call +91 98765 43210', 'dial 09876543210']) {
      const f = detectSensitive(txt, {});
      assert.ok(f.some((x) => x.category === 'phone'), `expected phone in: ${txt}`);
    }
  });
  it('detects credit card with Luhn', () => {
    const f = detectSensitive('card 4111 1111 1111 1111 ok', {});
    assert.ok(f.some((x) => x.category === 'credit_card' && x.value.replace(/\D/g, '') === '4111111111111111'));
  });
  it('detects Aadhaar (Verhoeff-valid)', () => {
    const f = detectSensitive('aadhaar 2345 6789 0124', {});
    assert.ok(f.some((x) => x.category === 'aadhaar'));
  });
  it('detects PAN', () => {
    const f = detectSensitive('PAN ABCPC1234F', {});
    assert.ok(f.some((x) => x.category === 'pan' && x.value.toUpperCase() === 'ABCPC1234F'));
  });
  it('detects IPv4 and IPv6', () => {
    assert.ok(detectSensitive('host 192.168.1.10 here', {}).some((x) => x.category === 'ip'));
    assert.ok(detectSensitive('at 2001:0db8:85a3:0000:0000:8a2e:0370:7334 end', {}).some((x) => x.category === 'ip'));
    assert.ok(detectSensitive('localhost ::1 here', {}).some((x) => x.category === 'ip'));
  });
  it('detects API key formats', () => {
    assert.ok(detectSensitive('key sk-123456789012345678901234567890', {}).some((x) => x.category === 'api_key'));
    assert.ok(detectSensitive('key AKIAIOSFODNN7EXAMPLE', {}).some((x) => x.category === 'api_key'));
    assert.ok(detectSensitive('key ghp_1234567890abcdefghijklmnopqrstuv', {}).some((x) => x.category === 'api_key'));
  });
  it('detects JWT and Bearer tokens (value only)', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    const f = detectSensitive(`token ${jwt}`, {});
    assert.ok(f.some((x) => x.category === 'auth_token' && x.value === jwt));
    const b = detectSensitive('Authorization: Bearer abcdef1234567890abcdef', {});
    assert.ok(b.some((x) => x.value === 'abcdef1234567890abcdef'));
  });
  it('masks only the value in password/secret assignments', () => {
    const txt = 'my password: hunter2secret';
    const f = detectSensitive(txt, {});
    assert.equal(f.length, 1);
    assert.equal(f[0].value, 'hunter2secret');
    assert.equal(txt.slice(f[0].start, f[0].end), 'hunter2secret');
  });
  it('detects database credential URLs', () => {
    const f = detectSensitive('use postgres://admin:supersecret@db.example.com:5432/app', {});
    assert.ok(f.some((x) => x.category === 'password' && x.value.includes('supersecret')));
  });
  it('detects SSN with validation', () => {
    assert.ok(detectSensitive('ssn 078-05-1120', {}).some((x) => x.category === 'ssn'));
    assert.equal(detectSensitive('ssn 000-05-1120', {}).some((x) => x.category === 'ssn'), false);
  });
  it('detects private key blocks', () => {
    const block = '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n-----END PRIVATE KEY-----';
    const f = detectSensitive(block, {});
    assert.ok(f.some((x) => x.confidence === 1.0));
  });
  it('respects disabled categories', () => {
    const f = detectSensitive('mail a@x.com phone 9876543210', { enabledCategories: { email: false } });
    assert.ok(!f.some((x) => x.category === 'email'));
    assert.ok(f.some((x) => x.category === 'phone'));
  });
  it('supports custom rules', () => {
    const f = detectSensitive('id EMP-12345', { customRules: [{ label: 'Employee ID', pattern: 'EMP-\\d{5}', flags: 'g', category: 'CUSTOM' }] });
    assert.equal(f.length, 1);
    assert.equal(f[0].value, 'EMP-12345');
  });
  it('returns [] for empty / clean text', () => {
    assert.deepEqual(detectSensitive('', {}), []);
    assert.deepEqual(detectSensitive('Hello, what is photosynthesis?', {}), []);
  });
});

describe('detectSensitive — hardened coverage', () => {
  const cats = (text) => detectSensitive(text, {}).map((x) => x.category);

  it('detects lowercase PAN', () => {
    assert.ok(cats('pan abcpe1234f').includes('pan'));
  });
  it('detects SSN with spaces or dashes', () => {
    assert.ok(cats('ssn 123 45 6789').includes('ssn'));
    assert.ok(cats('ssn 123-45-6789').includes('ssn'));
    assert.ok(cats('my ssn is 123456789').includes('ssn'));
  });
  it('detects card-like numbers even when Luhn was mistyped', () => {
    const f = detectSensitive('card 1234 5678 9012 3456', {});
    assert.ok(f.some((x) => x.category === 'credit_card'));
  });
  it('detects grouped Aadhaar even when the checksum was mistyped', () => {
    assert.ok(cats('aadhaar 2345 6789 0123').includes('aadhaar'));
  });
  it('detects IBAN compact + grouped with mod-97', () => {
    assert.ok(cats('IBAN GB82WEST12345698765432').includes('iban'));
    assert.ok(cats('IBAN GB82 WEST 1234 5698 7654 32').includes('iban'));
  });
  it('does not flag an invalid IBAN', () => {
    assert.ok(!cats('IBAN GB00WEST12345698765432').includes('iban'));
  });
  it('detects crypto wallet addresses', () => {
    assert.ok(cats('wallet 0x52908400098527886E0F7030069857D2E4169EE7').includes('crypto'));
    assert.ok(cats('wallet bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq').includes('crypto'));
  });
  it('detects modern provider key formats', () => {
    assert.ok(cats('key sk-ant-api03-abcdefghijklmnopqrstuvwxyz123456').includes('api_key'));
    assert.ok(cats('key sk_test_51Habcdefghijklmnopqrstuv').includes('api_key'));
    assert.ok(cats('key xoxb-123456789012-abcdefghijkl').includes('api_key'));
    assert.ok(cats('key npm_abcdefghijklmnopqrstuvwxyz1234567890').includes('api_key'));
  });
  it('detects quoted passwords and Basic auth', () => {
    const p = detectSensitive('password="my secret pass"', {});
    assert.ok(p.some((x) => x.category === 'password' && x.value === 'my secret pass'));
    const b = detectSensitive('Authorization: Basic dXNlcjpwYXNzd29yZDEyMzQ1Ng==', {});
    assert.ok(b.some((x) => x.category === 'auth_token' && x.value === 'dXNlcjpwYXNzd29yZDEyMzQ1Ng=='));
  });
  it('does not flag year lists as card/Aadhaar', () => {
    assert.deepEqual(detectSensitive('2024 2025 2026 2027', {}), []);
    assert.deepEqual(detectSensitive('2024 2025 2026', {}), []);
  });
});
