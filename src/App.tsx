import { useEffect } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { AppLayout } from './components/layout/AppLayout';
import { ToastProvider } from './components/ui/Toast';
import { AdminPage } from './pages/AdminPage';
import { AlbumPage } from './pages/AlbumPage';
import { ForgotPasswordPage, LoginPage, RequireAuth, ResetPasswordPage, SignupPage } from './pages/AuthPages';
import { BadgesPage } from './pages/BadgesPage';
import { CatBookPage } from './pages/CatBookPage';
import { CatProfilePage } from './pages/CatProfilePage';
import { EditProfilePage } from './pages/EditProfilePage';
import { HomePage } from './pages/HomePage';
import { MapPage } from './pages/MapPage';
import { MyPage } from './pages/MyPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { NotificationSettingsPage } from './pages/NotificationSettingsPage';
import { PostCreatePage } from './pages/PostCreatePage';
import { PostDetailPage } from './pages/PostDetailPage';
import { ContestsPage, NotFoundPage } from './pages/SimplePages';
import { UserProfilePage } from './pages/UserProfilePage';

/**
 * プロトタイプ版（npm run build:prototype）は、どこに置いても動くように URL の # 以降で画面を切り替える。
 * 通常版は普通の URL（/album など）を使う。
 */
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

/** 画面を移動したら先頭までスクロール（絞り込みの変更では動かさない） */
function ScrollToTop() {
  const { pathname } = useLocation();
  // 新しいブラウザでは scrollTo が Promise を返すので、値を返さない形で書く
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** 以前の /map は、マップが最初の画面になったので / に移す（?area= はそのまま引き継ぐ） */
function MapRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/', search }} replace />;
}

export function App() {
  return (
    <Router>
      <AuthProvider>
        <ToastProvider>
          <ScrollToTop />
          <Routes>
            <Route path="login" element={<LoginPage />} />
            <Route path="signup" element={<SignupPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            {/* ここから下はログインが必要（Supabase の設定があるとき） */}
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                {/* Figma のデザイン案にあわせて、マップを最初の画面にする */}
                <Route index element={<MapPage />} />
                <Route path="home" element={<HomePage />} />
                <Route path="map" element={<MapRedirect />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="notifications/settings" element={<NotificationSettingsPage />} />
                <Route path="badges" element={<BadgesPage />} />
                <Route path="post" element={<PostCreatePage />} />
                <Route path="me" element={<MyPage />} />
                <Route path="me/edit" element={<EditProfilePage />} />
              <Route path="admin" element={<AdminPage />} />
                <Route path="cats" element={<CatBookPage />} />
                <Route path="cats/:id" element={<CatProfilePage />} />
                <Route path="album" element={<AlbumPage />} />
                <Route path="posts/:id" element={<PostDetailPage />} />
                <Route path="users/:username" element={<UserProfilePage />} />
                <Route path="contests" element={<ContestsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </Router>
  );
}
