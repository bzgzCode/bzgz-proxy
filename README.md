<div align="center">

<img src="docs/banner.png" alt="Bzgz WEB Proxy" width="100%">

# Bzgz WEB Proxy

**Your own Telegram proxy on your own free Cloudflare account — in seconds.**
No VPS, no server to maintain, nothing to install.

**English** · [فارسی](README.fa.md)

[![Version](https://img.shields.io/github/v/release/bzgzCode/bzgz-proxy?color=7c3aed&label=release)](https://github.com/bzgzCode/bzgz-proxy/releases)
[![License](https://img.shields.io/badge/license-MIT-14b8a6)](LICENSE)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![Telegram](https://img.shields.io/badge/Telegram-@BzgzCode-26A5E4?logo=telegram&logoColor=white)](https://t.me/BzgzCode)
[![Stars](https://img.shields.io/github/stars/bzgzCode/bzgz-proxy?style=flat&color=f59e0b)](https://github.com/bzgzCode/bzgz-proxy/stargazers)

📢 Channel: [@BzgzCode](https://t.me/BzgzCode) · 🤖 Bot: [@ProxyBzgzBot](https://t.me/ProxyBzgzBot)

</div>

---

## ✨ What's new in 7.12

- 🎨 **Coloured bot buttons** (blue / green / red), with automatic fallback if Telegram rejects a colour.
- ⚡ **Faster panel start:** profile and proxy list load together; weak phones start in Lite mode.
- 🛡️ Restoring a backup strips risky characters from proxy names.

### 7.11

- 📍 **12 more locations** (23 fixed + Smart), grouped picker, and a plain explanation of what a location changes.
- 📡 Phone ping also shows proxy→Telegram time per location and names the best one.
- 📍 **Locations** button in the bot.

<details>
<summary>Earlier releases</summary>

### 7.10

- 📡 **Phone ping** in the panel: real timings from your phone to each proxy, with a plain verdict.
- 🧭 **Why is ping high?** and 🆕 **What's new** buttons in the bot; calmer panel look and a legend for the buttons.
- The proxy core is unchanged (see the note in the CHANGELOG).

### 7.9.3

- ☑ **Bulk delete** and 📜 a clear **log page** (filters, red errors) in the panel.
- 🔤 **Vazirmatn font embedded** for Persian; the panel opens faster on repeat visits (ETag/304).
- The proxy core is unchanged in these releases.

### 7.9.1

- 🔧 Owner **repair** for down proxies and a **full backup sent by the bot**.
- ⚡ Core 6.5: adaptive hedged connect + measured open time on every card.
- 🧩 Richer bot menu (usage, ping, personal bot, admin).

### 7.9

- ⚙️ **Per-proxy limits** — max devices, daily GB cap, expiry date, note.
- 🤖 **Personal bot** — manage your proxies from your own password-protected bot.
- 📖 **New guide + searchable FAQ** in fa / en / ru, faster and prettier Mini App.

</details>

Full list: [CHANGELOG](CHANGELOG.md).

## 📱 Screenshots

<p align="center">
<img src="docs/shot-usage.png" width="190" alt="Usage tab with select, log and phone ping">&nbsp;
<img src="docs/shot-locations.png" width="190" alt="Grouped location picker">&nbsp;
<img src="docs/shot-ping.png" width="190" alt="Phone ping">&nbsp;
<img src="docs/shot-settings.png" width="190" alt="Proxy settings">&nbsp;
<img src="docs/shot-guide.png" width="190" alt="Guide and FAQ">
</p>
<p align="center"><sub>Mini App in English; it also speaks Persian and Russian. Screenshots use demo data.</sub></p>

## What is it?

A Telegram **bot + Mini App** that deploys personal **Telegram WEB proxies** to **each user's own Cloudflare account**. You give a Cloudflare API token once; the bot creates the proxy, hands you the link, and keeps an eye on it. The token is used for one API call and is **never stored**.

You can run your own copy of the bot (see [Quick start](#quick-start)) or use the public one: [@ProxyBzgzBot](https://t.me/ProxyBzgzBot).

## Features

| | Feature | Details |
|---|---|---|
| 🚀 | **One-tap proxies** | Create, rename, pause/resume, update, new link, delete. Several proxies per user (30 max). |
| 🌍 | **23 server locations** | Smart, Automatic, or a fixed place in Europe, the Middle East, Asia and the Americas — grouped picker, places near Telegram's main servers marked ⭐. |
| 📡 | **Phone ping** | Measures from *your phone* to every proxy and shows the proxy→Telegram time per location, with a plain verdict. Real numbers, no estimates. |
| ☑ | **Bulk delete + log page** | Select several proxies and delete them together; a readable log with red errors and filters. |
| 🤝 | **Share by name** | A friend types a name (+ optional password) in the bot and uses your proxy without a token. 5 wrong tries → 15 min lock. |
| 📊 | **Usage page** | Per-proxy usage on its own link, plus charts in the Mini App. |
| ⚡ | **Ping Doctor + Auto-fix** | Splits the delay into *you → Cloudflare* and *Cloudflare → Telegram*, says which part hurts, and can test 5 locations and keep the fastest in one tap (needs your token for that run; never stored). |
| 📈 | **Monitoring** | Outage history, 7/30-day uptime, down/recovery and quota alerts (switchable), stability test. |
| 🛡️ | **Security centre** | Token permission check, security log, backup/restore, activity log. |
| 🎨 | **Dashboard** | Search, favorites, categories, dark/light theme, lite mode. |
| ⚙️ | **Per-proxy limits** | Max devices, daily GB cap, expiry date and a note for each proxy. Enforced by the proxy within ~5 minutes (practical limits, not billing). |
| 🤖 | **Personal bot** | Manage your proxies from your own Telegram bot behind a password (hashed, 12 h sessions, 5 tries → 15 min lock, token stored encrypted). |
| 🔧 | **Repair + backup from the bot** | Owner: `/repair` re-checks down proxies and tells their owners what to do; `/backup` sends the data export, core and Mini App to your chat. |
| 🩺 | **Owner tools** | System tab: bot health, announcements, maintenance mode, webhook repair, full backup/restore. |
| 🆘 | **Emergency kit** | All your proxy links in one message to keep in Saved Messages. |
| 🇮🇷 | **Country allow-list** | Optional “only Iran” (or any country list) per proxy. |
| 🔄 | **Opt-in updates** | Updating is manual; your link and settings stay the same. |
| ❓ | **FAQ + stability tips** | Built into the bot. |
| 🛡️ | **Forced channel join** | Public or private channels; `/lock on\|off`. Enforced in the bot *and* the Mini App API. |
| 🧰 | **Admin tools** | Support tickets, ban/unban, broadcast, health alerts when a proxy goes down. |
| 🌐 | **3 languages** | English, Persian, Russian. |

## How it works

```
Telegram app ──HTTPS/WebSocket──▶ user's Cloudflare Worker (core) ──WebSocket──▶ Telegram DCs
                                         ▲ usage reports
Bot / Mini App (this repo's worker + D1) ┘ deploys and monitors the proxies
```

| Worker | Runs on | Code |
|---|---|---|
| **Bot** (manager) | your Cloudflare account + a D1 database | `src/worker.js`, `src/app.html` |
| **Proxy core** | each *user's* own Cloudflare account | `src/core.html` (deployed by the bot) |

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## About ping (please read)

The number Telegram shows as “ping” is the time to **set up a brand-new connection** (about 8 round trips: TCP/TLS, bridge page, session, WebSocket, then Telegram). It is not the speed of your chats or downloads — those are fast once connected.

| What helps | How |
|---|---|
| **Core** | Dials Telegram ahead of time; answers the session HELLO locally; keeps two ready WebSocket lanes (opt out with `FASTBRIDGE=0` / `FASTDIAL=0`). |
| **Location** | Try Smart, 🇳🇱, 🇩🇪 and compare with the in-panel ping test. |
| **Several proxies + “Auto-switch proxies”** | Telegram picks the fastest one for you. |
| **Fresh route** | Toggle airplane mode for 5 s, or switch Wi-Fi ↔ mobile data. |

Most of the delay is your ISP's route to Cloudflare, which no proxy can change. Telegram's ping is roughly **five round trips in a row** to Cloudflare, so on a route of 240 ms it is about 1200 ms whatever the code does; the Worker itself adds only about 100–130 ms. A location only changes the shorter proxy→Telegram leg. Results vary a lot by operator, city and hour, so this project promises no fixed number: use **📡 Phone ping** in the panel to see your real route.

## Quick start

**You need:** Node.js 22+, a Cloudflare account, a bot token from [@BotFather](https://t.me/BotFather), and your numeric Telegram id (from [@userinfobot](https://t.me/userinfobot)).

```bash
git clone https://github.com/bzgzCode/bzgz-proxy && cd bzgz-proxy
npm install
npx wrangler d1 create bzgz-proxy      # copy database_id into wrangler.toml
npm run db:init
# set OWNER_ID in wrangler.toml, then:
npx wrangler secret put BOT_TOKEN
npx wrangler secret put WH_SECRET      # any long random string
npm run deploy
# open once in a browser to register the webhook, menu and commands:
# https://<your-worker>.workers.dev/setup/<WH_SECRET>
```

Full guide: [docs/SETUP.md](docs/SETUP.md) · [فارسی](docs/SETUP.fa.md)

To **update** later, run `npm run deploy` again — users' data is kept. Each proxy owner then taps *Update* in the panel (optional).

## Configuration

| Where | Name | Purpose |
|---|---|---|
| Bot worker (secret) | `BOT_TOKEN` | Token from @BotFather |
| Bot worker (secret) | `WH_SECRET` | Random string in the webhook / setup URL |
| Bot worker (var) | `OWNER_ID` | Your numeric Telegram id (the owner) |
| Bot worker | `DB` | D1 binding |
| Proxy (optional) | `GEO` | Country allow-list, e.g. `IR` (also a switch in the panel) |
| Proxy (optional) | `FASTDIAL` / `FASTBRIDGE` | Set to `0` to disable the speed-ups |
| Proxy (optional) | `LANES_PER_IP` / `MAX_LANES` | Connection caps (defaults 1024 / 2000) |

## Security at a glance

| Topic | What we do |
|---|---|
| Cloudflare tokens | Used for one API call, never stored or logged; the chat message holding it is deleted. |
| Token scope | The link pre-selects only *Workers Scripts: Edit* and *Account Settings: Read*. |
| Mini App auth | Telegram `initData` HMAC, 24 h max age, constant-time compare. |
| Webhook | Secret in the URL **and** Telegram's secret-token header. |
| Share passwords | PBKDF2-SHA256, per-share salt, lockout after 5 failures. |
| Proxy links | Random secret per proxy; *New link* rotates it. Unknown visitors see a decoy website. |
| Telegram traffic | End-to-end protected by Telegram's own encryption; the proxy only forwards it. |

This is a **censorship-circumvention** tool, not an anonymity tool: Cloudflare can see IPs, timing and volume (not content). Details and reporting: [SECURITY.md](SECURITY.md).

## Limits

| Limit | Note |
|---|---|
| 100,000 requests/day per Cloudflare account (free plan) | Every Telegram connection is a request. The panel warns at 80,000; running out is a common reason a busy proxy drops. |
| `*.workers.dev` | Blocked in some countries. A custom domain helps but is not set up automatically. |
| Terms | Each user deploys to **their own** account and must follow Cloudflare's Terms and local law. |

## Tests

```bash
npm test      # Node 22+
```

The end-to-end suite simulates a Telegram client, the bridge page, the worker and Telegram's upstream. It does **not** talk to real Telegram or Cloudflare, so behaviour with real clients can still differ.

## Contributing · Security · License

[CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md) · [MIT License](LICENSE)

Not affiliated with or endorsed by Telegram or Cloudflare. Provided “as is”, without warranty.
