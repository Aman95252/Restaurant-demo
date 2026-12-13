import { createClient } from "@supabase/supabase-js";
let client;
export function getSupabase() {
  return (client ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ));
}
