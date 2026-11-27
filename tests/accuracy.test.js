/**
 * accuracy.test.js — labelled per-category accuracy suite.
 *
 * Positives are synthetic but standards-valid (checksums verified by the
 * reference validators in tests/validators-crypto.test.js). Negatives are
 * look-alikes that must NOT be masked. Metrics are computed from actual
 * detections — nothing is hard-coded.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSensitive } from '../src/detector.js';

const OPTS = { minConfidence: 0.85, strict: false };

// Synthetic provider-shaped fixtures are assembled from fragments. The full
// strings exist only at runtime so secret scanners do not mistake test data
// for live credentials; detection behaviour under test is unchanged.
const SLACK_FIXTURE = 'xoxb-123456789012-' + '123456789012-abcdefghijklmnopqrstuvwx';
const TWILIO_FIXTURE = 'SK0123456789abcdef' + '0123456789abcdef';
const DISCORD_FIXTURE = 'MTk4NjIyNDgzNDcxOTI1MjQ4' + '.Cl2FMQ.ZnCjm1XVW7vRze4b7Cq4se7kKWs';

const P = {
  email: [
    { text: 'mail john.doe@example.com now', value: 'john.doe@example.com' },
    { text: 'first.last+tag@sub.example.co.uk', value: 'first.last+tag@sub.example.co.uk' },
    { text: 'USER@EXAMPLE.COM', value: 'USER@EXAMPLE.COM' },
    { text: 'user@例子.中国', value: 'user@例子.中国' },
    { text: 'a_b-c%d@mail-server.io', value: 'a_b-c%d@mail-server.io' },
  ],
  phone: [
    { text: 'call +91 98765 43210', value: '+91 98765 43210' },
    { text: 'call +1 (415) 555-2671', value: '+1 (415) 555-2671' },
    { text: 'call 9876543210', value: '9876543210' },
    { text: 'call +44 20 7946 0958', value: '+44 20 7946 0958' },
    { text: 'call +61 2 9876 5432', value: '+61 2 9876 5432' },
    { text: 'call (020) 7946 0958', value: '(020) 7946 0958' },
    { text: 'call +49 (0) 30 123456', value: '+49 (0) 30 123456' },
    { text: 'call 0044 20 7946 0958', value: '0044 20 7946 0958' },
    { text: 'call 001 415 555 2671', value: '001 415 555 2671' },
  ],
  credit_card: [
    { text: 'card 4111111111111111', value: '4111111111111111' },
    { text: 'card 5555555555554444', value: '5555555555554444' },
    { text: 'card 378282246310005', value: '378282246310005' },
    { text: 'card 6011111111111117', value: '6011111111111117' },
    { text: 'card 4111 1111 1111 1111', value: '4111 1111 1111 1111' },
    { text: 'card 3782 822463 10005', value: '3782 822463 10005' },
    { text: 'card 4111.1111.1111.1111', value: '4111.1111.1111.1111' },
  ],
  aadhaar: [
    { text: 'aadhaar 2345 6789 0124', value: '2345 6789 0124' },
    { text: 'aadhaar 234567890124', value: '234567890124' },
    { text: 'aadhaar 3456 7890 1230', value: '3456 7890 1230' },
  ],
  pan: [
    { text: 'pan ABCPE1234F', value: 'ABCPE1234F' },
    { text: 'pan abcpd1234f', value: 'abcpd1234f' },
    { text: 'pan AAAPL1234C', value: 'AAAPL1234C' },
  ],
  ip: [
    { text: 'host 192.168.1.10', value: '192.168.1.10' },
    { text: 'dns 8.8.8.8', value: '8.8.8.8' },
    { text: 'host 2001:0db8:85a3:0000:0000:8a2e:0370:7334', value: '2001:0db8:85a3:0000:0000:8a2e:0370:7334' },
    { text: 'host 2001:db8::1', value: '2001:db8::1' },
    { text: 'host ::1', value: '::1' },
    { text: 'host fe80::1ff:fe23:4567', value: 'fe80::1ff:fe23:4567' },
    { text: 'host ::ffff:192.168.1.1', value: '::ffff:192.168.1.1' },
  ],
  iban: [
    { text: 'iban GB82WEST12345698765432', value: 'GB82WEST12345698765432' },
    { text: 'iban DE89370400440532013000', value: 'DE89370400440532013000' },
    { text: 'iban FR1420041010050500013M02606', value: 'FR1420041010050500013M02606' },
    { text: 'iban GB82 WEST 1234 5698 7654 32', value: 'GB82 WEST 1234 5698 7654 32' },
    { text: 'bank account number: 123456789012', value: '123456789012' },
  ],
  crypto: [
    { text: 'eth 0xde709f2102306220921060314715629080e2fb77', value: '0xde709f2102306220921060314715629080e2fb77' },
    { text: 'eth 0x5AEDA56215b167893e80B4fE645BA6d5Bab767DE', value: '0x5AEDA56215b167893e80B4fE645BA6d5Bab767DE' },
    { text: 'btc 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', value: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa' },
    { text: 'btc 3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', value: '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy' },
    { text: 'btc bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', value: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4' },
    { text: 'btc bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0', value: 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0' },
  ],
  api_key: [
    { text: 'key sk-proj-abcdefghijklmnopqrstuvwxyz123456', value: 'sk-proj-abcdefghijklmnopqrstuvwxyz123456' },
    { text: 'key sk-ant-api03-abcdefghijklmnopqrstuvwxyz', value: 'sk-ant-api03-abcdefghijklmnopqrstuvwxyz' },
    { text: 'key AKIAIOSFODNN7EXAMPLE', value: 'AKIAIOSFODNN7EXAMPLE' },
    { text: 'key ghp_abcdefghijklmnopqrstuvwxyz0123456789', value: 'ghp_abcdefghijklmnopqrstuvwxyz0123456789' },
    { text: 'key AIzaSyA1234567890abcdefghijklmnopqrstu', value: 'AIzaSyA1234567890abcdefghijklmnopqrstu' },
    { text: 'key ' + SLACK_FIXTURE, value: SLACK_FIXTURE },
    { text: 'key sk_live_abcdefghijklmnop1234', value: 'sk_live_abcdefghijklmnop1234' },
    { text: 'key glpat-abcdefghijklmnopqrst', value: 'glpat-abcdefghijklmnopqrst' },
    { text: 'key npm_abcdefghijklmnopqrstuvwxyz0123456789', value: 'npm_abcdefghijklmnopqrstuvwxyz0123456789' },
    { text: 'key ' + TWILIO_FIXTURE, value: TWILIO_FIXTURE },
    { text: 'key SG.abcdefghijklmnopqrstuv.abcdefghijklmnopqrstuvwxyz0123456789ABCD', value: 'SG.abcdefghijklmnopqrstuv.abcdefghijklmnopqrstuvwxyz0123456789ABCD' },
    { text: 'key ' + DISCORD_FIXTURE, value: DISCORD_FIXTURE },
  ],
  auth_token: [
    { text: 'jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U', value: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U' },
    { text: 'header Bearer abcdef1234567890abcdef', value: 'abcdef1234567890abcdef' },
    { text: 'header Basic dXNlcjpwYXNzd29yZA==', value: 'dXNlcjpwYXNzd29yZA==' },
    { text: 'access_token=abcdef1234567890', value: 'abcdef1234567890' },
    { text: 'session_token: "abc123def456"', value: 'abc123def456' },
    { text: '{"client_secret": "abcdef1234567890"}', value: 'abcdef1234567890' },
  ],
  password: [
    { text: 'password=hunter2secret', value: 'hunter2secret' },
    // Trailing `!` is a valid password character and must stay masked.
    { text: 'DB_PASSWORD=Sup3rS3cret!', value: 'Sup3rS3cret!' },
    { text: '{"password": "s3cr3t-value"}', value: 's3cr3t-value' },
    // Whole credential URLs (including the path) are masked — fail closed.
    { text: 'postgres://admin:supersecret@db.example.com:5432/app', value: 'postgres://admin:supersecret@db.example.com:5432/app' },
    { text: 'https://admin:s3cr3tpass@example.com/private', value: 'https://admin:s3cr3tpass@example.com/private' },
  ],
  ssn: [
    { text: 'ssn 123-45-6789', value: '123-45-6789' },
    { text: 'ssn 123 45 6789', value: '123 45 6789' },
    { text: 'SSN: 123456789', value: '123456789' },
  ],
};

/** Each negative text must produce zero findings. */
const N = [
  'john@example',
  'john@@example.com',
  '@example.com',
  'john@example..com',
  'john@.com',
  '12345',
  '2024-06-15',
  '15/06/2024',
  'ISBN 9783161484100',
  'version 1.2.3.4',
  '4111111111111112',
  '1234567890123456',
  '2024 2025 2026 2027',
  '2024.2025.2026.2027',
  '1234 5678 9012',
  '0000 0000 0000',
  'ABCDE1234F',
  'ABCXX1234F',
  'ABCD12345F',
  '999.999.999.999',
  '256.1.1.1',
  '1.2.3',
  'GB82WEST12345698765431',
  'DE89370400440532013001',
  'GB82WEST1234569876543',
  '0x52908400098527886E0F7030069857D2E4169Ee7',
  'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5',
  '1ABCDEFGHJKLMNPQRSTUVWXYZabcdefgh',
  '52908400098527886e0f7030069857d2e4169ee7',
  'sk-',
  'AKIA1234',
  'not_an_api_key',
  'api_key_name',
  'eyJhbGciOiJIUzI1NiJ9',
  'Bearer short',
  '000-00-0000',
  '666-12-3456',
  '900-12-3456',
  '123456789',
  'password policy',
  'pass = true',
  'the api key is not configured',
];

