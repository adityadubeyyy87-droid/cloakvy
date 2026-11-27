/**
 * options.entry.js — Settings page (bundled).
 * Category toggles, masking/restoration, per-site toggles, custom rules,
 * privacy info and data reset. All dynamic text via textContent.
 */
import { defaultSettings, CATEGORIES, SUPPORTED_SITES, STORAGE_SETTINGS_KEY } from '../defaults.js';
import { mergeSettings, validateCustomRule, sanitizeCategory } from '../security.js';
import { detectSensitive, MODE_PRESETS } from '../detector.js';
import { maskText, MappingStore } from '../mapper.js';

const $ = (id) => document.getElementById(id);
let settings = defaultSettings();

function load() {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get([STORAGE_SETTINGS_KEY], (res) => {
        if (res?.[STORAGE_SETTINGS_KEY]) settings = mergeSettings(defaultSettings(), res[STORAGE_SETTINGS_KEY]);
        resolve();
      });
    } catch { resolve(); }
  });
}
function persist() {
  try { chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: settings }); } catch { /* ignore */ }
  try { chrome.runtime.sendMessage({ type: 'PF_UPDATE_SETTINGS', payload: settings }); } catch { /* ignore */ }
}
function flash(msg, kind = 'saved') {
  const el = $('feedback');
  el.textContent = msg;
  el.dataset.kind = kind;
  setTimeout(() => { el.textContent = ''; }, 2600);
}

function renderCategories() {
  const wrap = $('categories');
  wrap.replaceChildren();
  for (const c of CATEGORIES) {
    const row = document.createElement('label');
    row.className = 'row';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.category = c.id;
    input.checked = Boolean(settings.categories[c.id]);
    input.addEventListener('change', () => {
      settings.categories[c.id] = input.checked;
      persist();
    });
    const text = document.createElement('span');
    const b = document.createElement('b');
    b.textContent = c.label;
    const d = document.createElement('small');
    d.textContent = c.description;
    text.append(b, document.createTextNode(' '), d);
    row.append(input, text);
    wrap.appendChild(row);
  }
}

// --- Test detection playground (local-only, never persisted) ---
const EXAMPLE_TEXT = [
  'Email john.doe@example.com, phone +1 (415) 555-2671.',
  'Card 4111 1111 1111 1111, Aadhaar 2345 6789 0124, PAN ABCPE1234F.',
  'SSN 123-45-6789, IP 192.168.1.10, IBAN GB82WEST12345698765432.',
  'API key sk-proj-1234567890abcdefghij, password="my secret pass".',
  'Wallet 0x52908400098527886E0F7030069857D2E4169EE7.',
  'Token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U.',
].join(' ');

function runDetectionTest() {
  const input = $('test-input');
  const summary = $('test-summary');
  const chips = $('test-chips');
  const preview = $('test-masked');
  if (!input || !summary || !chips || !preview) return;
  const text = input.value;
  chips.replaceChildren();
  if (!text.trim()) {
    summary.textContent = 'Paste some text first, or load the example.';
    preview.textContent = '';
    return;
  }
  const preset = MODE_PRESETS[settings.mode] || MODE_PRESETS.standard;
  let findings = [];
  try {
    findings = detectSensitive(text, {
      enabledCategories: settings.categories,
      customRules: settings.customRules,
      minConfidence: preset.minConfidence,
      strict: preset.strict,
    });
  } catch {
    summary.textContent = 'Detection failed — nothing was masked.';
    preview.textContent = '';
    return;
  }
  if (!findings.length) {
    summary.textContent = 'No valid sensitive data detected. Checksums are enforced: a PAN needs a valid 4th letter (P/C/H/F/A/T/B/L/J/G), an Aadhaar needs 12 digits, an SSN cannot be 000-00-0000, and an IP must have octets ≤ 255.';
    preview.textContent = text;
    return;
  }
  const store = new MappingStore('settings-preview');
  const { sanitized } = maskText(text, findings, store);
  summary.textContent = `Detected ${findings.length} item${findings.length === 1 ? '' : 's'} — masked below.`;
  for (const f of findings) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    const label = document.createElement('b');
    label.textContent = f.label;
    const value = document.createElement('code');
    value.textContent = f.value.length > 48 ? `${f.value.slice(0, 45)}…` : f.value;
    chip.append(label, value);
    chips.appendChild(chip);
  }
  preview.textContent = sanitized;
}

function renderSites() {
  const wrap = $('sites-options');
  wrap.replaceChildren();
  for (const s of SUPPORTED_SITES) {
    const row = document.createElement('label');
    row.className = 'row';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(settings.sites[s.id] !== false);
    input.addEventListener('change', () => {
      settings.sites[s.id] = input.checked;
      persist();
      flash(`${s.name} ${input.checked ? 'enabled' : 'disabled'}.`);
    });
    const text = document.createElement('span');
    text.textContent = s.name;
    row.append(input, text);
    wrap.appendChild(row);
  }
}

