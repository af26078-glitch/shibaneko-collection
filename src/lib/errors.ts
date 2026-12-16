/** 画面にそのまま表示できる日本語メッセージを持つエラー */
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppError';
  }
}

export function toMessage(err: unknown, fallback = 'うまく処理できませんでした。時間をおいてもう一度お試しください。'): string {
  if (err instanceof AppError) return err.message;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'インターネットに接続されていないようです。接続を確認してください。';
  }
  return fallback;
}
