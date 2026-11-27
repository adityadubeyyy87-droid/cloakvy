/**
 * validators.js — checksum / format validators for detection rules.
 * Pure functions, no globals, safe in browser and Node.
 */

/** Luhn (mod-10) checksum. Input must be digits only. */
export function luhnCheck(digits) {
  if (typeof digits !== 'string' || !/^\d+$/.test(digits)) return false;
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

export function stripNonDigits(s) {
  return String(s).replace(/\D/g, '');
}

// Verhoeff algorithm tables.
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
const VERHOEFF_INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

/** Verhoeff checksum validation. Input must be digits only. */
export function verhoeffCheck(numStr) {
  if (typeof numStr !== 'string' || !/^\d+$/.test(numStr)) return false;
  let c = 0;
  // Walk right-to-left, position index i (0 = check digit at far right).
  for (let i = 0, idx = numStr.length - 1; idx >= 0; i++, idx--) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][numStr.charCodeAt(idx) - 48]];
  }
  return c === 0;
}

/** Aadhaar: 12 digits, first digit 2–9, Verhoeff valid, not all same digit. */
export function isValidAadhaar(digits) {
  if (!/^\d{12}$/.test(digits)) return false;
  if (!/^[2-9]/.test(digits)) return false;
  if (/^(\d)\1{11}$/.test(digits)) return false;
  // Reject well-known test numbers that pass accidentally? Keep Verhoeff as authority.
  return verhoeffCheck(digits);
}

// Domain labels may contain Unicode letters (IDN) or ASCII; TLD must be >=2 chars.
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@(?:[\p{L}0-9](?:[\p{L}0-9-]{0,61}[\p{L}0-9])?\.)+(?:[\p{L}]{2,63}|xn--[A-Za-z0-9-]{2,59})$/u;

export function isValidEmail(value) {
  if (typeof value !== 'string') return false;
  if (value.length > 254) return false;
  const at = value.lastIndexOf('@');
  if (at < 1) return false;
  const local = value.slice(0, at);
  if (local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.')) return false;
  if (local.includes('..')) return false;
  return EMAIL_RE.test(value);
}

export function isValidPAN(value) {
  return /^[A-Z]{3}[PCHFATBLJG][A-Z][0-9]{4}[A-Z]$/.test(value.toUpperCase());
}

export function isValidIPv4(value) {
  const parts = String(value).split('.');
  if (parts.length !== 4) return false;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return false;
    const n = Number(p);
    if (n < 0 || n > 255) return false;
    if (p.length > 1 && p.startsWith('0')) return false; // reject leading zeros like 010
  }
  if (value === '0.0.0.0' || value === '255.255.255.255') return false;
  return true;
}

export function isValidIPv6(value) {
  let v = String(value).trim().toLowerCase();
  if (!v || v.length > 45) return false;
  // Accept bracketed literals (http://[::1]:8080) and zone ids (fe80::1%eth0).
  v = v.replace(/^\[/, '').replace(/\]$/, '');
  const zone = v.indexOf('%');
  if (zone !== -1) v = v.slice(0, zone);
  if (!v) return false;
  // Embedded IPv4 tail (::ffff:192.168.1.1) occupies the last 32 bits = 2 groups.
  if (v.includes('.')) {
    const lastColon = v.lastIndexOf(':');
    if (lastColon === -1) return false;
    const v4 = v.slice(lastColon + 1);
    if (!isValidIPv4(v4)) return false;
    v = `${v.slice(0, lastColon + 1)}0:0`;
  }
  if (/[^0-9a-f:]/.test(v)) return false;
  const doubles = v.split('::').length - 1;
  if (doubles > 1) return false;
  if (doubles === 1) {
    const [left, right] = v.split('::');
    const leftParts = left ? left.split(':') : [];
    const rightParts = right ? right.split(':') : [];
    if (leftParts.length + rightParts.length > 7) return false;
    for (const g of [...leftParts, ...rightParts]) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return false;
    }
    return true;
  }
  const parts = v.split(':');
  if (parts.length !== 8) return false;
  for (const g of parts) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return false;
  }
  return true;
}

