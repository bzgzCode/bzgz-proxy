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
| `a_errors_clear`, `a_admins`, `a_addadmin`, `a_rmadmin`, `a_channels`, `a_addch`, `a_rmch`, `a_fj`, `a_bc` | owner | settings, broadcast |

Other endpoints: `/hook/<WH_SECRET>` (Telegram webhook), `/setup/<WH_SECRET>`, `/app` (Mini App), `/r` (proxy usage report), `/u` (usage page).

## Event kinds (`events` table)
`down`/`up` (outages), `quota`, `sec:lock|rotate|tokbad|ban|unban`, `act:create|update|delete|power|rename|share|unshare|backup|restore`, `err`. Info is scrubbed of tokens and ids; rows older than 45 days are pruned daily.

## Meta keys (D1 `meta`)
`off:<pid>`, `pl:<pid>` (location), `ver:<pid>`, `geo:<pid>`, `pm:<pid>` (fav/tag), `ff:<pid>` (first failure), `np:<uid>` (muted alerts), `qa:<uid>` (last quota alert day), `evp` (last prune day).
