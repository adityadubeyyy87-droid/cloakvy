import { detectSensitive } from "./src/detector.js";
const t=(l,x)=>console.log(l.padEnd(30),"->",detectSensitive(x,{minConfidence:0.85,strict:false}).map(f=>f.category+":"+JSON.stringify(f.value)).join(" | ")||"NONE");
t("password simple","password=Hunter42!");
t("DB_PASSWORD","DB_PASSWORD=S3cret42");
t("json password",'{"password": "quoted secret 42"}');
t("DATABASE_PASSWORD","DATABASE_PASSWORD=Sup3r42");
t("postgres url","postgres://admin1:pAbCdEfGhIjKl@db.example.com:5432/app");
t("https creds","visit https://admin1:pAbCdEfGhIjKl@example.com");
t("mixed db pass","Config DB_PASSWORD=Hunter2Secret! and IBAN FR76 3000 6000 0112 3456 7890 189.");
