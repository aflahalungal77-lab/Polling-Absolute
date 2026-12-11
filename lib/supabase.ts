import { createBrowserClient } from "@supabase/ssr";

export function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Supabase is not configured. Check the public Supabase URL and publishable key.");
  }

  return createBrowserClient(url, key);
}
