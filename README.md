# 芝猫あつめ（SHIBANEKO COLLECTION）

芝浦工業大学 大宮キャンパスの猫たちを、学生みんなで記録して楽しむWebアプリです。
キャッチコピー：「見つける、残す、みんなで楽しむ。」

> 現在の状況：**Phase 1（基礎・デザイン）完了**。データは仮データ（`src/lib/api/mock`）で、保存はされません。
> 認証・Supabase 連携は Phase 2 で行います。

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

**方法1：GitHub Pages で開く（おすすめ・ログイン不要）**
スマホのブラウザで https://af26078-glitch.github.io/shibaneko-collection/ を開きます（誰でも見られます）。
`main` に変更を送ると、GitHub Actions（`.github/workflows/deploy-prototype.yml`）がテストとプロトタイプ用ビルド（`npm run build:prototype`）を行い、自動で更新します。

**方法2：同じ Wi‑Fi のスマホから開発中の画面を開く**

```powershell
npm run dev:phone
```

表示された `Network:` の URL（例 `http://192.168.x.x:5173`）をスマホで開きます。初回は Windows の「ファイアウォールでブロックされています」画面で「プライベート ネットワーク」にチェックを入れて「アクセスを許可する」を押してください。

プロトタイプでは、投稿・いいね・コメントなどは**その端末のブラウザの中だけ**に保存されます（他の人とは共有されません）。最初の状態に戻すときはマイページの「データをリセット」を押します。

## 画面（Phase 1）

| URL | 画面 |
|---|---|
| `/` | HOME（今日の芝猫・今週の企画・最近の投稿・思い出の一枚・人気の写真・図鑑への導線） |
| `/cats` | 芝猫図鑑 |
| `/cats/:id` | 猫のプロフィール（特徴・性格・初めて記録された日、みんなのお気に入り、投稿された写真） |
| `/album` | 芝猫アルバム（猫ごと／未分類、新着順／人気順、Masonry） |
| `/post` | 写真投稿（プレビュー、猫の選択・未分類、撮影日、確認画面） |
| `/posts/:id` | 写真の詳細（いいね、お気に入り、コメント、削除、通報） |
| `/me`, `/me/edit` | マイページ（投稿・いいね・お気に入り・参加した企画・称号）、プロフィール編集 |
| `/users/:username` | 他のユーザーのプロフィール |
| `/map` | 芝猫マップ（猫を見かけたエリアの共有。エリアごとの写真の枚数と最新の投稿時刻。正確な地点・ピンは出さない） |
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

## Phase 2 以降で README に追記する内容

- Supabase の設定方法と環境変数（`.env.example` 参照）
- 大学メールのドメインの追加方法（`allowed_email_domains` テーブル）
- 管理者の初期付与 SQL（`admin_users` テーブル）
