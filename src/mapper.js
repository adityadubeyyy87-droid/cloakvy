/**
 * mapper.js — masking + restoration + per-conversation mapping stores.
 *
 * Security invariants:
 *  - Original values live ONLY in memory (MappingStore), never in disk storage.
 *  - Mappings are isolated per conversation key; clearAll() wipes everything.
 *  - Restorables: only exact placeholder tokens present in the store.
 *  - Incomplete streaming tokens (missing closing "]") are left alone.
 */
import { CATEGORY_MAP } from './defaults.js';

/** Derive a stable isolation key from a URL (host + pathname, no query tokens). */
export function deriveConversationKey(urlLike) {
  try {
    const u = new URL(String(urlLike));
    // Strip query string (may contain secrets); keep host + pathname only.
    return `${u.host}${u.pathname}`;
  } catch {
    return String(urlLike || 'default').slice(0, 256);
  }
}

export class MappingStore {
  constructor(key = 'default') {
    this.key = String(key);
    this.map = new Map(); // placeholder -> {original, category, id}
    this.byOriginal = new Map(); // category + '\0' + original -> placeholder (dedup repeats)
    this.counters = new Map(); // prefix -> last number
    this.size = 0;
  }

  prefixFor(finding) {
    if (finding.customPrefix) return String(finding.customPrefix).toUpperCase();
    return CATEGORY_MAP[finding.category]?.prefix ?? String(finding.category || 'CUSTOM').toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  }

  /**
   * Add or reuse a mapping for `value`. Returns placeholder like [EMAIL_1].
   * Reuses the same placeholder for identical (category, value) pairs so
   * repeated sensitive values stay consistent within a conversation.
   */
  add(value, finding) {
    const prefix = this.prefixFor(finding);
    const dedupKey = `${finding.category}\0${value}`;
    if (this.byOriginal.has(dedupKey)) return this.byOriginal.get(dedupKey);
    // Avoid colliding with a placeholder already present as literal text:
    let n = (this.counters.get(prefix) || 0) + 1;
    let placeholder = `[${prefix}_${n}]`;
    while (this.map.has(placeholder)) { n++; placeholder = `[${prefix}_${n}]`; }
    this.counters.set(prefix, n);
    this.map.set(placeholder, { original: value, category: finding.category, id: finding.id });
    this.byOriginal.set(dedupKey, placeholder);
    this.size = this.map.size;
    return placeholder;
  }

  get(placeholder) {
    return this.map.get(placeholder) || null;
  }

  has(placeholder) {
    return this.map.has(placeholder);
  }

  clear() {
    this.map.clear();
    this.byOriginal.clear();
    this.counters.clear();
    this.size = 0;
  }

  /** Snapshot of placeholders (for restoration scanning). */
  placeholders() {
    return [...this.map.keys()];
  }
}

/** Manager holding one store per conversation. Conversation isolation lives here. */
export class ConversationManager {
  constructor() {
    this.stores = new Map();
  }

  getStore(key) {
    const k = String(key || 'default');
    if (!this.stores.has(k)) this.stores.set(k, new MappingStore(k));
    return this.stores.get(k);
  }

  clearConversation(key) {
    const k = String(key || 'default');
    this.stores.delete(k);
  }

  clearAll() {
    for (const s of this.stores.values()) s.clear();
    this.stores.clear();
  }

  get size() { return this.stores.size; }
}

/**
 * Replace findings in `text` with placeholders recorded in `store`.
 * Findings must be non-overlapping and sorted by start (detectSensitive guarantees).
 * @returns {{sanitized:string, added:number, placeholders:string[]}}
 */
export function maskText(text, findings, store) {
  if (typeof text !== 'string' || !Array.isArray(findings) || findings.length === 0) {
    return { sanitized: text, added: 0, placeholders: [] };
  }
  const sorted = [...findings].sort((a, b) => a.start - b.start);
  const placeholders = [];
  let added = 0;
  let out = '';
  let cursor = 0;
  for (const f of sorted) {
    if (f.start < cursor) continue; // overlap guard (defensive)
    // Integrity guard: never splice a span whose offsets do not match the
    // source text (stale findings from an edited prompt would corrupt output).
    if (!Number.isInteger(f.start) || !Number.isInteger(f.end)) continue;
    if (f.start < 0 || f.end > text.length || f.end <= f.start) continue;
    if (text.slice(f.start, f.end) !== f.value) continue;
    const beforeSize = store.size;
    const ph = store.add(f.value, f);
    if (store.size > beforeSize) added++;
    out += text.slice(cursor, f.start) + ph;
    cursor = f.end;
    placeholders.push(ph);
  }
  out += text.slice(cursor);
  return { sanitized: out, added, placeholders };
}

const PLACEHOLDER_RE = /\[([A-Z][A-Z0-9_]*_\d+)\]/g;

/**
 * Restore exact placeholders in `text` using `store`.
 * @returns {{restored:string, count:number}}
 */
export function restoreText(text, store) {
  if (typeof text !== 'string' || !store) return { restored: text, count: 0 };
  let count = 0;
  const restored = text.replace(PLACEHOLDER_RE, (whole, inner) => {
    const placeholder = `[${inner}]`;
    const entry = store.get(placeholder);
    if (!entry) return whole; // unknown / expired mapping — leave untouched
    count++;
    return entry.original;
  });
  return { restored, count };
}

/** True if `text` contains a complete, known placeholder (for streaming checks). */
export function containsKnownPlaceholder(text, store) {
  if (typeof text !== 'string' || !store) return false;
  PLACEHOLDER_RE.lastIndex = 0;
  let m;
  while ((m = PLACEHOLDER_RE.exec(text)) !== null) {
    if (store.has(`[${m[1]}]`)) return true;
  }
  return false;
}
