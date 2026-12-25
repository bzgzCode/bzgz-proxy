# API

All routes are `POST /api/<route>` with the Telegram `initData` in the `x-init` header (HMAC-verified; max age enforced). Body and reply are JSON; replies are `{ok:true,...}` or `{ok:false,error:"code"}`. Cloudflare tokens are accepted only in the body of `create`, `update`, `delete`, `token_check`, used for that request and never stored. Mutating routes are rate-limited per user (`rl<uid>`).

| Route | Who | Purpose |
|---|---|---|
| `me`, `settings`, `chk` | user | profile, language / notifications, forced-join check |
| `proxies` | user | own proxies with usage, `ver`, `loc`, `fav`, `tag` |
| `create`, `update`, `delete`, `rotate`, `power`, `rename` | user | proxy lifecycle |
| `share_set`, `share_del` | user | share by name (+ password) |
| `pmeta` `{id,fav,tag}` | user | favorite / category |
| `uptime` `{id}` | user | `up7`, `up30`, outages, 14 day minutes down, check cycle |
| `events` `{k:'act'|'sec'}` | user | own activity / security events |
| `prefs` `{set:{down,quota,sec}}` | user | alert switches |
| `security` | user | counts + recent security events |
| `token_check` `{token}` | user | read-only permission check |
| `backup` `{links}` / `restore` `{data}` | user | export / import |
| `kit`, `tickets`, `ticket`, `tnew` | user | emergency kit, support |
| `a_stats`, `a_users`, `a_user`, `a_ban`, `a_adduser`, `a_tickets`, `a_reply`, `a_close` | admin | management |
| `a_activity`, `a_errors`, `a_secev`, `a_down` | admin | reports |
| `a_status` | admin | bot health: version, cron heartbeat, webhook info, today's traffic, row counts |
| `a_announce` `{text}`, `a_maint` `{on,text}`, `a_fixhook` | owner | announcement, maintenance mode, re-run webhook/menu setup |
| `a_export` / `a_import` `{t,rows}` | owner | full backup; import takes ≤ 40 rows of one table per call (`users`, `proxies`, `shares`, `admins`, `channels`, `meta`, `usage`), `INSERT OR IGNORE` |
| `a_errors_clear`, `a_admins`, `a_addadmin`, `a_rmadmin`, `a_channels`, `a_addch`, `a_rmch`, `a_fj`, `a_bc` | owner | settings, broadcast |

Other endpoints: `/hook/<WH_SECRET>` (Telegram webhook), `/setup/<WH_SECRET>`, `/app` (Mini App), `/r` (proxy usage report), `/u` (usage page).

## Event kinds (`events` table)
`down`/`up` (outages), `quota`, `sec:lock|rotate|tokbad|ban|unban`, `act:create|update|delete|power|rename|share|unshare|backup|restore`, `err`. Info is scrubbed of tokens and ids; rows older than 45 days are pruned daily.

## Meta keys (D1 `meta`)
`off:<pid>`, `pl:<pid>` (location), `ver:<pid>`, `geo:<pid>`, `pm:<pid>` (fav/tag), `ff:<pid>` (first failure), `np:<uid>` (muted alerts), `qa:<uid>` (last quota alert day), `evp` (last prune day), `ann` (announcement), `maint` (maintenance mode, `1` or a message), `lc` (last cron run).


## 7.9 additions

| route | body | notes |
|---|---|---|
| `pset` | `{id, dv?, cap?, exp?, note?}` | `dv` max devices (0 = unlimited, max 500), `cap` MB per day, `exp` ms timestamp, `note` text. Returns `{set}`. |
| `ubot_info` | – | `{on, name, since, sessions}` |
| `ubot_add` | `{token, password}` | password 8–64 chars; errors `ub_token`, `ub_pw`, `ub_taken`, `ub_hook`, `slow` |
| `ubot_kick` | `{password?}` | signs out every chat; with `password` also changes it |
| `ubot_del` | – | removes the bot and its webhook |

`POST /r` (proxy → bot usage report) now answers `{x, u, dv, ip}`: `x=1` stop for `u` seconds, `dv` max devices, `ip` lanes per device.

## 7.9.1 additions

| route | who | notes |
|---|---|---|
| `a_repair` | owner | re-checks down proxies (8 per run) → `{result:{checked,fixed,still,told,more,list}}` |
| `a_backup` | owner | sends data export + core + app + source link to the owner's bot chat |

`POST /r` body now also carries `o` (moving average, ms, how long Telegram needed to open a socket). Bot commands for the owner: `/repair`, `/backup`.


## 7.9.3 additions

- `bulk_del` `{ids:[…≤10], token?, account?}` → `{done:[ids], failed:[ids]}`. Only the caller's own proxies. Without `token` only the panel data is removed; with it the Workers are deleted from Cloudflare first (already-gone Workers count as done).
- `events` accepts `{k:'net'|'sec'|'act', before:<event id>}` → `{events:[{id,ts,pid,kind,info}], more}` (40 per page, newest first). `net` = outages, recoveries, quota warnings and errors of the caller.
- `GET /app` sends `ETag` and honours `If-None-Match` (304).

## Added in 7.21

| Route | Who | Notes |
|---|---|---|
| `a_users` | admin | body `q`, `f` (`banned`, `active7`, `new7`, `proxies`, `noproxy`), `page`; returns `{users, more}` (30 per page) |
| `a_user` | admin | now also returns `last`, `lim`, `note`, `max` |
| `a_uset` | owner | `{id, lim 0–100 (0 = default), note ≤120 chars}` |
| `a_set` | owner | `{maxp 1–100}`; an empty body just returns `{maxp, def}` |
| `a_bc` | owner | new `seg`: `all`, `active7`, `active30` |
| `GET /f/0.woff2`, `/f/1.woff2` | public | panel fonts, cached for a year |
