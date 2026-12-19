import { Cat, ImageOff } from 'lucide-react';
import { useState } from 'react';
import { aspectRatio } from '../../lib/masonry';
import styles from './PhotoImage.module.css';

interface Props {
  src: string | null;
  width: number;
  height: number;
  alt: string;
  /** 一覧では遅延読み込み */
  lazy?: boolean;
  /** 詳細画面などでは縦横比を制限しない */
  exactRatio?: boolean;
  /** 最大の高さ（CSSの式）。超える場合は幅を縮めて中央に置く */
  maxHeight?: string;
  /** プレースホルダーに「サンプル画像」と書くか */
  sampleLabel?: boolean;
  rounded?: boolean;
}

/**
 * 写真。幅・高さから先に領域を確保するので、読み込み中もレイアウトがずれない。
 * 画像が無い・読み込みに失敗したときはプレースホルダーを表示する。
 */
export function PhotoImage({ src, width, height, alt, lazy = true, exactRatio, maxHeight, sampleLabel, rounded = true }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const ratio = exactRatio && width > 0 && height > 0 ? height / width : aspectRatio(width, height);
  const show = src && !failed;

  const frame = (
    <div className={[styles.frame, rounded && styles.rounded].filter(Boolean).join(' ')} style={{ paddingTop: `${ratio * 100}%` }}>
      {show ? (
        <img
          className={[styles.img, loaded && styles.loaded].filter(Boolean).join(' ')}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={lazy ? 'lazy' : 'eager'}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className={styles.placeholder} role="img" aria-label={failed ? '画像を表示できませんでした' : alt}>
          {failed ? (
            <ImageOff size={30} strokeWidth={1.5} aria-hidden />
          ) : (
            <Cat size={36} strokeWidth={1.3} aria-hidden />
          )}
          {failed ? <span>画像を表示できません</span> : sampleLabel && <span>サンプル画像</span>}
        </div>
      )}
    </div>
  );

  if (!maxHeight) return frame;
  return <div style={{ width: '100%', maxWidth: `calc(${maxHeight} / ${ratio})`, margin: '0 auto' }}>{frame}</div>;
}
