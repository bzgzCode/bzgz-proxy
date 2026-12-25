#!/usr/bin/env bash
set -u
cd ~/bzgz || exit 1
[ -f env.sh ] && source env.sh
tg_ok() { curl -s "https://api.telegram.org/bot$1/getMe" | grep -q '"ok":true'; }
if ! tg_ok "${BOT_TOKEN:-x}"; then
  read -rsp "BOT_TOKEN (از BotFather): " BOT_TOKEN; echo
  tg_ok "$BOT_TOKEN" || { echo "❌ BOT_TOKEN نامعتبر است"; exit 1; }
fi
[[ "${WH_SECRET:-}" =~ ^[0-9a-f]{32}$ ]] || WH_SECRET=$(node -e "console.log(require('crypto').randomBytes(16).toString('hex'))")
OWNER_ID=${OWNER_ID:-684086966}
read -rp "ایمیل کلودفلر: " CF_EMAIL
read -rsp "Global API Key: " CF_KEY; echo
export CF_EMAIL CF_KEY
OUT=$(node -e '
const H={"X-Auth-Email":process.env.CF_EMAIL,"X-Auth-Key":process.env.CF_KEY,"content-type":"application/json"};
const B="https://api.cloudflare.com/client/v4";
const j=async(p,o={})=>(await fetch(B+p,{headers:H,...o})).json();
(async()=>{
 const a=await j("/accounts");
 if(!a.success||!a.result.length){console.error("auth failed:",JSON.stringify(a.errors));process.exit(1)}
 const A=a.result[0].id; console.error("اکانت:",a.result[0].name);
 const g=await j("/user/tokens/permission_groups");
 if(!g.success){console.error("permission groups failed:",JSON.stringify(g.errors));process.exit(1)}
 const acc=x=>(x.scopes||[]).some(s=>s.includes("account"));
 const pick=n=>{const c=g.result.filter(x=>x.name===n);const f=c.filter(acc);return (f.length?f:c)[0]};
 const ids=["Workers Scripts Write","D1 Write"].map(pick).filter(Boolean);
 if(!ids.length){console.error("permission groups not found");process.exit(1)}
 const r=await j("/user/tokens",{method:"POST",body:JSON.stringify({name:"bzgz-deploy-"+Date.now(),policies:[{effect:"allow",resources:{["com.cloudflare.api.account."+A]:"*"},permission_groups:ids.map(x=>({id:x.id}))}]})});
 if(!r.success){console.error("create failed:",JSON.stringify(r.errors));process.exit(1)}
 console.log(A);console.log(r.result.id);console.log(r.result.value);
})()') || { echo "❌ ساخت توکن ناموفق"; unset CF_KEY; exit 1; }
mapfile -t R <<<"$OUT"
CF_ACCOUNT=${R[0]}; TID=${R[1]}; CF_TOKEN=${R[2]}
echo "توکن موقت ساخته شد (${#CF_TOKEN} کاراکتر)"; sleep 4
printf "export CF_ACCOUNT='%s'\nexport BOT_TOKEN='%s'\nexport OWNER_ID='%s'\nexport WH_SECRET='%s'\n" "$CF_ACCOUNT" "$BOT_TOKEN" "$OWNER_ID" "$WH_SECRET" > env.sh; chmod 600 env.sh
export CF_ACCOUNT CF_TOKEN BOT_TOKEN OWNER_ID WH_SECRET
if curl -s -H "Authorization: Bearer $CF_TOKEN" "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT/d1/database?name=bzgz" | grep -q '"success":true'; then
  echo "D1 OK"; node deploy.js
else
  echo "D1 دسترسی ندارد؛ با رد کردن مرحله‌ی D1"; node -r ./skipd1.cjs deploy.js
fi
curl -s -X DELETE -H "X-Auth-Email: $CF_EMAIL" -H "X-Auth-Key: $CF_KEY" "https://api.cloudflare.com/client/v4/user/tokens/$TID" | grep -q '"success":true' && echo "توکن موقت پاک شد" || echo "⚠️ توکن موقت را دستی پاک کن"
unset CF_KEY CF_TOKEN
