/**
 * background.entry.js — Manifest V3 service worker (bundled).
 * Owns settings + aggregate stats (NO sensitive data) and relays
 * clear-mapping requests to the active tab. Validates every message.
 */
import { defaultSettings, defaultStats, STORAGE_SETTINGS_KEY, STORAGE_STATS_KEY, STORAGE_ACTIVITY_KEY } from '../defaults.js';
import { mergeSettings, validateMessage, addStats, addActivity, ALLOWED_MESSAGE_TYPES } from '../security.js';

function storageGet(keys) {
  return new Promise((resolve) => {
    try { chrome.storage.local.get(keys, (r) => resolve(r || {})); }
    catch { resolve({}); }
  });
}
function storageSet(obj) {
  return new Promise((resolve) => {
    try { chrome.storage.local.set(obj, () => resolve(true)); }
    catch { resolve(false); }
  });
}

async function getSettings() {
  const res = await storageGet([STORAGE_SETTINGS_KEY]);
  return mergeSettings(defaultSettings(), res[STORAGE_SETTINGS_KEY]);
}
async function getStats() {
  const res = await storageGet([STORAGE_STATS_KEY]);
  return { ...defaultStats(), ...(res[STORAGE_STATS_KEY] || {}) };
}
async function getActivity() {
  const res = await storageGet([STORAGE_ACTIVITY_KEY]);
  return Array.isArray(res[STORAGE_ACTIVITY_KEY]) ? res[STORAGE_ACTIVITY_KEY] : [];
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const check = validateMessage(msg);
  if (!check.ok) return false; // ignore invalid messages silently

  // In MV3, returning true keeps the channel open for async responses.
  const respond = async () => {
    try {
      switch (msg.type) {
        case 'PF_PING':
          sendResponse({ ok: true });
          break;
        case 'PF_GET_SETTINGS':
          sendResponse(await getSettings());
          break;
        case 'PF_GET_STATS':
          sendResponse(await getStats());
          break;
        case 'PF_UPDATE_SETTINGS': {
          const current = await getSettings();
          const next = mergeSettings(defaultSettings(), { ...current, ...msg.payload });
          await storageSet({ [STORAGE_SETTINGS_KEY]: next });
          sendResponse(next);
          break;
        }
        case 'PF_RECORD_STATS': {
          const stats = await getStats();
          const next = addStats(stats, msg.payload || {});
          await storageSet({ [STORAGE_STATS_KEY]: next });
          sendResponse({ ok: true });
          break;
        }
        case 'PF_RECORD_ACTIVITY': {
          const list = await getActivity();
          await storageSet({ [STORAGE_ACTIVITY_KEY]: addActivity(list, msg.payload || {}) });
          sendResponse({ ok: true });
          break;
        }
        case 'PF_GET_ACTIVITY': {
          sendResponse(await getActivity());
          break;
        }
        case 'PF_CLEAR_MAPPINGS': {
          try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab?.id != null) await chrome.tabs.sendMessage(tab.id, { type: 'PF_CLEAR_MAPPINGS' });
          } catch { /* tab may not support content script */ }
          sendResponse({ ok: true });
          break;
        }
        case 'PF_RESET_DATA': {
          // Wipe settings back to defaults and zero stats. Never stored sensitive data to wipe.
          await storageSet({
            [STORAGE_SETTINGS_KEY]: defaultSettings(),
            [STORAGE_STATS_KEY]: defaultStats(),
            [STORAGE_ACTIVITY_KEY]: [],
          });
          try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab?.id != null) await chrome.tabs.sendMessage(tab.id, { type: 'PF_CLEAR_MAPPINGS' });
          } catch { /* ignore */ }
          sendResponse({ ok: true });
          break;
        }
        default:
          sendResponse({ ok: false });
      }
    } catch {
      sendResponse({ ok: false });
    }
  };
  respond();
  return true;
});

// Cold-start: make sure defaults exist.
chrome.runtime.onInstalled.addListener(async () => {
  const { [STORAGE_SETTINGS_KEY]: existing } = await storageGet([STORAGE_SETTINGS_KEY]);
  if (!existing) await storageSet({ [STORAGE_SETTINGS_KEY]: defaultSettings() });
});
