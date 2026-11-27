/**
 * popup.entry.js — Extension popup dashboard (bundled).
 * Shows protection status, aggregate stats (never sensitive data), site
 * support and quick actions. All user text via textContent.
 */
import { defaultSettings, defaultStats, STORAGE_SETTINGS_KEY, STORAGE_STATS_KEY, STORAGE_ACTIVITY_KEY, SUPPORTED_SITES } from '../defaults.js';
import { mergeSettings } from '../security.js';

const $ = (id) => document.getElementById(id);

let settings = defaultSettings();
let stats = defaultStats();
let activity = [];

function send(type, payload) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ type, payload }, (res) => {
        if (chrome.runtime.lastError) resolve(null);
        else resolve(res);
      });
    } catch { resolve(null); }
  });
}

function loadFromStorage() {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get([STORAGE_SETTINGS_KEY, STORAGE_STATS_KEY, STORAGE_ACTIVITY_KEY], (res) => {
        if (res?.[STORAGE_SETTINGS_KEY]) settings = mergeSettings(defaultSettings(), res[STORAGE_SETTINGS_KEY]);
        if (res?.[STORAGE_STATS_KEY]) stats = { ...defaultStats(), ...res[STORAGE_STATS_KEY] };
        if (Array.isArray(res?.[STORAGE_ACTIVITY_KEY])) activity = res[STORAGE_ACTIVITY_KEY];
        resolve();
      });
    } catch { resolve(); }
  });
}

function persist() {
  try { chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: settings }); } catch { /* ignore */ }
}

function render() {
  const on = Boolean(settings.protectionEnabled && settings.maskingEnabled);
  $('status-dot').dataset.state = on ? 'on' : 'off';
  $('status-text').textContent = on ? 'Protection active' : 'Protection paused';
  $('toggle').checked = Boolean(settings.protectionEnabled);
  $('toggle-label').textContent = settings.protectionEnabled ? 'On' : 'Off';

  $('stat-detected').textContent = String(stats.detectedCount || 0);
  $('stat-protected').textContent = String(stats.protectedMessages || 0);
  $('stat-restored').textContent = String(stats.restoredCount || 0);
  $('stat-checked').textContent = String(stats.checkedMessages || 0);

  // Supported platforms list (static).
  $('sites').replaceChildren();
  for (const s of SUPPORTED_SITES) {
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'site-dot';
    dot.dataset.state = settings.sites[s.id] ? 'on' : 'off';
    li.append(dot, document.createTextNode(s.name));
    $('sites').appendChild(li);
  }

  // Current tab site.
  $('context').textContent = state.currentSite || 'No supported AI site detected on this tab.';

  const modeNames = { standard: 'Standard', strict: 'Strict', custom: 'Custom' };
  const modeHints = {
    standard: 'balanced detection',
    strict: 'aggressive scan (more false positives)',
    custom: 'your category choices apply',
  };
  $('mode-label').textContent = modeNames[settings.mode] || 'Standard';
  $('mode-hint').textContent = `— ${(modeHints[settings.mode] || modeHints.standard)} · change in Settings`;
  if ((settings.exclusions || []).length) {
    $('mode-hint').textContent += ` · ${settings.exclusions.length} site exception(s) active`;
  }

  // Onboarding (first run only).
  const ob = $('onboarding');
  if (ob) {
    const show = settings.onboardingDone !== true && stats.checkedMessages === 0;
    ob.hidden = !show;
  }

  // Recent activity (metadata only — counts, timestamps, site, action).
  const act = $('activity');
  act.replaceChildren();
  const recent = [...activity].slice(-4).reverse();
  if (!recent.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No events yet. Activity stores counts, never prompt text.';
    act.appendChild(li);
  } else {
    for (const e of recent) {
      const li = document.createElement('li');
      const left = document.createElement('span');
      left.textContent = `${e.site || 'unknown'} — ${e.action || 'checked'} (${e.detected ?? 0} item${(e.detected ?? 0) === 1 ? '' : 's'})`;
      const right = document.createElement('span');
      right.className = 'muted';
      try { right.textContent = new Date(e.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch { right.textContent = ''; }
      li.append(left, right);
      act.appendChild(li);
    }
  }

  const live = settings.restorationEnabled;
  $('restore-line').textContent = live
    ? 'Responses restore placeholders locally — originals never leave this device.'
    : 'Restoration is off — placeholders will stay visible in responses.';
}

const state = { currentSite: null };

async function detectActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) return;
    const host = new URL(tab.url).hostname;
    const hit = SUPPORTED_SITES.find((s) => s.hosts.some((h) => host === h || host.endsWith('.' + h)));
    state.currentSite = hit ? `Active tab: ${hit.name} is supported${settings.sites[hit.id] ? '' : ' (disabled in Settings)'}.` : 'This is not a supported AI site. Open ChatGPT, Claude, Gemini, Copilot or Perplexity to activate.';
  } catch { state.currentSite = 'Could not inspect the current tab.'; }
}

async function init() {
  await loadFromStorage();
  await detectActiveTab();
  render();

  // Live-refresh counters/activity while the popup is open (storage is the source of truth).
  try {
    chrome.storage.onChanged.addListener(async (changes, area) => {
      if (area !== 'local') return;
      let dirty = false;
      if (changes[STORAGE_SETTINGS_KEY]) { settings = mergeSettings(defaultSettings(), changes[STORAGE_SETTINGS_KEY].newValue); dirty = true; }
      if (changes[STORAGE_STATS_KEY]) { stats = { ...defaultStats(), ...(changes[STORAGE_STATS_KEY].newValue || {}) }; dirty = true; }
      if (changes[STORAGE_ACTIVITY_KEY]) { activity = Array.isArray(changes[STORAGE_ACTIVITY_KEY].newValue) ? changes[STORAGE_ACTIVITY_KEY].newValue : []; dirty = true; }
      if (dirty) render();
    });
  } catch { /* ignore */ }

  $('toggle').addEventListener('change', (e) => {
    settings.protectionEnabled = Boolean(e.target.checked);
    persist();
    send('PF_UPDATE_SETTINGS', { protectionEnabled: settings.protectionEnabled });
    render();
  });

  $('open-settings').addEventListener('click', () => {
    try { chrome.runtime.openOptionsPage(); } catch { /* ignore */ }
  });

  $('clear-mappings').addEventListener('click', async () => {
    const btn = $('clear-mappings');
    btn.disabled = true;
    await send('PF_CLEAR_MAPPINGS');
    btn.disabled = false;
    $('clear-feedback').textContent = 'Mappings cleared.';
    setTimeout(() => { $('clear-feedback').textContent = ''; }, 2500);
  });

  $('privacy-note').textContent = 'All detection, masking and restoration happens locally in your browser. No prompts, no sensitive data, no analytics leave this device.';

  const dismissOnboarding = () => {
    settings.onboardingDone = true;
    persist();
    send('PF_UPDATE_SETTINGS', { onboardingDone: true });
    render();
  };
  $('onboarding-start')?.addEventListener('click', dismissOnboarding);
  $('onboarding-settings')?.addEventListener('click', () => {
    dismissOnboarding();
    try { chrome.runtime.openOptionsPage(); } catch { /* ignore */ }
  });
}

document.addEventListener('DOMContentLoaded', init);
