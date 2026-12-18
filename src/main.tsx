import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { registerPushServiceWorker } from './lib/push';
// 「ホーム画面に追加」のイベントを起動直後から受け取る
import './lib/install';
import './styles/global.css';

// プッシュ通知を出すための Service Worker（対応している環境だけ）
registerPushServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
