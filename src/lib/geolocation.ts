/** ブラウザの現在地（Geolocation API）。利用者がオンにしたときだけ呼ぶ */
import { AppError } from './errors';
import type { LatLng } from './geo';

export interface UserPosition extends LatLng {
  /** 誤差の半径（m） */
  accuracy: number;
}

export type LocationProblem = 'denied' | 'unavailable' | 'timeout' | 'unsupported';

export const LOCATION_MESSAGES: Record<LocationProblem, string> = {
  denied:
    '位置情報がブロックされています。ブラウザのアドレスバーの左のマーク（🔒など）→「位置情報」を「許可」にしてください。iPhone は「設定」→「プライバシーとセキュリティ」→「位置情報サービス」も確認してください。',
  unavailable: '現在地を取得できませんでした。端末の位置情報がオンになっているか確認してください。',
  timeout: '現在地の取得に時間がかかっています。空が見える場所か、Wi‑Fi をオンにしてもう一度お試しください。',
  unsupported: 'この表示では位置情報を使えません。アプリの URL（https で始まるもの）をブラウザで直接開いてください。',
};

export class LocationError extends AppError {
  readonly problem: LocationProblem;
  constructor(problem: LocationProblem) {
    super(LOCATION_MESSAGES[problem]);
    this.problem = problem;
  }
}

/** 現在地を使えない理由。使えているとき・使っていないときは null */
export const locationProblemText = (status: string): string | null =>
  status in LOCATION_MESSAGES ? LOCATION_MESSAGES[status as LocationProblem] : null;

const isSupported = () => 'geolocation' in navigator && window.isSecureContext;
const toPosition = ({ coords }: GeolocationPosition): UserPosition => ({
  latitude: coords.latitude,
  longitude: coords.longitude,
  accuracy: coords.accuracy,
});
const toError = (e: GeolocationPositionError) => new LocationError(e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable');

/** 現在地を1回だけ取る。まだ許可されていなければ、ここでブラウザが許可を求める */
export function getPosition(maximumAge = 10_000): Promise<UserPosition> {
  return new Promise((resolve, reject) => {
    if (!isSupported()) return reject(new LocationError('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(toPosition(p)),
      (e) => reject(toError(e)),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge },
    );
  });
}

/** 現在地が変わるたびに知らせる。戻り値を呼ぶと止まる */
export function watchPosition(onChange: (p: UserPosition) => void, onError: (e: LocationError) => void): () => void {
  if (!isSupported()) {
    onError(new LocationError('unsupported'));
    return () => {};
  }
  const id = navigator.geolocation.watchPosition((p) => onChange(toPosition(p)), (e) => onError(toError(e)), {
    enableHighAccuracy: true,
    timeout: 30_000,
    maximumAge: 10_000,
  });
  return () => navigator.geolocation.clearWatch(id);
}

/** 許可を求める画面を出さずに、今の許可の状態だけを調べる */
export async function locationPermission(): Promise<'granted' | 'prompt' | 'denied'> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state;
  } catch {
    return 'prompt';
  }
}
