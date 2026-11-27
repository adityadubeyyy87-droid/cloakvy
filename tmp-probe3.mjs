import { detectSensitive } from "./src/detector.js";
import { isValidIBAN } from "./src/validators.js";
const t = (label, text) => {
  const f = detectSensitive(text, { minConfidence: 0.85, strict: false });
  console.log(label.padEnd(38), "->", f.map(x => x.category + ":" + JSON.stringify(x.value)).join(" | ") || "NONE");
};
console.log("=== crypto edge ===");
for (const c of [
  "0X742d35Cc6634C0532925a3b844Bc454e4438f44e",
  "ethereum:0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  "bitcoin:1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
  "bitcoin:bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4",
  "mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn",
  "2MzQwSSnBHWHqSAqtTVQ6v47XtaisrJa1Vc",
  "ltc1qg9stkxrszkdqsuj92lm4c7akvk36zvhqw7p6ck",
  "LdP8Qox1VAhCzLJNqrr74YovaWYyNBUWvL",
  "DPj3FhhkCz2nqeKkGPPRRiPvSd2Q2Y8d4b",
  "TQ5NMqJjhpQGK7YJbESKtNCo86PJ89ujio",
  "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
]) t(c.slice(0,20), `wallet ${c}`);

console.log("\n=== IBAN grouped variants (construct valid) ===");
function mod97(s){let r=0;for(const ch of s){const c=ch>='A'&&ch<='Z'?ch.charCodeAt(0)-55:ch.charCodeAt(0)-48;r=(r*(c>9?100:10)+c)%97;}return r;}
function makeIban(country, bban){const chk=98-mod97(bban+country+"00");return country+String(chk).padStart(2,"0")+bban;}
const samples = [
  ["FR", "30006000011234567890189"],   // 27
  ["GB", "WEST12345698765432"],        // 22
  ["LV", "BANK0000435195001"],         // 21
  ["NO", "86011117947"],               // 15
  ["MT", "MALT011000012345678000000"], // 31
  ["NL", "ABNA0417164300"],            // 18
  ["DE", "370400440532013000"],        // 22
];
for (const [c, b] of samples) {
  const iban = makeIban(c, b);
  const grouped = iban.replace(/(.{4})/g, "$1 ").trim();
  t(`IBAN ${c} compact(${iban.length})`, `IBAN: ${iban}`);
  t(`IBAN ${c} grouped(${iban.length})`, `IBAN: ${grouped}`);
  if (!isValidIBAN(iban)) console.log("   !! constructed IBAN invalid", iban);
}
