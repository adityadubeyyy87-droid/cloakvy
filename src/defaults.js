/**
 * defaults.js — central settings, categories and storage keys.
 * No secrets, no API keys. Detection is fully local-first.
 */

export const STORAGE_SETTINGS_KEY = 'aiPromptFirewallSettings';
export const STORAGE_STATS_KEY = 'aiPromptFirewallStats';
export const STORAGE_ACTIVITY_KEY = 'aiPromptFirewallActivity';

/**
 * Detection categories. `prefix` is used to build placeholders, e.g.
 * EMAIL -> [EMAIL_1]. Add new categories here and a rule in detector.js.
 */
export const CATEGORIES = [
  { id: 'email',      label: 'Email addresses',       prefix: 'EMAIL',      description: 'Detects standard email addresses.' },
  { id: 'phone',      label: 'Phone numbers',         prefix: 'PHONE',      description: 'Detects mobile and landline numbers (India and international formats). Validated by length and digit count.' },
  { id: 'credit_card',label: 'Credit / debit cards',  prefix: 'CARD',       description: 'Detects card numbers (13–19 digits) validated with the Luhn checksum.' },
  { id: 'aadhaar',    label: 'Aadhaar numbers',       prefix: 'AADHAAR',    description: 'Detects 12-digit Aadhaar numbers validated with the Verhoeff checksum.' },
  { id: 'pan',        label: 'PAN numbers',           prefix: 'PAN',        description: 'Detects Indian PAN format: 3 letters, category letter, 1 letter, 4 digits, 1 letter.' },
  { id: 'ip',         label: 'IP addresses',          prefix: 'IP',         description: 'Detects IPv4 and IPv6 addresses with octet/group validation.' },
  { id: 'iban',       label: 'IBAN / bank accounts',  prefix: 'IBAN',       description: 'Detects IBANs with country-length and mod-97 validation, plus bank account numbers with explicit context.' },
  { id: 'crypto',     label: 'Crypto wallet addresses', prefix: 'WALLET',   description: 'Detects Ethereum (EIP-55 checked), Bitcoin Base58 (1…, 3…) and bech32/bech32m (bc1…) wallet addresses.' },
  { id: 'api_key',    label: 'API keys',              prefix: 'API_KEY',    description: 'Detects 20+ provider key formats (OpenAI, Anthropic, AWS, GitHub, Google, Slack, Stripe, GitLab, npm, private keys and more).' },
  { id: 'auth_token', label: 'Auth tokens (JWT / Bearer / secrets)', prefix: 'TOKEN', description: 'Detects JWTs, Bearer tokens and secret/token assignments such as password=, api_key=, secret= values.' },
  { id: 'password',   label: 'Passwords & credentials', prefix: 'PASSWORD', description: 'Detects password/secret assignments and database credential URLs. Only the secret value is replaced.' },
  { id: 'ssn',        label: 'SSN / confidential IDs', prefix: 'SSN',       description: 'Detects US SSN format with area/group validation.' },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export function defaultSettings() {
  const categories = {};
  for (const c of CATEGORIES) categories[c.id] = true;
  return {
    protectionEnabled: true,
    maskingEnabled: true,
    restorationEnabled: true,
    autoMask: true,
    showToasts: true,
    showBadge: true,
    mode: 'standard', // 'standard' | 'strict' | 'custom'
    theme: 'auto', // 'auto' | 'light' | 'dark'
    categories,
    sites: { chatgpt: true, claude: true, gemini: true, copilot: true, perplexity: true },
    exclusions: [], // host substrings where protection is explicitly paused (never silent)
    customRules: [], // [{id,label,pattern,flags,category}]
    onboardingDone: false,
  };
}

export function defaultStats() {
  return {
    detectedCount: 0,
    protectedMessages: 0,
    restoredCount: 0,
    checkedMessages: 0,
    lastUpdated: null,
  };
}

export const SUPPORTED_SITES = [
  { id: 'chatgpt', name: 'ChatGPT', hosts: ['chatgpt.com', 'chat.openai.com'] },
  { id: 'claude', name: 'Claude', hosts: ['claude.ai'] },
  { id: 'gemini', name: 'Gemini', hosts: ['gemini.google.com', 'bard.google.com'] },
  { id: 'copilot', name: 'Microsoft Copilot', hosts: ['copilot.microsoft.com'] },
  { id: 'perplexity', name: 'Perplexity', hosts: ['perplexity.ai'] },
];
