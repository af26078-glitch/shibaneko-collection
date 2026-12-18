/**
 * Supabase の接続。URL と anon キー（公開してよい鍵）は環境変数から読む。
 * service_role キーはフロントエンドでは絶対に使わない。
 */
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Supabase の設定があるか（ないときは仮データで動く） */
export const supabaseConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    if (!supabaseConfigured) throw new Error('Supabase の URL と anon キーが設定されていません');
    client = createClient(url!, anonKey!, {
      auth: {
        // メールのリンクは ?code= の形で戻ってくる（# の画面切り替えとぶつからない）
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

/** Edge Function の URL */
export function functionsUrl(name: string): string {
  return `${url!.replace(/\/$/, '')}/functions/v1/${name}`;
}
