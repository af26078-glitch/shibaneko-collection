/**
 * 画面から使うデータ API の入口。
 * Supabase の URL と anon キーが設定されていれば Supabase 版、なければ仮データ（mock）で動く。
 */
import { mockApi } from './mock';
import { supabaseApi } from './supabase';
import { supabaseConfigured } from './supabase/client';
import type { DataApi } from './types';

export const usingSupabase = supabaseConfigured;
export const api: DataApi = supabaseConfigured ? supabaseApi : mockApi;
export * from './types';
