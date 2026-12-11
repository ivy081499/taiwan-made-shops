import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// 還沒設定 .env.local 時回傳 null，網站會改用範例資料
export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey) : null;
