/**
 * validators-crypto.test.js — independent reference vectors for the new
 * checksum/format validators. Vectors are from the published standards
 * (FIPS 180-4, Keccak/EIP-55, BIP-173/BIP-350, ISO 13616).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  luhnCheck, verhoeffCheck, isValidAadhaar, isValidPAN, isValidSSN,
  isValidIPv4, isValidIPv6, isValidEmail, isValidIBAN, IBAN_LENGTHS,
  sha256Bytes, keccak256Hex, isValidBase58Address, isValidBech32Address,
  ethChecksumStatus,
} from '../src/validators.js';

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

describe('SHA-256 reference vectors (FIPS 180-4)', () => {
  it('hashes the empty string', () => {
    assert.equal(hex(sha256Bytes(new Uint8Array())), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
  it('hashes "abc"', () => {
    assert.equal(hex(sha256Bytes(new TextEncoder().encode('abc'))), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('hashes a 56-byte message across a block boundary', () => {
    const msg = new TextEncoder().encode('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq');
    assert.equal(hex(sha256Bytes(msg)), '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });
});

describe('Keccak-256 reference vectors', () => {
  it('hashes the empty string', () => {
    assert.equal(keccak256Hex(''), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  });
  it('hashes "abc"', () => {
    assert.equal(keccak256Hex('abc'), '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  });
});

describe('EIP-55 Ethereum checksums', () => {
  const valid = [
    '0x5AEDA56215b167893e80B4fE645BA6d5Bab767DE',
    '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359',
    '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB',
    '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb',
  ];
  it('accepts published valid mixed-case addresses', () => {
    for (const a of valid) assert.equal(ethChecksumStatus(a), 'valid', a);
  });
  it('treats all-lower / all-upper as valid without checksum info', () => {
    assert.equal(ethChecksumStatus('0xde709f2102306220921060314715629080e2fb77'), 'none');
    assert.equal(ethChecksumStatus('0x52908400098527886E0F7030069857D2E4169EE7'), 'none');
  });
  it('rejects a corrupted mixed-case checksum', () => {
    assert.equal(ethChecksumStatus('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'), 'valid');
    assert.equal(ethChecksumStatus('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD'), 'invalid');
  });
});

describe('Bitcoin Base58Check', () => {
  it('accepts P2PKH and P2SH vectors', () => {
    assert.equal(isValidBase58Address('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'), true);
    assert.equal(isValidBase58Address('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy'), true);
    assert.equal(isValidBase58Address('1BoatSLRHtKNngkdXEeobR76b53LETtpyT'), true);
  });
  it('rejects a tampered checksum, bad alphabet and wrong length', () => {
    assert.equal(isValidBase58Address('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb'), false);
    assert.equal(isValidBase58Address('1ABCDEFGHJKLMNPQRSTUVWXYZabcdefgh'), false);
    assert.equal(isValidBase58Address('1A1zP1eP5QGefi2DMPTfTL5SLmv7Divf'), false);
  });
});

describe('Bitcoin Bech32 / Bech32m', () => {
  it('accepts BIP-173 v0 and BIP-350 v1 vectors', () => {
    assert.equal(isValidBech32Address('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4'), true);
    assert.equal(isValidBech32Address('BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4'), true);
    assert.equal(isValidBech32Address('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'), true);
    assert.equal(isValidBech32Address('tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7'), true);
  });
  it('rejects bad checksum, mixed case and wrong witness version encoding', () => {
    assert.equal(isValidBech32Address('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5'), false);
    assert.equal(isValidBech32Address('bc1Qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4'), false);
    assert.equal(isValidBech32Address('bc1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq'), false);
  });
});

describe('IBAN country structure (ISO 13616)', () => {
  it('accepts published valid IBANs', () => {
    assert.equal(isValidIBAN('GB82WEST12345698765432'), true);
    assert.equal(isValidIBAN('DE89370400440532013000'), true);
    assert.equal(isValidIBAN('FR1420041010050500013M02606'), true);
    assert.equal(isValidIBAN('GB82 WEST 1234 5698 7654 32'), true);
  });
  it('rejects a valid mod-97 string with the wrong country length', () => {
    // GB88WEST1234569876543 is 21 chars and passes mod-97; GB must be exactly 22.
    const short = 'GB88WEST1234569876543';
    const mod97 = (s) => {
      let r = 0;
      for (const ch of s) {
        const c = ch >= 'A' && ch <= 'Z' ? ch.charCodeAt(0) - 55 : ch.charCodeAt(0) - 48;
        r = (r * (c > 9 ? 100 : 10) + c) % 97;
      }
      return r;
    };
    assert.equal(short.length, 21);
    assert.equal(mod97(short.slice(4) + short.slice(0, 4)), 1);
    assert.equal(isValidIBAN(short), false);
  });
  it('enforces known country lengths', () => {
    assert.equal(IBAN_LENGTHS.GB, 22);
    assert.equal(IBAN_LENGTHS.DE, 22);
    assert.equal(IBAN_LENGTHS.NO, 15);
    assert.equal(IBAN_LENGTHS.MT, 31);
  });
  it('rejects a bad mod-97 checksum', () => {
    assert.equal(isValidIBAN('GB82WEST12345698765431'), false);
    assert.equal(isValidIBAN('DE89370400440532013001'), false);
  });
});

describe('IP, email, PAN, SSN, Aadhaar boundaries', () => {
  it('validates IPv4 octets', () => {
    assert.equal(isValidIPv4('192.168.1.10'), true);
    assert.equal(isValidIPv4('256.1.1.1'), false);
    assert.equal(isValidIPv4('999.999.999.999'), false);
    assert.equal(isValidIPv4('010.1.1.1'), false);
  });
  it('validates IPv6 including compressed and embedded IPv4 forms', () => {
    for (const v of ['::1', '2001:db8::1', 'fe80::1ff:fe23:4567',
      '2001:0db8:85a3:0000:0000:8a2e:0370:7334', '::ffff:192.168.1.1']) {
      assert.equal(isValidIPv6(v), true, v);
    }
    assert.equal(isValidIPv6('2001:db8:::1'), false);
    assert.equal(isValidIPv6('1:2:3:4:5:6:7:8:9'), false);
    assert.equal(isValidIPv6('::ffff:999.1.1.1'), false);
  });
  it('validates IDN and ASCII emails', () => {
    assert.equal(isValidEmail('user@例子.中国'), true);
    assert.equal(isValidEmail('user@xn--fsqu00a.xn--fiqs8s'), true);
    assert.equal(isValidEmail('first.last+tag@sub.example.co.uk'), true);
    assert.equal(isValidEmail('john@example..com'), false);
    assert.equal(isValidEmail('john@example'), false);
    assert.equal(isValidEmail('@example.com'), false);
  });
  it('validates PAN structure', () => {
    assert.equal(isValidPAN('ABCPE1234F'), true);
    assert.equal(isValidPAN('abcpd1234f'), true);
    assert.equal(isValidPAN('ABCDE1234F'), false); // E is not a holder type
    assert.equal(isValidPAN('ABCXX1234F'), false);
  });
  it('validates SSN area/group/serial rules', () => {
    assert.equal(isValidSSN('078-05-1120'), true);
    assert.equal(isValidSSN('000-05-1120'), false);
    assert.equal(isValidSSN('666-05-1120'), false);
    assert.equal(isValidSSN('900-05-1120'), false);
    assert.equal(isValidSSN('123-00-1120'), false);
    assert.equal(isValidSSN('123-45-0000'), false);
  });
});

/* Independent reference implementations (different code paths) used to
 * cross-check the production checksum validators. */
