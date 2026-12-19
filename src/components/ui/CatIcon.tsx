import album from '../../assets/icons/album.svg';
import cameraEars from '../../assets/icons/camera-ears.svg';
import cameraPlus from '../../assets/icons/camera-plus.svg';
import chatEars from '../../assets/icons/chat-ears.svg';
import pawLike from '../../assets/icons/paw-like.svg';
import rosette from '../../assets/icons/rosette.svg';
import suzu from '../../assets/icons/suzu.svg';
import zukan from '../../assets/icons/zukan.svg';
import styles from './CatIcon.module.css';

/** 芝猫あつめ専用のアイコン（Figma「改善版 v2」の素材をそのまま使う） */
const ICONS = { album, cameraEars, cameraPlus, chatEars, pawLike, rosette, suzu, zukan };
export type CatIconName = keyof typeof ICONS;

/** 素材の形で切り抜いて文字の色で塗るので、選択中などの色は CSS の color で変えられる */
export function CatIcon({ name, size = 24 }: { name: CatIconName; size?: number }) {
  const mask = `url("${ICONS[name]}")`;
  return <span className={styles.icon} style={{ width: size, height: size, maskImage: mask, WebkitMaskImage: mask }} aria-hidden />;
}
