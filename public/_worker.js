// cloudflare-kit/websignal/core/api.mjs
var DAY = 864e5;
var idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
var json = (body2, status = 200, headers = {}) => new Response(JSON.stringify(body2), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers } });
var fail = (status, msg) => {
  throw Object.assign(new Error(msg), { status });
};
var hex = (bytes) => Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, "0")).join("");
var hash = async (s) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 1e5 }, key, 256));
}
async function body(req) {
  if (!req.body) fail(400, "\u041D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u0437\u0430\u043F\u0440\u043E\u0441\u0430.");
  const reader = req.body.getReader(), chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 12e3) {
      await reader.cancel();
      fail(413, "\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439 \u0437\u0430\u043F\u0440\u043E\u0441.");
    }
    chunks.push(value);
  }
  try {
    const b = JSON.parse(await new Blob(chunks).text());
    if (b && typeof b === "object" && !Array.isArray(b)) return b;
  } catch {
  }
  fail(400, "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435.");
}
function dateValue(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) fail(400, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0434\u0430\u0442\u044B \u043F\u0435\u0440\u0438\u043E\u0434\u0430.");
  const n = Date.parse(value + "T00:00:00Z");
  if (!Number.isFinite(n) || new Date(n).toISOString().slice(0, 10) !== value) fail(400, "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0434\u0430\u0442\u0430.");
  return n;
}
async function api(req, db, options = {}) {
  const url = new URL(req.url), route = url.pathname.replace(/^\/api\//, ""), method = req.method;
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args), one = (s, ...a) => stmt(s, ...a).first(), run = (s, ...a) => stmt(s, ...a).run();
  const rows = async (s, ...a) => (await stmt(s, ...a).all()).results;
  const origin = req.headers.get("origin");
  try {
    if (route.startsWith("collect/")) {
      const site2 = await one("SELECT origin FROM sites WHERE id=?", route.slice(8));
      if (!site2 || !origin || origin !== site2.origin) fail(403, "\u0414\u043E\u043C\u0435\u043D \u043D\u0435 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442 \u0441 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D\u043D\u044B\u043C \u0441\u0430\u0439\u0442\u043E\u043C.");
      const cors = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600", "Vary": "Origin" };
      if (method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (method !== "POST") return json({ error: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 POST." }, 405, cors);
      const b = await body(req);
      if (b.consent !== true || !idPattern.test(b.visitor) || !idPattern.test(b.event) || typeof b.path !== "string" || !b.path.startsWith("/") || b.path.length > 2048) return json({ error: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u043E\u0435 \u0441\u043E\u0431\u044B\u0442\u0438\u0435." }, 400, cors);
      const now = Date.now(), siteId = route.slice(8), path = b.path.split(/[?#]/)[0];
      await run(
        `INSERT INTO events(id,site,visitor,visit,path,time) VALUES(?,?,?,COALESCE(
        (SELECT visit FROM events WHERE site=? AND visitor=? AND time>? ORDER BY time DESC LIMIT 1),?),?,?) ON CONFLICT(site,id) DO NOTHING`,
        b.event,
        siteId,
        b.visitor,
        siteId,
        b.visitor,
        now - 30 * 6e4,
        crypto.randomUUID(),
        path,
        now
      );
      return new Response(null, { status: 204, headers: cors });
    }
    if (!["GET", "HEAD"].includes(method) && origin && origin !== url.origin) fail(403, "\u0417\u0430\u043F\u0440\u043E\u0441 \u0441 \u0434\u0440\u0443\u0433\u043E\u0433\u043E \u0434\u043E\u043C\u0435\u043D\u0430 \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D.");
    if (["POST", "DELETE"].includes(method) && !req.headers.get("content-type")?.startsWith("application/json")) fail(415, "\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F JSON.");
    const cookie = (req.headers.get("cookie") || "").match(/(?:^|;\s*)kontur_session=([\da-f-]{36})/i)?.[1];
    const cookieOpts = "; HttpOnly; SameSite=Lax; Path=/" + (url.protocol === "https:" ? "; Secure" : "");
    async function signIn(owner, email) {
      const token = crypto.randomUUID(), now = Date.now();
      await db.batch([stmt("DELETE FROM sessions WHERE expires<?", now), stmt("INSERT INTO sessions VALUES(?,?,?)", await hash(token), owner, now + DAY * 14)]);
      return json({ email }, 200, { "Set-Cookie": "kontur_session=" + token + cookieOpts + "; Max-Age=1209600" });
    }
    if ((route === "register" || route === "login") && method === "POST") {
      const b = await body(req), email = String(b.email || "").toLowerCase().trim(), pw = b.password;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof pw !== "string" || !pw.length || pw.length > 256) fail(400, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u043E\u0447\u0442\u0443 \u0438 \u043F\u0430\u0440\u043E\u043B\u044C.");
      if (route === "register") {
        if (pw.length < 10) fail(400, "\u041F\u0430\u0440\u043E\u043B\u044C \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u043C\u0438\u043D\u0438\u043C\u0443\u043C 10 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432.");
        const salt = crypto.randomUUID(), id = crypto.randomUUID();
        const inserted = await one("INSERT INTO users VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id", id, email, await passwordHash(pw, salt), salt);
        if (!inserted) fail(409, "\u042D\u0442\u0430 \u043F\u043E\u0447\u0442\u0430 \u0443\u0436\u0435 \u0437\u0430\u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0438\u0440\u043E\u0432\u0430\u043D\u0430. \u0412\u043E\u0439\u0434\u0438\u0442\u0435 \u0432 \u0430\u043A\u043A\u0430\u0443\u043D\u0442.");
        return signIn(id, email);
      }
      const user2 = await one("SELECT * FROM users WHERE email=?", email);
      const attempt = await passwordHash(pw, user2?.salt || "kontur-login");
      if (!user2?.password || attempt !== user2.password) fail(401, "\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u043F\u043E\u0447\u0442\u0430 \u0438\u043B\u0438 \u043F\u0430\u0440\u043E\u043B\u044C.");
      return signIn(user2.id, email);
    }
    if (route === "logout" && method === "POST") {
      if (cookie) await run("DELETE FROM sessions WHERE token=?", await hash(cookie));
      return json({ ok: true }, 200, { "Set-Cookie": "kontur_session=" + cookieOpts + "; Max-Age=0" });
    }
    const user = cookie ? await one("SELECT u.id,u.email FROM users u JOIN sessions s ON s.owner=u.id WHERE s.token=? AND s.expires>?", await hash(cookie), Date.now()) : null;
    if (route === "me" && method === "GET") return json({ user: user ? { email: user.email } : null });
    if (!user) fail(401, "\u0412\u043E\u0439\u0434\u0438\u0442\u0435 \u0432 \u043B\u0438\u0447\u043D\u044B\u0439 \u043A\u0430\u0431\u0438\u043D\u0435\u0442.");
    if (route === "sites" && method === "GET") return json(await rows(`SELECT s.id,s.name,s.origin,s.created,COUNT(e.id) AS views,MAX(e.time) AS lastSeen FROM sites s LEFT JOIN events e ON e.site=s.id WHERE s.owner=? GROUP BY s.id ORDER BY s.created DESC`, user.id));
    if (route === "sites" && method === "POST") {
      const b = await body(req), name = String(b.name || "").trim();
      let parsed;
      try {
        parsed = new URL(b.url);
      } catch {
        fail(400, "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043F\u043E\u043B\u043D\u044B\u0439 URL \u0441\u0430\u0439\u0442\u0430 \u0441 https:// \u0438\u043B\u0438 http://.");
      }
      if (!name || name.length > 80 || !["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.origin.length > 350) fail(400, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0438 \u0430\u0434\u0440\u0435\u0441 \u0441\u0430\u0439\u0442\u0430.");
      const id = crypto.randomUUID(), added = await one("INSERT INTO sites VALUES(?,?,?,?,?) ON CONFLICT(owner,origin) DO NOTHING RETURNING id", id, user.id, name, parsed.origin, Date.now());
      if (!added) fail(409, "\u042D\u0442\u043E\u0442 \u0430\u0434\u0440\u0435\u0441 \u0443\u0436\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D.");
      return json({ id, name, origin: parsed.origin }, 201);
    }
    const match = route.match(/^sites\/([\da-f-]+)(\/stats)?$/);
    if (!match) fail(404, "\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430.");
    const site = await one("SELECT id,name,origin FROM sites WHERE id=? AND owner=?", match[1], user.id);
    if (!site) fail(404, "\u0421\u0430\u0439\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D.");
    if (!match[2] && method === "DELETE") {
      await run("DELETE FROM sites WHERE id=? AND owner=?", site.id, user.id);
      return json({ ok: true });
    }
    if (!match[2] || method !== "GET") fail(405, "\u041C\u0435\u0442\u043E\u0434 \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442\u0441\u044F.");
    const from = dateValue(url.searchParams.get("from")), end = dateValue(url.searchParams.get("to")) + DAY;
    if (end <= from || end - from > 366 * DAY) fail(400, "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u0435\u0440\u0438\u043E\u0434 \u043E\u0442 1 \u0434\u043E 366 \u0434\u043D\u0435\u0439.");
    const page = Number(url.searchParams.get("page") || 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 1e7) fail(400, "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430.");
    const where = " FROM events WHERE site=? AND time>=? AND time<?", a = [site.id, from, end];
    const [total, daily, events] = await db.batch([
      stmt("SELECT COUNT(*) views,COUNT(DISTINCT visit) visits,COUNT(DISTINCT visitor) visitors" + where, ...a),
      stmt("SELECT date(time/1000,'unixepoch') day,COUNT(*) views,COUNT(DISTINCT visit) visits,COUNT(DISTINCT visitor) visitors" + where + " GROUP BY day ORDER BY day", ...a),
      stmt("SELECT time,path,visitor FROM events WHERE site=? AND time>=? AND time<? ORDER BY time DESC,rowid DESC LIMIT 20 OFFSET ?", ...a, (page - 1) * 20)
    ]);
    return json({ site, total: total.results[0], daily: daily.results, events: events.results, page });
  } catch (e) {
    if (!e.status) console.error("WebSignal API:", e.name);
    return json({ error: e.status ? e.message : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C \u0437\u0430\u043F\u0440\u043E\u0441. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437." }, e.status || 500);
  }
}

// pages-direct/schema.mjs
var statements = [
  "CREATE TABLE IF NOT EXISTS `events` (\n	`id` text NOT NULL,\n	`site` text NOT NULL,\n	`visitor` text NOT NULL,\n	`visit` text NOT NULL,\n	`path` text NOT NULL,\n	`time` integer NOT NULL,\n	FOREIGN KEY (`site`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade\n)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `event_once` ON `events` (`site`,`id`)",
  "CREATE INDEX IF NOT EXISTS `event_time` ON `events` (`site`,`time`)",
  "CREATE INDEX IF NOT EXISTS `visitor_time` ON `events` (`site`,`visitor`,`time`)",
  "CREATE TABLE IF NOT EXISTS `sessions` (\n	`token` text PRIMARY KEY NOT NULL,\n	`owner` text NOT NULL,\n	`expires` integer NOT NULL,\n	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade\n)",
  "CREATE TABLE IF NOT EXISTS `sites` (\n	`id` text PRIMARY KEY NOT NULL,\n	`owner` text NOT NULL,\n	`name` text NOT NULL,\n	`origin` text NOT NULL,\n	`created` integer NOT NULL,\n	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade\n)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `site_owner_origin` ON `sites` (`owner`,`origin`)",
  "CREATE TABLE IF NOT EXISTS `users` (\n	`id` text PRIMARY KEY NOT NULL,\n	`email` text NOT NULL,\n	`password` text,\n	`salt` text\n)",
  "CREATE UNIQUE INDEX IF NOT EXISTS `users_email_unique` ON `users` (`email`)"
];

// pages-direct/entry.mjs
var version = "0001_websignal.sql";
var initialized = false;
async function initialize(db) {
  if (initialized) return;
  const journal = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='d1_migrations'").first();
  const applied = journal && await db.prepare("SELECT id FROM d1_migrations WHERE name = ?").bind(version).first();
  if (!applied) {
    await db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)"),
      ...statements.map((sql) => db.prepare(sql)),
      db.prepare("INSERT OR IGNORE INTO d1_migrations(name) VALUES (?)").bind(version)
    ]);
  }
  initialized = true;
}
var entry_default = {
  async fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (!env.DB) return Response.json({ error: "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u0431\u0430\u0437\u0443 D1 \u043F\u043E\u0434 \u0438\u043C\u0435\u043D\u0435\u043C DB \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0438 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u0443\u0431\u043B\u0438\u043A\u0430\u0446\u0438\u044E." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    await initialize(env.DB);
    return api(request, env.DB);
  }
};
export {
  entry_default as default
};
