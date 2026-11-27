#!/usr/bin/env node
/**
 * tools/audit.mjs — executable accuracy audit for the detection engine.
 *
 * What it does (no browser, no network):
 *   1. Generates synthetic known-valid values with independent encoders
 *      (Luhn, Verhoeff, ISO-13616 mod-97, Base58Check, bech32/bech32m, EIP-55).
 *   2. Generates known-invalid mutations and ordinary look-alikes.
 *   3. Runs every case through the real `detectSensitive` engine.
 *   4. Compares expected vs actual, computes TP/FP/FN + precision/recall/F1
 *      per category and overall.
 *   5. Exercises repeated values, a mixed-content document, masking and
 *      restoration, and idempotency.
 *   6. Writes `reports/accuracy-report.json` (machine readable).
 *   7. Exits non-zero when a threshold or critical invariant regresses.
 *
 * Usage: node tools/audit.mjs [--quiet]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectSensitive } from '../src/detector.js';
import { sha256Bytes, keccak256Hex } from '../src/validators.js';
import { MappingStore, maskText, restoreText } from '../src/mapper.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPTS = { minConfidence: 0.85, strict: false };

/* ------------------------------------------------------------------ *
 * Deterministic PRNG (same report on every run)
 * ------------------------------------------------------------------ */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(0x5eed1234);
const rint = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (arr) => arr[rint(0, arr.length - 1)];
const digits = (n) => Array.from({ length: n }, () => rint(0, 9)).join('');
const alnum = (n) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length: n }, () => chars[rint(0, chars.length - 1)]).join('');
};
const upperAlnum = (n) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from({ length: n }, () => chars[rint(0, chars.length - 1)]).join('');
};
const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[rint(0, 15)]).join('');

/* ------------------------------------------------------------------ *
 * Independent reference encoders
 * ------------------------------------------------------------------ */
function luhnCheckDigit(payload) {
  let sum = 0;
  let dbl = true;
  for (let i = payload.length - 1; i >= 0; i--) {
    let d = Number(payload[i]);
    if (dbl) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    dbl = !dbl;
  }
  return String((10 - (sum % 10)) % 10);
}

const V_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const V_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
const V_INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];
function verhoeffCheckDigit(payload) {
  let c = 0;
  for (let i = 0; i < payload.length; i++) {
    c = V_D[c][V_P[(i + 1) % 8][Number(payload[payload.length - 1 - i])]];
  }
  return String(V_INV[c]);
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58Encode(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = '';
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; }
  for (const b of bytes) { if (b !== 0) break; out = '1' + out; }
  return out;
}
function base58Check(version, payload) {
  const data = new Uint8Array(21);
  data[0] = version;
  data.set(payload, 1);
  const checksum = sha256Bytes(sha256Bytes(data)).subarray(0, 4);
  const full = new Uint8Array(25);
  full.set(data);
  full.set(checksum, 21);
  return base58Encode(full);
}

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32M_CONST = 0x2bc830a3;
function bech32Polymod(values) {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= GEN[i];
  }
  return chk >>> 0;
}
function hrpExpand(hrp) {
  const out = [];
  for (const ch of hrp) out.push(ch.charCodeAt(0) >> 5);
  out.push(0);
  for (const ch of hrp) out.push(ch.charCodeAt(0) & 31);
  return out;
}
function convertBits(data, from, to) {
  let acc = 0;
  let bits = 0;
  const out = [];
  for (const v of data) {
    acc = (acc << from) | v;
    bits += from;
    while (bits >= to) { bits -= to; out.push((acc >> bits) & ((1 << to) - 1)); }
  }
  if (bits > 0) out.push((acc << (to - bits)) & ((1 << to) - 1));
  return out;
}
function segwitAddress(hrp, version, program) {
  const data = [version, ...convertBits(program, 8, 5)];
  const constant = version === 0 ? 1 : BECH32M_CONST;
  const pm = bech32Polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ constant;
  const checksum = [0, 1, 2, 3, 4, 5].map((i) => (pm >>> (5 * (5 - i))) & 31);
  return `${hrp}1${[...data, ...checksum].map((x) => BECH32_CHARSET[x]).join('')}`;
}