function metrics() {
  const tp = {};
  const fp = {};
  const fn = {};
  const misses = [];
  const falsePositives = [];

  for (const [cat, cases] of Object.entries(P)) {
    tp[cat] = 0; fp[cat] = 0; fn[cat] = 0;
    for (const c of cases) {
      const findings = detectSensitive(c.text, OPTS);
      const hit = findings.some((f) => f.category === cat && f.value === c.value);
      if (hit) tp[cat]++;
      else { fn[cat]++; misses.push({ cat, text: c.text, expected: c.value, got: findings.map((f) => `${f.category}:${f.value}`) }); }
      for (const f of findings) {
        if (!(f.category === cat && f.value === c.value)) {
          fp[f.category] = (fp[f.category] || 0) + 1;
          falsePositives.push({ text: c.text, cat: f.category, value: f.value });
        }
      }
    }
  }

  for (const text of N) {
    const findings = detectSensitive(text, OPTS);
    for (const f of findings) {
      fp[f.category] = (fp[f.category] || 0) + 1;
      falsePositives.push({ text, cat: f.category, value: f.value });
    }
  }

  const rows = Object.keys(P).map((cat) => {
    const t = tp[cat] || 0;
    const f = fp[cat] || 0;
    const n = fn[cat] || 0;
    const precision = t + f === 0 ? null : t / (t + f);
    const recall = t + n === 0 ? null : t / (t + n);
    const f1 = precision === null || recall === null || precision + recall === 0
      ? null
      : (2 * precision * recall) / (precision + recall);
    return { cat, tp: t, fp: f, fn: n, precision, recall, f1 };
  });

  return { rows, misses, falsePositives };
}

