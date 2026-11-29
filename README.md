# バカロク作戦ボード

Jira風のカンバン型タスク管理アプリです。「バカロク認知」「Webアプリ改修」「YouTube登録者」の3プロジェクトで課題を管理します。

## 機能

- 4列のカンバン（未着手 / 進行中 / 確認待ち / 完了）とドラッグ＆ドロップでの移動
- 課題の作成・編集・削除（タイトル、説明、優先度、担当者、期限、ラベル）
- プロジェクトごとの課題キー自動採番（例: `BAK-12`, `YT-3`）
- 検索、担当・優先度・期限切れでの絞り込み
- Supabase Auth（メール＋パスワード）と行レベルセキュリティで本人のデータのみ表示
- 別タブ・別端末の変更をリアルタイム反映

## 公開URL

https://ozawadccxx.github.io/task-board/

`main` へのpushで GitHub Actions が自動でビルド・公開します。

## セットアップ

1. `supabase/migrations/` の SQL を Supabase プロジェクトに適用します。
2. `.env.example` を `.env` にコピーし、Supabase の URL と Publishable key を設定します。
3. `npm install` → `npm run dev` で起動します。

初回にアカウントを作成すると、3つのプロジェクトが自動で作られます。

## 技術スタック

React 18 + TypeScript + Vite / Supabase（Postgres, Auth, Realtime）
