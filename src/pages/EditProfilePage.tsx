import { ArrowLeft, Camera } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/ui/Alert';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { useToast } from '../components/ui/Toast';
import { api } from '../lib/api';
import type { Profile } from '../lib/api';
import { toMessage } from '../lib/errors';
import { processImage } from '../lib/image';
import { ACCEPTED_IMAGE_TYPES, LIMITS, validateBio, validateImageFile, validateUsername } from '../lib/validation';
import { MyPage } from './MyPage';
import page from './Page.module.css';
import styles from './EditProfilePage.module.css';

export function EditProfilePage() {
  const { user } = useAuth();
  return user ? <EditProfileForm user={user} /> : <MyPage />;
}

function EditProfileForm({ user }: { user: Profile }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUser } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio);
  const [avatar, setAvatar] = useState<{ blob: Blob; url: string } | null>(null);
  const [errors, setErrors] = useState<{ username?: string | null; bio?: string | null; avatar?: string | null }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(
    () => () => {
      if (avatar) URL.revokeObjectURL(avatar.url);
    },
    [avatar],
  );

  const pickAvatar = async (f: File | undefined) => {
    if (!f) return;
    const err = validateImageFile(f);
    setErrors((x) => ({ ...x, avatar: err }));
    if (err) return;
    try {
      const p = await processImage(f);
      setAvatar({ blob: p.blob, url: URL.createObjectURL(p.blob) });
    } catch {
      setErrors((x) => ({ ...x, avatar: '画像を読み込めませんでした。' }));
    }
  };

  const save = async () => {
    const next = { username: validateUsername(username), bio: validateBio(bio) };
    setErrors(next);
    if (next.username || next.bio) return;
    setSaving(true);
    setSubmitError(null);
    try {
      await api.updateProfile({ username, bio, avatar: avatar?.blob ?? null });
      refreshUser();
      toast('プロフィールを更新しました');
      navigate('/me');
    } catch (e) {
      setSubmitError(toMessage(e, '保存できませんでした。'));
      setSaving(false);
    }
  };

  return (
    <div className={`${page.page} ${page.narrow}`}>
      <div className={page.backRow}>
        <button type="button" className={page.back} onClick={() => navigate('/me')}>
          <ArrowLeft size={16} /> マイページ
        </button>
      </div>
      <p className={page.eyebrow}>PROFILE</p>
      <h1 className={page.title}>プロフィール編集</h1>

      <form
        className={`${page.card} ${page.stack} ${styles.form}`}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className={styles.avatarRow}>
          <button type="button" className={styles.avatarButton} onClick={() => inputRef.current?.click()} aria-label="プロフィール画像を変更">
            <Avatar username={username || user.username} url={avatar?.url ?? user.avatarUrl} size={88} />
            <span className={styles.avatarBadge}>
              <Camera size={15} />
            </span>
          </button>
          <div>
            <p className={styles.avatarLabel}>プロフィール画像</p>
            <p className={styles.avatarHint}>JPEG・PNG・WebP／10MBまで。猫の写真や好きな画像でOKです。</p>
            {errors.avatar && (
              <p className={styles.error} role="alert">
                {errors.avatar}
              </p>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            className="visually-hidden"
            onChange={(e) => {
              void pickAvatar(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        <TextField
          label="ユーザー名"
          value={username}
          autoComplete="username"
          maxLength={LIMITS.usernameMax}
          onChange={(e) => setUsername(e.target.value)}
          error={errors.username}
          hint="3〜30文字。半角英数字と「_」「.」が使えます。"
        />
        <TextField
          multiline
          label="自己紹介"
          optional
          value={bio}
          maxCount={LIMITS.bioMax}
          onChange={(e) => setBio(e.target.value)}
          error={errors.bio}
          placeholder="学科や好きな芝猫の写真など"
          rows={3}
        />
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => navigate('/me')} disabled={saving}>
            キャンセル
          </Button>
          <Button type="submit" loading={saving}>
            保存する
          </Button>
        </div>
      </form>
    </div>
  );
}
