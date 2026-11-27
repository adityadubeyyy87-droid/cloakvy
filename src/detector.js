/**
 * detector.js — local-first sensitive-information detection engine.
 *
 * Design:
 *  - Modular RULES list. Each rule: { id, category, source, flags, confidence,
 *    validate?, valueGroup?, valueGroups?, nearby?, nearbyWindow? }
 *  - Fresh RegExp per scan (avoids lastIndex state bugs).
 *  - Candidates from all enabled rules are merged with overlap resolution:
 *    sort by start, then higher confidence, then longer span; greedily keep
 *    non-overlapping winners. Context-aware rules (password=…, Bearer …) mask
 *    only the secret sub-range via `valueGroups` (match.indices, `d` flag).
 *  - Shape fallbacks (card / Aadhaar / SSN) keep a firewall useful even when a
 *    checksum was mistyped — masking a look-alike is safer than leaking it.
 *  - No network, no telemetry. Pure + synchronous; linear-time regexes.
 */
import { luhnCheck, verhoeffCheck, isValidEmail, isValidPAN, isValidIPv4, isValidIPv6, isValidSSN, isValidPhone, isValidIBAN, stripNonDigits, isValidBase58Address, base58CheckVersion, isValidBech32Address, ethChecksumStatus } from './validators.js';
import { CATEGORY_MAP } from './defaults.js';
import { sanitizeFlags, validateCustomRule } from './security.js';

/** Provider key formats. Ordered most-specific → most-generic. */
const KEY_FORMATS = [
  'sk-proj-[A-Za-z0-9_\\-]{20,}',
  'sk-ant-[A-Za-z0-9_\\-]{20,}',
  'sk_(?:live|test)_[A-Za-z0-9]{16,}',
  '(?:pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}',
  'sk-[A-Za-z0-9_\\-]{20,}',
  'AKIA[0-9A-Z]{16}',
  'ASIA[0-9A-Z]{16}',
  'gh[pousr]_[A-Za-z0-9]{20,}',
  'github_pat_[A-Za-z0-9_]{20,}',
  'xox[baprs]-[A-Za-z0-9-]{10,}',
  'AIza[0-9A-Za-z_\\-]{30,}',
  'glpat-[A-Za-z0-9_\\-]{16,}',
  'glc_[A-Za-z0-9_\\-]{20,}',
  'hf_[A-Za-z0-9]{20,}',
  'pypi-[A-Za-z0-9_\\-]{20,}',
  'npm_[A-Za-z0-9]{30,}',
  'SG\\.[A-Za-z0-9_\\-]{20,}\\.[A-Za-z0-9_\\-]{30,}',
  'SK[0-9a-fA-F]{32}',
  '[MN][A-Za-z0-9]{23,30}\\.[A-Za-z0-9_\\-]{6,8}\\.[A-Za-z0-9_\\-]{27,40}',
  '[0-9]{8,10}:[A-Za-z0-9_\\-]{35}',
  'AC[a-f0-9]{32}',
  'shp(?:at|ca|pa)_[A-Za-z0-9]{20,}',
  'do[op]_v1_[a-f0-9]{40,}',
  'whsec_[A-Za-z0-9]{20,}',
];

/** Identifier prefix so `DB_PASSWORD`, `MY_API_KEY`, `config.apiKey` all match. */
const KEY_IDENT = '(?:[A-Za-z0-9]+[_.-]){0,3}';

/** Keywords that introduce a secret value (masked value only). */
const SECRET_KEYS = [
  'api[_-]?key', 'api[_-]?secret', 'access[_-]?token', 'auth[_-]?token',
  'refresh[_-]?token', 'id[_-]?token', 'session[_-]?token', 'token',
  'client[_-]?secret', 'secret(?:[_-]?key)?', 'private[_-]?key', 'signing[_-]?key',
  'encryption[_-]?key', 'master[_-]?key', 'access[_-]?key',
  'aws[_-]?secret[_-]?access[_-]?key', 'secret[_-]?access[_-]?key',
  'webhook[_-]?secret', 'authorization', 'x-api-key', 'x-auth-token',
];

