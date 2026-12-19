import { useState } from 'react';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';
import { toMessage } from '../lib/errors';
import { NEARBY_RADII } from '../lib/geo';
import { LocationError, locationProblemText } from '../lib/geolocation';
import { pushStatus } from '../lib/push';
import page from '../pages/NotificationSettingsPage.module.css';
import { useNearby } from './NearbyContext';
import type { LocationStatus } from './NearbyContext';
import styles from './NearbySettingsCard.module.css';

const STATUS_TEXT: Record<LocationStatus, string> = {
  off: '使っていません',
  ask: 'この端末ではまだ許可されていません',
  locating: '現在地を調べています…',
  on: '現在地を使っています',
  denied: 'ブロックされています',
  unavailable: '現在地を取得できません',
  timeout: '現在地を取得できません',
  unsupported: 'この表示では使えません',
};

/** 通知の設定画面の「近くの猫のお知らせ」 */
export function NearbySettingsCard() {
  const { settings, loadFailed, reload, status, position, tooInaccurate, startLocation, stopLocation, setNearbyEnabled, setRadius } = useNearby();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      // 位置情報が使えない理由は、下の枠に出している
      if (!(e instanceof LocationError)) toast(toMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const problem = locationProblemText(status);

  return (
    <section className={page.card}>
      <h2 className={page.heading}>近くの猫のお知らせ</h2>
      <p className={page.lead}>1時間以内に近くで猫が目撃されたら、お知らせします。アプリを開いているあいだだけ届きます。</p>

      {loadFailed ? (
        <>
          <Alert tone="error">設定を読み込めませんでした。</Alert>
          <Button variant="secondary" size="sm" onClick={reload}>
            もう一度読み込む
          </Button>
        </>
      ) : (
        <>
          <ul className={page.list}>
            <li className={page.row}>
              <label className={page.switchRow}>
                <span className={page.rowText}>
                  <span className={page.rowLabel}>近くの猫の目撃通知</span>
                  <span className={page.rowExample}>位置情報と通知の許可が必要です</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className={page.switch}
                  checked={settings?.nearbyEnabled ?? false}
                  disabled={!settings || busy}
                  onChange={(e) => {
                    const on = e.target.checked;
                    void run(() => setNearbyEnabled(on));
                  }}
                />
              </label>
            </li>
            <li className={`${page.row} ${styles.radiusRow}`}>
              <span className={page.rowLabel} id="nearby-radius">
                お知らせする範囲
              </span>
              <div className={styles.radii} role="radiogroup" aria-labelledby="nearby-radius">
                {NEARBY_RADII.map((r) => (
                  <label key={r} className={styles.radius}>
                    <input
                      type="radio"
                      name="nearby-radius"
                      className="visually-hidden"
                      checked={settings?.radius === r}
                      disabled={!settings || busy}
                      onChange={() => void run(() => setRadius(r))}
                    />
                    <span>{r}m</span>
                  </label>
                ))}
              </div>
            </li>
            <li className={page.row}>
              <label className={page.switchRow}>
                <span className={page.rowText}>
                  <span className={page.rowLabel}>位置情報</span>
                  <span className={page.rowExample} role="status">
                    {STATUS_TEXT[status]}
                    {position && `（誤差 約${Math.max(1, Math.round(position.accuracy))}m）`}
                  </span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className={page.switch}
                  checked={settings?.locationEnabled ?? false}
                  disabled={!settings || busy}
                  onChange={(e) => {
                    const on = e.target.checked;
                    void run(on ? startLocation : stopLocation);
                  }}
                />
              </label>
            </li>
          </ul>

          {settings?.locationEnabled && !position && status !== 'locating' && (
            <Button variant="secondary" onClick={() => void run(startLocation)} loading={busy} block>
              この端末で現在地を使う
            </Button>
          )}
          {problem && <Alert tone="error">{problem}</Alert>}
          {tooInaccurate && (
            <Alert tone="info">いまは現在地の誤差がお知らせする範囲より大きいため、お知らせを止めています。正確な位置が分かると再開します。</Alert>
          )}
          {settings?.nearbyEnabled && pushStatus() !== 'granted' && (
            <Alert tone="info">端末の通知は許可されていないので、この画面を見ているあいだ、画面の上にお知らせを出します。</Alert>
          )}
          <p className={page.note}>現在地はこの端末の中だけで使い、サーバーには送りません。位置情報をオフにすると、お知らせもオフになります。</p>
        </>
      )}
    </section>
  );
}
