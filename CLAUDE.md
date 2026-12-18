# 芝猫あつめ（SHIBANEKO COLLECTION）— Claude Code 引き継ぎメモ

芝浦工業大学 大宮キャンパスの猫をテーマにした学生向けWebアプリ。
仕様の正本は `docs/spec.md`。このファイルの「決定事項」は spec を補うもので、**食い違う場合はこちらを優先**する。

## 進め方のルール
- 報告・UI文言・エラーメッセージは日本語。
- リポジトリ：https://github.com/af26078-glitch/shibaneko-collection（ブランチ main）。元のリポジトリ https://github.com/cy25021-lab/shibaneko-collection をもとにしている
- スマホ用の公開 URL：https://af26078-glitch.github.io/shibaneko-collection/（GitHub Pages。main に push すると `.github/workflows/deploy-prototype.yml` がテスト→`build:prototype`→公開）
- 各Phaseの終わりに `npm run build` と `npm test` を実際に実行し、出力を確認してから報告する。実行していないテストを成功と書かない。
- 秘密情報は `.env.local`（git に含めない）。service_role キーはフロントエンドで絶対に使わない。

## 技術構成
- Vite + React + TypeScript、CSS Modules + CSS変数のデザイントークン
- 追加する依存は `@supabase/supabase-js`, `react-router-dom`, `lucide-react` だけ。テストは `vitest`
- データ層は `src/lib/api`。Phase 1 は仮データ（mock）実装、Phase 2 で Supabase 実装に差し替える

## 決定事項
- 猫の初期データ：「トラ」の1匹。名前以外（写真・特徴・性格・初めて記録された日）は空にして、画面には「まだ情報がありません」と出す。架空の情報は作らない（spec の「2匹」より優先）
- 大学メールのドメイン：`shibaura-it.ac.jp`（2026-12-19 に確定・登録）。`allowed_email_domains` テーブルで管理し、auth.users への登録前に動くトリガーで DB 側でも判定する。テーブルが空のあいだは登録をすべて拒否する。ドメインの追加方法は README。推測したドメインは入れない
- 確認メール：Supabase 標準のメールは組織のチームメンバーにしか届かない。全員に公開する前に、Auth の設定で独自の SMTP をつなぐ
- 管理者：`admin_users` テーブルで管理し、SQL Editor（service_role）からのみ追加できるようにする。RLS は `is_admin()` 関数（security definer）で判定する。初期付与の SQL を README に書く
- EXIF：アップロード前に canvas で描き直して位置情報を消し、長辺を約2000pxに縮めて WebP（未対応なら JPEG）にする。形式は JPEG/PNG/WebP、元ファイルは10MBまで
- 投票：`contests.max_votes_per_user`（初期値1）。`(entry_id, user_id)` のユニーク制約と、上限超えを止めるトリガーを DB 側に入れる。自分の作品への投票の可否は contests のカラムで設定（初期値は不可）
- 過去写真の紹介：テーマ企画に既存の投稿を「ピックアップ」として紐づけるテーブルを作る。表示には撮影日と投稿日を必ず出し、新着欄には入れない
- 芝猫マップ（2026-12-07 にユーザーが採用を決定。以前の「位置情報の項目は作らない」を置き換える）：
  - 場所は**大まかなエリア単位のみ**（spec 9章の範囲内）。正確な地点・ピン・座標は保存も表示もしない。EXIF の GPS も使わない（アップロード前に消す方針は変えない）
  - エリアは投稿時に任意で選ぶ。地図にはエリアごとの枚数だけを出す
  - マップの目的は「猫を見かけた場所をみんなで共有する」こと（2026-12-08 にユーザーが明言）。以前の「投稿から3日たつまで隠す」ルールは廃止し、投稿直後から地図に載せる。エリアごとに枚数と「最新の投稿がいつか」を出す
  - 地図の土台は Figma の「キャンパスマップ 1」をそのまま使う（`public/campus-map.png`）。使用してよい素材であることはユーザーの判断
  - エリアは A〜E の5つ（グラウンド・西側／テニスコート・北側／図書館・芝生広場まわり／2〜3号館まわり／生協・東側）。2026-12-07 にユーザーが確定。定義は `src/lib/areas.ts`（Phase 2 で `campus_areas` テーブルに移す）
  - 利用者の感想を受けて、F「スクールバス乗り場（東大宮駅行き）」と G「スクールバス乗り場（岩槻駅行き）」を追加（写真を撮る人が多い場所）。A・E の中の小さな範囲で、配列の後ろに置いて手前に描く。これより細かい地点（ピン）は引き続き出さない
  - マップの注意書きは「猫を見かけた場所を、みんなでエリアごとに共有する地図です。猫に会うときは、マナーを守ってください。」（2026-12-08 にユーザーが短くするよう指定）。「猫を探さないで」のような、コンセプト「見つける」と矛盾する言い方はしない。具体的なお願い（餌をあげない等）は投稿画面の注意書き（SafetyNotes）に残す
  - 2026-12-16 の変更：エリアの記号を並べ替え、バス乗り場を A（東大宮駅行き）・B（岩槻駅行き）にした。続けて C 生協・東側、D 2〜3号館、E 図書館・芝生広場、F テニスコート・北側、G グラウンド・西側。id（area-a など）は保存済みの投稿のために変えていない
  - 2026-12-19 の変更（ユーザーが地図に描いて指定）：B（岩槻駅行き）を東側の A のすぐ下に移した。C は生協・食堂棟まわりだけ、G は総合グラウンドと西側（第2グラウンドまで）。F は C と重ならないようにした
  - マップはスマホ基準：地図を画面幅に収め（横スクロールなし、PC でも幅640pxまで）、エリア一覧は2列、エリアを選ぶと写真の欄まで自動で送る。図鑑などへの入口はページの下に移した
  - 猫の足跡（投稿の新しさで濃さを変える）と地図の拡大は、位置情報の機能を作るときに一緒に入れる（2026-12-16 にユーザーが決定）