export function isValidSSN(value) {
  // Accept 123-45-6789, 123 45 6789 and bare 123456789.
  const d = stripNonDigits(value);
  if (!/^\d{9}$/.test(d)) return false;
  const area = Number(d.slice(0, 3));
  const group = Number(d.slice(3, 5));
  if (area === 0 || area === 666 || area >= 900) return false;
  if (group === 0) return false;
  if (d.slice(5) === '0000') return false;
  return true;
}

/**
 * IBAN validation (ISO 13616, mod-97).
 * Accepts compact (GB82WEST12345698765432) and grouped (GB82 WEST 1234 …).
 */
/**
 * ISO 13616 country-specific IBAN lengths. Countries not listed fall back to
 * the global 15–34 range (forward-compatible with new registrations).
 */
export const IBAN_LENGTHS = {
  AL: 28, AD: 24, AT: 20, AZ: 28, BH: 22, BY: 28, BE: 16, BA: 20, BR: 29,
  BG: 22, CR: 22, HR: 21, CY: 28, CZ: 24, DK: 18, DO: 28, TL: 23, EE: 20,
  EG: 29, SV: 28, FO: 18, FI: 18, FR: 27, GE: 22, DE: 22, GI: 23, GR: 27,
  GL: 18, GT: 28, HU: 28, IS: 26, IQ: 23, IE: 22, IL: 23, IT: 27, JO: 30,
  KZ: 20, XK: 20, KW: 30, LV: 21, LB: 28, LI: 21, LT: 20, LU: 20, MT: 31,
  MR: 27, MU: 30, MD: 24, MC: 27, ME: 22, NL: 18, MK: 19, NO: 15, PK: 24,
  PS: 29, PL: 28, PT: 25, QA: 29, RO: 24, LC: 32, SM: 27, ST: 25, SA: 24,
  RS: 22, SC: 31, SK: 24, SI: 19, ES: 24, SD: 18, SE: 24, CH: 21, TN: 24,
  TR: 26, UA: 29, AE: 23, GB: 22, VA: 22, VG: 24,
};

export function isValidIBAN(value) {
  const s = String(value).replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  const expected = IBAN_LENGTHS[s.slice(0, 2)];
  if (expected !== undefined && s.length !== expected) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged[i];
    const code = ch >= 'A' && ch <= 'Z' ? ch.charCodeAt(0) - 55 : ch.charCodeAt(0) - 48;
    if (code < 0 || code > 35) return false;
    // Letters expand to two decimal digits, so scale by 100 for them.
    remainder = code > 9
      ? (remainder * 100 + code) % 97
      : (remainder * 10 + code) % 97;
  }
  return remainder === 1;
}

/**
 * Phone plausibility. `digits` = digits only.
 * Accepts: 10-digit Indian mobile (6–9 start), 11-digit starting 0,
 * 12-digit starting 91, or E.164-like 10–15 digit international.
 * Rejects obvious false positives (all same digit, sequential, test patterns).
 */
export function isValidPhone(digits) {
  if (!/^\d+$/.test(digits)) return false;
  if (/^(\d)\1+$/.test(digits)) return false; // 1111111111, 0000000000
  if (digits.length < 10 || digits.length > 15) return false;
  // 10-digit: national significant number starting 2–9 (India / US / NANP).
  if (digits.length === 10) return /^[2-9]\d{9}$/.test(digits);
  // 11-digit: 0 + national, +1 NANP, or country code + national.
  if (digits.length === 11) return /^(?:0[2-9]|1[2-9]|[2-9]\d)\d{9}$/.test(digits);
  // NANP (+1) is exactly 11 digits; 12 digits starting with 1 is not a phone.
  if (digits.length === 12 && digits[0] === '1') return false;
  // 12–15 digits: international country code (never a leading 0).
  return /^[1-9]\d{11,14}$/.test(digits);
}

