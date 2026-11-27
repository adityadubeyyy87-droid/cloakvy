import { detectSensitive } from "./src/detector.js";
const t=(l,x)=>console.log(l.padEnd(28),"->",detectSensitive(x,{minConfidence:0.85,strict:false}).map(f=>f.category+":"+JSON.stringify(f.value)).join(" | ")||"NONE");
const pos = [
 ["phone 0044","call 0044 20 7946 0958","phone"],
 ["phone 001","call 001 415 555 2671","phone"],
 ["iban FR grouped","iban FR76 3000 6000 0112 3456 7890 189","iban"],
 ["iban NO grouped","iban NO93 8601 1117 947","iban"],
 ["btc test m","btc mgY7dTnKk7Us4iL4W2EXjpguf835ZRf7gX","crypto"],
 ["btc test 2","btc 2MtGPKh7p6SsLaZBRagYcxUpn9zwFz5wyVe","crypto"],
 ["ltc L","ltc LLF7bd1B1kHfYQYbxbFTBvYM1LoegXHn7P","crypto"],
 ["ltc M","ltc M8vKZqbkS7DRBGpn1Rv6AB5vGMKY9dGGgC","crypto"],
 ["doge","doge D6AFsfdzEVwtpc33X3FiTfeBgGAfvE3dfi","crypto"],
 ["trx","trx TAzNLU555pAZSmv5NiusS4AihvBgpMwbKY","crypto"],
 ["ltc bech32","ltc ltc1qqu2zzt3mfp2kymmu3xt28v9aett7fu07sty0hp","crypto"],
 ["sol","solana wallet 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU","crypto"],
 ["eth 0X","eth 0X742d35Cc6634C0532925a3b844Bc454e4438f44e","crypto"],
];
for (const [l,x,c] of pos) {
  const f=detectSensitive(x,{minConfidence:0.85,strict:false});
  const v=x.split(" ").slice(1).join(" ");
  console.log(l.padEnd(20), f.some(y=>y.category===c&&y.value===v)?"OK":"MISS", "->", f.map(y=>y.category+":"+y.value).join(" | ")||"NONE");
}
console.log("--- negatives ---");
for (const x of ["1.2.3.4.5","number 284275960841","550e8400-e29b-41d4-a716-446655440000","ltc LdP8Qox1VAhCzLJNqrr74YovaWYyNBUWvL","doge D6AFsfdzEVwtpc33X3FiTfeBgGAfvE3dfj","trx TAzNLU555pAZSmv5NiusS4AihvBgpMwbKZ","solana wallet 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsV"]) {
  const f=detectSensitive(x,{minConfidence:0.85,strict:false});
  console.log(x.slice(0,34).padEnd(36), f.map(y=>y.category+":"+y.value).join(" | ")||"NONE");
}