function renderCustomRules() {
  const list = $('custom-list');
  list.replaceChildren();
  if (!settings.customRules.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No custom rules yet. Add one below — patterns are validated locally and never executed remotely.';
    list.appendChild(empty);
  } else {
    for (const rule of settings.customRules) {
      const item = document.createElement('li');
      item.className = 'custom-item';
      const meta = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = rule.label;
      meta.append(b, document.createTextNode(` — /${rule.pattern}/${rule.flags}`));
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = 'Delete';
      del.className = 'danger';
      del.addEventListener('click', () => {
        settings.customRules = settings.customRules.filter((r) => r.id !== rule.id);
        persist();
        renderCustomRules();
        flash('Custom rule deleted.');
      });
      item.append(meta, del);
      list.appendChild(item);
    }
  }
}

function bindMainToggles() {
  const map = [
    ['protectionEnabled', 'opt-protection'],
    ['maskingEnabled', 'opt-masking'],
    ['restorationEnabled', 'opt-restoration'],
    ['autoMask', 'opt-auto'],
    ['showToasts', 'opt-toasts'],
    ['showBadge', 'opt-badge'],
  ];
  for (const [key, id] of map) {
    const el = $(id);
    el.checked = Boolean(settings[key]);
    el.addEventListener('change', () => { settings[key] = el.checked; persist(); });
  }
  const theme = $('opt-theme');
  theme.value = settings.theme || 'auto';
  theme.addEventListener('change', () => { settings.theme = theme.value; persist(); applyTheme(); });

  const mode = $('opt-mode');
  if (mode) {
    mode.value = settings.mode || 'standard';
    mode.addEventListener('change', () => {
      settings.mode = mode.value;
      persist();
      flash(`Security mode: ${mode.value[0].toUpperCase() + mode.value.slice(1)}.`);
    });
  }
  const ex = $('opt-exclusions');
  if (ex) {
    ex.value = (settings.exclusions || []).join('\n');
    ex.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('save-exclusions').click(); });
  }
}

function applyTheme() {
  const t = settings.theme || 'auto';
  document.documentElement.dataset.theme = t;
}

async function init() {
  await load();
  applyTheme();
  bindMainToggles();
  renderCategories();
  renderSites();
  renderCustomRules();

  $('test-run')?.addEventListener('click', runDetectionTest);
  $('test-example')?.addEventListener('click', () => {
    const input = $('test-input');
    if (input) input.value = EXAMPLE_TEXT;
    runDetectionTest();
  });
  $('test-copy')?.addEventListener('click', async () => {
    const input = $('test-input');
    if (input) input.value = EXAMPLE_TEXT;
    try {
      await navigator.clipboard.writeText(EXAMPLE_TEXT);
      $('test-summary').textContent = 'Test prompt copied — paste it into a supported AI chat and press Enter.';
    } catch {
      if (input) { input.focus(); input.select(); }
      $('test-summary').textContent = 'Prompt selected — press Ctrl+C to copy.';
    }
  });
  $('test-clear')?.addEventListener('click', () => {
    const input = $('test-input');
    if (input) { input.value = ''; input.focus(); }
    $('test-summary').textContent = '';
    $('test-chips').replaceChildren();
    $('test-masked').textContent = '';
  });
  $('test-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runDetectionTest(); }
  });

  $('add-rule').addEventListener('click', () => {
    const rule = {
      id: `custom-${Date.now().toString(36)}`,
      label: $('rule-label').value.trim(),
      pattern: $('rule-pattern').value.trim(),
      flags: $('rule-flags').value.trim() || 'i',
      category: sanitizeCategory($('rule-category').value || 'CUSTOM'),
    };
    const check = validateCustomRule(rule);
    $('rule-error').textContent = check.ok ? '' : check.error;
    if (!check.ok) return;
    settings.customRules = [...settings.customRules, rule].slice(0, 30);
    persist();
    $('rule-label').value = '';
    $('rule-pattern').value = '';
    renderCustomRules();
    flash('Custom rule added.');
  });

  $('save-exclusions')?.addEventListener('click', () => {
    const lines = $('opt-exclusions').value.split('\n').map((s) => s.trim()).filter(Boolean);
    settings.exclusions = lines;
    persist(); // background validates + sanitizes hosts
    flash(`Saved ${lines.length} exclusion${lines.length === 1 ? '' : 's'} (explicit pauses — badge shows OFF there).`);
  });

  $('reset-defaults').addEventListener('click', () => {
    settings = defaultSettings();
    persist();
    applyTheme();
    bindMainToggles();
    renderCategories();
    renderSites();
    renderCustomRules();
    flash('Defaults restored.');
  });

  $('reset-data').addEventListener('click', async () => {
    try { await chrome.runtime.sendMessage({ type: 'PF_RESET_DATA' }); } catch { /* ignore */ }
    settings = defaultSettings();
    persist();
    applyTheme();
    bindMainToggles();
    renderCategories();
    renderSites();
    renderCustomRules();
    flash('Protection data reset. Stats zeroed; mappings cleared.');
  });
}

document.addEventListener('DOMContentLoaded', init);