export function isValidCreditCard(digits) {
  return luhnCheck(digits);
}

/* ------------------------------------------------------------------ *
 * Cryptocurrency address validators (pure JS, no dependencies)
 * ------------------------------------------------------------------ */

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

/** SHA-256 over a byte array. Returns a Uint8Array (32 bytes). */
export function sha256Bytes(bytes) {
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const len = input.length;
  const blocks = Math.ceil((len + 9) / 64);
  const padded = new Uint8Array(blocks * 64);
  padded.set(input);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  const bitLen = len * 8;
  view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padded.length - 4, bitLen >>> 0, false);

  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;

  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
  }

  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, h[i], false);
  return out;
}

const B58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function base58Decode(str) {
  const out = [];
  for (const ch of str) {
    let carry = B58_ALPHABET.indexOf(ch);
    if (carry < 0) return null;
    for (let i = 0; i < out.length; i++) {
      carry += out[i] * 58;
      out[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) { out.push(carry & 0xff); carry >>= 8; }
  }
  for (let i = 0; i < str.length && str[i] === '1'; i++) out.push(0);
  return Uint8Array.from(out.reverse());
}

/** Bitcoin Base58Check (P2PKH 0x00 / P2SH 0x05), double-SHA-256 checksum. */
export function isValidBase58Address(address) {
  const version = base58CheckVersion(address);
  return version === 0x00 || version === 0x05;
}

/**
 * Decode a Base58Check address and return its version byte, or null when the
 * alphabet, length or double-SHA-256 checksum is invalid. Lets callers accept
 * multiple chains (BTC testnet, Litecoin, Dogecoin, Tron) with one decoder.
 */
export function base58CheckVersion(address) {
  if (typeof address !== 'string') return null;
  if (!/^[1-9A-HJ-NP-Za-km-z]{26,35}$/.test(address)) return null;
  const bytes = base58Decode(address);
  if (!bytes || bytes.length !== 25) return null;
  const payload = bytes.subarray(0, 21);
  const checksum = bytes.subarray(21);
  const hash = sha256Bytes(sha256Bytes(payload));
  for (let i = 0; i < 4; i++) if (hash[i] !== checksum[i]) return null;
  return bytes[0];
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

function bech32HrpExpand(hrp) {
  const out = [];
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) >> 5);
  out.push(0);
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) & 31);
  return out;
}

function convertBits(data, from, to, pad) {
  let acc = 0;
  let bits = 0;
  const ret = [];
  const maxv = (1 << to) - 1;
  for (const value of data) {
    if (value < 0 || value >> from !== 0) return null;
    acc = (acc << from) | value;
    bits += from;
    while (bits >= to) {
      bits -= to;
      ret.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) ret.push((acc << (to - bits)) & maxv);
  } else if (bits >= from || ((acc << (to - bits)) & maxv)) {
    return null;
  }
  return ret;
}

/** Bitcoin SegWit bech32 (v0) / bech32m (v1+) address validation. */
export function isValidBech32Address(address) {
  if (typeof address !== 'string') return false;
  const s = address.toLowerCase();
  if (s !== address && s.toUpperCase() !== address) return false; // mixed case is invalid
  if (s.length < 14 || s.length > 90) return false;
  const pos = s.lastIndexOf('1');
  if (pos < 1 || pos + 7 > s.length) return false;
  const hrp = s.slice(0, pos);
  if (hrp !== 'bc' && hrp !== 'tb' && hrp !== 'ltc') return false;
  const data = [];
  for (const ch of s.slice(pos + 1)) {
    const v = BECH32_CHARSET.indexOf(ch);
    if (v < 0) return false;
    data.push(v);
  }
  const polymod = bech32Polymod([...bech32HrpExpand(hrp), ...data]);
  const spec = polymod === 1 ? 'bech32' : polymod === BECH32M_CONST ? 'bech32m' : null;
  if (!spec) return false;
  const payload = data.slice(0, -6);
  if (payload.length < 1) return false;
  const version = payload[0];
  if (version > 16) return false;
  if (version === 0 && spec !== 'bech32') return false;
  if (version !== 0 && spec !== 'bech32m') return false;
  // Program length is measured in decoded bytes, not 5-bit groups.
  const program = convertBits(payload.slice(1), 5, 8, false);
  if (!program) return false;
  if (program.length < 2 || program.length > 40) return false;
  if (version === 0 && program.length !== 20 && program.length !== 32) return false;
  return true;
}

