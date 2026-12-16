import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../lib/api';

/** 未読の通知の数。画面を移動したときと、通知を既読にしたときに数え直す */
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
    window.addEventListener('notifications:read', refresh);
    return () => {
      alive = false;
      window.removeEventListener('notifications:read', refresh);
    };
  }, [enabled, pathname]);

  return count;
}
