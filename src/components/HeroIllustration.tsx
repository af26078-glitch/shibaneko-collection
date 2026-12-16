import styles from './HeroIllustration.module.css';

/**
 * HOME 上部のイラスト：集めた写真カードの横に、猫がちょこんと座っている。
 * 特定の猫（トラなど）の見た目を表すものではないので、模様は付けない。
 * 装飾なので読み上げ対象から外す。
 */
export function HeroIllustration() {
  return (
    <div className={styles.wrap}>
    <svg className={styles.art} viewBox="0 0 440 330" aria-hidden focusable="false">
      {/* 背景のやわらかい円 */}
      <circle className={styles.blob} cx="250" cy="175" r="140" />

      {/* 集めた写真カード */}
      <g className={styles.cards}>
        <g transform="rotate(-9 120 170)">
          <rect className={styles.card} x="52" y="80" width="140" height="170" rx="10" />
          <rect className={styles.photoA} x="64" y="92" width="116" height="120" rx="6" />
          <path className={styles.photoIcon} d="M104 168v-26l9 7h14l9-7v26a6 6 0 0 1-6 6h-20a6 6 0 0 1-6-6Z" />
        </g>
        <g transform="rotate(7 205 140)">
          <rect className={styles.card} x="138" y="48" width="140" height="170" rx="10" />
          <rect className={styles.photoB} x="150" y="60" width="116" height="120" rx="6" />
          <circle className={styles.sun} cx="236" cy="86" r="10" />
          <path className={styles.hill} d="M150 160c30-26 56-30 116-8v28H150Z" />
        </g>
      </g>

      {/* 足あと */}
      <g className={styles.paws}>
        <Paw x={40} y={300} r={-20} />
        <Paw x={78} y={286} r={-10} />
        <Paw x={118} y={300} r={-18} />
        <Paw x={158} y={288} r={-8} />
      </g>

      {/* 猫 */}
      <g className={styles.cat}>
        <path className={styles.tail} d="M352 292c34 2 46-26 30-46-8-10-20-8-22 2" />
        <path className={styles.body} d="M282 296c-12 0-18-6-18-18 0-44 8-78 46-82 38 4 46 38 46 82 0 12-6 18-18 18Z" />
        <path className={styles.line} d="M300 296v-22M322 296v-22" />
        <path className={styles.body} d="M276 152l4-38 24 24h14l24-24 4 38c0 26-18 42-35 42s-35-16-35-42Z" />
        <path className={styles.earInner} d="M284 132l2-12 10 10ZM338 132l-2-12-10 10Z" />
        <path className={styles.line} d="M292 156q5-5 10 0M318 156q5-5 10 0" />
        <path className={styles.nose} d="M307 165h6l-3 3.5Z" />
        <path className={styles.line} d="M310 168.5q-3 5-8 3M310 168.5q3 5 8 3" />
        <path className={styles.whisker} d="M272 160l-18-3M272 167l-17 3M348 160l18-3M348 167l17 3" />
        <circle className={styles.cheek} cx="288" cy="168" r="5" />
        <circle className={styles.cheek} cx="332" cy="168" r="5" />
      </g>

      {/* 小さなハート */}
      <path className={styles.heart} d="M380 110c-6-9-20-4-14 6l14 12 14-12c6-10-8-15-14-6Z" />
    </svg>
    </div>
  );
}

function Paw({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <ellipse cx="0" cy="4" rx="6" ry="5" />
      <circle cx="-7" cy="-4" r="2.6" />
      <circle cx="-2.5" cy="-8" r="2.6" />
      <circle cx="2.5" cy="-8" r="2.6" />
      <circle cx="7" cy="-4" r="2.6" />
    </g>
  );
}
