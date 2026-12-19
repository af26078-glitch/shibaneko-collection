import { Bookmark, Camera, Heart, ImageOff } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAsync } from '../../hooks/useAsync';
import { api } from '../../lib/api';
import type { Profile } from '../../lib/api';
import { formatCount } from '../../lib/format';
import page from '../../pages/Page.module.css';
import { PageHeader } from '../layout/PageHeader';
import { PhotoFeed } from '../photo/PhotoFeed';
import { Avatar } from '../ui/Avatar';
import { LinkButton } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { BadgeList } from './BadgeList';
import styles from './ProfileView.module.css';

type Tab = 'posts' | 'likes' | 'favorites' | 'contests';

/** マイページと他ユーザーのプロフィールで共通の表示 */
export function ProfileView({ profile, isMe, headerAction }: { profile: Profile; isMe: boolean; headerAction?: ReactNode }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('posts');
  const postCount = useAsync(() => api.countPostsByUser(profile.id), [profile.id]);
  const likeCount = useAsync(() => api.countLikesReceived(profile.id), [profile.id]);
  const badges = useAsync(async () => {
    const [all, mine] = await Promise.all([api.listBadges(), api.listUserBadges(profile.id)]);
    return { all, mine };
  }, [profile.id]);
  const joined = useAsync(() => (isMe ? api.listJoinedContests(profile.id) : Promise.resolve([])), [profile.id, isMe]);

  // いいね・お気に入り・参加した企画は本人だけが見られる
  const tabs: { id: Tab; label: string }[] = isMe
    ? [
        { id: 'posts', label: '投稿' },
        { id: 'likes', label: 'いいね' },
        { id: 'favorites', label: 'お気に入り' },
        // 参加した企画があるときだけ出す
        ...(joined.data?.length ? [{ id: 'contests' as const, label: '企画' }] : []),
      ]
    : [];

  let content: ReactNode;
  if (tab === 'posts') {
    content = (
      <PhotoFeed
        key="posts"
        layout="tiles"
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
        layout="tiles"
        likedBy={profile.id}
        empty={<EmptyState compact icon={Heart} title="いいねした写真はまだありません" description="気に入った写真の足あとマークを押すと、ここに並びます。" />}
      />
    );
  } else if (tab === 'favorites') {
    content = (
      <PhotoFeed
        key="favorites"
        layout="tiles"
        favoritedBy={profile.id}
        empty={
          <EmptyState
            compact
            icon={Bookmark}
            title="お気に入りはまだありません"
            description="写真のしおりマークを押すと、自分だけが見られる一覧に保存できます。"
          />
        }
      />
    );
  } else {
    content = (
      <ul className={styles.contestList}>
        {joined.data?.map((c) => (
          <li key={c.id}>{c.title}</li>
        ))}
      </ul>
    );
  }

  return (
    <div className={`${page.page} ${page.narrow}`}>
      <PageHeader title="プロフィール" back={isMe ? undefined : { label: '戻る', onClick: () => navigate(-1) }}>
        {headerAction}
      </PageHeader>

      <div className={styles.basic}>
        <Avatar username={profile.username} url={profile.avatarUrl} size={80} />
        <dl className={styles.stats}>
          <div className={styles.stat}>
            <dt>投稿</dt>
            <dd>{postCount.data ?? '–'}</dd>
          </div>
          <div className={styles.stat}>
            <dt>いいね</dt>
            <dd>{likeCount.data === undefined || likeCount.data === null ? '–' : formatCount(likeCount.data)}</dd>
          </div>
          <div className={styles.stat}>
            <dt>バッジ</dt>
            <dd>{isMe ? <Link to="/badges">{badges.data?.mine.length ?? '–'}</Link> : (badges.data?.mine.length ?? '–')}</dd>
          </div>
        </dl>
      </div>

      <div className={styles.about}>
        <h2 className={styles.name}>{profile.username}</h2>
        {profile.bio ? <p className={styles.bio}>{profile.bio}</p> : isMe && <p className={styles.bio}>自己紹介はまだありません。</p>}
      </div>

      {isMe ? (
        <LinkButton to="/me/edit" variant="secondary" block>
          編集する
        </LinkButton>
      ) : (
        <section className={styles.badges} aria-label="もらったバッジ">
          <h2 className={styles.subTitle}>もらったバッジ</h2>
          {badges.data && <BadgeList all={badges.data.all} acquired={badges.data.mine} showLocked={false} />}
        </section>
      )}

      {tabs.length > 0 ? (
        <div className={styles.tabs} role="tablist" aria-label="表示する内容">
          {tabs.map(({ id, label }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={styles.tab} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      ) : (
        <h2 className={styles.subTitle}>投稿</h2>
      )}

      <div className={styles.content}>{content}</div>
    </div>
  );
}
