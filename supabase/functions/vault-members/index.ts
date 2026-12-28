// Backend of the AI Vault members page. Built from Chandler/vault-members-form (npm run build). Edit it there.
// Without an allowed Origin, or a valid Calendly signature, every request gets a 401.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handle, makeLimiter } from "./core.mjs";
import { supabaseStore } from "./store-supabase.mjs";

const ORIGINS = new Set(["https://jaygptpro.com", "https://www.jaygptpro.com"]);
const store = supabaseStore(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));
const webhookKey = Deno.env.get("VAULT_MEMBERS_CALENDLY_KEY") || "";
const allow = makeLimiter();

// The team page uses the Content Desk sign-in. That project decides who is on the team. The key is its public one.
const TEAM = "https://sjdcvjunibwxkwqzjitw.supabase.co/rest/v1/rpc/is_team";
const TEAM_KEY = "sb_publishable_EByrqj6P7ZrIna3Q7QYfMQ_VaVbDsy3";
async function isTeam(token: string) {
  const r = await fetch(TEAM, {
    method: "POST",
    headers: { apikey: TEAM_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(8000),
  });
  const yes = await r.json().catch(() => null);
  if (r.status >= 500) throw new Error(`team check ${r.status}`);
  return r.ok && yes === true;
}

Deno.serve((req) => handle(req, { store, webhookKey, allow, isTeam, originOk: (o: string | null) => ORIGINS.has(o ?? "") }));
