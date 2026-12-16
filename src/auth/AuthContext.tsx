/**
 * ログイン状態。
 * Phase 1 は仮実装で、常にサンプルユーザー「sample_me」でログインしている扱い。
 * Phase 2 で Supabase Auth（新規登録・メール認証・ログイン・ログアウト・パスワード再設定）に置き換える。
 */
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { mockCurrentUser } from '../lib/api/mock';
import type { Profile } from '../lib/api';

interface AuthValue {
  user: Profile | null;
  /** プロフィール更新後に最新の情報を読み直す */
  refreshUser: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(() => mockCurrentUser());
  const refreshUser = useCallback(() => setUser(mockCurrentUser()), []);
  const value = useMemo(() => ({ user, refreshUser }), [user, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth は AuthProvider の内側で使ってください');
  return v;
}
