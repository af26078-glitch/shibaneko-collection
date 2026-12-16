/**
 * Phase 1 の仮データ。DB には入れない。
 * - 猫は「トラ」の1匹。名前以外は空（架空の情報を作らない）
 * - 投稿・ユーザーはすべてサンプル。画像はプレースホルダー
 * - キャプションで猫の性格・行動・居場所を事実のように書かない
 */
import { CAMPUS_AREAS } from '../../areas';
import type { AppNotification, Badge, Cat, Comment, ContestSummary, Post, Profile } from '../types';

const DAY = 24 * 60 * 60 * 1000;
const iso = (t: number) => new Date(t).toISOString();

function isoDate(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function buildMockData(now = Date.now()) {
  const cats: Cat[] = [
    {
      id: 'cat-tora',
      name: 'トラ',
      description: null,
      features: null,
      personality: null,
      mainImageUrl: null,
      firstRecordedOn: null,
      isActive: true,
      createdAt: iso(now - 200 * DAY),
    },
  ];

  const me: Profile = {
    id: 'user-me',
    username: 'sample_me',
    avatarUrl: null,
    bio: 'Phase 1 の確認用サンプルアカウントです。',
    createdAt: iso(now - 160 * DAY),
  };

  const profiles: Profile[] = [
    me,
    { id: 'user-1', username: 'sample_lens', avatarUrl: null, bio: 'サンプルユーザーです。', createdAt: iso(now - 190 * DAY) },
    { id: 'user-2', username: 'sample_hiru', avatarUrl: null, bio: 'サンプルユーザーです。', createdAt: iso(now - 170 * DAY) },
    { id: 'user-3', username: 'sample_note', avatarUrl: null, bio: '', createdAt: iso(now - 120 * DAY) },
    { id: 'user-4', username: 'sample_walk', avatarUrl: null, bio: 'サンプルユーザーです。', createdAt: iso(now - 60 * DAY) },
  ];

  // 写真についての文だけにして、猫の性格や行動・場所には触れない
  const captions = [
    '授業の合間に撮った一枚。',
    '',
    'スマホで撮影。光がきれいだった。',
    '久しぶりに写真が撮れました。',
    '',
    '遠くからズームで撮影。',
    'お昼休みに撮りました。',
    '',
    '帰り道に撮った写真。',
    'ピントが合ってうれしい一枚。',
  ];
  const sizes: [number, number][] = [
    [1500, 2000],
    [2000, 1500],
    [1600, 1600],
    [1600, 2000],
    [2000, 1125],
    [1400, 2000],
  ];

  const authors = profiles.map((p) => ({ id: p.id, username: p.username, avatarUrl: p.avatarUrl }));
  const tora = { id: cats[0].id, name: cats[0].name };

  const areaIds = CAMPUS_AREAS.map((a) => a.id);
  const posts: Post[] = [];
  const total = 32;
  for (let i = 0; i < total; i++) {
    // 新しいものは間隔を短く、古いものは長く（直近は数時間〜数日、最古は約5か月前）
    const ageDays = i < 4 ? i * 0.4 + 0.1 : Math.pow(i - 2, 1.45) * 1.6;
    const created = now - ageDays * DAY - (i % 3) * 37 * 60 * 1000;
    const author = authors[(i * 3 + 1) % authors.length];
    const [w, h] = sizes[(i * 5 + 2) % sizes.length];
    const uncategorized = i % 5 === 2 || i % 7 === 4;
    const hasTakenOn = i % 3 !== 1;
    posts.push({
      id: `sample-${String(i + 1).padStart(3, '0')}`,
      userId: author.id,
      author,
      catId: uncategorized ? null : tora.id,
      cat: uncategorized ? null : tora,
      imageUrl: null,
      imageWidth: w,
      imageHeight: h,
      caption: captions[i % captions.length],
      takenOn: hasTakenOn ? isoDate(created - (i % 4) * 2 * DAY) : null,
      // エリアは任意。約3分の2の投稿にだけ付ける
      areaId: i % 3 === 2 ? null : areaIds[(i * 2 + 1) % areaIds.length],
      createdAt: iso(created),
      updatedAt: iso(created),
      likeCount: ((i * 29) % 41) + (i > 10 ? 6 : 0),
      commentCount: 0,
      likedByMe: i % 6 === 3,
      favoritedByMe: i % 8 === 5,
      isSample: true,
    });
  }

  const commentTexts = ['いい写真ですね。', 'ピントがばっちり。', '色がきれい！', '撮影おつかれさまです。'];
  const comments: Comment[] = [];
  posts.forEach((p, i) => {
    const n = i % 3; // 0件の投稿も残して「コメントなし」の表示を確認できるようにする
    for (let k = 0; k < n; k++) {
      const a = authors[(i + k + 2) % authors.length];
      if (a.id === p.userId) continue;
      comments.push({
        id: `sample-c-${i}-${k}`,
        postId: p.id,
        userId: a.id,
        author: a,
        content: commentTexts[(i + k) % commentTexts.length],
        createdAt: iso(Math.min(now, new Date(p.createdAt).getTime() + (k + 1) * 45 * 60 * 1000)),
      });
    }
  });
  for (const p of posts) p.commentCount = comments.filter((c) => c.postId === p.id).length;

  const badges: Badge[] = [
    { id: 'b-first-post', name: 'はじめての投稿', description: '初めて写真を投稿した', icon: 'camera', conditionType: 'first_post' },
    { id: 'b-fan', name: '芝猫ファン', description: '写真に10回いいねした', icon: 'heart', conditionType: 'likes_given' },
    { id: 'b-cheer', name: '芝猫応援団', description: 'フォトコンテストで投票した', icon: 'megaphone', conditionType: 'votes_cast' },
    { id: 'b-entry', name: 'コンテスト参加者', description: 'フォトコンテストに写真を出した', icon: 'flag', conditionType: 'contest_entry' },
    { id: 'b-best', name: 'ベストショット投稿者', description: 'フォトコンテストで最多票を集めた', icon: 'trophy', conditionType: 'contest_winner' },
  ];

  const firstMyPost = posts.filter((p) => p.userId === me.id).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))[0];
  const userBadges = firstMyPost ? [{ userId: me.id, badgeId: 'b-first-post', acquiredAt: firstMyPost.createdAt }] : [];

  const contests: ContestSummary[] = [
    {
      id: 'sample-contest-1',
      title: '今週の芝猫ベストショット',
      description: 'お気に入りの1枚を出して、みんなで投票しよう。（フォトコンテストは Phase 3 で公開予定のサンプルです）',
      startsAt: iso(now - 2 * DAY),
      endsAt: iso(now + 5 * DAY),
      status: 'open',
      isSample: true,
    },
  ];

  // 通知：自分の写真へのコメント（実際の仮データから作る）＋サンプルのいいね・称号・企画
  const thumb = (p: Post) => ({ id: p.id, imageUrl: p.imageUrl, imageWidth: p.imageWidth, imageHeight: p.imageHeight, isSample: p.isSample });
  const myPosts = posts.filter((p) => p.userId === me.id);
  const notifications: AppNotification[] = [];
  for (const c of comments) {
    const p = myPosts.find((x) => x.id === c.postId);
    if (p && c.userId !== me.id) {
      notifications.push({ id: `n-${c.id}`, type: 'comment', actor: c.author, post: thumb(p), text: c.content, createdAt: c.createdAt, read: false, isSample: true });
    }
  }
  myPosts.slice(0, 4).forEach((p, i) => {
    const actor = authors[(i % (authors.length - 1)) + 1];
    notifications.push({
      id: `n-like-${p.id}`,
      type: 'like',
      actor,
      post: thumb(p),
      text: '',
      createdAt: iso(Math.min(now, new Date(p.createdAt).getTime() + (i + 2) * 60 * 60 * 1000)),
      read: false,
      isSample: true,
    });
  });
  for (const ub of userBadges) {
    const b = badges.find((x) => x.id === ub.badgeId)!;
    notifications.push({ id: `n-badge-${b.id}`, type: 'badge', actor: null, post: null, text: b.name, createdAt: ub.acquiredAt, read: false, isSample: true });
  }
  for (const c of contests) {
    notifications.push({ id: `n-contest-${c.id}`, type: 'contest', actor: null, post: null, text: c.title, createdAt: c.startsAt, read: false, isSample: true });
  }
  notifications.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  // 2日より前のものは既読にしておく
  for (const n of notifications) if (now - new Date(n.createdAt).getTime() > 2 * DAY) n.read = true;

  return { cats, me, profiles, posts, comments, badges, userBadges, contests, notifications };
}
