import { Bell, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PUSH_BANNER_EVENT } from '../../lib/push';
import type { PushBannerDetail } from '../../lib/push';
import styles from './PushBanner.module.css';

/** 表示しておく時間 */
const SHOW_MS = 6000;

/**
 * 端末の通知が使えないときに、画面の上に出すお知らせ（スマホの通知と同じ見た目）。
 * 押すとその写真やコンテストの画面を開く。
 */
export function PushBanner() {
  const [item, setItem] = useState<PushBannerDetail | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const navigate = useNavigate();

  useEffect(() => {
    const onPush = (e: Event) => {
      setItem((e as CustomEvent<PushBannerDetail>).detail);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setItem(null), SHOW_MS);
    };
    window.addEventListener(PUSH_BANNER_EVENT, onPush);
    return () => {
      window.removeEventListener(PUSH_BANNER_EVENT, onPush);
      window.clearTimeout(timer.current);
    };
  }, []);

  if (!item) return null;

  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <div className={styles.banner}>
        <button
          type="button"
          className={styles.open}
          onClick={() => {
            setItem(null);
            navigate(item.path);
          }}
        >
          <span className={styles.icon} aria-hidden>
            <Bell size={18} />
          </span>
          <span className={styles.text}>
            <span className={styles.app}>芝猫あつめ・今</span>
            <span className={styles.title}>{item.title}</span>
            <span className={styles.body}>{item.body}</span>
          </span>
        </button>
        <button type="button" className={styles.close} onClick={() => setItem(null)} aria-label="お知らせを閉じる">
          <X size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}
