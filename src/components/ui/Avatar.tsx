import styles from './Avatar.module.css';

const TONES = ['#4d4d4d', '#666666', '#808080', '#5c6660', '#737373'];

function tone(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

export function Avatar({ username, url, size = 36 }: { username: string; url?: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (url) return <img className={styles.avatar} src={url} alt="" width={size} height={size} style={style} />;
  return (
    <span className={styles.avatar} style={{ ...style, background: tone(username) }} aria-hidden>
      {username.slice(0, 1).toUpperCase()}
    </span>
  );
}