function mod97(s) {
  let r = 0;
  for (const ch of s) {
    const c = ch >= 'A' && ch <= 'Z' ? ch.charCodeAt(0) - 55 : ch.charCodeAt(0) - 48;
    r = (r * (c > 9 ? 100 : 10) + c) % 97;
  }
  return r;
}
function makeIban(country, bban) {
  const check = String(98 - mod97(bban + country + '00')).padStart(2, '0');
  return `${country}${check}${bban}`;
}

function eip55(lowerHex) {
  const hash = keccak256Hex(lowerHex);
  let out = '0x';
  for (let i = 0; i < 40; i++) {
    const ch = lowerHex[i];
    out += /[a-f]/.test(ch) && parseInt(hash[i], 16) >= 8 ? ch.toUpperCase() : ch;
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Case generation
 * ------------------------------------------------------------------ */
const positives = [];
function add(category, text, value) {
  positives.push({ category, text, value });
}

const IBAN_COUNTRIES = [
  ['GB', 22], ['DE', 22], ['FR', 27], ['NL', 18], ['ES', 24],
  ['IT', 27], ['NO', 15], ['LV', 21], ['CH', 21], ['AE', 23],
];

function genEmail() {
  const e1 = `user${rint(1, 99)}.test+tag@mail${rint(1, 9)}.example.co.uk`;
  add('email', `contact ${e1}`, e1);
  const e2 = `UPPER${rint(1, 9)}@EXAMPLE.COM`;
  add('email', `MAIL ${e2}`, e2);
  const idn = `user${rint(1, 9)}@例子.中国`;
  add('email', `mail ${idn}`, idn);
}

function genPhone() {
  const a = `+1 (${rint(2, 9)}${digits(2)}) ${digits(3)}-${digits(4)}`;
  add('phone', `call ${a}`, a);
  const b = `+91 ${rint(6, 9)}${digits(4)} ${digits(5)}`;
  add('phone', `call ${b}`, b);
  const c = `+44 20 ${digits(4)} ${digits(4)}`;
  add('phone', `call ${c}`, c);
  const d = `00${rint(1, 9)}${digits(1)} ${digits(3)} ${digits(3)} ${digits(4)}`;
  add('phone', `call ${d}`, d);
  const e = `(${rint(2, 9)}${digits(2)}) ${digits(3)}-${digits(4)}`;
  add('phone', `call ${e}`, e);
}

function genCard() {
  for (const prefix of ['4', '5', '37', '6011']) {
    const len = prefix === '37' ? 15 : 16;
    const payload = prefix + digits(len - prefix.length - 1);
    const full = payload + luhnCheckDigit(payload);
    const grouped = full.replace(/(.{4})/g, '$1 ').trim();
    add('credit_card', `card ${full}`, full);
    if (grouped !== full) add('credit_card', `card ${grouped}`, grouped);
  }
}

function genAadhaar() {
  const payload = String(rint(2, 9)) + digits(10);
  const full = payload + verhoeffCheckDigit(payload);
  add('aadhaar', `aadhaar ${full}`, full);
  const grouped = `${full.slice(0, 4)} ${full.slice(4, 8)} ${full.slice(8)}`;
  add('aadhaar', `aadhaar ${grouped}`, grouped);
}

function genPan() {
  const holder = pick(['P', 'C', 'H', 'F', 'A', 'T', 'B', 'L', 'J', 'G']);
  const pan = `${upperAlnum(3).replace(/[0-9]/g, 'A')}${holder}${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[rint(0, 25)]}${digits(4)}${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[rint(0, 25)]}`;
  add('pan', `pan ${pan}`, pan);
}

function genIp() {
  const v4 = `10.${rint(0, 255)}.${rint(0, 255)}.${rint(1, 254)}`;
  add('ip', `host ${v4}`, v4);
  const v6 = `2001:db8::${hex(rint(1, 4))}`;
  add('ip', `host ${v6}`, v6);
  const mapped = `::ffff:192.168.${rint(0, 255)}.${rint(1, 254)}`;
  add('ip', `host ${mapped}`, mapped);
}

function genIban() {
  for (const [country, len] of IBAN_COUNTRIES) {
    const bban = digits(len - 4);
    const iban = makeIban(country, bban);
    add('iban', `iban ${iban}`, iban);
    const grouped = iban.replace(/(.{4})/g, '$1 ').trim();
    add('iban', `iban ${grouped}`, grouped);
  }
}

function genCrypto() {
  const eth = `0x${hex(40)}`;
  add('crypto', `wallet ${eth}`, eth);
  const mixed = eip55(hex(40));
  add('crypto', `wallet ${mixed}`, mixed);

  const payload = new Uint8Array(20);
  for (let i = 0; i < 20; i++) payload[i] = rint(0, 255);
  for (const version of [0x00, 0x05, 0x6f, 0xc4, 0x30, 0x32, 0x1e, 0x41]) {
    const addr = base58Check(version, payload);
    add('crypto', `wallet ${addr}`, addr);
  }

  const prog20 = new Uint8Array(20);
  for (let i = 0; i < 20; i++) prog20[i] = rint(0, 255);
  for (const hrp of ['bc', 'tb', 'ltc']) {
    const addr = segwitAddress(hrp, 0, prog20);
    add('crypto', `wallet ${addr}`, addr);
  }
  const prog32 = new Uint8Array(32);
  for (let i = 0; i < 32; i++) prog32[i] = rint(0, 255);
  const taproot = segwitAddress('bc', 1, prog32);
  add('crypto', `wallet ${taproot}`, taproot);

  const solBytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) solBytes[i] = rint(1, 255);
  const sol = base58Encode(solBytes).slice(0, 44);
  add('crypto', `solana wallet ${sol}`, sol);
}

function genApiKey() {
  const cases = [
    `sk-proj-${alnum(32)}`,
    `sk-ant-api03-${alnum(24)}`,
    `sk_live_${alnum(24)}`,
    `pk_test_${alnum(24)}`,
    `AKIA${upperAlnum(16)}`,
    `ASIA${upperAlnum(16)}`,
    `ghp_${alnum(36)}`,
    `github_pat_${alnum(30)}`,
    `xoxb-${digits(12)}-${digits(12)}-${alnum(24)}`,
    `AIza${alnum(35)}`,
    `glpat-${alnum(20)}`,
    `hf_${alnum(24)}`,
    `pypi-${alnum(24)}`,
    `npm_${alnum(36)}`,
    `SG.${alnum(22)}.${alnum(43)}`,
    `SK${hex(32)}`,
    `M${alnum(23)}.${alnum(6)}.${alnum(27)}`,
    `AC${hex(32)}`,
    `shpat_${alnum(24)}`,
    `doo_v1_${hex(40)}`,
    `whsec_${alnum(24)}`,
  ];
  for (const key of cases) add('api_key', `key ${key}`, key);
}

function genAuthToken() {
  const jwt = `eyJ${alnum(12)}.${alnum(12)}.${alnum(12)}`;
  add('auth_token', `jwt ${jwt}`, jwt);
  const bearer = alnum(20);
  add('auth_token', `header Bearer ${bearer}`, bearer);
  const basic = `${alnum(16)}==`;
  add('auth_token', `header Basic ${basic}`, basic);
  const access = alnum(16);
  add('auth_token', `access_token=${access}`, access);
  const session = alnum(12);
  add('auth_token', `session_token: "${session}"`, session);
  const client = alnum(16);
  add('auth_token', `{"client_secret": "${client}"}`, client);
}

function genPassword() {
  const p1 = `Hunter${rint(10, 99)}!`;
  add('password', `password=${p1}`, p1);
  const p2 = `S3cret${rint(10, 99)}`;
  add('password', `DB_PASSWORD=${p2}`, p2);
  const p3 = `quoted secret ${rint(10, 99)}`;
  add('password', `{"password": "${p3}"}`, p3);
  const p4 = `Sup3r${rint(10, 99)}`;
  add('password', `DATABASE_PASSWORD=${p4}`, p4);
  const user = `admin${rint(1, 9)}`;
  const pass = `p${alnum(12)}`;
  const url = `postgres://${user}:${pass}@db.example.com:5432/app`;
  add('password', url, url);
  const web = `https://${user}:${pass}@example.com`;
  add('password', `visit ${web}`, web);
}

function genSsn() {
  const area = String(rint(1, 899)).padStart(3, '0');
  const group = String(rint(1, 99)).padStart(2, '0');
  const serial = String(rint(1, 9999)).padStart(4, '0');
  const dashed = `${area}-${group}-${serial}`;
  add('ssn', `ssn ${dashed}`, dashed);
  const spaced = `${area} ${group} ${serial}`;
  add('ssn', `ssn ${spaced}`, spaced);
  add('ssn', `SSN: ${area}${group}${serial}`, `${area}${group}${serial}`);
}

/* Known-invalid mutations and ordinary look-alikes. */
const negatives = [];
function neg(text) { negatives.push(text); }

function genNegativeMutations() {
  // Tampered card (compact, so the grouped shape fallback does not apply).
  const cardPayload = '4' + digits(14);
  const card = cardPayload + luhnCheckDigit(cardPayload);
  const badCard = card.slice(0, -1) + String((Number(card.slice(-1)) + 1) % 10);
  neg(`card ${badCard}`);

  // Tampered Aadhaar (compact, no context keyword).
  const aadhaarPayload = String(rint(2, 9)) + digits(10);
  const aadhaar = aadhaarPayload + verhoeffCheckDigit(aadhaarPayload);
  const badAadhaar = aadhaar.slice(0, -1) + String((Number(aadhaar.slice(-1)) + 1) % 10);
  neg(`number ${badAadhaar}`);

  // Tampered IBAN.
  const iban = makeIban('GB', `WEST${digits(14)}`);
  neg(`iban ${iban.slice(0, -1)}${(Number(iban.slice(-1)) + 1) % 10}`);

  // Tampered Base58Check.
  const payload = new Uint8Array(20);
  for (let i = 0; i < 20; i++) payload[i] = rint(0, 255);
  const btc = base58Check(0x00, payload);
  neg(`wallet ${btc.slice(0, -1)}${btc.slice(-1) === '2' ? '3' : '2'}`);

  // Mixed-case ETH with a broken EIP-55 checksum.
  const eth = `0x${hex(40)}`;
  const mixed = eip55(eth);
  const broken = mixed.slice(0, -1) + (mixed.slice(-1) === mixed.slice(-1).toUpperCase()
    ? mixed.slice(-1).toLowerCase()
    : mixed.slice(-1).toUpperCase());
  neg(`wallet ${broken}`);

  // Invalid PAN holder type (D is not a valid category).
  neg(`pan ABCDE${digits(4)}F`);

  // Invalid SSN ranges.
  neg('ssn 000-12-3456');
  neg('ssn 666-12-3456');
  neg('ssn 900-12-3456');
  neg('ssn 123-00-4567');
  neg('ssn 123-45-0000');

  // Out-of-range IPs.
  neg('ip 999.999.999.999');
  neg('ip 256.1.1.1');
  neg('ip 2001:db8:::1');

  // Ordinary values that must never be masked.
  for (const text of [
    '45',
    '2026',
    '25°C',
    '123456',
    'ABC123',
    '2.4.1',
    'Alex',
    '15 November 2026',
    'order 1234567890123456',
    'ISBN 9783161484100',
    'version 1.2.3.4',
    '2024 2025 2026 2027',
    '2024.2025.2026.2027',
    'pass = true',
    'password: null',
    '[EMAIL_1]',
    'SKU-12345',
    '1.2.3.4.5',
    '550e8400-e29b-41d4-a716-446655440000',
    '52908400098527886e0f7030069857d2e4169ee7',
    'not_an_api_key',
    'the api key is not configured',
    'abc@def',
    'john@example..com',
    '2024-06-15',
  ]) neg(text);
}

/* ------------------------------------------------------------------ *
 * Run cases
 * ------------------------------------------------------------------ */
function runPositive(c) {
  const findings = detectSensitive(c.text, OPTS);
  const hit = findings.some((f) => f.category === c.category && f.value === c.value);
  const extra = findings.filter((f) => !(f.category === c.category && f.value === c.value));
  return { hit, extra, findings };
}

function runNegatives() {
  const out = [];
  for (const text of negatives) {
    const findings = detectSensitive(text, OPTS);
    for (const f of findings) out.push({ text, category: f.category, value: f.value });
  }
  return out;
}

function metrics(cases, falsePositives) {
  const cats = {};
  const misses = [];
  const ensure = (c) => {
    if (!cats[c]) cats[c] = { tp: 0, fp: 0, fn: 0 };
    return cats[c];
  };
  for (const c of cases) {
    const m = ensure(c.category);
    const { hit, extra, findings } = runPositive(c);
    if (hit) m.tp++;
    else {
      m.fn++;
      misses.push({ category: c.category, text: c.text, expected: c.value, got: findings.map((f) => `${f.category}:${f.value}`) });
    }
    for (const f of extra) ensure(f.category).fp++;
  }
  for (const f of falsePositives) ensure(f.category).fp++;

  const rows = Object.entries(cats).map(([cat, m]) => {
    const precision = m.tp + m.fp === 0 ? null : m.tp / (m.tp + m.fp);
    const recall = m.tp + m.fn === 0 ? null : m.tp / (m.tp + m.fn);
    const f1 = precision === null || recall === null || precision + recall === 0
      ? null
      : (2 * precision * recall) / (precision + recall);
    return { category: cat, tp: m.tp, fp: m.fp, fn: m.fn, precision, recall, f1 };
  }).sort((a, b) => a.category.localeCompare(b.category));

  const tp = rows.reduce((s, r) => s + r.tp, 0);
  const fp = rows.reduce((s, r) => s + r.fp, 0);
  const fn = rows.reduce((s, r) => s + r.fn, 0);
  const precision = tp + fp === 0 ? null : tp / (tp + fp);
  const recall = tp + fn === 0 ? null : tp / (tp + fn);
  const f1 = precision === null || recall === null || precision + recall === 0
    ? null
    : (2 * precision * recall) / (precision + recall);
  return { rows, overall: { tp, fp, fn, precision, recall, f1 }, misses };
}

/* ------------------------------------------------------------------ *
 * Repeated + mixed-content invariants
 * ------------------------------------------------------------------ */
function repeatedCheck() {
  const text = 'mail john.doe@example.com and again john.doe@example.com';
  const findings = detectSensitive(text, OPTS);
  const store = new MappingStore('audit-repeat');
  const { sanitized, added } = maskText(text, findings, store);
  const occurrences = (sanitized.match(/\[EMAIL_1\]/g) || []).length;
  return {
    findings: findings.length,
    occurrences,
    placeholdersAdded: added,
    leaked: sanitized.includes('john.doe@example.com'),
    pass: findings.length === 2 && occurrences === 2 && added === 1 && !sanitized.includes('john.doe@example.com'),
  };
}

function mixedCheck() {
  const values = {
    email: 'john.doe@example.com',
    phone: '+1 (415) 555-2671',
    credit_card: '4111 1111 1111 1111',
    aadhaar: '2345 6789 0124',
    pan: 'ABCPE1234F',
    ip: '192.168.1.10',
    iban: 'FR76 3000 6000 0112 3456 7890 189',
    crypto: '0x5AEDA56215b167893e80B4fE645BA6d5Bab767DE',
    api_key: 'sk-proj-abcdefghijklmnopqrstuvwxyz123456',
    auth_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
    password: 'Hunter2Secret!',
    ssn: '123-45-6789',
  };
  const text = [
    `Plain email ${values.email} phone ${values.phone}.`,
    `JSON {"card":"${values.credit_card}","pan":"${values.pan}","ssn":"${values.ssn}"}`,
    `Config DB_PASSWORD=${values.password} and IBAN ${values.iban}.`,
    `Network ${values.ip} wallet ${values.crypto} aadhaar ${values.aadhaar}.`,
    `Key ${values.api_key} token ${values.auth_token}.`,
  ].join('\n');

  const findings = detectSensitive(text, OPTS);
  const missing = Object.entries(values)
    .filter(([cat, value]) => !findings.some((f) => f.category === cat && f.value === value))
    .map(([cat, value]) => ({ category: cat, value }));

  const store = new MappingStore('audit-mixed');
  const { sanitized } = maskText(text, findings, store);
  const leaked = Object.values(values).filter((v) => sanitized.includes(v));
  const { restored } = restoreText(sanitized, store);
  const idempotent = detectSensitive(sanitized, OPTS).length === 0;

  return {
    findings: findings.length,
    missing,
    leaked,
    restoredExactly: restored === text,
    idempotent,
    pass: missing.length === 0 && leaked.length === 0 && restored === text && idempotent,
  };
}

/* ------------------------------------------------------------------ *
 * Main
 * ------------------------------------------------------------------ */
genEmail();
genPhone();
genCard();
genAadhaar();
genPan();
genIp();
genIban();
genCrypto();
genApiKey();
genAuthToken();
genPassword();
genSsn();
genNegativeMutations();

const falsePositives = runNegatives();
const m = metrics(positives, falsePositives);
const repeated = repeatedCheck();
const mixed = mixedCheck();

const failures = [];
for (const r of m.rows) {
  if (r.tp === 0) failures.push(`${r.category}: no positive cases executed`);
  if (r.recall !== null && r.recall < 0.95) failures.push(`${r.category}: recall ${r.recall.toFixed(3)} < 0.95`);
  if (r.precision !== null && r.precision < 0.95) failures.push(`${r.category}: precision ${r.precision.toFixed(3)} < 0.95`);
}
if (m.overall.recall !== null && m.overall.recall < 0.97) failures.push(`overall recall ${m.overall.recall.toFixed(3)} < 0.97`);
if (m.overall.precision !== null && m.overall.precision < 0.95) failures.push(`overall precision ${m.overall.precision.toFixed(3)} < 0.95`);
for (const f of falsePositives) failures.push(`false positive [${f.category}] in "${f.text}": ${f.value}`);
if (!repeated.pass) failures.push('repeated-value invariant failed');
if (!mixed.pass) failures.push('mixed-content invariant failed');

const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  engine: { version: process.env.npm_package_version || '1.3.1', options: OPTS },
  corpus: {
    positives: positives.length,
    negatives: negatives.length,
    categories: Object.keys(Object.fromEntries(m.rows.map((r) => [r.category, true]))).sort(),
  },
  metrics: {
    overall: m.overall,
    perCategory: m.rows,
  },
  falsePositives,
  misses: m.misses,
  invariants: { repeated, mixed },
  failures,
  pass: failures.length === 0,
};

