import { BellRing, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';
import { api } from '../lib/api';
import type { NotificationType } from '../lib/api';
import { toMessage } from '../lib/errors';
import {
  NOTIFICATION_TYPES,
  loadPushSettings,
  pushStatus,
  savePushSettings,
} from '../lib/push';
import { enablePush, isPushSubscribed } from '../lib/pushSubscription';
import type { PushSettings, PushStatus } from '../lib/push';
import { NearbySettingsCard } from '../nearby/NearbySettingsCard';
import { PageHeader } from '../components/layout/PageHeader';
import page from './Page.module.css';
import styles from './NotificationSettingsPage.module.css';

/** 端末の通知の状態ごとの説明 */
function StatusNote({ status, subscribed }: { status: PushStatus; subscribed: boolean }) {
  switch (status) {
    case 'granted':
      if (!api.serverPush) {
        return <Alert tone="success">端末への通知はオンです（プロトタイプでは、このアプリを開いているあいだに届きます）。</Alert>;
      }
      return subscribed ? (
        <Alert tone="success">この端末でプッシュ通知を受け取れます。アプリを閉じていても届きます。</Alert>
      ) : (
        <Alert tone="info">通知は許可されていますが、この端末はまだ登録されていません。下のボタンで登録してください。</Alert>
      );
    case 'denied':
      return (
        <Alert tone="error">
          ブラウザで通知がブロックされています。アドレスバーの左のマーク（🔒など）→「通知」を「許可」にしてから、このページを開き直してください。それまでは画面の上にお知らせを出します。
        </Alert>
      );
    case 'embedded':
      return (
        <Alert tone="info">
          この表示（ほかのページに埋め込まれた画面）では、端末の通知を使えません。代わりに、画面の上にお知らせを出します。端末の通知を試すときは、アプリの URL をブラウザで直接開いてください。
        </Alert>
      );
    case 'ios-needs-install':
      return (
        <Alert tone="info">
          iPhone・iPad では、Safari の共有ボタン →「ホーム画面に追加」で追加したアプリから開くと、通知を受け取れます。それまでは画面の上にお知らせを出します。
        </Alert>
      );
    case 'unsupported':
      return <Alert tone="info">このブラウザは端末への通知に対応していません。代わりに、画面の上にお知らせを出します。</Alert>;
    case 'default':
      return null;
  }
}

export function NotificationSettingsPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<PushStatus>(() => pushStatus());
  const [settings, setSettings] = useState<PushSettings>(() => loadPushSettings());
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState<NotificationType | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const toast = useToast();

  // サーバーに保存してある設定と、この端末の登録状態を読む
  useEffect(() => {
    let alive = true;
    void api
      .getNotificationPreferences()
      .then((p) => {
        if (!alive) return;
        setSettings(p);
        savePushSettings(p);
      })
      .catch(() => {});
    void isPushSubscribed().then((v) => alive && setSubscribed(v));
    return () => {
      alive = false;
    };
  }, []);

  const toggle = (type: NotificationType) => {
    const prev = settings;
    const next = { ...settings, [type]: !settings[type] };
    setSettings(next);
    savePushSettings(next);
    api.updateNotificationPreferences(next).catch((e) => {
      setSettings(prev);
      savePushSettings(prev);
      toast(toMessage(e), 'error');
    });
  };

  const enable = async () => {
    setAsking(true);
    try {
      setStatus(await enablePush());
      setSubscribed(await isPushSubscribed());
    } catch (e) {
      toast(toMessage(e), 'error');
    } finally {
      setAsking(false);
    }
  };

  const needsRegister = api.serverPush && status === 'granted' && !subscribed;

  const sendTest = async (type: NotificationType) => {
    setSending(type);
    try {
      await api.sendTestNotification(type);
      if (!settings[type]) toast('この種類の通知はオフなので、通知一覧にだけ追加しました');
    } catch (e) {
      toast(toMessage(e), 'error');
    } finally {
      setSending(null);
    }
  };

  return (
    <div className={`${page.page} ${page.narrow}`}>
      <PageHeader title="通知の設定" back={{ label: '通知に戻る', onClick: () => navigate('/notifications') }} />

      <NearbySettingsCard />

      <section className={styles.card}>
        <h2 className={styles.heading}>プッシュ通知</h2>
        <p className={styles.lead}>コメントがついたときや、コンテストが始まったときに、スマホやパソコンの通知でお知らせします。</p>
        {(status === 'default' || needsRegister) && (
          <Button icon={<BellRing size={18} />} onClick={enable} loading={asking} block>
            {needsRegister ? 'この端末を登録する' : 'プッシュ通知をオンにする'}
          </Button>
        )}
        <StatusNote status={status} subscribed={subscribed} />
      </section>

      <section className={styles.card}>
        <h2 className={styles.heading}>通知する内容</h2>
        <ul className={styles.list}>
          {NOTIFICATION_TYPES.map(({ type, label, example }) => (
            <li key={type} className={styles.row}>
              <label className={styles.switchRow}>
                <span className={styles.rowText}>
                  <span className={styles.rowLabel}>{label}</span>
                  <span className={styles.rowExample}>{example}</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className={styles.switch}
                  checked={settings[type]}
                  onChange={() => toggle(type)}
                />
              </label>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          {api.serverPush ? 'この設定はアカウントに保存され、ほかの端末にも反映されます。' : 'この設定はこの端末に保存されます。'}
          通知一覧には、オフにした種類も表示されます。
        </p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.heading}>テスト通知</h2>
        <p className={styles.lead}>
          {api.serverPush
            ? '押すと、サーバーから自分あてにテストの通知を送ります。アプリを閉じて待つと、届き方を確かめられます。'
            : '押すと、自分あてにテストの通知を送ります（送り主や写真はサンプルです）。'}
        </p>
        <div className={styles.tests}>
          {NOTIFICATION_TYPES.map(({ type, label }) => (
            <Button
              key={type}
              variant="secondary"
              size="sm"
              icon={<Send size={15} />}
              onClick={() => sendTest(type)}
              loading={sending === type}
              disabled={sending !== null && sending !== type}
            >
              {label}
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}
