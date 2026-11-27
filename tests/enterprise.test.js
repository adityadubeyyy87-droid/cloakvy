import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSensitive, MODE_PRESETS } from '../src/detector.js';
import { addActivity, isExcluded, validateMessage, mergeSettings } from '../src/security.js';
import { defaultSettings } from '../src/defaults.js';

describe('security modes', () => {
  it('MODE_PRESETS map to detector options', () => {
    assert.equal(MODE_PRESETS.standard.minConfidence, 0.85);
    assert.equal(MODE_PRESETS.strict.strict, true);
    assert.ok(MODE_PRESETS.custom.minConfidence > MODE_PRESETS.strict.minConfidence);
  });
  it('Strict flags long opaque tokens that Standard ignores', () => {
    const token = 'Ab12Cd34Ef56Gh78Ij90Kl12';
    const std = detectSensitive(`key ${token}`, { ...MODE_PRESETS.standard, enabledCategories: { api_key: true } });
    const strict = detectSensitive(`key ${token}`, { ...MODE_PRESETS.strict, enabledCategories: { api_key: true } });
    // Token is 24 chars, mixed case + digits: strict generic-token rule fires, standard does not.
    assert.ok(strict.some((f) => f.id === 'strict_long_token' && f.value === token));
    assert.ok(!std.some((f) => f.id === 'strict_long_token'));
  });
  it('Strict does not flag plain English long words', () => {
    const strict = detectSensitive('internationalisationdata', { ...MODE_PRESETS.strict, enabledCategories: { api_key: true } });
    assert.ok(!strict.some((f) => f.id === 'strict_long_token'));
  });
  it('minConfidence filters low-confidence rules from detection', () => {
    // IPv4 0.85: Standard 0.85 keeps it, a 0.99 threshold drops it.
    const high = detectSensitive('host 192.168.1.10', { minConfidence: 0.99 });
    assert.ok(!high.some((f) => f.category === 'ip'));
    const low = detectSensitive('host 192.168.1.10', { minConfidence: 0.85 });
    assert.ok(low.some((f) => f.category === 'ip'));
  });
});

describe('activity store (metadata only)', () => {
  it('addActivity caps at 50 and never stores values', () => {
    let list = [];
    for (let i = 0; i < 60; i++) list = addActivity(list, { site: 'chatgpt', action: 'masked', detected: 1, ts: new Date().toISOString() });
    assert.equal(list.length, 50);
    assert.ok(!JSON.stringify(list).includes('value'));
    assert.equal(list[0].action, 'masked');
    assert.equal(list[0].site, 'chatgpt');
  });
  it('activity message validation rejects bad payloads', () => {
    assert.equal(validateMessage({ type: 'PF_RECORD_ACTIVITY', payload: { action: 'masked', detected: 2, site: 'chatgpt' } }).ok, true);
    assert.equal(validateMessage({ type: 'PF_RECORD_ACTIVITY', payload: { action: 'masked;drop', detected: 2, site: 'chatgpt' } }).ok, false);
    assert.equal(validateMessage({ type: 'PF_GET_ACTIVITY' }).ok, true);
  });
});

describe('exclusions', () => {
  it('isExcluded matches exact + subdomain hosts', () => {
    assert.equal(isExcluded('intranet.example.com', ['intranet.example.com']), true);
    assert.equal(isExcluded('app.intranet.example.com', ['intranet.example.com']), true);
    assert.equal(isExcluded('chatgpt.com', ['intranet.example.com']), false);
    assert.equal(isExcluded('chatgpt.com', []), false);
  });
  it('mergeSettings sanitizes exclusions', () => {
    const merged = mergeSettings(defaultSettings(), { exclusions: ['https://EXAMPLE.com/path', 'bad_host!', 'ok.org'] });
    assert.deepEqual(merged.exclusions, ['example.com', 'ok.org']);
  });
  it('mergeSettings keeps mode + onboardingDone', () => {
    const merged = mergeSettings(defaultSettings(), { mode: 'strict', onboardingDone: true });
    assert.equal(merged.mode, 'strict');
    assert.equal(merged.onboardingDone, true);
  });
});
