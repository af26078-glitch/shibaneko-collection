/**
 * アップロード前の画像処理。
 * canvas で描き直すことで EXIF（位置情報など）を取り除き、長辺を約2000pxに縮める。
 * WebP で書き出し、ブラウザが WebP に対応していなければ JPEG にする。
 */
export const MAX_LONG_SIDE = 2000;

export interface ProcessedImage {
  blob: Blob;
  width: number;
  height: number;
  type: 'image/webp' | 'image/jpeg';
}

/** 長辺が max を超えるときだけ、縦横比を保って縮小したサイズを返す */
export function fitWithin(width: number, height: number, max = MAX_LONG_SIDE): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= max) return { width, height };
  const scale = max / long;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if ('createImageBitmap' in window) {
    // imageOrientation: 'from-image' で、スマホ写真の回転情報を反映してから描き直す
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function processImage(file: Blob): Promise<ProcessedImage> {
  const decoded = await decode(file);
  try {
    const size = fitWithin(decoded.width, decoded.height);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas が使えません');
    // PNG の透明部分が黒くならないよう、背景を白で塗ってから描く
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.drawImage(decoded.source, 0, 0, size.width, size.height);

    const webp = await toBlob(canvas, 'image/webp', 0.85);
    // 非対応のブラウザは指定を無視して PNG を返すので、type で判定する
    if (webp && webp.type === 'image/webp') return { blob: webp, ...size, type: 'image/webp' };
    const jpeg = await toBlob(canvas, 'image/jpeg', 0.88);
    if (!jpeg) throw new Error('画像を書き出せませんでした');
    return { blob: jpeg, ...size, type: 'image/jpeg' };
  } finally {
    decoded.close();
  }
}
