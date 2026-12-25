# Changelog

## 7.21.1 (core v7.21, bundle v17 — proxies show "update available")

New core 7.21, built on the v7.1 "ready connection" design (every warm lane dials Telegram ahead of time, 8 warm lanes in Iran mode, early MTProto init) plus:
- **Bridge page cache:** the phone may keep the bridge page for `BRIDGE_CACHE` seconds (default 1800; `0` = never). A repeat start then skips TCP + TLS + the page download. Whether it shortens Telegram's own ping test depends on how the app starts the bridge, which could not be checked offline; it is one switch (`BRIDGE_CACHE=0`) to turn off. The boot token lives 120 s longer than the cache.
- **Adaptive batching** in both directions (from core 6.9): small messages 17 → 66 MB/s and WebCrypto calls per message 2.0 → 0 in a CPU benchmark. Nothing waits on a timer.
- **Bounded upload queue:** a client that ignores the window gets its lane closed (the 20 MB burst test).
- **Fix:** `refill()` could loop forever if the WebSocket constructor threw, freezing the bridge page. It is now bounded (regression test added; the v7.1 code hangs on it).
- **Fewer idle dials:** pre-connections to Telegram are refreshed when older than 45 s or dead (was 25 s); same readiness, about half the idle dials.
- Tests now cover pre-dial of two DCs, the early init layout (and `REVERSE=0`), 8 warm lanes, the cache header and the refill fix; the bridge tests run in Iran and plain mode.

Honest notes
- Ping is mostly the phone → Cloudflare path. This core removes work that happens *after* that (Telegram dial, cold lanes, repeat page loads); it does not shorten the path and no number is promised.
- Quota use is higher than core 6.9 by design (8 warm lanes, 15 minutes warm after the last use, about 8–9 new lane requests per minute while active).

## 7.21.0 (core v6.9, bundle v16 — proxies show "update available")

New
- **Me tab in sections** with a one-line explanation under each feature; **"What do the buttons do?"** help in the Usage tab.
- **Owner tools:** user filters + paging + last seen, per-user proxy limit and private note (`a_uset`), default proxy limit (`a_set`), broadcast audience (`a_bc` `seg`).
- **Core 6.9 (adaptive batching):** frames and Telegram messages that pile up while the previous batch is encrypted are handled together; each packet is still sent as its own WebSocket message. Upload queue over 16 MB closes the lane. Idle latency is unchanged.
- **Lighter panel:** fonts moved to `/f/N.woff2` (cached 1 year), `/app` is cached with ETag + stale-while-revalidate. 101 → 57 KB with Brotli (−44 %).

Fixes
- API routes called without an `id` returned a raw database error; they now answer "not found".
- A proxy report writes 2 rows instead of 3 (`ol:` is only rewritten when it changed noticeably or is 20 minutes old).
- Restoring a backup caps at 100 proxies per user instead of 30; `maxp` and `ul:<id>` follow the owner's settings.

Numbers (Node, fake network, same machine, core 6.8 → 6.9): small downstream messages 18 → 75 MB/s, 16 KB 138 → 310, upload 1400 B 10 → 24 MB/s, WebCrypto calls per message 2.0 → under 0.5, idle round trip 120 → 122 µs.

Honest notes
- These are CPU numbers. Real ping is mostly the path from the phone to Cloudflare; this release does not change it and no ping is promised.
- The 6.8 warm lanes (3 per page load) use more requests than 6.6 did; the quota effect could not be measured offline. Real-Cloudflare behaviour of the new font route, caching and the owner tools is untested here.
- `package-lock.json` could not be generated offline. Run `npm install` once on a machine with network and commit it.

## 7.12.0 (core v6.6 unchanged, bundle v15 — no proxy update needed)

New
- **Coloured bot buttons** (Bot API `style`: blue / green / red). Open-panel buttons are blue, create / repair / "add proxy" are green, delete / cancel / log out are red; back and navigation stay neutral. If Telegram ever rejects a colour, the message is sent again without colours, so colours cannot break a reply. Personal bots get the same colours.
- **Faster panel start:** the profile and the proxy list are requested at the same time instead of one after the other, which saves one network round trip (with a 240 ms route, about 0.3 s) before the first screen. Phones with 4 or fewer cores (or 2 GB of memory or less) start in **Lite mode** until the person chooses; the switch is in Me > Theme and shows the real state.
- Restoring a backup now strips `< > |` from proxy names (defence in depth; names were already escaped on display).

Honest note: the lag fix is the saved round trip plus Lite mode on weak phones. The CSS cost of blur and glow could not be measured on a real phone here, so no speed-up figure is claimed.

## 7.11.2

- **New proxies are named `bzgz-xxxxxx`** (their link starts with `server=bzgz-…`). Older `tgp-xxxxxx` proxies keep working unchanged; backup/restore accepts both. Worker names are lowercase by Cloudflare's rules.

## 7.11.1

- **Me tab:** shows your own Telegram profile photo (and @username) instead of the initial letter. It comes from Telegram on your device; nothing is sent to the server or stored. Falls back to the letter when Telegram gives no photo.

## 7.11.0 (core v6.6 unchanged, bundle v15 — no proxy update needed)

