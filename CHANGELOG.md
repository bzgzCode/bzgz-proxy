# Changelog

## 7.9 (core v6.4, bundle v13 — update your proxies once to enable limits)

- **Live limits for every proxy:** the bot answers each usage report with what the core must enforce right now — pause (daily cap reached or expiry date passed), maximum simultaneous devices (distinct IPs) and lanes per device. Limits reach a proxy within about 5 minutes. They are practical limits, not billing: usage is reported in batches, devices are counted per running worker instance, and connections that are already open may finish.
- **Per-proxy settings (⚙️ on the card):** max devices, daily GB cap, expiry date and a private note; badges on the card; Telegram alert once per day when a limit stops a proxy. API: `pset`.
- **Personal bot:** a user can attach their own Telegram bot (from @BotFather) and manage proxies from it — list, usage, "add to Telegram" button, device and daily-cap buttons. Protected by a password: PBKDF2 hash with a salt, 12-hour sessions per chat (max 3), 5 wrong tries lock it for 15 minutes with an alert, the password message is deleted at once. The bot token is stored AES-GCM encrypted (key derived from `WH_SECRET`; rotating `WH_SECRET` means re-adding the bot). Webhook `/ub/<bot id>/<secret>` also checks Telegram's secret-token header. API: `ubot_info`, `ubot_add`, `ubot_kick`, `ubot_del`. Personal bot secrets are never part of the export file.
- **Panel:** new Guide (quick start, feature tiles, 15 questions in fa/en/ru with live search and categories), nicer accordion, debounced search, lighter rendering for long proxy lists.
- Tests: backend (`t6`), core limits end-to-end, UI.

## 7.8 (core v6.3, bundle v12 — update your proxies once to get the faster connect)

