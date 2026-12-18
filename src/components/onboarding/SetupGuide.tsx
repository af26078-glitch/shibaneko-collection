import { BellRing, CircleCheck, Share, SquarePlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usingSupabase } from '../../lib/api';
import { toMessage } from '../../lib/errors';
import { canPromptInstall, isStandalone, onInstallChange, platform, promptInstall } from '../../lib/install';
import { pushStatus } from '../../lib/push';
import type { PushStatus } from '../../lib/push';
import { enablePush, isPushSubscribed } from '../../lib/pushSubscription';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import styles from './SetupGuide.module.css';

const doneKey = (userId: string) => `shibaneko:setup-guide-done:${userId}`;
const LATER_KEY = 'shibaneko:setup-guide-later';

function read(key: string, storage: Storage): boolean {
  try {
    return storage.getItem(key) === '1';
  } catch {
    return false;
  }
}
function write(key: string, storage: Storage) {
  try {
    storage.setItem(key, '1');
  } catch {
    /* 保存できなくても閉じることはできる */
  }
}

/**
 * はじめてログインしたときの案内：①ホーム画面に追加 ②通知をオンにする。
 * 「完了」を押すとこの端末では出さない。「あとで」はこのタブを閉じるまで出さない。
 * iPhone はホーム画面のアプリとブラウザで保存場所が別なので、ホーム画面から開き直すともう一度出る（そこで通知をオンにする）。
 */
export function SetupGuide({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [installed, setInstalled] = useState(() => isStandalone());
  const [canPrompt, setCanPrompt] = useState(() => canPromptInstall());
  const [status, setStatus] = useState<PushStatus>(() => pushStatus());
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const os = platform();

  useEffect(() => {
    if (!usingSupabase || read(doneKey(userId), localStorage) || read(LATER_KEY, sessionStorage)) return;
    let alive = true;
    void isPushSubscribed().then((sub) => {
      if (!alive) return;
      setSubscribed(sub);
      // どちらも済んでいれば案内しない
      if (sub && (isStandalone() || os === 'other')) write(doneKey(userId), localStorage);
      else setOpen(true);
    });
    return () => {
      alive = false;
    };
  }, [userId, os]);

  useEffect(
    () =>
      onInstallChange(() => {
        setCanPrompt(canPromptInstall());
        setInstalled(isStandalone());
      }),
    [],
  );

  const later = () => {
    write(LATER_KEY, sessionStorage);
    setOpen(false);
  };
  const finish = () => {
    write(doneKey(userId), localStorage);
    setOpen(false);
  };

  const turnOnPush = async () => {
    setBusy(true);
    setError(null);
    try {
      const s = await enablePush();
      setStatus(s);
      setSubscribed(await isPushSubscribed());
    } catch (e) {
      setError(toMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // iPhone はホーム画面に追加したアプリからでないと通知をオンにできない
  const pushBlockedByInstall = os === 'ios' && !installed;
  const installDone = installed;
  const pushDone = subscribed;

  return (
    <Dialog
      open={open}
      onClose={later}
      title="芝猫あつめへようこそ"
      footer={
        <>
          <Button variant="ghost" onClick={later}>
            あとで
          </Button>
          <Button onClick={finish}>{installDone && pushDone ? 'はじめる' : '完了'}</Button>
        </>
      }
    >
      <p className={styles.lead}>はじめに、2つだけ設定しておくと便利です。</p>
      <ol className={styles.steps}>
        <li className={styles.step}>
          <span className={[styles.num, installDone && styles.done].filter(Boolean).join(' ')} aria-hidden>
            {installDone ? <CircleCheck size={18} /> : '1'}
          </span>
          <div className={styles.body}>
            <h3 className={styles.title}>ホーム画面に追加する</h3>
            {installDone ? (
              <p className={styles.text}>追加できています。ホーム画面のアイコンから開けます。</p>
            ) : os === 'ios' ? (
              <p className={styles.text}>
                Safari の下にある共有ボタン
                <Share size={15} className={styles.inlineIcon} aria-label="（共有）" />
                を押して、「<strong>ホーム画面に追加</strong>」を選んでください。追加したら、ホーム画面の猫のアイコンから開き直してログインします。
              </p>
            ) : canPrompt ? (
              <>
                <p className={styles.text}>アプリのように、ホーム画面のアイコンからすぐ開けるようになります。</p>
                <Button variant="secondary" size="sm" icon={<SquarePlus size={16} />} onClick={() => void promptInstall()}>
                  ホーム画面に追加
                </Button>
              </>
            ) : os === 'android' ? (
              <p className={styles.text}>
                ブラウザの右上のメニュー（︙）から「<strong>ホーム画面に追加</strong>」または「<strong>アプリをインストール</strong>」を選んでください。
              </p>
            ) : (
              <p className={styles.text}>スマホで開くと、ホーム画面に追加できます。パソコンではこのままで大丈夫です。</p>
            )}
          </div>
        </li>

        <li className={styles.step}>
          <span className={[styles.num, pushDone && styles.done].filter(Boolean).join(' ')} aria-hidden>
            {pushDone ? <CircleCheck size={18} /> : '2'}
          </span>
          <div className={styles.body}>
            <h3 className={styles.title}>通知をオンにする</h3>
            {pushDone ? (
              <p className={styles.text}>オンになっています。コメントやいいね、コンテストの開始をお知らせします。</p>
            ) : pushBlockedByInstall ? (
              <p className={styles.text}>iPhone では、①で追加したホーム画面のアプリから開くと、通知をオンにできます。</p>
            ) : status === 'denied' ? (
              <p className={styles.text}>
                ブラウザで通知がブロックされています。ブラウザの設定でこのサイトの通知を「許可」にしてから、「通知」→「通知の設定」で登録してください。
              </p>
            ) : status === 'unsupported' || status === 'embedded' ? (
              <p className={styles.text}>このブラウザでは通知を受け取れません。スマホのブラウザで開くと使えます。</p>
            ) : (
              <>
                <p className={styles.text}>写真にコメントやいいねがついたときや、コンテストが始まったときにお知らせします。</p>
                <Button variant="secondary" size="sm" icon={<BellRing size={16} />} onClick={turnOnPush} loading={busy}>
                  通知をオンにする
                </Button>
                {error && <p className={styles.error}>{error}</p>}
              </>
            )}
          </div>
        </li>
      </ol>
      <p className={styles.note}>あとから「通知」→「通知の設定」でも変えられます。</p>
    </Dialog>
  );
}
