import { isValidBech32Address } from "./src/validators.js";
const CH="qpzry9x8gf2tvdw0s3jn54khce6mua7l";
function polymod(vals){const G=[0x3b6a57b2,0x26508e6d,0x1ea119fa,0x3d4233dd,0x2a1462b3];let chk=1;for(const v of vals){const top=chk>>>25;chk=((chk&0x1ffffff)<<5)^v;for(let i=0;i<5;i++)if((top>>>i)&1)chk^=G[i];}return chk>>>0;}
function hrpExpand(h){const o=[];for(const c of h)o.push(c.charCodeAt(0)>>5);o.push(0);for(const c of h)o.push(c.charCodeAt(0)&31);return o;}
function conv(data,from,to){let acc=0,bits=0;const out=[];for(const v of data){acc=(acc<<from)|v;bits+=from;while(bits>=to){bits-=to;out.push((acc>>bits)&((1<<to)-1));}}if(bits>0)out.push((acc<<(to-bits))&((1<<to)-1));return out;}
function bech32(hrp,ver,prog){const data=[ver,...conv(prog,8,5)];const p=polymod([...hrpExpand(hrp),...data,0,0,0,0,0,0])^1;const chk=[0,1,2,3,4,5].map(i=>(p>>>(5*(5-i)))&31);return hrp+"1"+[...data,...chk].map(x=>CH[x]).join("");}
const prog=new Uint8Array(20);for(let i=0;i<20;i++)prog[i]=(i*13+7)&0xff;
for(const h of ["bc","tb","ltc"]){const a=bech32(h,0,prog);console.log(h,a,isValidBech32Address(a));}
const tap=new Uint8Array(32);for(let i=0;i<32;i++)tap[i]=(i*7+3)&0xff;
const t=bech32("bc",1,tap);console.log("taproot",t,isValidBech32Address(t));
