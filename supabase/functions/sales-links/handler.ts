// The sales links of the AI Team Challenge: counts visits, and serves Jay's board at jaycademy.com/duet/links/.
//
// Public, from the sales page (sendBeacon, text/plain JSON): {"hit":"visit"|"pay","c":"kevin","s":"jan9","n":0|1,"g":1|2}
//   It adds 1 to a daily counter. No IP, browser, referrer or visitor id is stored.
// Staff only (Authorization: Bearer <sign-in token>): {"action":"board"} and {"action":"save","link":{...}}
//   Buyers are not here: the board reads sales from ai-team-portal.

export type Link = {
  id: string; channel: string; code: string; name: string; used_for: string; notes: string;
  cost: number; archived: boolean; created_at: string;
};
export type Deps = {
  staff: string[];
  email: (token: string) => Promise<string | null>; // the confirmed address behind a sign-in token
  hit: (channel: string, code: string, kind: string, isNew: boolean, group: number | null) => Promise<void>;
  board: () => Promise<unknown>;
  insert: (row: Record<string, unknown>) => Promise<Link | "taken">;
  update: (id: string, row: Record<string, unknown>) => Promise<Link | null>;
};

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|pinterest\/|headless|lighthouse|curl|wget|python|go-http|java\/|okhttp|axios|node-fetch/i;
const FETCHER = /^(whatsapp|telegram)/i;
const CHANNEL = /^[a-z][a-z0-9-]{0,30}$/;
const CODE = /^[a-z0-9-]{0,30}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
  "Access-Control-Max-Age": "86400",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const LIMITS: Record<string, number> = { name: 120, used_for: 2000, notes: 4000 };

// Only the fields that Jay may edit, checked. A string is the reason for a refusal.
export function fields(link: Record<string, unknown>): Record<string, unknown> | string {
  const out: Record<string, unknown> = {};
  for (const [k, max] of Object.entries(LIMITS)) {
    if (link[k] === undefined) continue;
    const v = String(link[k] ?? "").trim();
    if (v.length > max) return `${k} is too long`;
    out[k] = v;
  }
  if (link.cost !== undefined) {
    const n = Number(link.cost);
    if (!Number.isFinite(n) || n < 0 || n > 1e7) return "cost is not a number";
    out.cost = Math.round(n * 100) / 100;
  }
  if (link.archived !== undefined) out.archived = link.archived === true;
  return out;
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 30000) return json({ error: "too long" }, 413);
    body = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
  } catch {
    return json({ error: "bad request" }, 400);
  }

  try {
    if (body.hit !== undefined) {
      const kind = String(body.hit), channel = String(body.c ?? ""), code = String(body.s ?? "");
      if (!["visit", "pay"].includes(kind) || !CHANNEL.test(channel) || !CODE.test(code)) return json({ error: "bad request" }, 400);
      const ua = req.headers.get("user-agent") ?? "";
      const group = Number(body.g) === 1 ? 1 : Number(body.g) === 2 ? 2 : null;
      if (ua && !BOT.test(ua) && !FETCHER.test(ua)) await deps.hit(channel, code, kind, body.n === 1, group);
      return json({ ok: true });
    }

    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const email = token ? await deps.email(token) : null;
    if (!email) return json({ error: "sign in" }, 401);
    if (!deps.staff.includes(email.toLowerCase())) return json({ error: "not staff" }, 403);

    if (body.action === "board") return json(await deps.board());
    if (body.action === "save") {
      const link = (body.link ?? {}) as Record<string, unknown>;
      const row = fields(link);
      if (typeof row === "string") return json({ error: row }, 400);
      if (link.id !== undefined) {
        if (!UUID.test(String(link.id))) return json({ error: "bad request" }, 400);
        const saved = await deps.update(String(link.id), { ...row, updated_at: new Date().toISOString() });
        return saved ? json({ link: saved }) : json({ error: "not found" }, 404);
      }
      const channel = String(link.channel ?? ""), code = String(link.code ?? "");
      if (!CHANNEL.test(channel) || !CODE.test(code)) return json({ error: "bad code" }, 400);
      const made = await deps.insert({ ...row, channel, code });
      return made === "taken" ? json({ error: "taken" }, 409) : json({ link: made });
    }
    return json({ error: "bad request" }, 400);
  } catch (e) {
    console.error("sales-links failed:", e);
    return json({ error: "server" }, 500);
  }
}
