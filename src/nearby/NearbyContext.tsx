/**
 * 現在地と「近くの猫のお知らせ」。ログイン中の画面全体で 1 つだけ動く。
 *
 * - 利用者がオンにするまで、位置情報も通知の許可も求めない
 * - 現在地はこの端末の中だけで使う（サーバーに送らない・保存しない）
 * - アプリを開いているあいだだけ動く。Web アプリは、閉じているあいだの現在地を取れないため
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../lib/api';
import type { NearbySettings, Sighting } from '../lib/api';
import { DEFAULT_NEARBY_RADIUS, findNearby, nearbyMessage } from '../lib/geo';
import type { NearbyRadius } from '../lib/geo';
import { LocationError, getPosition, locationPermission, watchPosition } from '../lib/geolocation';
import type { LocationProblem, UserPosition } from '../lib/geolocation';
import { deliverNearby } from '../lib/push';
import { enablePush } from '../lib/pushSubscription';

/** 新しい目撃投稿を確かめる間隔 */
const CHECK_MS = 60_000;

/** off：使っていない / ask：設定はオンだが、この端末でまだ許可していない / locating：取得中 / on：使用中 / それ以外：使えない理由 */
export type LocationStatus = 'off' | 'ask' | 'locating' | 'on' | LocationProblem;

interface NearbyValue {
  /** 読み込み中・読み込めなかったときは null */
  settings: NearbySettings | null;
  loadFailed: boolean;
  reload: () => void;
  status: LocationStatus;
  position: UserPosition | null;
  /** 誤差が通知範囲より大きく、近いかどうかを判定できない */
  tooInaccurate: boolean;
  /** 現在地を使い始める（必要ならブラウザが許可を求める）。だめなときは理由つきの例外 */
  startLocation: () => Promise<UserPosition>;
  /** 現在地を使うのをやめる。近くの猫のお知らせもオフになる */
  stopLocation: () => Promise<void>;
  setNearbyEnabled: (on: boolean) => Promise<void>;
  setRadius: (radius: NearbyRadius) => Promise<void>;
}

const NearbyContext = createContext<NearbyValue | null>(null);
const OFF: NearbySettings = { locationEnabled: false, nearbyEnabled: false, radius: DEFAULT_NEARBY_RADIUS };

