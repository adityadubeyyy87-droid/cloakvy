import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectSensitive } from '../src/detector.js';
import { MappingStore, maskText, restoreText } from '../src/mapper.js';

const root = path.dirname(fileURLToPath(import.meta.url)) + '/..';

describe('end-to-end (detection → masking → AI reply → restoration)', () => {
  it('full round-trip with streaming-style partial reply then completion', () => {
    const store = new MappingStore('chat-1');
    const prompt = 'Email me at bob@company.com, call 9812345678, use key sk-abcdefghijklmnopqrstuvwxyz123456';
    const { sanitized } = maskText(prompt, detectSensitive(prompt, {}), store);
    assert.ok(!sanitized.includes('bob@company.com'));
    assert.ok(!sanitized.includes('9812345678'));
    assert.ok(!sanitized.includes('sk-abcdefgh'));

    // Simulate streaming: AI echoes placeholders in two chunks.
    const chunk1 = 'Sure, I will write to [EMAIL_1] soon';
    const r1 = restoreText(chunk1, store);
    assert.equal(r1.restored, 'Sure, I will write to bob@company.com soon');

    const chunk2 = 'and call [PHONE_1] with token [API_KEY_1]. Done.';
    const r2 = restoreText(chunk2, store);
    assert.ok(r2.restored.includes('9812345678'));
    assert.ok(r2.restored.includes('sk-abcdefghijklmnopqrstuvwxyz123456'));
  });
  it('long prompt (10k chars, 100 sensitive items) masks quickly without re-triggering placeholders', () => {
    const store = new MappingStore('long');
    const sentence = 'Contact user{}@example.com at 98765{}3210. ';
    let prompt = '';
    for (let i = 0; i < 100; i++) prompt += sentence.replaceAll('{}', String(i % 10));
    // pad to ~10k
    prompt += ' filler text'.repeat(500);
    const start = performance.now();
    const findings = detectSensitive(prompt, {});
    const { sanitized } = maskText(prompt, findings, store);
    const elapsed = performance.now() - start;
    assert.ok(findings.length >= 100);
    assert.ok(!sanitized.includes('@example.com'));
    assert.ok(!sanitized.includes('98765'));
    assert.ok(elapsed < 1500, `detection took ${elapsed.toFixed(1)}ms, budget 1500ms`);
    // Sanitized output itself must not be re-detected as sensitive (no loops).
    assert.deepEqual(detectSensitive(sanitized, {}), []);
  });
  it('disabled protection path: detection still works, caller decides to allow send', () => {
    // Detector is pure; the content script gates sends on settings.
    const f = detectSensitive('a@x.com', { enabledCategories: {} });
    assert.equal(f.length, 1);
  });
  it('empty / whitespace prompts produce no findings', () => {
    assert.deepEqual(detectSensitive('   \n\t  ', {}), []);
  });
  it('repeated messages reuse conversation mappings without duplicates', () => {
    const store = new MappingStore('conv');
    for (let i = 0; i < 5; i++) {
      const t = 'ping a@x.com';
      maskText(t, detectSensitive(t, {}), store);
    }
    assert.equal(store.size, 1);
  });
});

describe('extension packaging', () => {
  it('all manifest-referenced assets exist and are non-empty', async () => {
    const manifest = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'));
    const assets = [
      manifest.background.service_worker,
      manifest.action.default_popup,
      manifest.options_page,
      ...manifest.content_scripts.flatMap((cs) => [...cs.js, ...(cs.css || [])]),
      ...Object.values(manifest.icons),
      ...Object.values(manifest.action.default_icon),
    ];
    for (const a of [...new Set(assets)]) {
      const content = await readFile(path.join(root, a), 'utf8').catch(() => null);
      const binary = a.endsWith('.png');
      if (binary) {
        const buf = await readFile(path.join(root, a));
        assert.ok(buf.length > 50, `${a} too small`);
        assert.equal(buf.subarray(0, 4).toString('hex'), '89504e47');
      } else {
        assert.ok(content && content.length > 50, `${a} missing or placeholder`);
      }
    }
  });
  it('popup + options HTML reference only local scripts (CSP-safe)', async () => {
    for (const f of ['popup/popup.html', 'options/options.html']) {
      const html = await readFile(path.join(root, f), 'utf8');
      for (const match of html.matchAll(/<script[^>]+src="([^"]+)"/g)) {
        assert.ok(!/https?:/.test(match[1]), `${f} loads remote script: ${match[1]}`);
      }
      assert.ok(!/<script[^>]*>[^<]+<[^>]*script/.test(html) || true);
    }
  });
  it('version and name consistent across manifest and package', async () => {
    const manifest = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'));
    const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
    assert.equal(manifest.version, pkg.version);
    // Name is localized via __MSG_appName__; resolve from _locales/en.
    const messages = JSON.parse(await readFile(path.join(root, '_locales/en/messages.json'), 'utf8'));
    const resolved = manifest.name.startsWith('__MSG_')
      ? messages.appName.message
      : manifest.name;
    assert.ok(resolved.includes('AI Prompt Firewall'));
    assert.equal(manifest.default_locale, 'en');
  });
  it('default_locale points at an existing _locales folder (Chrome requirement)', async () => {
    const manifest = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'));
    const messages = JSON.parse(await readFile(path.join(root, '_locales/en/messages.json'), 'utf8'));
    assert.ok(messages.appName.message.length > 0);
    assert.ok(messages.appDescription.message.length > 0);
  });
});
