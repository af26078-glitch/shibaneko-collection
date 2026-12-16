import { useCallback, useEffect, useRef, useState } from 'react';
import type { DependencyList } from 'react';
import { toMessage } from '../lib/errors';

/** 1回読み込むだけのデータ用。読み込み中・エラー・再試行をまとめて扱う */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reqId = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);

  const reload = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const v = await run();
      if (id === reqId.current) setData(v);
    } catch (e) {
      if (id === reqId.current) setError(toMessage(e, '読み込めませんでした。'));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [run]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}