/** userId が変わったら、key で作り直す（前の人の現在地や設定を残さない） */
export function NearbyProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [settings, setSettings] = useState<NearbySettings | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [status, setStatus] = useState<LocationStatus>('off');
  const [position, setPosition] = useState<UserPosition | null>(null);
  const [watching, setWatching] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const settingsRef = useRef<NearbySettings>(OFF);
  const positionRef = useRef<UserPosition | null>(null);

  const applySettings = useCallback((s: NearbySettings) => {
    settingsRef.current = s;
    setSettings(s);
  }, []);
  const applyPosition = useCallback((p: UserPosition | null) => {
    positionRef.current = p;
    setPosition(p);
  }, []);

  /** 画面にすぐ反映し、保存できなかったら元に戻す */
  const save = useCallback(
    async (patch: Partial<NearbySettings>) => {
      const before = settingsRef.current;
      const next = { ...before, ...patch };
      applySettings(next);
      try {
        await api.updateNearbySettings(next);
      } catch (e) {
        applySettings(before);
        throw e;
      }
    },
    [applySettings],
  );

  // 保存してある設定を読む。許可が済んでいる端末なら、そのまま現在地を使い始める
  useEffect(() => {
    let alive = true;
    setLoadFailed(false);
    void api
      .getNearbySettings()
      .then(async (s) => {
        if (!alive) return;
        applySettings(s);
        if (!s.locationEnabled) return;
        const permission = await locationPermission();
        if (!alive || !settingsRef.current.locationEnabled) return;
        if (permission === 'granted') {
          setStatus('locating');
          setWatching(true);
        } else setStatus(permission === 'denied' ? 'denied' : 'ask');
      })
      .catch(() => alive && setLoadFailed(true));
    return () => {
      alive = false;
    };
  }, [applySettings, attempt]);

  // 現在地が変わるたびに受け取る
  useEffect(() => {
    if (!watching) return;
    return watchPosition(
      (p) => {
        applyPosition(p);
        setStatus('on');
      },
      (e) => {
        if (e.problem === 'denied') {
          applyPosition(null);
          setWatching(false);
        }
        // 一時的に取れないだけなら、前の位置のまま待つ
        if (e.problem === 'denied' || !positionRef.current) setStatus(e.problem);
      },
    );
  }, [watching, applyPosition]);

  const startLocation = useCallback(async () => {
    setStatus('locating');
    let p: UserPosition;
    try {
      p = await getPosition();
    } catch (e) {
      setStatus(e instanceof LocationError ? e.problem : 'unavailable');
      throw e;
    }
    applyPosition(p);
    setStatus('on');
    setWatching(true);
    if (!settingsRef.current.locationEnabled) await save({ locationEnabled: true });
    return p;
  }, [applyPosition, save]);

  const stopLocation = useCallback(async () => {
    // 保存に失敗しても、この端末ではすぐに止める
    setWatching(false);
    applyPosition(null);
    setStatus('off');
    await save({ locationEnabled: false, nearbyEnabled: false });
  }, [applyPosition, save]);

  const setNearbyEnabled = useCallback(
    async (on: boolean) => {
      if (!on) return save({ nearbyEnabled: false });
      // 通知の許可は、ボタンを押した直後でないと求められないブラウザがあるので先に聞く。
      // 許可されなくても、アプリを開いているあいだは画面の上に出せるので続ける
      await enablePush().catch(() => {});
      if (!positionRef.current) await startLocation();
      await save({ locationEnabled: true, nearbyEnabled: true });
    },
    [save, startLocation],
  );

  const setRadius = useCallback((radius: NearbyRadius) => save({ radius }), [save]);

  // ---- 近くの目撃投稿を確かめて知らせる ----
  const active = watching && settings?.nearbyEnabled === true;
  const activeRef = useRef(active);
  activeRef.current = active;
  const sightings = useRef<Sighting[]>([]);
  /** もう知らせた投稿（サーバーの履歴を毎回たずねないため） */
  const notified = useRef(new Set<string>());
  const busy = useRef(false);

  const evaluate = useCallback(async () => {
    const p = positionRef.current;
    const { radius } = settingsRef.current;
    if (!activeRef.current || !p || p.accuracy > radius || busy.current) return;
    busy.current = true;
    try {
      const hits = findNearby({ position: p, sightings: sightings.current, radius, myId: userId, notified: notified.current });
      const fresh: typeof hits = [];
      try {
        for (const h of hits) {
          // 確かめているあいだにオフにされたら、そこでやめる
          if (!activeRef.current) break;
          const first = await api.claimNearbyNotification(h.sighting.postId);
          notified.current.add(h.sighting.postId);
          if (first) fresh.push(h);
        }
      } catch {
        /* 通信できないときは、記録できたぶんだけ知らせ、残りは次の確認でやり直す */
      }
      if (fresh.length > 0 && activeRef.current) {
        const id = fresh[0].sighting.postId;
        await deliverNearby({ id: `nearby-${id}`, ...nearbyMessage(fresh), path: `/?sighting=${encodeURIComponent(id)}` });
      }
    } finally {
      busy.current = false;
    }
  }, [userId]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const check = async () => {
      try {
        // 動いていないと位置の更新が来ないので、確認のたびに取り直す
        const [list, p] = await Promise.all([api.listRecentSightings(), getPosition(30_000).catch(() => null)]);
        if (!alive) return;
        sightings.current = list;
        if (p) applyPosition(p);
        await evaluate();
      } catch {
        /* 次の確認でやり直す */
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    void check();
    const timer = window.setInterval(() => void check(), CHECK_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active, applyPosition, evaluate]);

  // 歩いて近づいたとき・範囲を変えたときは、次の確認を待たずに判定する
  useEffect(() => {
    if (active) void evaluate();
  }, [active, position, settings?.radius, evaluate]);

  const value = useMemo<NearbyValue>(
    () => ({
      settings,
      loadFailed,
      reload: () => setAttempt((n) => n + 1),
      status,
      position,
      tooInaccurate: Boolean(active && position && settings && position.accuracy > settings.radius),
      startLocation,
      stopLocation,
      setNearbyEnabled,
      setRadius,
    }),
    [settings, loadFailed, status, position, active, startLocation, stopLocation, setNearbyEnabled, setRadius],
  );

  return <NearbyContext.Provider value={value}>{children}</NearbyContext.Provider>;
}

export function useNearby(): NearbyValue {
  const v = useContext(NearbyContext);
  if (!v) throw new Error('useNearby は NearbyProvider の中で使ってください');
  return v;
}
