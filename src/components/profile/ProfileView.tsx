import { Award, Bookmark, Camera, ChevronRight, Heart, ImageOff, Settings, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAsync } from '../../hooks/useAsync';
import { api } from '../../lib/api';
import type { Profile } from '../../lib/api';
import { formatDate } from '../../lib/format';
import page from '../../pages/Page.module.css';
import { PhotoFeed } from '../photo/PhotoFeed';
import { Avatar } from '../ui/Avatar';
import { LinkButton } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { BadgeList } from './BadgeList';
import styles from './ProfileView.module.css';

type Tab = 'posts' | 'likes' | 'favorites' | 'contests';

/** マイページと他ユーザーのプロフィールで共通の表示 */
export function ProfileView({ profile, isMe }: { profile: Profile; isMe: boolean }) {
  const [tab, setTab] = useState<Tab>('posts');
  const postCount = useAsync(() => api.countPostsByUser(profile.id), [profile.id]);
  const badges = useAsync(async () => {
    const [all, mine] = await Promise.all([api.listBadges(), api.listUserBadges(profile.id)]);
    return { all, mine };
  }, [profile.id]);
  const joined = useAsync(() => (isMe ? api.listJoinedContests(profile.id) : Promise.resolve([])), [profile.id, isMe]);

  // いいね・お気に入り・参加した企画は本人だけが見られる
  const tabs: { id: Tab; label: string; icon: typeof Camera }[] = isMe
    ? [
        { id: 'posts', label: '投稿', icon: Camera },
        { id: 'likes', label: 'いいね', icon: Heart },
        { id: 'favorites', label: 'お気に入り', icon: Bookmark },
        { id: 'contests', label: '参加した企画', icon: Trophy },
      ]
    : [{ id: 'posts', label: '投稿', icon: Camera }];

  let content: ReactNode;
  if (tab === 'posts') {
    content = (
      <PhotoFeed
        key="posts"
        userId={profile.id}
        empty={
          isMe ? (
            <EmptyState compact icon={Camera} title="まだ投稿がありません" action={<LinkButton to="/post">写真を投稿</LinkButton>} />
          ) : (
            <EmptyState compact icon={ImageOff} title="まだ投稿がありません" />
          )
        }
      />
    );
  } else if (tab === 'likes') {
    content = (
      <PhotoFeed
        key="likes"
        likedBy={profile.id}
        empty={<EmptyState compact icon={Heart} title="いいねした写真はまだありません" description="気に入った写真のハートを押すと、ここに並びます。" />}
      />
    );
  } else if (tab === 'favorites') {
    content = (
      <PhotoFeed
        key="favorites"
        favoritedBy={profile.id}
        empty={
          <EmptyState
            compact
            icon={Bookmark}
            title="お気に入りはまだありません"
            description="写真の「お気に入り」を押すと、自分だけのコレクションとして保存できます。"
          />
        }
      />
    );
  } else {
    content =
      joined.data && joined.data.length > 0 ? (
        <ul className={styles.contestList}>
          {joined.data.map((c) => (
            <li key={c.id}>{c.title}</li>
          ))}
        </ul>
      ) : (
        <EmptyState compact icon={Trophy} title="参加した企画はまだありません" description="フォトコンテストは Phase 3 で公開予定です。" />
      );
  }

  return (
    <div className={page.page}>
      <header className={styles.header}>
        <Avatar username={profile.username} url={profile.avatarUrl} size={88} />
        <div className={styles.main}>
          <div className={styles.nameRow}>
            <h1 className={styles.name}>{profile.username}</h1>
            {isMe && (
              <LinkButton to="/me/edit" variant="secondary" size="sm" icon={<Settings size={15} />}>
                プロフィール編集
              </LinkButton>
            )}
          </div>
          <dl className={styles.stats}>
            <div className={styles.stat}>
              <dt>投稿</dt>
              <dd>{postCount.data ?? '–'}</dd>
            </div>
            <div className={styles.stat}>
              <dt>称号</dt>
              <dd>{badges.data?.mine.length ?? '–'}</dd>
            </div>
            <div className={styles.stat}>
              <dt>はじめた日</dt>
              <dd className={styles.small}>{formatDate(profile.createdAt)}</dd>
            </div>
          </dl>
          {profile.bio ? <p className={styles.bio}>{profile.bio}</p> : isMe && <p className={styles.noBio}>自己紹介はまだありません。</p>}
        </div>
      </header>

      {isMe ? (
        // 自分のバッジは下のタブの「バッジ」画面で一覧できるので、ここは入口だけ
        <Link to="/badges" className={styles.badgeLink}>
          <Award size={18} aria-hidden />
          <span>
            獲得したバッジ <strong>{badges.data?.mine.length ?? '–'}</strong> 個
          </span>
          <ChevronRight size={18} className={styles.badgeChevron} aria-hidden />
        </Link>
      ) : (
        <section className={styles.badges} aria-label="獲得した称号">
          <h2 className={styles.subTitle}>獲得した称号</h2>
          {badges.data && <BadgeList all={badges.data.all} acquired={badges.data.mine} showLocked={false} />}
        </section>
      )}

      {tabs.length > 1 && (
        <div className={styles.tabs} role="tablist" aria-label="表示する内容">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={styles.tab} onClick={() => setTab(id)}>
              <Icon size={15} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      )}
      {tabs.length === 1 && <h2 className={styles.subTitle}>投稿</h2>}

      <div className={styles.content}>{content}</div>
    </div>
  );
}
