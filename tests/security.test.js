import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeSettings, validateMessage, validateCustomRule, addStats } from '../src/security.js';
import { defaultSettings, defaultStats } from '../src/defaults.js';

const root = path.dirname(fileURLToPath(import.meta.url)) + '/..';

describe('message validation', () => {
  it('accepts known message types and rejects unknown', () => {
    assert.equal(validateMessage({ type: 'PF_PING' }).ok, true);
    assert.equal(validateMessage({ type: 'PF_EVIL' }).ok, false);
    assert.equal(validateMessage(null).ok, false);
    assert.equal(validateMessage({}).ok, false);
  });
  it('validates stats payload ranges', () => {
    assert.equal(validateMessage({ type: 'PF_RECORD_STATS', payload: { detected: 5 } }).ok, true);
    assert.equal(validateMessage({ type: 'PF_RECORD_STATS', payload: { detected: -1 } }).ok, false);
    assert.equal(validateMessage({ type: 'PF_RECORD_STATS', payload: { detected: 1e9 } }).ok, false);
  });
  it('mergeSettings ignores unknown keys and forces booleans', () => {
    const merged = mergeSettings(defaultSettings(), { protectionEnabled: 'yes', evil: true, categories: { email: false } });
    assert.equal(merged.protectionEnabled, true); // 'yes' ignored, default wins
    assert.equal(merged.evil, undefined);
    assert.equal(merged.categories.email, false);
  });
  it('addStats only increments positive integers', () => {
    const next = addStats(defaultStats(), { detected: 3, protectedMessage: 1, checked: 2, restored: -5 });
    assert.equal(next.detectedCount, 3);
    assert.equal(next.protectedMessages, 1);
    assert.equal(next.checkedMessages, 2);
    assert.equal(next.restoredCount, 0);
  });
  it('custom rule validation rejects invalid / oversized patterns', () => {
    assert.equal(validateCustomRule({ label: 'x', pattern: '(' }).ok, false);
    assert.equal(validateCustomRule({ label: 'x', pattern: 'a'.repeat(501) }).ok, false);
    assert.equal(validateCustomRule({ label: '', pattern: 'abc' }).ok, false);
    assert.equal(validateCustomRule({ label: 'ok', pattern: 'EMP-\\d{5}' }).ok, true);
  });
});

describe('manifest & bundle security posture', () => {
  it('manifest is MV3 with minimal permissions and strict CSP', async () => {
    const manifest = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'));
    assert.equal(manifest.manifest_version, 3);
    assert.deepEqual(manifest.permissions, ['storage']);
    const hosts = JSON.stringify(manifest.host_permissions);
    assert.ok(!hosts.includes('<all_urls>'));
    assert.ok(hosts.includes('chatgpt.com'));
    assert.ok(hosts.includes('claude.ai'));
    assert.ok(hosts.includes('gemini.google.com'));
    assert.ok(hosts.includes('copilot.microsoft.com'));
    assert.ok(hosts.includes('perplexity.ai'));
    assert.ok(manifest.content_security_policy.extension_pages.includes('script-src'));
    assert.ok(manifest.content_security_policy.extension_pages.includes("'self'"));
    assert.ok(!manifest.content_security_policy.extension_pages.includes('unsafe-'));
  });
  it('bundles contain no remote code execution, analytics, or secrets', async () => {
    const files = [
      'content/content.js',
      'background/service-worker.js',
      'popup/popup.js',
      'options/options.js',
    ];
    for (const f of files) {
      const src = await readFile(path.join(root, f), 'utf8');
      assert.ok(!/\b(eval|new\s+Function|innerHTML\s*=)/.test(src), `${f} must not use eval/Function/innerHTML-assignment`);
      assert.ok(!/https?:\/\/(?!chatgpt|openai|claude|google)[^"'\s]*\.(com|io|net)/i.test(src), `${f} must not call external endpoints`);
      assert.ok(!/(api[_-]?key\s*[:=]\s*['"][A-Za-z0-9]{16,})/i.test(src), `${f} must not embed secrets`);
    }
  });
  it('no analytics or telemetry strings in extension sources', async () => {
    const all = [];
    for (const f of ['src/detector.js', 'src/mapper.js', 'src/adapters.js', 'src/defaults.js', 'src/security.js', 'manifest.json']) {
      all.push(await readFile(path.join(root, f), 'utf8'));
    }
    const blob = all.join('\n').toLowerCase();
    // Banned vendor hosts only — the literal word "telemetry" may appear in
    // privacy docs/comments describing what is NOT collected.
    for (const banned of ['google-analytics', 'segment.io', 'mixpanel', 'posthog', 'sentry.io']) {
      assert.ok(!blob.includes(banned), `unexpected telemetry reference: ${banned}`);
    }
  });
});