const M = metrics();

describe('per-category accuracy', () => {
  for (const r of M.rows) {
    it(`${r.cat}: recall ${r.recall === null ? 'n/a' : (r.recall * 100).toFixed(1) + '%'}, precision ${r.precision === null ? 'n/a' : (r.precision * 100).toFixed(1) + '%'}`, () => {
      assert.ok(r.tp > 0, `${r.cat} has no positive cases (NOT TESTED)`);
      assert.ok(r.recall >= 0.9, `${r.cat} recall ${r.recall} < 0.9; misses: ${JSON.stringify(M.misses.filter((m) => m.cat === r.cat))}`);
      assert.ok(r.precision >= 0.95, `${r.cat} precision ${r.precision} < 0.95; FP: ${JSON.stringify(M.falsePositives.filter((f) => f.cat === r.cat))}`);
    });
  }

  it('has no false positives on the look-alike corpus', () => {
    assert.deepEqual(M.falsePositives, []);
  });

  it('reports the metrics table', () => {
    const lines = ['category          TP  FP  FN  precision  recall  f1'];
    for (const r of M.rows) {
      const p = r.precision === null ? 'n/a' : r.precision.toFixed(3);
      const rc = r.recall === null ? 'n/a' : r.recall.toFixed(3);
      const f = r.f1 === null ? 'n/a' : r.f1.toFixed(3);
      lines.push(`${r.cat.padEnd(16)} ${String(r.tp).padStart(3)} ${String(r.fp).padStart(3)} ${String(r.fn).padStart(3)}  ${p.padStart(8)}  ${rc.padStart(6)}  ${f.padStart(5)}`);
    }
    const totalTp = M.rows.reduce((a, r) => a + r.tp, 0);
    const totalFp = M.rows.reduce((a, r) => a + r.fp, 0);
    const totalFn = M.rows.reduce((a, r) => a + r.fn, 0);
    const p = totalTp / (totalTp + totalFp);
    const rc = totalTp / (totalTp + totalFn);
    const f1 = (2 * p * rc) / (p + rc);
    lines.push(`OVERALL          ${String(totalTp).padStart(3)} ${String(totalFp).padStart(3)} ${String(totalFn).padStart(3)}  ${p.toFixed(3).padStart(8)}  ${rc.toFixed(3).padStart(6)}  ${f1.toFixed(3).padStart(5)}`);
    console.log('\n' + lines.join('\n'));
    if (M.misses.length) console.log('\nMISSES:\n' + M.misses.map((m) => `  ${m.cat}: ${m.text} -> expected ${m.expected}, got ${m.got.join(' | ') || 'none'}`).join('\n'));
    assert.ok(totalTp > 0);
  });
});
