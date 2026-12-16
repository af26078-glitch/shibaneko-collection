/**
 * プロトタイプ用：仮データをこの端末（ブラウザの localStorage）に保存する。
 * 他の人の端末とは共有されない。保存できない環境（容量不足・使用禁止）でも画面は動くようにする。
 * Phase 2 で Supabase に切り替えたら使わなくなる。
 */
const KEY = 'shibaneko-prototype-v1';

export function loadSnapshot<T>(): T | null {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** 保存できたら true。容量不足などで失敗したら false */
export function saveSnapshot(data: unknown): boolean {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSnapshot(): void {
  try {
    globalThis.localStorage?.removeItem(KEY);
  } catch {
    /* 消せなくても何もしない */
  }
}

/** 画像を保存できる形（data URL）にする */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
