import { RefreshCw, UserRoundX } from 'lucide-react';
import { Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ProfileView } from '../components/profile/ProfileView';
import { Button, LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import page from './Page.module.css';

export function UserProfilePage() {
  const { username = '' } = useParams();
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.getProfileByUsername(username), [username]);

  if (user && user.username === username) return <Navigate to="/me" replace />;

  if (loading) {
    return (
      <div className={page.center}>
        <Spinner label="読み込み中…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className={page.page}>
        <EmptyState icon={RefreshCw} tone="error" title="読み込めませんでした" description={error} action={<Button variant="secondary" onClick={reload}>もう一度読み込む</Button>} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className={page.page}>
        <EmptyState icon={UserRoundX} title="ユーザーが見つかりません" action={<LinkButton to="/">HOMEへ</LinkButton>} />
      </div>
    );
  }
  return <ProfileView profile={data} isMe={false} />;
}
