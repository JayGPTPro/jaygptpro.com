import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handle } from "./handler.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve((req) =>
  handle(req, {
    staff: ["info@jaygptpro.com"],
    email: async (token) => {
      const { data, error } = await supabase.auth.getUser(token);
      return error || !data.user?.email_confirmed_at ? null : data.user.email ?? null;
    },
    hit: async (channel, code, kind, isNew, group) => {
      const { error } = await supabase.rpc("sales_link_hit", { p_channel: channel, p_code: code, p_kind: kind, p_new: isNew, p_group: group });
      if (error) throw error;
    },
    board: async () => {
      const { data, error } = await supabase.rpc("sales_link_board");
      if (error) throw error;
      return data;
    },
    insert: async (row) => {
      const { data, error } = await supabase.from("sales_links").insert(row).select().single();
      if (error?.code === "23505") return "taken";
      if (error) throw error;
      return data;
    },
    update: async (id, row) => {
      const { data, error } = await supabase.from("sales_links").update(row).eq("id", id).select().maybeSingle();
      if (error) throw error;
      return data;
    },
  })
);