function referenceLuhnCheckDigit(payload) {
  let sum = 0;
  let double = true;
  for (let i = payload.length - 1; i >= 0; i--) {
    let d = Number(payload[i]);
    if (double) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    double = !double;
  }
  return String((10 - (sum % 10)) % 10);
}

function referenceVerhoeffCheckDigit(payload) {
  const d = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
  ];
  const p = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
  ];
  const inv = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];
  let c = 0;
  for (let i = 0; i < payload.length; i++) {
    c = d[c][p[(i + 1) % 8][Number(payload[payload.length - 1 - i])]];
  }
  return String(inv[c]);
}

describe('checksum cross-check against independent references', () => {
  it('Luhn agrees for 200 generated payloads and rejects every tamper', () => {
    for (let n = 0; n < 200; n++) {
      let payload = String(4 + (n % 5));
      while (payload.length < 15) payload += String((n * 7 + payload.length * 3) % 10);
      const full = payload + referenceLuhnCheckDigit(payload);
      assert.equal(luhnCheck(full), true, full);
      const tampered = full.slice(0, -1) + String((Number(full.slice(-1)) + 1) % 10);
      assert.equal(luhnCheck(tampered), false, tampered);
    }
  });

  it('Verhoeff agrees for 200 generated payloads and rejects every tamper', () => {
    for (let n = 0; n < 200; n++) {
      let payload = String(2 + (n % 8));
      while (payload.length < 11) payload += String((n * 3 + payload.length * 7) % 10);
      const full = payload + referenceVerhoeffCheckDigit(payload);
      assert.equal(verhoeffCheck(full), true, full);
      assert.equal(isValidAadhaar(full), true, full);
      const tampered = full.slice(0, -1) + String((Number(full.slice(-1)) + 1) % 10);
      assert.equal(verhoeffCheck(tampered), false, tampered);
    }
  });
});