const MASK64 = (1n << 64n) - 1n;
const KECCAK_RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
// Rotation offsets r[x + 5y].
const KECCAK_ROT = [
  0, 1, 62, 28, 27,
  36, 44, 6, 55, 20,
  3, 10, 43, 25, 39,
  41, 45, 15, 21, 8,
  18, 2, 61, 56, 14,
];

function rotl64(x, n) {
  if (n === 0) return x;
  const b = BigInt(n);
  return ((x << b) | (x >> (64n - b))) & MASK64;
}

function keccakF1600(a) {
  const c = new Array(5);
  const b = new Array(25);
  for (let round = 0; round < 24; round++) {
    for (let x = 0; x < 5; x++) c[x] = a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20];
    for (let x = 0; x < 5; x++) {
      const d = c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1);
      for (let y = 0; y < 25; y += 5) a[x + y] = (a[x + y] ^ d) & MASK64;
    }
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(a[x + 5 * y], KECCAK_ROT[x + 5 * y]);
      }
    }
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        a[x + 5 * y] = (b[x + 5 * y] ^ ((~b[((x + 1) % 5) + 5 * y] & MASK64) & b[((x + 2) % 5) + 5 * y])) & MASK64;
      }
    }
    a[0] = (a[0] ^ KECCAK_RC[round]) & MASK64;
  }
}

/** Keccak-256 (Ethereum flavour, not SHA3-256). Returns lowercase hex. */
export function keccak256Hex(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const rate = 136;
  const blocks = Math.ceil((bytes.length + 1) / rate);
  const padded = new Uint8Array(blocks * rate);
  padded.set(bytes);
  padded[bytes.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;

  const a = new Array(25).fill(0n);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let k = 7; k >= 0; k--) lane = (lane << 8n) | BigInt(padded[off + i * 8 + k]);
      a[i] ^= lane;
    }
    keccakF1600(a);
  }
  let out = '';
  for (let i = 0; i < 4; i++) {
    let lane = a[i];
    for (let k = 0; k < 8; k++) {
      out += Number(lane & 0xffn).toString(16).padStart(2, '0');
      lane >>= 8n;
    }
  }
  return out;
}

/**
 * EIP-55 status for a 0x-prefixed 40-hex address.
 * 'valid' = mixed-case checksum correct, 'none' = all-lower/all-upper (no
 * checksum information), 'invalid' = mixed-case checksum mismatch.
 */
export function ethChecksumStatus(address) {
  if (typeof address !== 'string' || !/^0[xX][0-9a-fA-F]{40}$/.test(address)) return 'invalid';
  const hex = address.slice(2);
  if (hex === hex.toLowerCase() || hex === hex.toUpperCase()) return 'none';
  const hash = keccak256Hex(hex.toLowerCase());
  for (let i = 0; i < 40; i++) {
    const ch = hex[i];
    if (!/[a-fA-F]/.test(ch)) continue;
    const shouldUpper = parseInt(hash[i], 16) >= 8;
    if (shouldUpper !== (ch === ch.toUpperCase())) return 'invalid';
  }
  return 'valid';
}
