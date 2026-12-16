/**
 * 画面から使うデータ API の入口。
 * Phase 1 は mock のみ。Phase 2 で Supabase 実装（src/lib/api/supabase）を作り、ここで切り替える。
 */
import { mockApi } from './mock';
import type { DataApi } from './types';

export const api: DataApi = mockApi;
export * from './types';
