const ID = process.env.D1_ID || 'b676c55e-8656-42a9-baa6-3b772999c9bc';
const real = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  const s = String(u);
  if (s.includes('/d1/database')) {
    console.log('↷ D1 رد شد:', (o && o.method) || 'GET');
    const list = /\/d1\/database(\?|$)/.test(s);
    const result = list ? [{ uuid: ID, id: ID, name: 'bzgz' }] : [{ results: [], success: true, meta: {} }];
    return new Response(JSON.stringify({ success: true, errors: [], messages: [], result }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return real(u, o);
};
