# 芝猫あつめ（SHIBANEKO COLLECTION）

芝浦工業大学 大宮キャンパスの猫たちを、学生みんなで記録して楽しむWebアプリです。
キャッチコピー：「見つける、残す、みんなで楽しむ。」

> 現在の状況：**Phase 1（基礎・デザイン）完了、Phase 2（Supabase・認証・投稿・いいね・コメント・お気に入り・プッシュ通知）を実装済み**。
> Supabase の設定（環境変数）がないときは、これまでどおり仮データ（`src/lib/api/mock`）で動きます。

> このリポジトリは [cy25021-lab/shibaneko-collection](https://github.com/cy25021-lab/shibaneko-collection) をもとに、芝猫マップをスマホ向けに作り直した版です。

## ローカルで起動する

PowerShell でこのフォルダを開き、次の順に実行します。

```powershell
npm install
```

```powershell
npm run dev
```

表示された URL（通常 http://localhost:5173）をブラウザで開きます。

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバーを起動 |
| `npm run build` | 型チェックと本番用ビルド |
| `npm test` | ユニットテスト（Vitest） |

## スマホで試す

**方法1：GitHub Pages で開く（おすすめ）**
スマホのブラウザで https://af26078-glitch.github.io/shibaneko-collection/ を開き、芝浦工業大学のメールアドレスで登録・ログインします。
iPhone で通知を受け取るときは、Safari の共有ボタン →「ホーム画面に追加」で追加したアプリから開きます（ホーム画面のアプリは Safari とは別に、最初の1回だけログインが必要です）。
`main` に変更を送ると、GitHub Actions（`.github/workflows/deploy-prototype.yml`）がテストとプロトタイプ用ビルド（`npm run build:prototype`）を行い、自動で更新します。

**方法2：同じ Wi‑Fi のスマホから開発中の画面を開く**

```powershell
npm run dev:phone
```

表示された `Network:` の URL（例 `http://192.168.x.x:5173`）をスマホで開きます。初回は Windows の「ファイアウォールでブロックされています」画面で「プライベート ネットワーク」にチェックを入れて「アクセスを許可する」を押してください。

Supabase の設定がない（仮データの）ときは、投稿・いいね・コメントなどは**その端末のブラウザの中だけ**に保存されます（他の人とは共有されません）。最初の状態に戻すときはマイページの「データをリセット」を押します。

## 画面（Phase 1）

| URL | 画面 |
|---|---|
| `/` | HOME（今日の芝猫・今週の企画・最近の投稿・思い出の一枚・人気の写真・図鑑への導線） |
| `/cats` | 芝猫図鑑 |
| `/cats/:id` | 猫のプロフィール（特徴・性格・初めて記録された日、みんなのお気に入り、投稿された写真） |
| `/album` | 芝猫アルバム（猫ごと／未分類、新着順／人気順、Masonry） |
| `/post` | 写真投稿（プレビュー、猫の選択・未分類、撮影日、確認画面） |
| `/posts/:id` | 写真の詳細（いいね、お気に入り、コメント、削除、通報） |
| `/me`, `/me/edit` | マイページ（投稿・いいね・お気に入り・参加した企画・バッジ）、プロフィール編集 |
| `/users/:username` | 他のユーザーのプロフィール |
| `/map` | 芝猫マップ（猫を見かけたエリアの共有。エリアごとの写真の枚数と最新の投稿時刻。地図は拡大・縮小でき、足あとを押すと新しい投稿が出る。正確な地点は、近くの猫のお知らせから開いたときだけ出す） |
| `/contests` | フォトコンテスト（Phase 3 で実装。今は準備中の表示） |

## フォルダ構成（主なもの）

```
docs/spec.md          開発指示書（正本）
CLAUDE.md             決定事項と引き継ぎメモ
src/
  auth/               ログイン状態（Phase 1 は仮）
  components/         共通部品（ui/ layout/ photo/ cat/ profile/）
  hooks/              一覧の無限スクロール、データ読み込み
  lib/api/            データ層。types.ts の DataApi を mock / Supabase で実装
  lib/                画像処理（EXIF除去・縮小）、入力チェック、日付表示など
  pages/              各画面
  styles/             デザイントークン（tokens.css）
```

## 写真のプライバシー

投稿前に、ブラウザの中で canvas を使って画像を描き直します。これで EXIF（位置情報など）が消えます。
長辺は約2000pxに縮め、WebP（未対応のブラウザでは JPEG）で保存します。受け付ける形式は JPEG / PNG / WebP、元ファイルは10MBまでです。

## Supabase（Phase 2）

`VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を設定すると Supabase につながり、ログインが必要になります。設定しなければ、これまでどおり仮データで動きます。

- ローカル：`.env.example` をコピーして `.env.local` を作り、値を入れる（`.env.local` は git に含めない）
- GitHub Pages：`.env.prototype` に同じ 2 つを書く（anon キーは公開してよい鍵。service_role キーは絶対に書かない）

DB の作成用 SQL は `supabase/migrations/`、プッシュ通知を送る Edge Function は `supabase/functions/push/` にあります。

### 大学メールのドメインを追加する

登録できるのは `allowed_email_domains` にあるドメインのメールアドレスだけです（空のあいだは誰も登録できません）。Supabase の **SQL Editor** で実行します。

```sql
insert into public.allowed_email_domains (domain) values ('ここに大学のドメイン');
```

### 管理者を追加する

管理者は `admin_users` にいるユーザーです。アプリの画面からはなれません。管理者になると、マイページに「管理者メニュー」が出て、通報の確認・対応と猫のプロフィールの編集ができます。対象の人が登録したあと、SQL Editor で実行します。

```sql
insert into public.admin_users (user_id)
select id from auth.users where email = '管理者にする人のメールアドレス';
```

### 認証メールの設定（Supabase のダッシュボード）

- **Authentication → URL Configuration**：Site URL と Redirect URLs に、アプリの URL（`https://af26078-glitch.github.io/shibaneko-collection/`）を入れる。メールのリンクから戻る先になる
- **Authentication → SMTP Settings**：独自の SMTP（Gmail のアプリ パスワードなど）をつなぐ。つながないと、Supabase の組織のメンバー以外には確認メールが届かない
- **Authentication → Email Templates**：確認メール・パスワード再設定メールの件名と本文を日本語にしておくと、迷惑メールに入りにくくなる
- 確認メールのリンクは 1 回しか使えない。2 回目に開くと「期限切れ」になるが、登録はすでに終わっているので、そのままログインすればよい

### 近くの猫のお知らせ

近くで猫が目撃されたら（投稿から1時間以内・100/300/500m以内）、アプリを開いているあいだにお知らせする機能です。

**はじめに DB の更新が1回必要です。** アプリを公開する前に行います。

1. [Supabase](https://supabase.com/dashboard) でプロジェクトを開き、左の「SQL Editor」→「New query」を押す
2. `supabase/migrations/20261219090000_nearby_sightings.sql` の中身を全部貼り付けて「Run」を押す
3. 「Success」と出れば完了（既存の投稿やアカウントは変わりません。2回実行するとエラーになりますが、データは壊れません）

| 追加するもの | 内容 |
| --- | --- |
| `posts.latitude` / `longitude` | 投稿する人が「今いる場所も記録する」をオンにしたときだけ入る |
| `notification_preferences` の3列 | `location_enabled`・`nearby_enabled`・`nearby_radius`（最初はオフ・300m） |
| `nearby_notifications` | 知らせた投稿の記録（同じ投稿を二度知らせない） |
| `recent_sightings()` | 1時間以内の場所つきの投稿だけを返す。それより古い場所はほかの利用者から読めない |

- 環境変数や Web Push の設定の追加は要りません
- 位置情報は https のページか localhost でだけ使えます（`npm run dev:phone` の http の URL では使えません）
- 利用者の現在地は端末の中だけで使い、サーバーには送りません
- 確かめ方：アカウントを2つ用意し、①片方で「プロフィール →『…』→ 通知の設定 → 近くの猫の目撃通知」をオンにして開いたままにする、②もう片方のスマホで、キャンパスで「今いる場所も記録する」をオンにして投稿する、③1分以内に①の画面の上にお知らせが出る（自分の投稿は知らせません）
- 地図の絵と実際の位置の対応は OpenStreetMap の建物から測りました（© OpenStreetMap contributors、ODbL）

### プッシュ通知

通知（いいね・コメント・称号・コンテストの開始）ができると、DB のトリガーが Edge Function `push` を呼び、登録された端末に Web Push を送ります。最初に一度だけ、SQL Editor で Edge Function の URL を登録します。

```sql
insert into public.app_config (key, value)
values ('functions_url', 'https://<プロジェクトID>.supabase.co/functions/v1');
```

iPhone・iPad は、Safari の共有ボタン →「ホーム画面に追加」で追加したアプリからだけ通知を受け取れます。
