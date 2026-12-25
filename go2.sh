#!/data/data/com.termux/files/usr/bin/bash
cd ~/bzgz2 || exit 1
for f in worker.js app.html core.html deploy.js env.sh; do [ -f $f ] || { echo "❌ $f نیست"; exit 1; }; done
grep -q secM app.html || cp ~/v76/src/app.html ~/v76/src/worker.js ~/v76/src/core.html ~/v76/schema.sql . || { echo "❌ فایل v7.6 نیست"; exit 1; }
source ./env.sh
read -rp "ایمیل کلودفلر: " CF_EMAIL
read -rsp "Global API Key: " CF_KEY; echo
export CF_EMAIL CF_KEY
OUT=$(node -e '
const H={"X-Auth-Email":process.env.CF_EMAIL,"X-Auth-Key":process.env.CF_KEY,"content-type":"application/json"};
const j=async(p,o={})=>(await fetch("https://api.cloudflare.com/client/v4"+p,{headers:H,...o})).json();
(async()=>{
 const a=process.env.CF_ACCOUNT||(await j("/accounts")).result?.[0]?.id; if(!a){console.error("no account");process.exit(1)}
 const g=(await j("/user/tokens/permission_groups")).result||[];
 const want=["Workers Scripts Write","D1 Write","Account Settings Read"];
 const ids=want.map(n=>g.find(x=>x.name===n)?.id).filter(Boolean);
 if(ids.length<3){console.error("permission groups missing: "+ids.length+"/3");process.exit(1)}
 const r=await j("/user/tokens",{method:"POST",body:JSON.stringify({name:"bzgz-deploy-"+Date.now(),policies:[{effect:"allow",resources:{["com.cloudflare.api.account."+a]:"*"},permission_groups:ids.map(id=>({id}))}]})});
 if(!r.success){console.error(JSON.stringify(r.errors));process.exit(1)}
 console.log(a+"\n"+r.result.id+"\n"+r.result.value);
})()') || { echo "❌ ساخت توکن موقت نشد (ایمیل/کلید؟)"; exit 1; }
mapfile -t R <<<"$OUT"; export CF_ACCOUNT=${R[0]} CF_TOKEN=${R[2]}; TID=${R[1]}
echo "✅ توکن موقت با دسترسی D1 ساخته شد"; sleep 4
node deploy.js; RC=$?
curl -s -X DELETE -H "X-Auth-Email: $CF_EMAIL" -H "X-Auth-Key: $CF_KEY" "https://api.cloudflare.com/client/v4/user/tokens/$TID" | grep -q '"success":true' && echo "توکن موقت پاک شد"
unset CF_KEY CF_TOKEN
[ $RC = 0 ] && { sleep 3; echo "مینی‌اپ جدید روی سرور: $(curl -s https://bzgz-bot2.bssssaajaad.workers.dev/app | grep -c setM) (1 یعنی موفق)"; } || echo "❌ دیپلوی ارور داد (بالا را ببین)"
