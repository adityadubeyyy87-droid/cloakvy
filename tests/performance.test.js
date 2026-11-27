/**
 * performance.test.js — throughput and ReDoS probes on the real engine.
 * Thresholds are deliberately generous for CI machines; actual timings are
 * printed so the audit report can quote measured numbers.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSensitive } from '../src/detector.js';
import { MappingStore, maskText } from '../src/mapper.js';

const OPTS = { minConfidence: 0.85, strict: false };

function time(fn) {
  const t0 = process.hrtime.bigint();
  const out = fn();
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  return { out, ms };
}

function buildDoc(targetChars) {
  const block = 'Email john.doe@example.com, phone +1 (415) 555-2671, card 4111 1111 1111 1111, '
    + 'IP 192.168.1.10, key sk-proj-abcdefghijklmnopqrstuvwxyz123456. Ordinary text follows here. ';
  return block.repeat(Math.ceil(targetChars / block.length)).slice(0, targetChars);
}

describe('performance', () => {
  it('detects 10k characters under 250 ms', () => {
    const doc = buildDoc(10_000);
    const { out, ms } = time(() => detectSensitive(doc, OPTS));
    console.log(`10k chars: ${ms.toFixed(1)} ms, ${out.length} findings`);
    assert.ok(out.length > 0);
    assert.ok(ms < 250, `${ms} ms`);
  });

  it('detects 100k characters under 1500 ms', () => {
    const doc = buildDoc(100_000);
    const { out, ms } = time(() => detectSensitive(doc, OPTS));
    console.log(`100k chars: ${ms.toFixed(1)} ms, ${out.length} findings`);
    assert.ok(ms < 1500, `${ms} ms`);
  });

  it('detects 1M characters under 8000 ms (scan cap)', () => {
    const doc = buildDoc(1_000_000);
    const { out, ms } = time(() => detectSensitive(doc, OPTS));
    console.log(`1M chars: ${ms.toFixed(1)} ms, ${out.length} findings`);
    assert.ok(ms < 8000, `${ms} ms`);
  });

  it('masks 100k characters with thousands of findings under 1000 ms', () => {
    const doc = buildDoc(100_000);
    const findings = detectSensitive(doc, OPTS);
    const store = new MappingStore('perf');
    const { out, ms } = time(() => maskText(doc, findings, store));
    console.log(`mask 100k: ${ms.toFixed(1)} ms, ${out.added} placeholders`);
    assert.ok(out.sanitized.length > 0);
    assert.ok(ms < 1000, `${ms} ms`);
  });

  it('resists regex denial-of-service on adversarial 50k inputs', () => {
    const probes = [
      '9'.repeat(50_000),
      '1234567890 '.repeat(5_000),
      '1.'.repeat(25_000),
      'a:'.repeat(25_000),
      'ABCDEF'.repeat(8_334),
      'password='.repeat(5_000),
      'a@b.'.repeat(12_500),
      '::'.repeat(25_000),
      'AB12 CDEF GHIJ '.repeat(3_600),
    ];
    for (const probe of probes) {
      const { ms } = time(() => detectSensitive(probe, { ...OPTS, strict: true }));
      assert.ok(ms < 800, `${probe.slice(0, 12)}… took ${ms} ms`);
    }
  });
});