- 投稿の入口は「投稿」タブと猫の図鑑ページの2つ。中身は同じ投稿（図鑑からだと猫が選ばれた状態で開く）。利用者が混乱したので、両方の画面に「同じ投稿で、アルバム・図鑑・マップに載る」ことを書いている。猫のプロフィール（特徴・性格）は管理者が編集し、投稿では変わらない

## 仮データ（Phase 1）の扱い
- サンプル投稿・サンプルユーザーは「サンプル」と明示し、実在の投稿と区別する
- サンプルのキャプションで、猫の性格・行動・居場所を事実のように書かない

## Phase の状況
- [x] Phase 1：基礎・デザイン（仮データ）
  - 画面側は `src/lib/api/index.ts` の `api`（DataApi）だけを使う。Phase 2 で `src/lib/api/supabase` を作ってここで切り替える
  - mock の `cursor` は offset の文字列。Supabase 版ではキーセット方式にしてよい（cursor は不透明な文字列として扱う）
  - 認証は `src/auth/AuthContext.tsx`（仮。常に sample_me）。ログイン関連の画面は Phase 2 で作る
  - 画像処理 `src/lib/image.ts` の `processImage` は実装済み（canvas・長辺2000px・WebP/JPEG）
  - Figma（ユーザーのデザイン案）を参考に追加（2026-12-07）：アルバムの「大きなカード」表示（`?view=cards`）、メダル型の称号（参加の称号／コンテストの称号の2段）、通知画面 `/notifications` とヘッダーのベル。通知は mock では再読み込みで未読に戻る。Phase 2 で `notifications` テーブル（いいね・コメント・称号獲得・企画開始をトリガーで作成）にする
  - スマホ用プロトタイプ（2026-12-07）：`npm run build:prototype`（`.env.prototype` で HashRouter・相対パス、出力 `dist-prototype/`）で作る。mock のデータは localStorage に保存（`src/lib/api/mock/storage.ts`）、画像は data URL。マイページに「データをリセット」。埋め込み表示では confirm() が使えないので、確認は画面内の Dialog で行う。同じ Wi‑Fi のスマホからは `npm run dev:phone` でも開ける
  - 画面構成を Figma にそろえた（2026-12-07、ユーザーが決定）：下のタブは「通知・バッジ・マップ・投稿・プロフィール」、マップ（`/`）が最初の画面。旧 HOME は `/home`（今日の芝猫・新着）。図鑑・アルバム・おすすめはスマホのヘッダーのアイコンとマップ画面のボタン、PC はサイドバーの「もっと見る」から。バッジ一覧は `/badges`。投稿は「写真を選ぶ → 次へ → 詳しく書く → 確認」の3段階。マップはエリア単位（ピンは出さない）
  - プッシュ通知（2026-12-19）：文面・行き先・種類ごとのオン/オフは `src/lib/push.ts`（文面は `notificationText` に一本化）。端末の通知は Service Worker（`public/sw.js`、キャッシュはしない）から出し、使えないとき（許可なし・埋め込み表示・非対応ブラウザ）は画面上部の `PushBanner` で出す。設定画面は `/notifications/settings`（許可ボタン・種類ごとのスイッチ・テスト通知）。mock は通知を作ったとき（はじめての投稿の称号、`sendTestNotification`）に `deliverPush` を呼ぶ。iPhone はホーム画面に追加したときだけ通知を受け取れるため、`public/manifest.webmanifest` を用意した
