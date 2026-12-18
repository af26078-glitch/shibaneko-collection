/**
 * ログイン状態。
 * - Supabase の設定があるとき：Supabase Auth（新規登録・メール認証・ログイン・ログアウト・パスワード再設定）
 * - ないとき（仮データ）：常にサンプルユーザー「sample_me」でログインしている扱い
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { AuthError } from '@supabase/supabase-js';
import { mockCurrentUser } from '../lib/api/mock';
import { api, usingSupabase } from '../lib/api';
import type { Profile } from '../lib/api';
import { supabase } from '../lib/api/supabase/client';
import { AppError } from '../lib/errors';
import { pushRegistration } from '../lib/push';

interface AuthValue {
  user: Profile | null;
  /** ログイン状態を確かめているあいだ true */
  loading: boolean;
  /** パスワード再設定のメールから戻ってきたところ */
  recovering: boolean;
  /** ログインはしているが、通信できずにプロフィールを読めていない */
  connectionError: boolean;
  /** プロフィールをすぐ読み直す */
  retry: () => void;
  /** プロフィール更新後に最新の情報を読み直す */
  refreshUser: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  /** 登録して確認メールを送る */
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** メールのリンクから戻ってくる先（このアプリの最初の画面） */
function appHome(): string {
  // スマホ用の版は BASE_URL が "./"（相対）なので、今のページの場所を基準にする（# や ? は付けない）
  return new URL(import.meta.env.BASE_URL, window.location.origin + window.location.pathname).href;
}

/** Supabase Auth のエラーを日本語にする */
function authMessage(e: AuthError | Error): string {
  const m = e.message ?? '';
  if (/Invalid login credentials/i.test(m)) return 'メールアドレスかパスワードが違います。';
  if (/Email not confirmed/i.test(m)) return 'メールアドレスの確認がまだです。届いたメールのリンクを開いてください。';
  if (/already registered|already been registered/i.test(m)) return 'このメールアドレスはすでに登録されています。ログインしてください。';
  // 大学のメール以外は DB のトリガーで止めている（Supabase はこの言い方で返す）
  if (/Database error saving new user/i.test(m)) return 'このメールアドレスでは登録できません。芝浦工業大学のメールアドレスを使ってください。';
  if (/Password should be at least|weak password/i.test(m)) return 'パスワードは8文字以上で、英字と数字を混ぜてください。';
  if (/sending confirmation|Email address not authorized|sending.*email/i.test(m))
    return '確認メールを送れませんでした。時間をおいてもう一度お試しください。';
  if (/rate limit|too many/i.test(m)) return '短い時間に何度も送られました。少し時間をおいてからお試しください。';
  if (/same.*password|different from the old/i.test(m)) return '今と同じパスワードは使えません。';
  return 'うまく処理できませんでした。時間をおいてもう一度お試しください。';
}

const throwAuth = (e: AuthError | null) => {
  if (e) throw new AppError(authMessage(e));
};

/** プロフィールを読む。見つからなければ null、通信に失敗したら例外 */
async function loadProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase().from('profiles').select('id, username, avatar_url, bio, created_at').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { id: data.id, username: data.username, avatarUrl: data.avatar_url, bio: data.bio, createdAt: data.created_at };
}

// 前回読んだプロフィールをこの端末に覚えておき、開いたときにすぐ表示する（電波が弱くてもログイン画面に戻さない）
const PROFILE_CACHE_KEY = 'shibaneko:profile-cache';

function cachedProfile(id: string): Profile | null {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    const p = raw ? (JSON.parse(raw) as Profile) : null;
    return p && p.id === id ? p : null;
  } catch {
    return null;
  }
}

function cacheProfile(p: Profile | null) {
  try {
    if (p) localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(p));
    else localStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {
    /* 覚えておけなくても動く */
  }
}

/** 通信に失敗したときに読み直すまでの間隔（ミリ秒） */
const RETRY_MS = [1000, 3000, 6000, 10000];

function SupabaseAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // ログイン状態はこの端末に保存されていて、開くたびにここで読み戻される（ログアウトするまで続く）
    const { data } = supabase().auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      const id = session?.user.id ?? null;
      setUserId(id);
      if (!id) {
        setUser(null);
        cacheProfile(null);
        setConnectionError(false);
        setLoading(false);
        return;
      }
      // 前に読んだプロフィールがあれば、読み直しを待たずにすぐ使う
      const cached = cachedProfile(id);
      if (cached) {
        setUser(cached);
        setLoading(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // ログインしている人のプロフィールを読む（onAuthStateChange の中で DB を呼ぶと固まることがあるので分ける）
  // 通信に失敗しても、ログイン情報は残っているのでログイン画面には戻さず、少し待って読み直す
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    let timer: number | undefined;
    const run = (n: number) => {
      loadProfile(userId)
        .then((p) => {
          if (!alive) return;
          setUser(p);
          cacheProfile(p);
          setConnectionError(false);
          setLoading(false);
        })
        .catch(() => {
          if (!alive) return;
          if (!cachedProfile(userId)) setConnectionError(true);
          timer = window.setTimeout(() => run(n + 1), RETRY_MS[Math.min(n, RETRY_MS.length - 1)]);
        });
    };
    run(0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [userId, attempt]);

  const refreshUser = useCallback(() => {
    if (userId)
      void loadProfile(userId)
        .then((p) => {
          setUser(p);
          cacheProfile(p);
        })
        .catch(() => {});
  }, [userId]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      recovering,
      connectionError: connectionError && !user,
      retry,
      refreshUser,
      async signIn(email, password) {
        const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
        throwAuth(error);
      },
      async signUp(email, password, username) {
        const { data, error } = await supabase().auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: username.trim() }, emailRedirectTo: appHome() },
        });
        throwAuth(error);
        // すでに登録済みのメールのときは identities が空で返る
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          throw new AppError('このメールアドレスはすでに登録されています。ログインしてください。');
        }
      },
      async signOut() {
        // この端末にプッシュ通知が届かないよう、購読を外してからログアウトする
        try {
          const reg = await pushRegistration();
          const sub = await reg?.pushManager.getSubscription();
          if (sub) {
            await api.deletePushSubscription(sub.endpoint).catch(() => {});
            await sub.unsubscribe();
          }
        } catch {
          /* 購読を外せなくてもログアウトは続ける */
        }
        await supabase().auth.signOut();
        cacheProfile(null);
        setRecovering(false);
      },
      async requestPasswordReset(email) {
        const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: appHome() });
        throwAuth(error);
      },
      async updatePassword(password) {
        const { error } = await supabase().auth.updateUser({ password });
        throwAuth(error);
        setRecovering(false);
      },
    }),
    [user, loading, recovering, connectionError, retry, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function MockAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(() => mockCurrentUser());
  const refreshUser = useCallback(() => setUser(mockCurrentUser()), []);
  const unavailable = async () => {
    throw new AppError('プロトタイプ（仮データ）では使えません。');
  };
  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading: false,
      recovering: false,
      connectionError: false,
      retry: () => {},
      refreshUser,
      signIn: unavailable,
      signUp: unavailable,
      signOut: unavailable,
      requestPasswordReset: unavailable,
      updatePassword: unavailable,
    }),
    // unavailable は毎回同じ動きなので依存に入れない
    [user, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return usingSupabase ? <SupabaseAuthProvider>{children}</SupabaseAuthProvider> : <MockAuthProvider>{children}</MockAuthProvider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth は AuthProvider の内側で使ってください');
  return v;
}
