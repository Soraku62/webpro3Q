# 学生Q&A

学生が質問を投稿し、学生同士で回答し合える Q&A サイトです。
Node.js + Express + PostgreSQL（pg）+ EJS で作っています。
構成は講座（express-generator の形、第17回 CRUD の routes 分け）に合わせています。

## フォルダ構成

```txt
├── bin/www                 サーバーの起動（テーブル作成 → listen）
├── app.js                  Express の設定・ルーターの登録
├── db.js                   PostgreSQL への接続（pg の Pool）
├── schema.sql              テーブル定義（起動時に自動実行）
├── categories.js           カテゴリの一覧
├── routes/
│   ├── index.js            GET  /                 一覧・検索（Read）
│   ├── question.js         GET  /question?id=     詳細（Read）
│   ├── create.js           GET/POST /create       質問投稿（Create）
│   ├── update.js           GET /update?id= , POST /update , POST /update/status（Update）
│   ├── delete.js           POST /delete           質問削除（Delete）
│   ├── answer.js           POST /answer , /answer/delete , /answer/like , /answer/best
│   ├── register.js / login.js / logout.js
│   └── notifications.js    GET /notifications , POST /notifications/toggle , /notifications/read-all
├── views/                  index / question / create / update / login / register / notifications / error
│   └── partials/           header / footer
└── public/stylesheets/style.css
```

**GET と POST の使い分け**: 見るだけの操作（一覧・検索・詳細・フォーム表示）は GET、
データが変わる操作（投稿・編集・削除・回答・いいね など）は POST。

## コードの読む順番

1. `schema.sql` … どんなデータを保存するか
2. `db.js` → `app.js` → `bin/www`
3. `routes/create.js` → `index.js` → `question.js` → `update.js` → `delete.js`（CRUD）
4. `routes/answer.js` → `register.js` / `login.js` → `notifications.js`
5. `views/*.ejs`

## ローカルで動かす

```bash
npm install
createdb qa_app            # PostgreSQL にデータベースを作る
cp .env.example .env       # 接続先などの設定
npm start                  # http://localhost:3000
```

## デプロイ（Render）

1. GitHub にこのリポジトリをプッシュ
2. Render で **New → Blueprint** を選び、リポジトリを指定
3. `render.yaml` の内容どおり Web サーバーと PostgreSQL が作られ、自動で起動

※ Render の無料 PostgreSQL は作成から一定期間で失効します。
