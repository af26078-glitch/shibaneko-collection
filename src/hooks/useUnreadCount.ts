import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../lib/api';

/** 未読の通知の数。画面を移動したとき・通知が届いたとき・既読にしたとき・アプリに戻ってきたときに数え直す */
export function useUnreadCount(enabled: boolean): number {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    let alive = true;
    const refresh = () => {
      api
        .countUnreadNotifications()
        .then((n) => alive && setCount(n))
        .catch(() => {
          /* 数が取れなくても画面は使えるので、何もしない */
        });
    };
    refresh();
    // アプリに戻ってきたとき（ホーム画面から開き直したときなど）にも数え直す
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('notifications:read', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      window.removeEventListener('notifications:read', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, pathname]);

  return count;
}
