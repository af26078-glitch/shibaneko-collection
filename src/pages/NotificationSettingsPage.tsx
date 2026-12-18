import { ArrowLeft, BellRing, Send } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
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
  requestPushPermission,
  savePushSettings,
} from '../lib/push';
import type { PushSettings, PushStatus } from '../lib/push';
import page from './Page.module.css';
import styles from './NotificationSettingsPage.module.css';

/** 端末の通知の状態ごとの説明 */
function StatusNote({ status }: { status: PushStatus }) {
  switch (status) {
    case 'granted':
      return (
        <Alert tone="success">
          端末への通知はオンです。今は、このアプリを開いているあいだに届きます（アプリを閉じていても届くようになるのは、サーバーとつなぐ Phase 2 からです）。
        </Alert>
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
  const [status, setStatus] = useState<PushStatus>(() => pushStatus());
  const [settings, setSettings] = useState<PushSettings>(() => loadPushSettings());
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState<NotificationType | null>(null);
  const toast = useToast();

  const toggle = (type: NotificationType) => {
    const next = { ...settings, [type]: !settings[type] };
    setSettings(next);
    savePushSettings(next);
  };

  const enable = async () => {
    setAsking(true);
    setStatus(await requestPushPermission());
    setAsking(false);
  };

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
      <Link to="/notifications" className={styles.back}>
        <ArrowLeft size={16} aria-hidden />
        通知
      </Link>
      <p className={page.eyebrow}>SETTINGS</p>
      <h1 className={page.title}>通知の設定</h1>

      <section className={styles.card}>
        <h2 className={styles.heading}>プッシュ通知</h2>
        <p className={styles.lead}>コメントがついたときや、コンテストが始まったときに、スマホやパソコンの通知でお知らせします。</p>
        {status === 'default' && (
          <Button icon={<BellRing size={18} />} onClick={enable} loading={asking} block>
            プッシュ通知をオンにする
          </Button>
        )}
        <StatusNote status={status} />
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
        <p className={styles.note}>この設定はこの端末に保存されます。通知一覧には、オフにした種類も表示されます。</p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.heading}>テスト通知</h2>
        <p className={styles.lead}>押すと、自分あてにテストの通知を送ります（送り主や写真はサンプルです）。</p>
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
