import { MapPinOff, Trophy } from 'lucide-react';
import { LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/layout/PageHeader';
import page from './Page.module.css';

/** フォトコンテスト（Phase 3 で実装） */
export function ContestsPage() {
  return (
    <div className={page.page}>
      <PageHeader title="フォトコンテスト" />
      <EmptyState
        icon={Trophy}
        title="フォトコンテストは準備中です"
        description="テーマに合わせて写真を出し、みんなで投票できる企画を準備しています。"
        action={<LinkButton to="/album">アルバムを見る</LinkButton>}
      />
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className={page.page}>
      <EmptyState icon={MapPinOff} title="ページが見つかりません" description="URLが間違っているか、ページが移動した可能性があります。" action={<LinkButton to="/">HOMEへ戻る</LinkButton>} />
    </div>
  );
}
