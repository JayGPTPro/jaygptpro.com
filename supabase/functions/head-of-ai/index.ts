// Backend of the Head of AI form. Built from Chandler/head-of-ai-form (npm run build). Edit it there.
// Without an allowed Origin, or a valid Calendly signature, every request gets a 401.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handle, makeLimiter } from "./core.mjs";
import { supabaseStore } from "./store-supabase.mjs";

const ORIGINS = new Set(["https://jaygptpro.com", "https://www.jaygptpro.com"]);
const store = supabaseStore(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));
const webhookKey = Deno.env.get("HEAD_OF_AI_CALENDLY_KEY") || "";
const allow = makeLimiter();

Deno.serve((req) => handle(req, { store, webhookKey, allow, originOk: (o: string | null) => ORIGINS.has(o ?? "") }));