/** Database / service URLs that embed credentials. */
const CREDENTIAL_URL_SCHEMES = [
  'postgres(?:ql)?', 'mysql', 'mariadb', 'mongodb(?:\\+srv)?', 'redis(?:s)?',
  'amqp(?:s)?', 'mssql', 'sqlserver', 'ftp', 'sftp', 'smb', 'ldaps?',
];

/**
 * Rule table. `source` is a RegExp source string.
 * Keep patterns free of nested quantifiers over character classes with
 * backtracking hazards; all are applied with flags `gd` (+ `i` where needed).
 */
const RULES = [
  {
    id: 'private_key',
    category: 'api_key',
    source: '-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\\s\\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----',
    flags: 'gd',
    confidence: 1.0,
  },
  {
    id: 'api_key_format',
    category: 'api_key',
    source: `\\b(?:${KEY_FORMATS.join('|')})\\b`,
    flags: 'gd',
    confidence: 0.98,
  },
  {
    id: 'jwt',
    category: 'auth_token',
    source: '\\beyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\b',
    flags: 'gd',
    confidence: 0.99,
  },
  {
    // Secret assignments: mask ONLY the captured value (quoted or bare).
    // Identifier prefixes (DB_, MY_, config.) and quoted JSON keys are allowed.
    id: 'secret_assignment',
    category: 'auth_token',
    source: `(?<![A-Za-z0-9_])${KEY_IDENT}(?:${SECRET_KEYS.join('|')})\\b["']?\\s*[:=]\\s*(?:"([^"\\n]{6,})"|'([^'\\n]{6,})'|([A-Za-z0-9_\\-\\.\\/\\+=]{6,}))`,
    flags: 'gid',
    confidence: 0.95,
    valueGroups: [1, 2, 3],
    trimTrailingPunct: 3,
  },
  {
    // Passwords: quoted values may contain spaces; bare values stop at whitespace.
    id: 'password_assignment',
    category: 'password',
    source: `(?<![A-Za-z0-9_])${KEY_IDENT}(?:password|passwd|pwd|passphrase|passcode|pin|pass)\\b["']?\\s*[:=]\\s*(?:"([^"\\n]{3,})"|'([^'\\n]{3,})'|(\\S{3,}))`,
    flags: 'gid',
    confidence: 0.93,
    valueGroups: [1, 2, 3],
    trimTrailingPunct: 3,
    // `pass = true` / `password: null` are code, not credentials.
    validate: (v) => !/^(?:true|false|null|undefined|none|nil|nan)$/i.test(v),
  },
  {
    id: 'bearer_token',
    category: 'auth_token',
    source: '\\bBearer\\s+(eyJ[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+){0,2}|[A-Za-z0-9_\\-\\.]{16,})',
    flags: 'gid',
    confidence: 0.94,
    valueGroup: 1,
  },
  {
    id: 'basic_auth',
    category: 'auth_token',
    source: '\\bBasic\\s+([A-Za-z0-9+/=]{16,})',
    flags: 'gid',
    confidence: 0.92,
    valueGroup: 1,
  },
  {
    // Whole DB URL (contains credentials).
    id: 'db_credential',
    category: 'password',
    source: `\\b(?:${CREDENTIAL_URL_SCHEMES.join('|')}):\\/\\/[^:\\s\\/]+:[^@\\s\\/]{2,}@[^\\s<>"')]+`,
    flags: 'gid',
    confidence: 0.96,
  },
  {
    // Any URL with embedded userinfo credentials (https://user:pass@host).
    id: 'url_credential',
    category: 'password',
    source: '\\b(?:https?|ftp|sftp|ssh):\\/\\/[^\\s\\/@]+:[^\\s\\/@]+@[^\\s<>"\')]+',
    flags: 'gid',
    confidence: 0.96,
  },
  {
    // Domestic bank account numbers, only with explicit context (avoids FP).
    id: 'bank_account_context',
    category: 'iban',
    source: '\\b(?:bank\\s+)?(?:a\\/c|acct|account)(?:\\s+(?:number|no\\.?|num(?:ber)?))?\\s*[:#-]?\\s*(\\d{9,18})\\b',
    flags: 'gid',
    confidence: 0.90,
    valueGroup: 1,
    validate: (v) => {
      const d = stripNonDigits(v);
      return d.length >= 9 && d.length <= 18 && !/^(\d)\1+$/.test(d) && !looksLikeYearList(v);
    },
  },
  {
    id: 'email',
    category: 'email',
    source: '[A-Za-z0-9._%+-]{1,64}@(?:[\\p{L}0-9-]{1,63}\\.){1,10}(?:[\\p{L}]{2,63}|xn--[A-Za-z0-9-]{2,59})',
    flags: 'gdu',
    confidence: 0.98,
    validate: (v) => isValidEmail(v),
  },
  {
    id: 'pan',
    category: 'pan',
    source: '\\b[A-Za-z]{3}[PCHFATBLJG][A-Za-z][0-9]{4}[A-Za-z]\\b',
    flags: 'gdi',
    confidence: 0.97,
    validate: (v) => isValidPAN(v),
  },
  {
    // Verhoeff-valid Aadhaar (authoritative).
    id: 'aadhaar_verhoeff',
    category: 'aadhaar',
    source: '\\b[2-9]\\d{3}[ \\-]?\\d{4}[ \\-]?\\d{4}\\b',
    flags: 'gd',
    confidence: 0.95,
    validate: (v) => {
      if (looksLikeYearList(v)) return false;
      const d = stripNonDigits(v);
      return /^\d{12}$/.test(d) && /^[2-9]/.test(d) && !/^(\d)\1{11}$/.test(d) && verhoeffCheck(d);
    },
  },
  {
    // Grouped 4-4-4 shape: still mask when a checksum was mistyped.
    id: 'aadhaar_shape',
    category: 'aadhaar',
    source: '\\b[2-9]\\d{3}[ \\-]\\d{4}[ \\-]\\d{4}\\b',
    flags: 'gd',
    confidence: 0.89,
    validate: (v) => {
      if (looksLikeYearList(v)) return false;
      const d = stripNonDigits(v);
      return /^\d{12}$/.test(d) && /^[2-9]/.test(d) && !/^(\d)\1{11}$/.test(d);
    },
  },
  {
    // Explicit context lets a bare 12-digit Aadhaar be masked.
    id: 'aadhaar_context',
    category: 'aadhaar',
    source: '\\b(?:aadhaar|aadhar|uidai|uid)\\b[^\\d]{0,15}(\\d{12}|\\d{4}[ \\-]\\d{4}[ \\-]\\d{4})',
    flags: 'gid',
    confidence: 0.90,
    valueGroup: 1,
    validate: (v) => {
      if (looksLikeYearList(v)) return false;
      const d = stripNonDigits(v);
      return /^\d{12}$/.test(d) && /^[2-9]/.test(d) && !/^(\d)\1{11}$/.test(d);
    },
  },
  {
    id: 'credit_card',
    category: 'credit_card',
    // 13–19 digits with optional single space/dash/dot separators.
    source: '\\b\\d(?:[ .-]?\\d){12,18}\\b',
    flags: 'gd',
    confidence: 0.97,
    validate: (v) => luhnCheck(stripNonDigits(v)),
  },
  {
    // Grouped card shape: masks card-like numbers even if Luhn was mistyped.
    id: 'card_shape',
    category: 'credit_card',
    source: '\\b(?:\\d{4}[ .-]\\d{4}[ .-]\\d{4}[ .-]\\d{1,4}|\\d{4}[ .-]\\d{6}[ .-]\\d{5})\\b',
    flags: 'gd',
    confidence: 0.89,
    validate: (v) => {
      if (looksLikeYearList(v)) return false;
      const d = stripNonDigits(v);
      return d.length >= 13 && d.length <= 19 && !/^(\d)\1+$/.test(d);
    },
  },
  {
    id: 'ssn',
    category: 'ssn',
    source: '\\b\\d{3}[- ]\\d{2}[- ]\\d{4}\\b',
    flags: 'gd',
    confidence: 0.90,
    validate: (v) => isValidSSN(v),
  },
  {
    // Explicit "ssn"/"social security" context allows a bare 9-digit value.
    id: 'ssn_context',
    category: 'ssn',
    source: '\\b(?:ssn|social security(?: number)?)\\b[^\\d]{0,12}(\\d{3}[- ]\\d{2}[- ]\\d{4}|\\d{9})',
    flags: 'gid',
    confidence: 0.92,
    valueGroup: 1,
    validate: (v) => isValidSSN(v),
  },
  {
    id: 'iban',
    category: 'iban',
    source: '\\b[A-Z]{2}\\d{2}[A-Z0-9]{11,30}\\b',
    flags: 'gdi',
    confidence: 0.94,
    validate: (v) => isValidIBAN(v),
  },
  {
    id: 'iban_grouped',
    category: 'iban',
    // Grouped form. The tail may be 1–3 chars because IBAN lengths vary
    // (e.g. FR 27 = 4-4-4-4-4-4-3, NO 15 = 4-4-4-3). Omitting the 3-char
    // tail caused a valid IBAN to be partially masked as a card/phone.
    source: '\\b[A-Z]{2}\\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?\\b',
    flags: 'gdi',
    confidence: 0.92,
    validate: (v) => isValidIBAN(v),
  },
  {
    id: 'eth_wallet',
    category: 'crypto',
    source: '\\b0[xX][a-fA-F0-9]{40}\\b',
    flags: 'gd',
    confidence: 0.93,
    // Reject mixed-case addresses whose EIP-55 checksum is wrong. All-lower or
    // all-upper addresses carry no checksum information and remain valid.
    validate: (v) => ethChecksumStatus(v) !== 'invalid',
  },
  {
    id: 'btc_bech32',
    category: 'crypto',
    // Bitcoin mainnet/testnet + Litecoin SegWit (bech32 / bech32m).
    source: '\\b(?:bc|tb|ltc)1[02-9ac-hj-np-z]{11,87}\\b',
    flags: 'gdi',
    confidence: 0.93,
    validate: (v) => isValidBech32Address(v),
  },
  {
    id: 'btc_base58',
    category: 'crypto',
    source: '\\b[13][1-9A-HJ-NP-Za-km-z]{25,34}\\b',
    flags: 'gd',
    confidence: 0.93,
    validate: (v) => isValidBase58Address(v),
  },
  {
    // Bitcoin testnet P2PKH (m/n) and P2SH (2).
    id: 'btc_testnet',
    category: 'crypto',
    source: '\\b[mn2][1-9A-HJ-NP-Za-km-z]{26,34}\\b',
    flags: 'gd',
    confidence: 0.92,
    validate: (v) => [0x6f, 0xc4].includes(base58CheckVersion(v)),
  },
  {
    // Litecoin Base58Check (L = P2PKH, M = P2SH).
    id: 'ltc_base58',
    category: 'crypto',
    source: '\\b[LM][1-9A-HJ-NP-Za-km-z]{26,34}\\b',
    flags: 'gd',
    confidence: 0.92,
    validate: (v) => [0x30, 0x32].includes(base58CheckVersion(v)),
  },
  {
    // Dogecoin Base58Check (version 0x1e, addresses start with D).
    id: 'doge_base58',
    category: 'crypto',
    source: '\\bD[1-9A-HJ-NP-Za-km-z]{26,34}\\b',
    flags: 'gd',
    confidence: 0.92,
    validate: (v) => base58CheckVersion(v) === 0x1e,
  },
  {
    // Tron Base58Check (version 0x41, addresses start with T).
    id: 'trx_base58',
    category: 'crypto',
    source: '\\bT[1-9A-HJ-NP-Za-km-z]{26,34}\\b',
    flags: 'gd',
    confidence: 0.92,
    validate: (v) => base58CheckVersion(v) === 0x41,
  },
  {
    // Solana addresses are plain Base58 with no checksum, so only mask them
    // when the surrounding text names the chain (avoids random-ID false positives).
    id: 'sol_wallet',
    category: 'crypto',
    source: '\\b(?:sol|solana)\\b[^\\n]{0,24}?\\b([1-9A-HJ-NP-Za-km-z]{32,44})\\b',
    flags: 'gdi',
    confidence: 0.88,
    valueGroup: 1,
  },
  {
    id: 'ipv6',
    category: 'ip',
    // Compressed forms (::1, fe80::1ff:fe23:4567) defeat \b anchors because ':'
    // is a non-word char; use lookaround instead. The IPv4 tail is matched as a
    // whole so an embedded address is never partially masked.
    source: '(?<![\\w.:-])(?:[0-9a-fA-F]{0,4}:){1,7}(?:[0-9a-fA-F]{1,4}|(?:\\d{1,3}\\.){3}\\d{1,3})(?![\\w:.-])',
    flags: 'gd',
    confidence: 0.90,
    validate: (v) => isValidIPv6(v) && v.includes(':') && v.length >= 2,
  },
  {
    id: 'ipv4',
    category: 'ip',
    source: '(?<![\\d.])(?:\\d{1,3}\\.){3}\\d{1,3}(?!\\.\\d)',
    flags: 'gd',
    confidence: 0.85,
    validate: (v) => isValidIPv4(v),
    // "version 1.2.3.4" / "v1.2.3.4" are release numbers, not addresses.
    skipIfBefore: (before) => /(?:^|[^a-z0-9])(?:version|ver|build|release|v)\s*[:=]?\s*$/i.test(before),
  },
  {
    // Phone: separators, country prefixes and (parenthesised) area codes.
    // Bounded separator run (6–22) keeps the regex linear on digit floods; the
    // validator does the real plausibility work.
    id: 'phone',
    category: 'phone',
    source: '(?<![\\w.])(?:(?:\\+|00)\\d{1,3}[\\s.\\-]?)?(?:\\(\\d{1,4}\\)[\\s.\\-]?)?\\d[\\d\\s.\\-()]{6,22}\\d(?![\\w])',
    flags: 'gd',
    confidence: 0.88,
    validate: (v) => {
      if (looksLikeYearList(v)) return false;
      // Must contain only digits, spaces, dashes, +, ( ) and at least 9 digits.
      if (!/^[+\d\s\-()]+$/.test(v)) return false;
      // A bare contiguous 12–15 digit run is far more likely to be an ID,
      // UUID fragment or account number than a phone number (phones of that
      // length are written with `+`/`00` or separators).
      if (/^\d{12,15}$/.test(v)) return false;
      let d = stripNonDigits(v);
      // International access prefix: 0044… is the same number as +44…
      if (d.startsWith('00') && d.length > 12) d = d.slice(2);
      if (d.length < 10 || d.length > 15) return false;
      return isValidPhone(d);
    },
    // ISBN / EAN / barcode / SKU identifiers are 13-digit look-alikes.
    skipIfBefore: (before) => /(?:^|[^a-z0-9])(?:isbn|issn|ean|upc|barcode|sku)\s*[:#-]?\s*$/i.test(before),
  },
];

/** True for "2024 2025 2026 2027"-style lists (not a card/Aadhaar). */
function looksLikeYearList(value) {
  const groups = String(value).split(/[ .-]/).filter(Boolean);
  return groups.length >= 3 && groups.every((g) => /^(?:19|20)\d{2}$/.test(g));
}

/**
 * A card/phone-shaped match can be a fragment of a space-grouped IBAN whose
 * final group is not a multiple of four (e.g. `FR76 3000 … 189`). Upgrade the
 * span to the whole IBAN so a sensitive value is never partially masked.
 */
function upgradeToIban(subject, start, end) {
  const before = subject.slice(Math.max(0, start - 10), start);
  const prefix = before.match(/([A-Z]{2}\d{2}[ ]?)$/);
  if (!prefix) return null;
  const s = start - prefix[1].length;
  let e = end;
  while (e < subject.length && /[A-Z0-9 ]/.test(subject[e])) {
    if (subject[e] === ' ' && subject[e + 1] === ' ') break;
    e++;
  }
  while (e > end && subject[e - 1] === ' ') e--;
  if (e <= end) return null;
  const value = subject.slice(s, e);
  return isValidIBAN(value) ? { start: s, end: e, value } : null;
}

/** True if the value is already a Cloakvy placeholder (prevents re-masking). */
const PLACEHOLDER_VALUE_RE = /^\[[A-Z][A-Z0-9_]*_\d+\]$/;
function isExistingPlaceholder(value) {
  return PLACEHOLDER_VALUE_RE.test(value);
}

/** First participating capture group from a list of group indexes. */
function pickValueGroup(match, groups) {
  if (!match.indices) return null;
  for (const g of groups) {
    const idx = match.indices[g];
    if (idx && match[g]) return { start: idx[0], end: idx[1], value: match[g], group: g };
  }
  return null;
}

/**
 * Detect sensitive spans in `text`.
 *
 * @param {string} text
 * @param {{enabledCategories?: Record<string, boolean>, customRules?: Array, minConfidence?: number, strict?: boolean}} [options]
 *        mode maps to options before call (Standard .85, Strict .70 + strict scan,
 *        Custom = user categories at .80). Strict additionally flags long
 *        opaque tokens (>= 20 chars of [A-Za-z0-9_-]) as probable secrets —
 *        the documented False-positive tradeoff of Strict mode.
 * @returns {Array<{id:string, category:string, label:string, start:number, end:number, value:string, confidence:number}>}
 *          Sorted by start, non-overlapping, no internal callers mutate input.
 */
export function detectSensitive(text, options = {}) {
  if (typeof text !== 'string' || text.length === 0) return [];
  // Guard: extremely long prompts — process in linear fashion; regexes are safe.
  // Cap scan length to avoid pathological main-thread work (1M chars).
  const subject = text.slice(0, 1_000_000);
  const enabled = options.enabledCategories;
  const isEnabled = (cat) => !enabled || enabled[cat] !== false;
  const minConf = typeof options.minConfidence === 'number' ? options.minConfidence : 0;

  const candidates = [];

  for (const rule of RULES) {
    if (!isEnabled(rule.category)) continue;
    let re;
    try {
      re = new RegExp(rule.source, rule.flags);
    } catch {
      continue; // broken rule never breaks detection
    }
    let m;
    while ((m = re.exec(subject)) !== null) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      let start = m.index;
      let end = m.index + m[0].length;
      let value = m[0];

      const groups = rule.valueGroups || (rule.valueGroup ? [rule.valueGroup] : null);
      if (groups) {
        const picked = pickValueGroup(m, groups);
        if (!picked) continue;
        start = picked.start;
        end = picked.end;
        value = picked.value;
        // Bare assignment values may swallow trailing sentence punctuation.
        if (rule.trimTrailingPunct && picked.group === rule.trimTrailingPunct) {
          // `!` and `?` are legitimate password characters, so only strip
          // separators that read as sentence punctuation.
          const trimmed = value.replace(/[.,;:]+$/, '');
          if (trimmed.length < 3) continue;
          end -= value.length - trimmed.length;
          value = trimmed;
        }
      }
      if (!value) continue;
      // Never re-mask our own placeholder (idempotent on already-masked text).
      if (isExistingPlaceholder(value)) continue;

      // Context gate: require a keyword within `nearbyWindow` chars before the match.
      if (rule.nearby) {
        const from = Math.max(0, start - (rule.nearbyWindow || 48));
        const before = subject.slice(from, start).toLowerCase();
        if (!rule.nearby.some((w) => before.includes(w))) continue;
      }

      // Negative context gate: skip version numbers, ISBNs, etc.
      if (rule.skipIfBefore) {
        const from = Math.max(0, start - 24);
        const before = subject.slice(from, start);
        try { if (rule.skipIfBefore(before)) continue; } catch { /* ignore */ }
      }

      if (rule.validate) {
        let ok = false;
        try { ok = rule.validate(value); } catch { ok = false; }
        if (!ok) continue;
      }
      if (rule.confidence < minConf) continue;
      const up = (rule.category === 'credit_card' || rule.category === 'phone')
        ? upgradeToIban(subject, start, end)
        : null;
      candidates.push({
        id: up ? 'iban_superset' : rule.id,
        category: up ? 'iban' : rule.category,
        label: CATEGORY_MAP[up ? 'iban' : rule.category]?.label ?? rule.category,
        start: up ? up.start : start,
        end: up ? up.end : end,
        value: up ? up.value : value,
        confidence: up ? 0.94 : rule.confidence,
      });
      // Safety: prevent infinite loops on zero-width matches via lastIndex advance is handled by flags g.
      if (re.lastIndex === m.index) re.lastIndex++;
    }
  }

  // Custom rules from settings (validated).
  const customs = Array.isArray(options.customRules) ? options.customRules : [];
  for (const cr of customs) {
    const v = validateCustomRule(cr);
    if (!v.ok) continue;
    const catLabel = String(cr.category || 'CUSTOM').toUpperCase();
    const catKey = CATEGORY_MAP[String(cr.category || '').toLowerCase()] ? String(cr.category).toLowerCase() : 'custom';
    let re;
    try { re = new RegExp(String(cr.pattern), sanitizeFlags(cr.flags)); } catch { continue; }
    if (!re.global) {
      try { re = new RegExp(String(cr.pattern), sanitizeFlags(cr.flags) + 'g'); } catch { continue; }
    }
    let m;
    while ((m = re.exec(subject)) !== null) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      if (isExistingPlaceholder(m[0])) continue;
      candidates.push({
        id: `custom:${String(cr.label).slice(0, 40)}`,
        category: catKey,
        label: String(cr.label).slice(0, 60),
        start: m.index,
        end: m.index + m[0].length,
        value: m[0],
        confidence: 0.80,
        customPrefix: catLabel,
      });
      if (re.lastIndex === m.index) re.lastIndex++;
    }
  }

  // Strict mode only: long opaque tokens are probable secrets. Kept behind
  // strict:true so Standard/Custom never pay the False-positive cost.
  if (options.strict === true && isEnabled('api_key')) {
    const re = new RegExp('\\b[A-Za-z0-9_-]{20,}\\b', 'gd');
    let m;
    while ((m = re.exec(subject)) !== null) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      // Skip plain English words (require a digit + mixed-case/secret signal).
      const hasDigit = /\d/.test(m[0]);
      const hasLower = /[a-z]/.test(m[0]);
      const hasUpper = /[A-Z]/.test(m[0]);
      if (!(hasDigit && (hasLower || hasUpper))) continue;
      candidates.push({
        id: 'strict_long_token',
        category: 'api_key',
        label: CATEGORY_MAP.api_key.label,
        start: m.index, end: m.index + m[0].length, value: m[0],
        confidence: 0.72,
      });
      if (re.lastIndex === m.index) re.lastIndex++;
    }
  }

  return resolveOverlaps(candidates);
}

/**
 * Overlap resolution: keep highest-confidence, then longest span at the same
 * start; discard any candidate that overlaps an already-kept span.
 * Also discards findings that touch/overlap a longer secret assignment (e.g.
 * a phone-like substring inside a JWT) because the enclosing span wins.
 */
export function resolveOverlaps(candidates) {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];
  const sorted = [...candidates].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return (b.end - b.start) - (a.end - a.start);
  });
  // Kept spans are sorted and non-overlapping, so only the last kept end can
  // overlap the next candidate. O(n log n) instead of O(n²) on large prompts.
  const kept = [];
  for (const c of sorted) {
    const last = kept.length ? kept[kept.length - 1] : null;
    if (last && c.start < last.end) continue;
    kept.push(c);
  }
  return kept;
}

export { RULES };

/** Security-mode presets mapping to detector options. */
export const MODE_PRESETS = {
  standard: { minConfidence: 0.85, strict: false },
  strict: { minConfidence: 0.70, strict: true },
  custom: { minConfidence: 0.80, strict: false },
};
