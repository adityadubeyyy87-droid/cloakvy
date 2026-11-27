/**
 * security.js — message validation, custom-rule validation and helpers.
 * Used by background, content, popup and options (bundled).
 */

export const ALLOWED_MESSAGE_TYPES = new Set([
  'PF_GET_SETTINGS',
  'PF_UPDATE_SETTINGS',
  'PF_GET_STATS',
  'PF_RECORD_STATS',
  'PF_RECORD_ACTIVITY',
  'PF_GET_ACTIVITY',
  'PF_CLEAR_MAPPINGS',
  'PF_RESET_DATA',
  'PF_PING',
]);

/** Minimum, safe deep-merge of user settings over defaults. Ignores unknown/unsafe keys. */
export function mergeSettings(defaults, stored) {
  if (!stored || typeof stored !== 'object') return structuredCloneSafe(defaults);
  const out = structuredCloneSafe(defaults);
  const boolKeys = ['protectionEnabled', 'maskingEnabled', 'restorationEnabled', 'autoMask', 'showToasts', 'showBadge'];
  for (const k of boolKeys) {
    if (typeof stored[k] === 'boolean') out[k] = stored[k];
  }
  if (stored.theme === 'light' || stored.theme === 'dark' || stored.theme === 'auto') out.theme = stored.theme;
  if (stored.mode === 'standard' || stored.mode === 'strict' || stored.mode === 'custom') out.mode = stored.mode;
  if (typeof stored.onboardingDone === 'boolean') out.onboardingDone = stored.onboardingDone;
  if (Array.isArray(stored.exclusions)) {
    out.exclusions = stored.exclusions
      .map((h) => String(h || '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].slice(0, 128))
      .filter((h) => /^[a-z0-9.-]+$/.test(h) && h.length >= 3)
      .slice(0, 20);
  }
  if (stored.categories && typeof stored.categories === 'object') {
    for (const k of Object.keys(defaults.categories)) {
      if (typeof stored.categories[k] === 'boolean') out.categories[k] = stored.categories[k];
    }
  }
  if (stored.sites && typeof stored.sites === 'object') {
    for (const k of Object.keys(defaults.sites)) {
      if (typeof stored.sites[k] === 'boolean') out.sites[k] = stored.sites[k];
    }
  }
  if (Array.isArray(stored.customRules)) {
    out.customRules = stored.customRules
      .filter((r) => validateCustomRule(r).ok)
      .map((r) => ({ id: r.id, label: String(r.label).slice(0, 60), pattern: r.pattern, flags: sanitizeFlags(r.flags), category: sanitizeCategory(r.category) }))
      .slice(0, 30); // cap custom rules
  }
  return out;
}

function structuredCloneSafe(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function sanitizeFlags(flags) {
  const allowed = new Set(['i', 'm', 's']);
  const out = new Set(['g']);
  for (const ch of String(flags || '')) {
    if (allowed.has(ch)) out.add(ch);
  }
  return [...out].join('');
}

export function sanitizeCategory(cat) {
  const c = String(cat || 'custom').toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 24) || 'CUSTOM';
  return c;
}

/**
 * Validate a custom detection rule {label, pattern, flags, category}.
 * Returns {ok, error?}. Rejects patterns over 500 chars, invalid regex,
 * backreference/backtracking hazards (very long quantifiers) and blank labels.
 */
export function validateCustomRule(rule) {
  if (!rule || typeof rule !== 'object') return { ok: false, error: 'Rule must be an object.' };
  const label = String(rule.label || '').trim();
  const pattern = String(rule.pattern || '').trim();
  if (!label) return { ok: false, error: 'Label is required.' };
  if (!pattern) return { ok: false, error: 'Pattern is required.' };
  if (pattern.length > 500) return { ok: false, error: 'Pattern must be 500 characters or fewer.' };
  if (/\{\d{3,},\}/.test(pattern)) return { ok: false, error: 'Pattern uses an excessively large quantifier.' };
  try {
    // eslint-disable-next-line no-new -- validate only
    new RegExp(pattern, sanitizeFlags(rule.flags));
  } catch (e) {
    return { ok: false, error: `Invalid regex: ${e.message}` };
  }
  return { ok: true };
}

/** Validate an incoming runtime message. Returns {ok, type, error?}. */
export function validateMessage(msg) {
  if (!msg || typeof msg !== 'object') return { ok: false, error: 'Message must be an object.' };
  if (typeof msg.type !== 'string' || !ALLOWED_MESSAGE_TYPES.has(msg.type)) {
    return { ok: false, error: 'Unknown message type.' };
  }
  if (msg.type === 'PF_RECORD_STATS') {
    const p = msg.payload;
    if (!p || typeof p !== 'object') return { ok: false, error: 'Stats payload required.' };
    for (const k of ['detected', 'protectedMessage', 'checked', 'restored']) {
      if (p[k] !== undefined && (!Number.isInteger(p[k]) || p[k] < 0 || p[k] > 100000)) {
        return { ok: false, error: `Invalid stats value: ${k}` };
      }
    }
  }
  if (msg.type === 'PF_UPDATE_SETTINGS') {
    if (!msg.payload || typeof msg.payload !== 'object') return { ok: false, error: 'Settings payload required.' };
  }
  if (msg.type === 'PF_RECORD_ACTIVITY') {
    const p = msg.payload;
    if (!p || typeof p !== 'object') return { ok: false, error: 'Activity payload required.' };
    if (typeof p.action !== 'string' || !/^[a-z_]{3,32}$/.test(p.action)) return { ok: false, error: 'Invalid action.' };
    if (!Number.isInteger(p.detected) || p.detected < 0 || p.detected > 1000) return { ok: false, error: 'Invalid detected count.' };
    if (typeof p.site !== 'string' || !/^[a-z_]{0,24}$/.test(p.site)) return { ok: false, error: 'Invalid site.' };
  }
  return { ok: true, type: msg.type };
}

/** Expand stats counters safely. */
export function addStats(stats, delta) {
  const next = { ...stats };
  for (const [key, deltaKey] of [
    ['detectedCount', 'detected'],
    ['protectedMessages', 'protectedMessage'],
    ['checkedMessages', 'checked'],
    ['restoredCount', 'restored'],
  ]) {
    const d = delta?.[deltaKey];
    if (Number.isInteger(d) && d > 0) next[key] = (next[key] || 0) + d;
  }
  next.lastUpdated = new Date().toISOString();
  return next;
}

/**
 * Append one privacy-safe activity entry: timestamp + site + action +
 * detection COUNT ONLY. Never values, never prompt text.
 * Caps at 50 entries (newest last). Returns the new list.
 */
export function addActivity(list, entry) {
  const arr = Array.isArray(list) ? list : [];
  const safe = {
    ts: typeof entry?.ts === 'string' && /^\d{4}-/.test(entry.ts) ? entry.ts : new Date().toISOString(),
    site: typeof entry?.site === 'string' ? entry.site.slice(0, 24) : 'unknown',
    action: typeof entry?.action === 'string' ? entry.action.slice(0, 32) : 'checked',
    detected: Number.isInteger(entry?.detected) && entry.detected >= 0 ? entry.detected : 0,
  };
  return [...arr, safe].slice(-50);
}

/** True when `hostname` matches an explicit user exclusion (exact or subdomain). */
export function isExcluded(hostname, exclusions) {
  const host = String(hostname || '').toLowerCase();
  if (!host) return false;
  return (exclusions || []).some((h) => host === h || host.endsWith('.' + h));
}
