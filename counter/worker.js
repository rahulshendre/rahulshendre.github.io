// Counts the visitors of the page and the kicks of the ball. One address can add at most MOST of each in a day. Addresses are not
// kept: the database has a hash of them, made with a random salt that is thrown away the next day.
const SITE = 'https://rahulshendre.com', MOST = { visits: 20, kicks: 300 };
const COUNTED = { '/visit': 'visits', '/kick': 'kicks' };
const BOT = /bot|crawl|spider|headless|preview|lighthouse/i;

async function add(db, name, address) {
  const day = new Date().toISOString().slice(0, 10);
  const first = await db.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(day, crypto.randomUUID()).run();
  if (first.meta.changes) await db.batch([
    db.prepare('DELETE FROM salts WHERE day < ?').bind(day),
    db.prepare('DELETE FROM seen WHERE day < ?').bind(day),
  ]);
  const { salt } = await db.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first();
  // A home has one IPv6 network, the first four groups, and many addresses in it.
  const place = address.includes(':') ? address.split(':').slice(0, 4).join(':') : address;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt} ${name} ${place}`));
  const id = Array.from(new Uint8Array(hash).slice(0, 12), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const seen = await db.prepare('INSERT INTO seen (id, day, n) VALUES (?, ?, 1) ON CONFLICT (id) DO UPDATE SET n = n + 1 WHERE n < ?').bind(id, day, MOST[name]).run();
  if (seen.meta.changes) await db.prepare('UPDATE counts SET n = n + 1 WHERE name = ?').bind(name).run();
}

export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': SITE, 'Cache-Control': 'no-store' };
    const { pathname } = new URL(request.url), name = COUNTED[pathname], from = (header) => request.headers.get(header) || '';
    if (!(request.method === 'POST' && name) && !(request.method === 'GET' && pathname === '/')) return new Response('Not found', { status: 404, headers });
    if (from('Origin') !== SITE) return new Response('Only for the site', { status: 403, headers });
    try {
      if (name && !BOT.test(from('User-Agent'))) await add(env.DB, name, from('CF-Connecting-IP'));
      const { results } = await env.DB.prepare('SELECT name, n FROM counts').all();
      return Response.json(Object.fromEntries(results.map((row) => [row.name, row.n])), { headers });
    } catch (error) {
      console.error(error);
      return new Response('Not counting now', { status: 503, headers });
    }
  },
};
