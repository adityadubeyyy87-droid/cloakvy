import { detectSensitive } from "./src/detector.js";
import { isValidPAN, isValidIBAN, isValidPhone, verhoeffCheck, isValidBech32Address, isValidBase58Address, ethChecksumStatus } from "./src/validators.js";

const OPTS = { minConfidence: 0.85, strict: false };
const t = (label, text) => {
  const f = detectSensitive(text, OPTS);
  console.log(label.padEnd(34), "->", f.map(x => x.category + ":" + JSON.stringify(x.value)).join(" | ") || "NONE");
};

console.log("=== PAN candidates ===");
for (const p of ["ABCPE1234F","AAAPL1234C","BNZAA2318J","AFZPK7190K","ABCDE1234F","AAAAA1111A","ABCPD1234F","abcpe1234f","ABCPE1234F."]) {
  t(`PAN ${p}`, `PAN: ${p}`);
}
console.log("isValidPAN checks:", ["ABCPE1234F","AAAPL1234C","BNZAA2318J","AFZPK7190K"].map(v => v+":"+isValidPAN(v)).join(" "));

console.log("\n=== IBAN candidates ===");
for (const i of ["GB82WEST12345698765432","GB82 WEST 1234 5698 7654 32","DE89370400440532013000","DE89 3704 0044 0532 0130 00","FR1420041010050500013M02606","FR76 3000 6000 0112 3456 7890 189","NL91ABNA0417164300","ES9121000418450200051332","IT60X0542811101000000123456","CH9300762011623852957","AE070331234567890123456"]) {
  t(`IBAN ${i.slice(0,12)}`, `IBAN: ${i}`);
}
console.log("valid checks:", ["GB82WEST12345698765432","FR7630006000011234567890189","NL91ABNA0417164300","ES9121000418450200051332","IT60X0542811101000000123456","CH9300762011623852957","AE070331234567890123456"].map(v => v.slice(0,6)+":"+isValidIBAN(v)).join(" "));

console.log("\n=== crypto ===");
for (const c of ["0x742d35Cc6634C0532925a3b844Bc454e4438f44e","0x52908400098527886E0F7030069857D2E4169EE7","0xde709f2102306220921060314715629080e2fb77","0x5AEDA56215b167893e80B4fE645BA6d5Bab767DE","1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2","1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa","3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy","bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq","bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4","bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0"]) {
  t(`crypto ${c.slice(0,14)}`, `wallet ${c}`);
}

console.log("\n=== phones ===");
for (const p of ["+1 (415) 555-2671","+1 202 555 0173","+1-202-555-0173","+91 98765 43210","+91-98765-43210","+44 20 7946 0958","+44 7911 123456","+49 30 901820","+49 (0) 30 123456","+33 1 42 68 53 00","+61 2 9876 5432","+81 3 1234 5678","+86 138 0013 8000","+7 912 345 67 89","+55 11 91234 5678","0044 20 7946 0958","020 7946 0958"]) {
  t(`phone ${p}`, `call ${p}`);
}

console.log("\n=== aadhaar ===");
for (const a of ["2345 6789 0124","234567890124","3456 7890 1230","1234 5678 9012","1111 1111 1111","9999 8888 7777","2345-6789-0124"]) {
  t(`aadhaar ${a}`, `Aadhaar: ${a}`);
}
