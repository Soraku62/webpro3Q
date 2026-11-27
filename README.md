# 学生Q&A

学生が質問を投稿し、学生同士で回答し合える Q&A サイトです。
Node.js + Express + PostgreSQL（pg）+ EJS で作っています。

## 機能

| 機能 | URL（メソッド） | 担当ファイル |
|---|---|---|
| 新規登録 / ログイン / ログアウト | `/register` `/login`（GET/POST）, `/logout`（POST） | `routes/auth.js` |
| 質問一覧・検索（キーワード／カテゴリ／解決状態）・並び替え | `/`（GET） | `routes/questions.js` |
| 質問投稿 | `/questions/new`（GET）, `/questions`（POST） | 同上 |
| 質問詳細 | `/questions/:id`（GET） | 同上 |
| 質問編集・削除（本人のみ） | `/questions/:id/edit`（GET/POST）, `/questions/:id/delete`（POST） | 同上 |
| 解決状態の切り替え（本人のみ） | `/questions/:id/status`（POST） | 同上 |
| 回答投稿（＋通知作成） | `/questions/:id/answers`（POST） | 同上 |
| 回答削除（回答者本人のみ） | `/answers/:id/delete`（POST） | 同上 |
| ベストアンサー選択（本人のみ） | `/questions/:id/best`（POST） | 同上 |
| いいね（回答に対して） | `/answers/:id/like`（POST） | 同上 |
| 通知一覧・既読/未読切り替え | `/notifications`（GET）, `/notifications/:id/toggle` `/notifications/read-all`（POST） | `routes/notifications.js` |

**GET と POST の使い分け**: 「見るだけ」の操作は GET、「データが変わる」操作は POST。
HTML のフォームは GET と POST しか送れないため、編集・削除も POST で受けています。

## コードの読む順番

1. `schema.sql` / `categories.js` … どんなデータを保存するか（テーブル設計）
2. `db.js` … PostgreSQL への接続
3. `app.js` … Express の設定と起動の流れ
4. `middleware.js` … ログイン必須チェック
5. `routes/auth.js` → `routes/questions.js` → `routes/notifications.js`
6. `views/*.ejs` … 画面

## ローカルで動かす

```bash
npm install
createdb qa_app            # PostgreSQL にデータベースを作る
cp .env.example .env       # 接続先などの設定
npm start                  # http://localhost:3000
```

テーブルはサーバー起動時に `schema.sql` が自動実行されて作られます。

## デプロイ（Render）

1. GitHub にこのリポジトリをプッシュ
2. Render で **New → Blueprint** を選び、リポジトリを指定
3. `render.yaml` の内容どおり Web サーバーと PostgreSQL が作られ、自動で起動

※ Render の無料 PostgreSQL は作成から一定期間で失効します（提出・評価期間中は問題ありませんが、長期運用には有料プランか別の DB が必要です）。
