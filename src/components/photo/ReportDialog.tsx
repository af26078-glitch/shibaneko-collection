import { useState } from 'react';
import { api } from '../../lib/api';
import { toMessage } from '../../lib/errors';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/Toast';
import styles from './ReportDialog.module.css';

const REASONS = [
  '人の顔や個人情報が写っている',
  '猫の居場所がわかる内容がある',
  '猫に負担をかける撮影・行為に見える',
  '他人の写真の無断転載',
  '誹謗中傷・嫌がらせ',
  'その他、不適切な内容',
];

export function ReportDialog({
  open,
  onClose,
  targetType,
  targetId,
}: {
  open: boolean;
  onClose: () => void;
  targetType: 'post' | 'comment';
  targetId: string;
}) {
  const [reason, setReason] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const close = () => {
    setReason(null);
    setError(null);
    onClose();
  };

  const send = async () => {
    if (!reason) return;
    setSending(true);
    setError(null);
    try {
      await api.report({ targetType, targetId, reason });
      toast('通報を受け付けました。管理者が確認します。');
      close();
    } catch (e) {
      setError(toMessage(e, '通報を送信できませんでした。'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={targetType === 'post' ? 'この写真を通報' : 'このコメントを通報'}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            キャンセル
          </Button>
          <Button onClick={send} disabled={!reason} loading={sending}>
            通報する
          </Button>
        </>
      }
    >
      <p className={styles.lead}>理由を選んでください。通報したことが相手に知らされることはありません。</p>
      <div className={styles.reasons} role="radiogroup" aria-label="通報の理由">
        {REASONS.map((r) => (
          <label key={r} className={[styles.reason, reason === r && styles.selected].filter(Boolean).join(' ')}>
            <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} />
            <span>{r}</span>
          </label>
        ))}
      </div>
      {error && (
        <div className={styles.error}>
          <Alert tone="error">{error}</Alert>
        </div>
      )}
    </Dialog>
  );
}
