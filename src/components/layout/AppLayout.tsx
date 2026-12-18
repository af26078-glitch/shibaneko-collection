import {
  Award,
  Bell,
  BookOpen,
  Images,
  Map as MapIcon,
  Plus,
  Sparkles,
  Trophy,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { useUnreadCount } from "../../hooks/useUnreadCount";
import { usingSupabase } from "../../lib/api";
import { pushStatus } from "../../lib/push";
import { enablePush } from "../../lib/pushSubscription";
import { useEffect } from "react";
import { PushBanner } from "../push/PushBanner";
import { Avatar } from "../ui/Avatar";
import { Logo } from "./Logo";
import styles from "./AppLayout.module.css";

/**
 * 下のタブは Figma のデザイン案と同じ「通知・バッジ・マップ・投稿・プロフィール」。
 * マップが最初の画面（/）。図鑑・アルバム・おすすめは上部ヘッダー（PC はサイドバー）から開く。
 */
const TABS: {
  to: string;
  label: string;
  icon: LucideIcon | null;
  end?: boolean;
}[] = [
  { to: "/notifications", label: "通知", icon: Bell },
  { to: "/badges", label: "バッジ", icon: Award },
  { to: "/", label: "マップ", icon: MapIcon, end: true },
  { to: "/post", label: "投稿", icon: Plus },
  { to: "/me", label: "プロフィール", icon: null },
];

const MORE: { to: string; label: string; ja: string; icon: LucideIcon }[] = [
  { to: "/home", label: "PICKUP", ja: "今日の芝猫・新着", icon: Sparkles },
  { to: "/cats", label: "CAT BOOK", ja: "芝猫図鑑", icon: BookOpen },
  { to: "/album", label: "ALBUM", ja: "アルバム", icon: Images },
  {
    to: "/contests",
    label: "CONTEST",
    ja: "フォトコンテスト（準備中）",
    icon: Trophy,
  },
];

function navClass({ isActive }: { isActive: boolean }) {
  return [styles.navItem, isActive && styles.active].filter(Boolean).join(" ");
}

export function AppLayout() {
  const { user } = useAuth();
  const unread = useUnreadCount(!!user);

  // 通知を許可済みの端末は、ログインしたらこのアカウントの送り先として登録し直す
  useEffect(() => {
    if (usingSupabase && user && pushStatus() === "granted")
      void enablePush().catch(() => {});
  }, [user?.id]);

  return (
    <div className={styles.shell}>
      <PushBanner />
      {!usingSupabase && (
        <div className={styles.sampleBanner} role="note">
          プロトタイプ：最初に並んでいる写真・ユーザーはサンプルです。投稿や操作はこの端末の中だけに保存されます。
        </div>
      )}

      {/* スマホ・タブレット：上部ヘッダー（図鑑・アルバム・おすすめへの入口） */}
      <header className={styles.header}>
        <Logo showEnglish={false} />
        <nav className={styles.headerActions} aria-label="ほかの画面">
          <NavLink
            to="/home"
            aria-label="今日の芝猫・新着"
            className={styles.headerIcon}
          >
            <Sparkles size={21} />
          </NavLink>
          <NavLink
            to="/cats"
            aria-label="芝猫図鑑"
            className={styles.headerIcon}
          >
            <BookOpen size={21} />
          </NavLink>
          <NavLink
            to="/album"
            aria-label="アルバム"
            className={styles.headerIcon}
          >
            <Images size={21} />
          </NavLink>
        </nav>
      </header>

      {/* PC：左サイドバー */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarLogo}>
          <Logo />
        </div>
        <nav className={styles.sideNav} aria-label="メインメニュー">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={navClass}>
              <span
                className={to === "/post" ? styles.postIcon : styles.navIcon}
              >
                {Icon ? (
                  <Icon size={19} />
                ) : (
                  user && (
                    <Avatar
                      username={user.username}
                      url={user.avatarUrl}
                      size={24}
                    />
                  )
                )}
              </span>
              <span className={styles.navTextJa}>{label}</span>
              {to === "/notifications" && unread > 0 && (
                <span className={styles.count} aria-label={`未読${unread}件`}>
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </NavLink>
          ))}
          <p className={styles.sideHeading}>もっと見る</p>
          {MORE.map(({ to, label, ja, icon: Icon }) => (
            <NavLink key={to} to={to} className={navClass}>
              <span className={styles.navIcon}>
                <Icon size={19} />
              </span>
              <span className={styles.navText}>
                <span className={styles.navLabel}>{label}</span>
                <span className={styles.navJa}>{ja}</span>
              </span>
            </NavLink>
          ))}
        </nav>
        <div className={styles.sidebarFoot}>
          <p className={styles.campus}>芝浦工業大学 大宮キャンパス</p>
        </div>
      </aside>

      <main className={styles.main}>
        <Outlet />
      </main>

      {/* スマホ・タブレット：下のタブ（Figma と同じ並び） */}
      <nav className={styles.bottomNav} aria-label="メインメニュー">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [
                styles.bottomItem,
                to === "/post" && styles.bottomPost,
                isActive && styles.bottomActive,
              ]
                .filter(Boolean)
                .join(" ")
            }
            aria-label={
              to === "/notifications" && unread > 0
                ? `通知（未読${unread}件）`
                : undefined
            }
          >
            <span className={styles.bottomIcon}>
              {Icon ? (
                <Icon size={22} strokeWidth={to === "/post" ? 2.4 : 2} />
              ) : (
                user && (
                  <Avatar
                    username={user.username}
                    url={user.avatarUrl}
                    size={26}
                  />
                )
              )}
              {to === "/notifications" && unread > 0 && (
                <span className={styles.dot} aria-hidden />
              )}
            </span>
            <span className={styles.bottomLabel}>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
