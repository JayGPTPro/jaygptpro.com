// Registers people for Jay's webinars in Zoom, from the form at jaygptpro.com/webinar/.
// Without an allowed Origin every POST gets a 401.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handle, makeConfig, makeLimiter, makeZoom } from "./core.mjs";

const env = (k: string) => Deno.env.get(k) ?? "";
const ORIGINS = new Set(["https://jaygptpro.com", "https://www.jaygptpro.com"]);
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
const TABLE = "webinar_registrations";

const store = {
  async find(id: string, email: string) {
    const { data, error } = await db.from(TABLE).select("id").eq("zoom_meeting_id", id).eq("email", email).maybeSingle();
    if (error) throw new Error("db");
    return Boolean(data);
  },
  async save(row: Record<string, unknown>) {
    const { error } = await db.from(TABLE).upsert(row, { onConflict: "zoom_meeting_id,email", ignoreDuplicates: true });
    if (error) throw new Error("db");
  },
};
const config = makeConfig("https://jaygptpro.com/webinar/webinar.json");
const register = makeZoom({ accountId: env("ZOOM_ACCOUNT_ID"), clientId: env("ZOOM_CLIENT_ID"), clientSecret: env("ZOOM_CLIENT_SECRET") });
const allow = makeLimiter();

Deno.serve((req) => handle(req, { config, register, store, allow, originOk: (o: string | null) => ORIGINS.has(o ?? "") }));