- **Faster connect on bad networks:** if the first WebSocket handshake of the bridge page hangs (typical on lossy mobile networks, where a browser waits 5–10 s before giving up), a second socket is raced after 1.8 s and a third after 4.2 s; the first one that opens wins and the others are closed. Healthy networks open exactly one socket, as before. Covered by `test/bridge.mjs`, which runs the real bridge script in a fake browser.
- **Owner tools (System tab in the admin panel):** bot health (version, last monitor run, Telegram webhook state and last error, today's requests/traffic, stored rows), announcement shown on every user's home screen, maintenance mode (users cannot create/update proxies, in the panel and in the bot; existing proxies keep working), "re-set webhook & menu" button, and a **full backup / restore** of everything the bot stores (users, proxies, shares, settings, 30 days of usage) in chunks, never overwriting existing rows.
- **QR code** for every proxy link (button ▦ on the card): generated inside the panel (no library, no network), shareable as a PNG.
- **Panel polish:** coloured status edge on proxy cards, press feedback and light haptics, reduced-motion support, banner cards.
- API: `a_announce`, `a_maint`, `a_status`, `a_fixhook`, `a_export`, `a_import` (owner/admin only); `me` now also returns `ann` and `maint`.

## 7.6 (core v6.2, bundle v11 — proxies need no update)

Professional panel + monitoring release. Everything runs on the Cloudflare free plan; nothing is estimated or faked (numbers come from real health checks, reports and usage rows).

- **Dashboard:** overview (total / online / down / outdated), 7-day request chart, search, sort (usage, name, problems first), favorites, categories, dark / light / auto theme, lite mode for weak phones.
- **Monitoring:** outage log (down → back online with duration), per-proxy uptime 7/30 days, 14-day bar chart, Telegram alerts when a proxy goes down / recovers, warning at 80 000 of the 100 000 daily free requests, per-type alert switches.
- **Network tools:** stability test (12 probes → loss, average, jitter, min–max) on top of the Ping Doctor and Auto-fix from 7.5.
- **Security centre:** counts of outdated proxies, shares without password, Iran-only filters, security events; Cloudflare token check (active, expiry, can read / edit Workers, workers.dev subdomain) that changes and stores nothing; security event log (lock, rotate, bad token, ban).
- **Backup / restore:** JSON export (links only if you tick the box), restore re-attaches your own proxies, ignores foreign or invalid entries, safe to run twice.
- **Activity log** per user; **admin:** activity report, error list (tokens/ids scrubbed, owner can clear), down proxies, security events.
- D1: events table + indexes, batched meta lookups (fewer queries), events older than 45 days pruned daily.
- Docs: `docs/API.md`, `docs/DEVELOPMENT.md`.

## 7.5 (core v6.2, bundle v11)

- **Smarter Ping Doctor.** The ping test now splits the delay into *you → Cloudflare* and *Cloudflare → Telegram* (plus the Cloudflare data centre that answered) and says which part is the problem. It uses a new owner-only probe on the proxy (`/_t/<secret>`) that times the worker's connection to Telegram.
- **Auto-fix ping.** One button redeploys your proxy to 5 locations in turn (Smart, Automatic, Netherlands, Germany, UAE), measures the real delay to Telegram for each and keeps the fastest. Link and settings stay the same; takes about a minute. It needs your Cloudflare token for that run only — the token is never stored, so a fully unattended schedule is not possible by design.
- Update each proxy once from the panel to get the new core.

## 7.4 (core v6.1, bundle v10)

- **Fewer round trips when Telegram connects** (the number Telegram shows as "ping" is the whole connection set-up, roughly 8 round trips):
  - The bridge page now answers Telegram's HELLO locally (the session token is embedded in the page, which is already protected by the secret link), saving one round trip.
  - The bridge keeps two WebSocket lanes open in advance; a new Telegram connection takes a ready one instead of opening a new TCP/TLS/WebSocket connection (frame ids are rewritten in both directions). Unused ready lanes are closed after 45 s and refilled only while the proxy is in use; the server also drops a never-used lane after 75 s.
  - The speculative Telegram dial now starts when the lane is actually opened.
  - Both can be disabled with the `FASTBRIDGE=0` variable. Cost: a few extra requests against the free daily quota.

## 7.3 (core v6, bundle v9)

- **Lower connect latency:** the core now dials the most likely Telegram data centre the moment a lane opens and reuses that socket when the client's handshake agrees (saves about one client round trip per connection; a wrong guess is closed). Disable with the `FASTDIAL=0` variable.
- **Ping Doctor** in the panel's ping test: when the measured delay is high it lists ordered options (fresh route, Wi-Fi/mobile, location change, proxy clean-up) with honest wording — most delay is the ISP's route to Cloudflare.

## 7.2

- **Step-by-step deploy screen** (token check → account → upload → enable → verify) with live progress and a clear error, for create, update and new-link.
- **FAQ in the bot:** a “FAQ” button on the main menu with eight common questions and answers (Persian/English), plus a “Stability tips” button.
- **Emergency kit:** one message with every proxy link (bot button or panel card) to keep in Saved Messages. No guarantee in a full shutdown.
- **“Only from Iran” option** (GEO) in the update dialog.
- **Daily-limit warning:** the free Cloudflare plan allows 100,000 requests/day per account; the panel warns at 80,000 because running out is a common reason a busy proxy drops.
- New teal/blue colour theme, desktop layout, 13 locations with flags.

## 7.1

- **Proxy core v5 — fewer disconnects.** A lane that fails to open is retried (3 times, short back-off) and only that lane is dropped; before, one failed connection closed the whole session, which looked like constant reconnecting. The Telegram-side dial is hedged (parallel attempts, first socket that opens wins). Per-IP lane cap raised from 128 to 1024 because many mobile subscribers (CGNAT) share one address. Fewer buffer copies on the hot path.
- **13 server locations with country flags** (Netherlands, Germany, UK, France, Sweden, UAE, Bahrain, India, Singapore, Japan, USA, plus Smart and Automatic).
- Prettier action buttons.
- Existing proxies keep running the old core until their owner taps *Update*.

## 7.0

- **Share a proxy by name:** the owner gives a proxy a name (e.g. `saman`) and an optional password; a friend writes it in the bot (or `/use saman`, or the “Use a friend's proxy” button) and gets the proxy — no Cloudflare account or token. Passwords are stored as salted PBKDF2-SHA256 hashes, 5 wrong tries lock the name for 15 minutes and alert the owner, “New link” or removing the share cuts everyone off.
- **Usage page on each proxy's own link:** `https://<proxy>.workers.dev/_u/<secret>` shows today / 7-day traffic. Served by a thin wrapper deployed in front of the unmodified core; without the secret the path behaves like any other.
- **Forced join lives in the bot chat**, not in the Mini App: the bot sends the join message with buttons, the panel only points to it.
- **Manual updates only:** each proxy records its code version; the panel shows an “Update available” notice with release notes and an *Update now* button. Nothing is ever pushed to users' proxies, and declining keeps the old version working.
- Ping test button (device → proxy delay), cleaner cards, fixes: replies are now awaited so they cannot be dropped.
- **Smart placement** is now the default server location (best for mobile data); fixed regions remain available.
- Compact 3-column action tiles on proxy cards (much shorter page).
- Proxy core unchanged.

## 6.0

- **Updates never wipe users' settings:** schema is created idempotently at start-up; proxy *Update* keeps link, pause state, location and custom Cloudflare variables (`keep_bindings`).
- **Fixed server location** (Auto / Europe / USA / Asia) via Cloudflare placement hints, chosen when creating or updating a proxy. Proxy core unchanged.
- **Forced join:** fails closed when mis-configured (bot not admin) instead of letting everyone in; `/lock on` self-tests every channel.
- **Security:** webhook secret-token header, constant-time secret comparisons, strict CSP and security headers on the Mini App, clearer in-app security card, security model documented.
- Removed the hard-coded credit handle from the code.
- Mini App: nicer navigation, location picker, security card.

## Unreleased

- Forced join can be switched on/off from the bot (`/lock on|off`) and from the Mini App settings; users see a "you have joined" confirmation after joining and on `/start`.
- Private channels supported (`/addchannel -100… https://t.me/+invite`, or the bot creates the invite link itself).
- Mini App: proxy status badges, last report time, **pause / resume** and **new link** actions, labelled action cards, "Get the latest Telegram" card (Google Play, App Store, telegram.org/dl).
- Token creation now uses a pre-filled Cloudflare link (Workers Scripts: Edit + Account Settings: Read).
- Fixes: rename rejects empty names, delete tolerates already-removed workers, partial create keeps finished proxies, per-user cap of 30, removing a proxy also clears its usage rows, monitor skips paused proxies.
- Proxy core unchanged.

## 4.0.0
- New proxy core v4: per-hostname Persian decoy, keyed `/health`, token key separation, constant-time comparisons, retrying upstream dial, back-pressure cap, per-IP and global lane caps, optional `GEO` allow-list, BigInt-free AES-CTR.
- Forced join is now enforced in the Mini App API and has a join screen in the panel; membership cache 60 s; channel changes reset the cache.
- Bot only processes private chats; HTML-escaped ticket close; webhook errors are logged.
- Monitor sends `x-k` header to the new keyed `/health`.
- End-to-end test suite and CI.