- [ ] Phase 2：基本機能（Supabase、認証、投稿、いいね、コメント、お気に入り）
  - 実装（2026-12-19）：DB は `supabase/migrations/`（Supabase に適用した順。ファイル名の番号はサーバー側のバージョンと同じ）（全テーブル RLS、閲覧もログイン必須、通知はトリガーだけが作る）。データ層は `src/lib/api/supabase`、`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` があれば Supabase 版、なければ mock。認証は `src/auth/AuthContext.tsx`（PKCE。メールのリンクは `?code=` で戻るので # の画面切り替えとぶつからない）と `src/pages/AuthPages.tsx`（/login /signup /forgot-password /reset-password）。投稿を消したときの画像はアプリが Storage API で消す（SQL からは消せない）
  - ログイン状態の保持（2026-12-19）：セッションは supabase-js が localStorage に保存し、ログアウトするまで続く。前回読んだプロフィールを `shibaneko:profile-cache` に覚えて、開いたときにすぐ表示する。セッションがあるのにプロフィールを読めない（通信できない）ときは、ログイン画面に戻さず「接続しています…」を出して自動で読み直す。iPhone はホーム画面のアプリと Safari でログイン状態が別（最初の 1 回だけ両方でログインが要る）
  - 管理者メニュー `/admin`（2026-12-19）：通報の確認（投稿・コメントの削除、対応済み・問題なし）と、猫のプロフィールの追加・編集・非表示・写真（Storage の `cat-images`、管理者だけが書ける）。入口はマイページ（管理者のときだけ表示）。権限は DB の `is_admin()` と RLS で確かめる。写真企画の作成・編集・終了は Phase 3 でここに足す
  - プッシュ通知の送信は Edge Function `push`（`supabase/functions/push`、verify_jwt=false）。VAPID 鍵は最初の GET で作って `push_keys` に保存（service_role だけが読める）。文面は `supabase/functions/_shared/notification-text.ts` をアプリと共通で使う。トリガーは `app_config.functions_url` があるときだけ pg_net で呼ぶ
- [ ] Phase 3：参加型機能（コンテスト、投票、テーマ企画）
- [ ] Phase 4：継続利用機能（称号、振り返り、人気写真）
- [ ] Phase 5：テスト・改善
