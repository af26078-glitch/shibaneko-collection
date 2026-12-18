import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/layout/Logo';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { TextField } from '../components/ui/TextField';
import { usingSupabase } from '../lib/api';
import { isStandalone, platform } from '../lib/install';
import { supabase } from '../lib/api/supabase/client';
import { toMessage } from '../lib/errors';
import { validateUsername } from '../lib/validation';
import styles from './AuthPages.module.css';

const PASSWORD_MIN = 8;

function validatePassword(pw: string): string | null {
  if (pw.length < PASSWORD_MIN) return `パスワードは${PASSWORD_MIN}文字以上にしてください。`;
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'パスワードには英字と数字の両方を入れてください。';
  return null;
}

/** 「パスワードを表示する」チェックボックス（入力した内容を確かめられるように） */
function ShowPassword({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={styles.showPassword}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      パスワードを表示する
    </label>
  );
}

/** ログインしていないときはログイン画面へ（仮データのときはそのまま通す） */
export function RequireAuth() {
  const { user, loading, recovering, connectionError, retry } = useAuth();
  const location = useLocation();
  if (!usingSupabase) return <Outlet />;
  // ログイン情報はあるのに通信できないときは、ログイン画面に戻さずに待つ
  if (connectionError) {
    return (
      <div className={styles.loading}>
        <div className={styles.offline}>
          <Spinner label="接続しています…" />
          <p className={styles.lead}>インターネットにつながると、自動で表示されます。</p>
          <Button variant="secondary" size="sm" onClick={retry}>
            もう一度読み込む
          </Button>
        </div>
      </div>
    );
  }
  if (loading) {
    return (
      <div className={styles.loading}>
        <Spinner label="読み込み中…" />
      </div>
    );
  }
  if (recovering) return <Navigate to="/reset-password" replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

function AuthShell({ title, lead, children, footer }: { title: string; lead?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className={styles.shell}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <Logo />
        </div>
        <h1 className={styles.title}>{title}</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
        {children}
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </main>
  );
}

/** 登録に使えるメールのドメイン（DB の allowed_email_domains） */
function useAllowedDomains(): string[] | null {
  const [domains, setDomains] = useState<string[] | null>(null);
  useEffect(() => {
    if (!usingSupabase) return;
    void supabase()
      .from('allowed_email_domains')
      .select('domain')
      .order('domain')
      .then(({ data }) => setDomains((data ?? []).map((d: { domain: string }) => d.domain)));
  }, []);
  return domains;
}

/**
 * メールのリンクから戻ってきたときのエラー（?error_code=...）を読み、アドレスバーからは消す。
 * 確認のリンクは 1 回しか使えないので、2 回目に開くと otp_expired になる（登録自体は終わっていることが多い）
 */
function useLinkError(): string | null {
  const [message] = useState<string | null>(() => {
    const q = new URLSearchParams(window.location.search);
    const code = q.get('error_code');
    if (!code && !q.get('error')) return null;
    try {
      const url = new URL(window.location.href);
      ['error', 'error_code', 'error_description'].forEach((k) => url.searchParams.delete(k));
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch {
      /* 消せなくても表示は続ける */
    }
    if (code === 'otp_expired') return 'このメールのリンクは、もう使われたか期限が切れています。登録やメールアドレスの確認は終わっていることが多いので、そのままログインしてみてください。';
    return 'メールのリンクを開けませんでした。もう一度ログインするか、メールを送り直してください。';
  });
  return message;
}

export function LoginPage() {
  const { user, loading, connectionError, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const linkError = useLinkError();
  // iPhone のホーム画面のアプリは、Safari とはログイン状態が別（最初の 1 回だけここでログインする）
  const iosApp = platform() === 'ios' && isStandalone();

  if (!usingSupabase) return <Navigate to="/" replace />;
  if (!loading && user) return <Navigate to={from} replace />;
  // 保存されたログイン情報を確かめているあいだは、フォームを出さずに待つ
  if (loading || connectionError) {
    return connectionError ? (
      <Navigate to={from} replace />
    ) : (
      <div className={styles.loading}>
        <Spinner label="読み込み中…" />
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="ログイン"
      lead="芝浦工業大学のメールアドレスで登録したアカウントでログインします。"
      footer={
        <>
          はじめての方は <Link to="/signup">新規登録</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        {linkError && !error && <Alert tone="info">{linkError}</Alert>}
        {iosApp && !linkError && !error && (
          <Alert tone="info">ホーム画面のアプリは、Safari とは別に最初の1回だけログインが必要です。一度ログインすれば、次からはそのまま開けます。</Alert>
        )}
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label="メールアドレス"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <div className={styles.passwordGroup}>
          <TextField
            label="パスワード"
            type={showPw ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <ShowPassword checked={showPw} onChange={setShowPw} />
        </div>
        <Button type="submit" block loading={busy} disabled={!email || !password}>
          ログイン
        </Button>
        <p className={styles.keep}>一度ログインすると、ログアウトするまでこの端末ではログインしたままになります。</p>
        <Link to="/forgot-password" className={styles.sub}>
          パスワードを忘れたとき
        </Link>
      </form>
    </AuthShell>
  );
}

export function SignupPage() {
  const { user, loading, signUp } = useAuth();
  const domains = useAllowedDomains();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<{ email?: string | null; username?: string | null; password?: string | null; form?: string | null }>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (!usingSupabase) return <Navigate to="/" replace />;
  if (!loading && user) return <Navigate to="/" replace />;

  const domainOk = (v: string) => domains === null || domains.includes(v.trim().toLowerCase().split('@')[1] ?? '');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next = {
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ? 'メールアドレスの形式が正しくありません。'
        : !domainOk(email)
          ? 'このメールアドレスでは登録できません。芝浦工業大学のメールアドレスを使ってください。'
          : null,
      username: validateUsername(username),
      password: validatePassword(password),
    };
    setErrors(next);
    if (next.email || next.username || next.password) return;
    setBusy(true);
    try {
      await signUp(email, password, username);
      setSentTo(email.trim());
    } catch (err) {
      setErrors({ form: toMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <AuthShell title="確認メールを送りました" footer={<Link to="/login">ログイン画面へ</Link>}>
        <p className={styles.lead}>
          <strong>{sentTo}</strong> に確認メールを送りました。メールの中のリンクを開くと登録が完了します。届かないときは、迷惑メールのフォルダも確認してください。
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="新規登録"
      lead="芝猫あつめは芝浦工業大学の学生向けのアプリです。芝浦工業大学のメールアドレスで登録してください。"
      footer={
        <>
          登録済みの方は <Link to="/login">ログイン</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        {domains !== null && domains.length === 0 && (
          <Alert tone="info">ただいま新規登録の準備中です。登録できるようになるまでお待ちください。</Alert>
        )}
        {errors.form && <Alert tone="error">{errors.form}</Alert>}
        <TextField
          label="芝浦工業大学のメールアドレス"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          hint={domains && domains.length > 0 ? `使えるのは ${domains.map((d) => `@${d}`).join('、')} のアドレスです` : undefined}
        />
        <TextField
          label="ユーザー名"
          name="nickname"
          autoComplete="nickname"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={errors.username}
          hint="半角英数字と「_」「.」で3〜30文字。ほかの人に表示されます"
        />
        <div className={styles.passwordGroup}>
          <TextField
            label="パスワード"
            type={showPw ? 'text' : 'password'}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            hint={`${PASSWORD_MIN}文字以上で、英字と数字を混ぜてください`}
          />
          <ShowPassword checked={showPw} onChange={setShowPw} />
        </div>
        <Button type="submit" block loading={busy} disabled={domains !== null && domains.length === 0}>
          登録して確認メールを受け取る
        </Button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (!usingSupabase) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="パスワードの再設定" footer={<Link to="/login">ログイン画面へ</Link>}>
      {sent ? (
        <p className={styles.lead}>
          登録されているアドレスなら、再設定のメールが届きます。メールのリンクは、<strong>この端末の同じブラウザ</strong>で開いてください。
        </p>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <p className={styles.lead}>登録したメールアドレスに、新しいパスワードを決めるためのリンクを送ります。</p>
          {error && <Alert tone="error">{error}</Alert>}
          <TextField label="メールアドレス" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" block loading={busy} disabled={!email}>
            再設定のメールを送る
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { user, loading, updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!usingSupabase) return <Navigate to="/" replace />;
  if (loading) {
    return (
      <div className={styles.loading}>
        <Spinner label="読み込み中…" />
      </div>
    );
  }
  if (!user) {
    return (
      <AuthShell title="リンクの期限が切れています" footer={<Link to="/forgot-password">もう一度メールを送る</Link>}>
        <p className={styles.lead}>再設定のリンクが古いか、別のブラウザで開かれたようです。もう一度メールを送って、同じブラウザで開いてください。</p>
      </AuthShell>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validatePassword(password);
    if (err) {
      setError(err);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updatePassword(password);
      navigate('/', { replace: true });
    } catch (e2) {
      setError(toMessage(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="新しいパスワード">
      <form className={styles.form} onSubmit={submit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <div className={styles.passwordGroup}>
          <TextField
            label="新しいパスワード"
            type={showPw ? 'text' : 'password'}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint={`${PASSWORD_MIN}文字以上で、英字と数字を混ぜてください`}
          />
          <ShowPassword checked={showPw} onChange={setShowPw} />
        </div>
        <Button type="submit" block loading={busy}>
          パスワードを変更する
        </Button>
      </form>
    </AuthShell>
  );
}
