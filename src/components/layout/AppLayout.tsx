import { Sparkles, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useUnreadCount } from '../../hooks/useUnreadCount';
import { usingSupabase } from '../../lib/api';
import { pushStatus } from '../../lib/push';
import { enablePush } from '../../lib/pushSubscription';
import { useEffect } from 'react';
import { SetupGuide } from '../onboarding/SetupGuide';
import { PushBanner } from '../push/PushBanner';
import tabMapActive from '../../assets/icons/tab-map-active.svg';
import tabMap from '../../assets/icons/tab-map.svg';
import { Avatar } from '../ui/Avatar';
import { NearbyProvider } from '../../nearby/NearbyContext';
import { CatIcon } from '../ui/CatIcon';
import type { CatIconName } from '../ui/CatIcon';
import { Logo } from './Logo';
import styles from './AppLayout.module.css';

/**
 * 下のタブは Figma のデザイン案と同じ「通知・バッジ・マップ・投稿・プロフィール」。
 * マップが最初の画面（/）。図鑑・アルバムはマップ画面の右上のアイコン（PC はサイドバー）から開く。
 */
const TABS: { to: string; label: string; icon: CatIconName | 'map' | 'avatar'; end?: boolean }[] = [
  { to: '/notifications', label: '通知', icon: 'suzu' },
  { to: '/badges', label: 'バッジ', icon: 'rosette' },
  { to: '/', label: 'マップ', icon: 'map', end: true },
  { to: '/post', label: '投稿', icon: 'cameraPlus' },
  { to: '/me', label: 'プロフィール', icon: 'avatar' },
];

const MORE: { to: string; label: string; icon: ReactNode }[] = [
  { to: '/home', label: '今日の芝猫・新着', icon: <Sparkles size={22} aria-hidden /> },
  { to: '/cats', label: '芝猫図鑑', icon: <CatIcon name="zukan" /> },
  { to: '/album', label: 'アルバム', icon: <CatIcon name="album" /> },
  { to: '/contests', label: 'フォトコンテスト（準備中）', icon: <Trophy size={22} aria-hidden /> },
];

function navClass({ isActive }: { isActive: boolean }) {
  return [styles.navItem, isActive && styles.active].filter(Boolean).join(' ');
}

export function AppLayout() {
  const { user } = useAuth();
  const unread = useUnreadCount(!!user);

  // 通知を許可済みの端末は、ログインしたらこのアカウントの送り先として登録し直す
  useEffect(() => {
    if (usingSupabase && user && pushStatus() === 'granted') void enablePush().catch(() => {});
  }, [user?.id]);

  const tabIcon = (icon: (typeof TABS)[number]['icon'], active: boolean) => {
    if (icon === 'avatar') return user && <Avatar username={user.username} url={user.avatarUrl} size={26} />;
    // マップの足あとは2色なので、選択中とそれ以外で素材を分けている
    if (icon === 'map') return <img src={active ? tabMapActive : tabMap} alt="" />;
    return <CatIcon name={icon} />;
  };

  return (
    <div className={styles.shell}>
      <PushBanner />
      {user && <SetupGuide userId={user.id} />}
      {!usingSupabase && (
        <div className={styles.sampleBanner} role="note">
          プロトタイプ：最初に並んでいる写真・ユーザーはサンプルです。投稿や操作はこの端末の中だけに保存されます。
        </div>
      )}

      {/* PC：左サイドバー */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarLogo}>
          <Logo />
        </div>
        <nav className={styles.sideNav} aria-label="メインメニュー">
          {TABS.map(({ to, label, icon, end }) => (
            <NavLink key={to} to={to} end={end} className={navClass}>
              {({ isActive }) => (
                <>
                  <span className={styles.navIcon}>{tabIcon(icon, isActive)}</span>
                  {label}
                  {to === '/notifications' && unread > 0 && (
                    <span className={styles.count} aria-label={`未読${unread}件`}>
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
          <p className={styles.sideHeading}>もっと見る</p>
          {MORE.map(({ to, label, icon }) => (
            <NavLink key={to} to={to} className={navClass}>
              <span className={styles.navIcon}>{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>
        <p className={styles.campus}>芝浦工業大学 大宮キャンパス</p>
      </aside>

      <main className={styles.main}>
        {user && (
          <NearbyProvider key={user.id} userId={user.id}>
            <Outlet />
          </NearbyProvider>
        )}
      </main>

      {/* スマホ・タブレット：下のタブ（Figma と同じ並び） */}
      <nav className={styles.bottomNav} aria-label="メインメニュー">
        {TABS.map(({ to, label, icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => [styles.bottomItem, isActive && styles.bottomActive].filter(Boolean).join(' ')}
            aria-label={to === '/notifications' && unread > 0 ? `通知（未読${unread}件）` : undefined}
          >
            {({ isActive }) => (
              <>
                <span className={styles.bottomIcon}>
                  {tabIcon(icon, isActive)}
                  {to === '/notifications' && unread > 0 && <span className={styles.dot} aria-hidden />}
                </span>
                <span className={styles.bottomLabel}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
