import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { ZOOM_STEP, clampView, initialView, minScale, zoomAt } from '../lib/mapView';
import type { MapView, Point, Size } from '../lib/mapView';

/** これ以上動いたらタップではなくドラッグとみなす（px） */
const DRAG_THRESHOLD = 6;
const DOUBLE_TAP_MS = 280;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 地図の拡大・縮小と移動。ホイール、2本指のピンチ、ドラッグ、ダブルクリック（ダブルタップ）、ボタンを扱う。
 * スマホで地図の上からページを送れるように、最初の倍率以下では縦のスワイプをページのスクロールに譲る。
 */
export function useMapView() {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<Size | null>(null);
  const [view, setViewState] = useState<MapView | null>(null);
  const [dragging, setDragging] = useState(false);

  const frameRef = useRef<Size | null>(null);
  const viewRef = useRef<MapView | null>(null);
  const raf = useRef(0);
  /** ホイール・ボタンで目指している倍率（続けて操作したときに足していく） */
  const goal = useRef<number | null>(null);
  const moved = useRef(false);
  const lastTap = useRef({ time: 0, x: 0, y: 0 });
  const tapTimer = useRef(0);

  const setView = useCallback((v: MapView) => {
    viewRef.current = v;
    setViewState(v);
  }, []);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    goal.current = null;
  }, []);

  /** at の下の場所を動かさずに、目標の倍率までなめらかに近づける */
  const zoomToward = useCallback(
    (at: Point, factor: number) => {
      const f = frameRef.current;
      const v = viewRef.current;
      if (!f || !v) return;
      // 範囲の外まで目標をためない（端まで来たあと、逆向きの操作がすぐ効くように）
      const target = zoomAt(v, at, (goal.current ?? v.scale) * factor, f).scale;
      cancelAnimationFrame(raf.current);
      if (prefersReducedMotion()) {
        setView(zoomAt(v, at, target, f));
        return;
      }
      goal.current = target;
      let prev = performance.now();
      const step = (now: number) => {
        const cur = viewRef.current;
        const size = frameRef.current;
        if (!cur || !size) return;
        const t = 1 - Math.exp(-Math.max(0, now - prev) / 70);
        prev = now;
        const scale = cur.scale * Math.pow(target / cur.scale, t);
        const done = Math.abs(target / scale - 1) < 0.002;
        setView(zoomAt(cur, at, done ? target : scale, size));
        if (done) goal.current = null;
        else raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    },
    [setView],
  );

  /** 決まった表示位置までなめらかに動かす */
  const flyTo = useCallback(
    (to: MapView) => {
      const f = frameRef.current;
      const from = viewRef.current;
      if (!f || !from) return;
      stop();
      if (prefersReducedMotion()) {
        setView(clampView(to, f));
        return;
      }
      const center = (v: MapView) => ({ x: (f.width / 2 - v.x) / v.scale, y: (f.height / 2 - v.y) / v.scale });
      const c0 = center(from);
      const c1 = center(to);
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, now - start) / 320);
        const e = 1 - Math.pow(1 - t, 3);
        const scale = from.scale * Math.pow(to.scale / from.scale, e);
        const cx = c0.x + (c1.x - c0.x) * e;
        const cy = c0.y + (c1.y - c0.y) * e;
        setView(clampView({ scale, x: f.width / 2 - cx * scale, y: f.height / 2 - cy * scale }, f));
        if (t < 1) raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    },
    [setView, stop],
  );

  // 枠の大きさが決まったら最初の表示にする。画面の回転などで変わったときは、見ていた場所を保つ
  useLayoutEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const measure = () => {
      const next = { width: el.clientWidth, height: el.clientHeight };
      const prev = frameRef.current;
      if (!next.width || !next.height || (prev && prev.width === next.width && prev.height === next.height)) return;
      stop();
      frameRef.current = next;
      setFrame(next);
      const v = viewRef.current;
      if (!prev || !v) {
        setView(initialView(next));
        return;
      }
      const scale = v.scale * (initialView(next).scale / initialView(prev).scale);
      const cx = (prev.width / 2 - v.x) / v.scale;
      const cy = (prev.height / 2 - v.y) / v.scale;
      setView(clampView({ scale, x: next.width / 2 - cx * scale, y: next.height / 2 - cy * scale }, next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, [setView, stop]);

  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const pointers = new Map<number, Point>();
    const local = (e: { clientX: number; clientY: number }): Point => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    let start: Point = { x: 0, y: 0 };

    const onWheel = (e: WheelEvent) => {
      const v = viewRef.current;
      const f = frameRef.current;
      if (!v || !f || e.deltaY === 0) return;
      // いちばん縮小したあとは、ページのスクロールに戻す
      if (e.deltaY > 0 && !e.ctrlKey && v.scale <= minScale(f) * 1.001) return;
      e.preventDefault();
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
      // ctrlKey はタッチパッドのピンチ（1回の量が小さい）
      const delta = Math.max(-150, Math.min(150, e.ctrlKey ? px * 5 : px));
      zoomToward(local(e), Math.exp(-delta * 0.0025));
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stop();
      const p = local(e);
      if (pointers.size === 0) {
        start = p;
        moved.current = false;
      } else {
        moved.current = true; // 2本指は必ず地図の操作（指を離してもタップにしない）
      }
      pointers.set(e.pointerId, p);
    };

    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      const v = viewRef.current;
      const f = frameRef.current;
      if (!prev || !v || !f) return;
      const p = local(e);
      if (pointers.size === 1) {
        if (!moved.current) {
          if (Math.hypot(p.x - start.x, p.y - start.y) < DRAG_THRESHOLD) return;
          moved.current = true;
          // 動き始めてからつかむ（先につかむと、マーカーのクリックが届かなくなる）
          el.setPointerCapture(e.pointerId);
        }
        setDragging(true);
        setView(clampView({ ...v, x: v.x + p.x - prev.x, y: v.y + p.y - prev.y }, f));
      } else if (pointers.size === 2) {
        const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
        const before = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 };
        const after = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
        const ratio = Math.hypot(p.x - other.x, p.y - other.y) / Math.max(1, Math.hypot(prev.x - other.x, prev.y - other.y));
        const panned = { ...v, x: v.x + after.x - before.x, y: v.y + after.y - before.y };
        setView(zoomAt(panned, after, v.scale * ratio, f));
      }
      pointers.set(e.pointerId, p);
    };

    const onEnd = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) setDragging(false);
    };

    // 2本指の操作をブラウザ（ページの拡大・スクロール）に取られないようにする
    const onTouch = (e: TouchEvent) => {
      if (e.touches.length >= 2 && e.cancelable) e.preventDefault();
    };
    const onGesture = (e: Event) => e.preventDefault();

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouch, { passive: false });
    el.addEventListener('touchmove', onTouch, { passive: false });
    el.addEventListener('gesturestart', onGesture);
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouch);
      el.removeEventListener('touchmove', onTouch);
      el.removeEventListener('gesturestart', onGesture);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [setView, stop, zoomToward]);

  /** ドラッグのあとのクリックを無視し、ダブルクリック（ダブルタップ）なら拡大する */
  const onClickCapture = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (e.detail === 0) return; // キーボードで押したとき
      if (moved.current) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      if ((e.target as Element).closest('button')) return; // マーカーは 1 回のクリックとして扱う
      const r = e.currentTarget.getBoundingClientRect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      const last = lastTap.current;
      if (e.timeStamp - last.time < DOUBLE_TAP_MS && Math.hypot(p.x - last.x, p.y - last.y) < 30) {
        e.stopPropagation();
        window.clearTimeout(tapTimer.current);
        lastTap.current = { time: 0, x: 0, y: 0 };
        zoomToward(p, ZOOM_STEP);
      } else {
        lastTap.current = { time: e.timeStamp, ...p };
      }
    },
    [zoomToward],
  );

  /** ダブルクリックの1回目ではないと分かってから実行する（拡大したいだけのときに選択が変わらないように） */
  const onSingleTap = useCallback((action: () => void) => {
    window.clearTimeout(tapTimer.current);
    tapTimer.current = window.setTimeout(action, DOUBLE_TAP_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(tapTimer.current), []);

  const zoomBy = useCallback(
    (factor: number) => {
      const f = frameRef.current;
      if (f) zoomToward({ x: f.width / 2, y: f.height / 2 }, factor);
    },
    [zoomToward],
  );

  const reset = useCallback(() => {
    if (frameRef.current) flyTo(initialView(frameRef.current));
  }, [flyTo]);

  return {
    surfaceRef,
    frame,
    view,
    dragging,
    /** 最初の倍率より拡大しているか（このときは 1 本指で縦にも動かせる） */
    zoomed: Boolean(view && frame && view.scale > initialView(frame).scale * 1.02),
    onClickCapture,
    onSingleTap,
    zoomBy,
    flyTo,
    reset,
  };
}
