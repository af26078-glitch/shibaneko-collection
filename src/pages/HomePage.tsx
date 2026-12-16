import { ArrowRight, BookOpen, Camera, ChevronRight, History, Map as MapIcon, Plus, Trophy } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CatInfoList } from '../components/cat/CatInfoList';
import { HeroIllustration } from '../components/HeroIllustration';
import { MasonryGrid, MasonrySkeleton } from '../components/photo/MasonryGrid';
import { PhotoDates } from '../components/photo/PhotoDates';
import { PhotoImage } from '../components/photo/PhotoImage';
import { LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import type { Cat, ContestSummary, Post } from '../lib/api';
import { pickForDate } from '../lib/daily';
import { formatDate } from '../lib/format';
import page from './Page.module.css';
import styles from './HomePage.module.css';

/** これより前の投稿を「思い出の一枚」の候補にする */
const MEMORY_DAYS = 30;

function SectionHead({ en, ja, note, more }: { en: string; ja: string; note?: string; more?: { to: string; label: string } }) {
  return (
    <div className={page.sectionHead}>
      <div className={page.sectionTitle}>
        <span className={page.sectionEn}>{en}</span>
        <h2 className={page.sectionJa}>{ja}</h2>
        {note && <p className={page.sectionNote}>{note}</p>}
      </div>
      {more && (
        <Link to={more.to} className={page.more}>
          {more.label}
          <ChevronRight size={16} aria-hidden />
        </Link>
      )}
    </div>
  );
}

export function HomePage() {
  const memoryBefore = useMemo(() => new Date(Date.now() - MEMORY_DAYS * 24 * 60 * 60 * 1000).toISOString(), []);

  const cats = useAsync(() => api.listCats(), []);
  const recent = useAsync(() => api.listPosts({ sort: 'new', limit: 8 }), []);
  const popular = useAsync(() => api.listPosts({ sort: 'popular', limit: 4 }), []);
  const memories = useAsync(() => api.listPosts({ createdBefore: memoryBefore, limit: 60 }), [memoryBefore]);
  const contests = useAsync(() => api.listContests(), []);

  const todayCat = cats.data ? pickForDate(cats.data) : null;
  const memory = memories.data ? pickForDate(memories.data.items) : null;
  const openContest = contests.data?.find((c) => c.status === 'open') ?? null;

  return (
    <div className={page.page}>
      {/* ロゴ・キャッチコピー */}
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <p className={page.eyebrow}>SHIBANEKO COLLECTION</p>
          <h1 className={styles.heroTitle}>芝猫あつめ</h1>
          <p className={styles.copy}>
            見つける、残す、
            <wbr />
            みんなで楽しむ。
          </p>
        </div>
        <div className={styles.heroArt}>
          <HeroIllustration />
        </div>
        <p className={styles.heroLead}>大宮キャンパスの猫たちの写真と記録を、みんなで少しずつ集めていくアルバムです。</p>
        <div className={styles.heroActions}>
          <LinkButton to="/post" icon={<Plus size={18} />}>
            写真を投稿
          </LinkButton>
          <LinkButton to="/cats" variant="secondary" icon={<BookOpen size={17} />}>
            芝猫図鑑を見る
          </LinkButton>
        </div>
      </section>

      <div className={styles.topGrid}>
        {/* 今日の芝猫 */}
        <section aria-labelledby="today-cat">
          <div className={page.sectionHead}>
            <div className={page.sectionTitle}>
              <span className={page.sectionEn}>TODAY&apos;S SHIBANEKO</span>
              <h2 id="today-cat" className={page.sectionJa}>
                今日の芝猫
              </h2>
            </div>
          </div>
          {cats.loading ? (
            <div className={styles.todaySkeleton} />
          ) : todayCat ? (
            <TodayCat cat={todayCat} />
          ) : (
            <EmptyState compact icon={BookOpen} title="図鑑に猫がまだ登録されていません" />
          )}
        </section>

        {/* 今週の企画 */}
        <section aria-labelledby="this-week">
          <div className={page.sectionHead}>
            <div className={page.sectionTitle}>
              <span className={page.sectionEn}>THIS WEEK</span>
              <h2 id="this-week" className={page.sectionJa}>
                今週の企画
              </h2>
            </div>
          </div>
          {contests.loading ? (
            <div className={styles.contestSkeleton} />
          ) : openContest ? (
            <ContestCard contest={openContest} />
          ) : (
            <EmptyState compact icon={Trophy} title="開催中の企画はありません" description="次の企画をお楽しみに。" />
          )}
        </section>
      </div>

      {/* 最近の投稿 */}
      <section className={page.section} aria-label="最近の投稿">
        <SectionHead en="RECENT" ja="最近の投稿" note="投稿された順に並んでいます" more={{ to: '/album', label: 'アルバム' }} />
        {recent.loading ? (
          <MasonrySkeleton count={4} />
        ) : recent.data && recent.data.items.length > 0 ? (
          <MasonryGrid posts={recent.data.items} />
        ) : (
          <EmptyState
            compact
            icon={Camera}
            title="まだ投稿がありません"
            description="最初の1枚を投稿してみませんか。"
            action={<LinkButton to="/post">写真を投稿</LinkButton>}
          />
        )}
      </section>

      {/* 思い出の一枚（過去の写真。新着とは分けて、撮影日・投稿日を必ず出す） */}
      {memory && (
        <section className={page.section} aria-label="思い出の一枚">
          <SectionHead en="FROM THE ARCHIVE" ja="思い出の一枚" note={`${MEMORY_DAYS}日以上前に投稿された写真から、日替わりで紹介しています`} />
          <MemoryCard post={memory} />
        </section>
      )}

      {/* 人気の写真 */}
      <section className={page.section} aria-label="人気の写真">
        <SectionHead en="POPULAR" ja="人気の写真" note="いいねが多い写真（投稿日はそれぞれ異なります）" more={{ to: '/album?sort=popular', label: 'もっと見る' }} />
        {popular.loading ? (
          <MasonrySkeleton count={4} />
        ) : popular.data && popular.data.items.length > 0 ? (
          <MasonryGrid posts={popular.data.items} showDates />
        ) : (
          <EmptyState compact icon={Camera} title="まだ写真がありません" />
        )}
      </section>

      {/* 猫図鑑・マップへの導線 */}
      <div className={styles.bannerRow}>
      <Link to="/cats" className={styles.bookBanner}>
        <span className={styles.bookIcon}>
          <BookOpen size={26} strokeWidth={1.7} />
        </span>
        <span className={styles.bookText}>
          <span className={styles.bookTitle}>芝猫図鑑</span>
          <span className={styles.bookLead}>キャンパスの猫たちのプロフィールと写真をまとめています。</span>
        </span>
        <ArrowRight size={20} className={styles.bookArrow} aria-hidden />
      </Link>
      <Link to="/" className={styles.bookBanner}>
        <span className={styles.bookIcon}>
          <MapIcon size={26} strokeWidth={1.7} />
        </span>
        <span className={styles.bookText}>
          <span className={styles.bookTitle}>芝猫マップ</span>
          <span className={styles.bookLead}>キャンパスのどのあたりで撮られた写真かを、エリアごとに見られます。</span>
        </span>
        <ArrowRight size={20} className={styles.bookArrow} aria-hidden />
      </Link>
      </div>
    </div>
  );
}

function TodayCat({ cat }: { cat: Cat }) {
  const photos = useAsync(() => api.listPosts({ cat: cat.id, sort: 'popular', limit: 1 }), [cat.id]);
  const top: Post | undefined = photos.data?.items[0];
  const imageSrc = cat.mainImageUrl ?? top?.imageUrl ?? null;

  return (
    <Link to={`/cats/${cat.id}`} className={styles.today}>
      <div className={styles.todayMedia}>
        {photos.loading && !cat.mainImageUrl ? (
          <div className={styles.todayLoading}>
            <Spinner />
          </div>
        ) : (
          <PhotoImage
            src={imageSrc}
            width={4}
            height={3}
            alt={`${cat.name}の写真`}
            sampleLabel={!cat.mainImageUrl && !!top?.isSample}
            rounded={false}
          />
        )}
      </div>
      <div className={styles.todayBody}>
        <div className={styles.todayHead}>
          <p className={styles.todayName}>{cat.name}</p>
          <span className={page.more}>
            プロフィール
            <ChevronRight size={16} aria-hidden />
          </span>
        </div>
        <CatInfoList cat={cat} compact />
      </div>
    </Link>
  );
}

function ContestCard({ contest }: { contest: ContestSummary }) {
  return (
    <Link to="/contests" className={styles.contest}>
      <div className={styles.contestTop}>
        <span className={styles.contestBadge}>
          <Trophy size={14} aria-hidden /> 開催中
        </span>
        {contest.isSample && <span className={styles.sampleTag}>サンプル</span>}
      </div>
      <p className={styles.contestTitle}>{contest.title}</p>
      <p className={styles.contestDesc}>{contest.description}</p>
      <p className={styles.contestDates}>
        {formatDate(contest.startsAt, { withYear: false })} 〜 {formatDate(contest.endsAt, { withYear: false })}
      </p>
    </Link>
  );
}

function MemoryCard({ post }: { post: Post }) {
  return (
    <Link to={`/posts/${post.id}`} className={styles.memory}>
      <div className={styles.memoryMedia}>
        <PhotoImage
          src={post.imageUrl}
          width={post.imageWidth}
          height={post.imageHeight}
          alt={post.caption || '過去の写真'}
          sampleLabel={post.isSample}
        />
      </div>
      <div className={styles.memoryBody}>
        <span className={styles.memoryLabel}>
          <History size={14} aria-hidden /> 過去の写真
        </span>
        <p className={styles.memoryCat}>{post.cat ? post.cat.name : '未分類の写真'}</p>
        {post.caption && <p className={styles.memoryCaption}>{post.caption}</p>}
        <PhotoDates takenOn={post.takenOn} createdAt={post.createdAt} layout="stack" />
        <p className={styles.memoryAuthor}>
          投稿：@{post.author.username}
          {post.isSample && '（サンプル）'}
        </p>
      </div>
    </Link>
  );
}
