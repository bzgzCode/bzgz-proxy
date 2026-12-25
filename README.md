<div align="center">

# 🔥 Bzgz Proxy

### پروکسی تلگرام روی اکانت کلودفلر خودت؛ بدون سرور شخصی
### *Your Telegram proxy on your own Cloudflare account — no personal server*

[![Version](https://img.shields.io/badge/version-7.21.0-red?style=for-the-badge)](https://github.com/bzgzCode/bzgz-proxy)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![Telegram Bot](https://img.shields.io/badge/Bot-@ProxyBzgzBot-229ED9?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/ProxyBzgzBot)
[![Channel](https://img.shields.io/badge/Channel-@BzgzCode-229ED9?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/BzgzCode)

**[🤖 شروع با بات](https://t.me/ProxyBzgzBot)** · **[📢 کانال](https://t.me/BzgzCode)** · **[🛟 پشتیبانی](https://t.me/Xmcgz)**

</div>

---

## 📖 این پروژه چیه؟ | What is it?

**Bzgz Proxy** یک ربات و مینی‌اپ تلگرام است که برای هر کاربر، روی **اکانت کلودفلر خودش** یک پروکسی وب (Web Proxy) می‌سازد. نه سرور شخصی لازم است، نه هزینه ماهانه؛ پروکسی روی زیرساخت رایگان Cloudflare Workers اجرا می‌شود و کنترلش دست خود کاربر است.

*Bzgz Proxy is a Telegram bot & mini-app that creates a web proxy for each user on **their own Cloudflare account**. No personal server, no monthly cost — it runs on the free Cloudflare Workers platform and stays under the user's control.*

---

## ✨ امکانات | Features

- ⚡ **روش پروکسی معکوس (Reverse Proxy Method)** — ورکر از قبل به تلگرام وصل و آماده است؛ وقتی کاربر وصل می‌شود، مستقیم روی اتصال آماده می‌رود و معطلی اتصال کمتر می‌شود
- 🇮🇷 **بهینه‌سازی برای شرایط ایران** — تنظیم مخصوص پینگ بالا، قطعی و اینترنت ناپایدار
- 🔄 **چند مسیر همزمان** — چند اتصال آماده نگه داشته می‌شود و سریع‌ترین انتخاب می‌شود
- 🩺 **دکتر پینگ** — پروکسی‌ها با پینگ واقعی گوشی مرتب می‌شوند و بهترین اول نشان داده می‌شود
- 🌍 **لوکیشن‌های مختلف** — انتخاب لوکیشن ورکر و مقایسه با پینگ گوشی
- 🔗 **دامنه شخصی** — اتصال دامنه خودت به پروکسی
- 🛠️ **پنل مدیریت** — مدیریت پروکسی‌ها، کاربران و تنظیمات از داخل مینی‌اپ
- 🔁 **وصل شدن دوباره خودکار** — وقتی اینترنت ضعیف یا قطع می‌شود
- 🚀 **به‌روزرسانی آسان** — با دکمه Update، بدون از دست رفتن لینک و تنظیمات
- 🌐 **چندزبانه** — فارسی، انگلیسی و روسی

---

## 🆕 نسخه 7.21 چه تغییری کرده؟ | What's new in v7.21

- 🔄 **روش پروکسی معکوس:** اتصال ورکر به تلگرام قبل از رسیدن اولین بسته کاربر شروع می‌شود؛ یک رفت‌وبرگشت بیهوده از مسیر اتصال حذف شد
- 🇮🇷 **بهینه‌سازی برای شرایط ایران:** مسیرهای آماده بیشتر، بررسی سلامت اتصال‌ها، رها کردن سریع مسیر مرده و وصل شدن دوباره خودکار
- ⚡ **اتصال آماده:** چند مسیر گرم با پیش‌اتصال به سرورهای تلگرام آماده نگه داشته می‌شوند تا زمان وصل شدن کمتر شود
- 🩺 **دکتر پینگ بهتر:** مرتب‌سازی پروکسی‌ها بر اساس پینگ گوشی و نمایش بهترین گزینه
- 🛡️ لینک و تنظیمات کاربران عوض نمی‌شود؛ فقط کافی است Update بزنند

---

## ⚙️ چطور کار می‌کند؟ | How it works

```text
📱 گوشی کاربر  ←→  ☁️ ورکر کلودفلر (اکانت خود کاربر)  ←→  ✈️ سرور تلگرام
```

1. کاربر از طریق بات و مینی‌اپ، پروکسی را روی اکانت کلودفلر خودش می‌سازد
2. ورکر چند اتصال آماده به سرورهای تلگرام نگه می‌دارد (روش پروکسی معکوس)
3. وقتی کاربر در تلگرام روی لینک پروکسی می‌زند، اتصال از مسیر آماده برقرار می‌شود
4. اگر مسیری کند یا مرده باشد، سریع رها و مسیر سالم جایگزین می‌شود

---

## 📱 نصب و دیپلوی با ترموکس | Install & deploy with Termux

فایل‌های پروژه به صورت تخت (flat) کنار هم هستند:

```text
worker.js
app.html
core.html
schema.sql
```

مراحل دیپلوی در ترموکس:

```bash
cd ~/bzgz2
unzip -o ~/storage/downloads/bzgz-v721.zip
bash go2.sh
```

> ⚠️ نکته: فایل‌ها باید مستقیم داخل پوشه `~/bzgz2` باشند، نه داخل پوشه `src`.
> بعد از دیپلوی موفق، در تلگرام به بات `/start` بزنید.

*The project files sit flat next to each other. Deploy from Termux with the commands above, then send `/start` to your bot in Telegram.*

---

## 📶 درباره پینگ؛ صادقانه | About ping — honestly

- پینگ پروکسی وب روی ورکر کلودفلر به مسیر اینترنت کاربر تا کلودفلر، اپراتور و لوکیشن ورکر بستگی دارد
- روش پروکسی معکوس و بهینه‌سازی ایران **زمان وصل شدن** را کمتر می‌کنند، اما پینگ ثابت را به عدد خاصی تضمین نمی‌کنند
- برای بهترین نتیجه، چند لوکیشن بسازید و با دکتر پینگ، سریع‌ترین را روی گوشی خودتان انتخاب کنید
- دامنه شخصی هم می‌تواند به پایداری مسیر کمک کند
- هیچ روش ضدفیلتر یا ضدبن صددرصدی وجود ندارد و چنین قولی داده نمی‌شود

*Ping depends on the user's route to Cloudflare, their operator, and the Worker location. The Reverse Proxy Method and Iran optimization reduce connection time, but no specific ping number is guaranteed. Build several locations and pick the fastest with the Ping Doctor on your own phone.*

---

## 🔐 امنیت و حریم خصوصی | Security & privacy

- پروکسی روی اکانت کلودفلر **خود کاربر** اجرا می‌شود و کنترلش دست خودش است
- توکن‌ها و کلیدها را هرگز در چت، اسکرین‌شات یا گیت‌هاب منتشر نکنید
- اگر کلیدی جایی لو رفت، سریع عوضش کنید
- برای اکانت گیت‌هاب و تلگرام، تأیید دومرحله‌ای را روشن کنید

---

## 📫 پشتیبانی و کانال | Support & channel

- 🤖 بات: [@ProxyBzgzBot](https://t.me/ProxyBzgzBot)
- 📢 کانال: [@BzgzCode](https://t.me/BzgzCode)
- 👤 مالک: [@Lappeh](https://t.me/Lappeh)
- 🛟 پشتیبانی: [@Xmcgz](https://t.me/Xmcgz)

---

<div align="center">

### ✨ ساخته‌شده توسط [@BzgzCode](https://t.me/BzgzCode) در بندرعباس ✨
*Built by [@BzgzCode](https://t.me/BzgzCode) in Bandar Abbas*

اگر پروژه به کارت آمد، یک ⭐ به ریپو بده!
*If this project helped you, give the repo a ⭐!*

</div>
