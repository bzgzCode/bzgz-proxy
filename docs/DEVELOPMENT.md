# Development

```
npm test          # e2e tests of the proxy core (plain, wrapped, bridge)
npm run test:worker   # bot + API against the real worker with an in-memory D1 (Node 22+)
npm run test:ui       # the real mini app in Chromium (needs Playwright)
node --check src/worker.js
```
- `src/worker.js` bot + API + cron, `src/app.html` Mini App (single file, i18n fa/en/ru), `src/core.html` proxy core, `schema.sql` must equal the `SCHEMA` array in `worker.js`.
- Free plan limits to respect: 50 D1 queries per invocation (use `env.DB.batch`), 100 bound parameters per statement, 100 000 requests/day per account.
- Bump `BUNDLE` in `worker.js` only when the proxy code changes.
- Never commit tokens, numeric ids or personal e-mails; run the secret scan from CONTRIBUTING before pushing.
- Adding a UI string: add the key to all three languages.
