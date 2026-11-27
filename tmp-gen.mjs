import { sha256Bytes, isValidBech32Address, base58CheckVersion, isValidBase58Address } from "./src/validators.js";
const A="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function b58(bytes){let n=0n;for(const b of bytes)n=(n<<8n)|BigInt(b);let s="";while(n>0n){s=A[Number(n%58n)]+s;n/=58n;}for(const b of bytes){if(b!==0)break;s="1"+s;}return s;}
function b58check(version,payload){const data=new Uint8Array(21);data[0]=version;data.set(payload,1);const h=sha256Bytes(sha256Bytes(data));const full=new Uint8Array(25);full.set(data);full.set(h.subarray(0,4),21);return b58(full);}
const payload=new Uint8Array(20);for(let i=0;i<20;i++)payload[i]=(i*37+11)&0xff;
for(const [name,v] of [["btc",0x00],["btc-p2sh",0x05],["btc-test-m",0x6f],["btc-test-2",0xc4],["ltc",0x30],["ltc-p2sh",0x32],["doge",0x1e],["trx",0x41]]) {
  const a=b58check(v,payload);
  console.log(name.padEnd(12), a, "len", a.length, "version", base58CheckVersion(a), "isValidBTC", isValidBase58Address(a));
}
// bech32 encode (BIP-173) for ltc v0 p2wpkh
const CH="qpzry9x8gf2tvdw0s3jn54khce6mua7l";
function polymod(vals){const G=[0x3b6a57b2,0x26508e6d,0x1ea119fa,0x3d4233dd,0x2a1462b3];let chk=1;for(const v of vals){const top=chk>>>25;chk=((chk&0x1ffffff)<<5)^v;for(let i=0;i<5;i++)if((top>>>i)&1)chk^=G[i];}return chk>>>0;}
function hrpExpand(h){const o=[];for(const c of h)o.push(c.charCodeAt(0)>>5);o.push(0);for(const c of h)o.push(c.charCodeAt(0)&31);return o;}
function conv(data,from,to){let acc=0,bits=0;const out=[];for(const v of data){acc=(acc<<from)|v;bits+=from;while(bits>=to){bits-=to;out.push((acc>>bits)&((1<<to)-1));}}if(bits>0)out.push((acc<<(to-bits))&((1<<to)-1));return out;}
function bech32(hrp,ver,prog){const data=[ver,...conv(prog,8,5)];const pm=polymod([...hrpExpand(hrp),...data,0,0,0,0,0,0]);const chk=[0,1,2,3,4,5].map(i=>(pm>>>(5*(5-i)))&31);return hrp+"1"+[...data,...chk].map(x=>CH[x]).join("");}
const prog=new Uint8Array(20);for(let i=0;i<20;i++)prog[i]=(i*13+7)&0xff;
const ltc=bech32("ltc",0,prog);const btc=bech32("bc",0,prog);
console.log("ltc bech32  ", ltc, isValidBech32Address(ltc));
console.log("btc bech32  ", btc, isValidBech32Address(btc));