New
- **12 more locations** (23 fixed ones plus Smart): Netherlands 2 (Azure), Germany 2, Italy, Switzerland, Spain, Poland, Finland, Qatar, Saudi Arabia, Hong Kong, South Korea and USA West. The picker is now grouped (Europe / Middle East / Asia / Americas) and marks the places near Telegram's main servers. A region that Cloudflare does not accept for an account is skipped by the existing deploy fallback, so the proxy is simply deployed without a hint.
- **Phone ping** now also shows each proxy's location and its proxy→Telegram time (the part a location can really change) and, when proxies in two or more locations have been measured, names the best location so far.
- Bot: **📍 Locations** button (plain explanation of what a location does and does not change, in fa / en / ru); **🆕 What's new** moved next to Help.

Honest note: a location only changes the proxy→Telegram leg (about 100–130 ms of a typical ping). The phone→Cloudflare leg, which is most of it, depends on the user's network. The proxy core is unchanged.

## 7.10.1

- Removed the Cloudflare-IP guide (docs/PING.md, docs/PING.fa.md) and every mention of it. Nothing else changed.

## 7.10.0 (core v6.6 unchanged, bundle v15 — no proxy update needed)

New
- **📡 Phone ping** (Usage tab): the panel measures, from the phone's own browser, the first-connection time and the best of three follow-up requests to every proxy, with a green / yellow / red verdict and a plain explanation. These are real measurements, not estimates; they show whether the slow part is the route to Cloudflare (it almost always is).
- Bot: **🧭 Why is ping high?** (plain explanation + what to try) and **🆕 What's new** buttons in the main menu (fa / en / ru).
- Panel: calmer, cleaner skin (glass cards, softer shadows, button feedback, reduced-motion aware) and a short legend under the Usage toolbar that says what each button does.

Honest note: the proxy core is unchanged. Telegram's ping is about five round trips to Cloudflare in a row, and the core already starts the upstream connection immediately; measured, the Worker adds only about 100–130 ms of a typical 1200 ms ping.

## 7.9.3 (core v6.6 unchanged, bundle v15 — no proxy update needed)

New
- **Bulk delete:** in the panel's Usage tab, **☑ Select** → tap cards (or **All shown**, which respects search/filter) → **Delete**. Without a token the proxies are only removed from the panel; with a one-time token and account ID their Workers are deleted from Cloudflare too. API: `bulk_del` (max 10 ids per call, the panel sends batches of 10).
- **Log page:** the Usage tab's **📜 Log** shows the activity log with readable labels in fa / en / ru, red cards for outages, errors and security events, filters (all / outages & errors / security / activity) and "load more". API: `events` accepts `k: 'net'` and `before: <id>`, rows now carry `id`, answers carry `more`.
- **Vazirmatn font embedded** (Vazirmatn UI NL 33.003, SIL OFL 1.1, `docs/FONT-LICENSE-OFL.txt`) for Persian/Arabic letters only, so the panel needs no font download. The panel's CSP gained `font-src data:`.
- **Faster panel opening:** `/app` now sends an ETag and answers `304` with no body while the page is unchanged (the page is bigger now because of the font).

Honest note: nothing in this release changes the proxy core. Telegram's ping is dominated by the user's own round trips to Cloudflare, see the guide.

## 7.9.2 (core v6.6, bundle v15 — update your proxies once)

Bug fixes
- **Repair:** paused proxies that were marked down used to take the 8 slots of a repair run, so other down proxies were never reached. They are now skipped in the query itself.
- **Core:** if the bot could not be reached, the request and byte counts of that report were lost; they are now carried over to the next report.
- **Mini App:** after 24 hours the panel's sign-in expires by design, and the user only saw "Authentication failed". It now explains it in fa / en / ru and offers a Close button (also shown when the panel is opened again after 23 h).

New
- **🔗 Links** button in the bot: all your proxy links in one message.
- **Slow-upstream warning:** a proxy whose measured Telegram open time is above 600 ms gets a ⚠️ tag in the panel and in the bot's ⚡ Ping screen, with the advice to try another location.
- Bot menu re-arranged (8 rows).

## 7.9.1 (core v6.5, bundle v14 — update your proxies once)

- **Core 6.5, honest numbers:** the hedged connect to Telegram now adapts to the measured open time (hedges start at about 2.5x and 5x the moving average, never earlier than 350 / 900 ms; before the first measurement the old 1.2 s / 2.8 s apply). It shortens the *tail* — a stalled first attempt is replaced sooner — and does not change a normal, healthy connect. There are no hidden tricks here: your ping is still mostly your provider's route to Cloudflare.
- **Measured, not guessed:** each proxy reports how long Telegram's side needs to open a socket; the Mini App shows it on the card and the bot's ⚡ Ping screen shows it next to the bot-server → proxy time.
- **Repair down proxies (owner):** Mini App → System, bot `/repair` or Admin → 🔧. Re-checks proxies marked down (8 per run), clears false alarms, and tells the owners of dead ones what to do (once per 6 h). It cannot re-deploy a proxy — that needs the owner's own Cloudflare token.
- **Full backup from the bot (owner):** `/backup`, Admin → 💾 or Mini App → System. The bot sends the data export, the proxy core and the Mini App it is running, plus a link to the full source zip on GitHub (the bot's own worker file is not available at runtime).
- **Richer bot menu:** 📊 Usage, ⚡ Ping, 🤖 Personal bot, 🛠 Admin (admins/owner), in fa / en / ru.
- API: `a_repair`, `a_backup`; `/r` report accepts `o` (open time ms); proxy list carries `ol`.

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