await mkdir(path.join(root, 'reports'), { recursive: true });
const outPath = path.join(root, 'reports', 'accuracy-report.json');
await writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

if (!process.argv.includes('--quiet')) {
  const fmt = (x) => (x === null ? 'n/a' : x.toFixed(3));
  console.log('\ncategory          TP  FP  FN  precision  recall  f1');
  for (const r of m.rows) {
    console.log(
      `${r.category.padEnd(16)} ${String(r.tp).padStart(3)} ${String(r.fp).padStart(3)} ${String(r.fn).padStart(3)}`
      + `  ${fmt(r.precision).padStart(8)}  ${fmt(r.recall).padStart(6)}  ${fmt(r.f1).padStart(5)}`,
    );
  }
  console.log(
    `${'OVERALL'.padEnd(16)} ${String(m.overall.tp).padStart(3)} ${String(m.overall.fp).padStart(3)} ${String(m.overall.fn).padStart(3)}`
    + `  ${fmt(m.overall.precision).padStart(8)}  ${fmt(m.overall.recall).padStart(6)}  ${fmt(m.overall.f1).padStart(5)}`,
  );
  console.log(`\npositives: ${positives.length} | negatives: ${negatives.length}`);
  console.log(`repeated-value invariant: ${repeated.pass ? 'PASS' : 'FAIL'}`);
  console.log(`mixed-content invariant: ${mixed.pass ? 'PASS' : 'FAIL'}`);
  console.log(`report: ${path.relative(root, outPath)}`);
}

if (failures.length) {
  console.error('\nAUDIT FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('\nAUDIT PASSED');
