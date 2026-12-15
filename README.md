# 学生Q&A

学生が質問を投稿し、学生同士で回答し合える Q&A サイトです。
Node.js + Express + PostgreSQL + Prisma（6.19.3）+ EJS で作っています。
構成は講座（express-generator の形、第17回 CRUD の routes 分け）に合わせています。

## フォルダ構成

```txt
├── bin/www                 サーバーの起動
├── app.js                  Express の設定・ルーターの登録
├── db.js                   Prisma Client（DB を操作するオブジェクト）
├── prisma.config.js        Prisma の設定（講座 #18 と同じ）
├── prisma/
│   ├── schema.prisma       テーブルの設計図
│   └── migrations/         設計図から自動生成された SQL（手で編集しない）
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

1. `prisma/schema.prisma` … どんなデータを保存するか
2. `db.js` → `app.js` → `bin/www`（Vercel では `api/index.js`）
3. `routes/create.js` → `index.js` → `question.js` → `update.js` → `delete.js`（CRUD）
4. `routes/answer.js` → `register.js` / `login.js` → `notifications.js`
5. `views/*.ejs`

## ローカルで動かす

```bash
npm install
createdb qa_prisma               # PostgreSQL にデータベースを作る
cp .env.example .env             # USERNAME を自分の Mac のユーザー名に変える
npx prisma migrate dev           # schema.prisma からテーブルを作る
npm start                        # http://localhost:3000
```

テーブルの設計（`prisma/schema.prisma`）を変えたら、`npx prisma migrate dev --name 変更内容` を実行します。
DB の中身は `npx prisma studio` でブラウザから確認できます。

```bash
# 以前の pg 版に戻したいとき
git checkout before-prisma
```

## デプロイ（Vercel + Neon、講座 #22 の手順）

1. Vercel に GitHub アカウントでログインし、Storage → Create Database → **Neon** で DB を作る
2. Add New → Project で、この GitHub リポジトリをインポートする（初回は DB 未接続のため失敗してよい）
3. プロジェクトの Storage タブで、作った Neon の DB を **Connect** する
   （`POSTGRES_PRISMA_URL` / `POSTGRES_URL_NON_POOLING` / `DATABASE_URL` が自動で設定される）
4. プロジェクトの Settings → Environment Variables に `SESSION_SECRET`（長いランダムな文字列）を追加する
5. 自分の PC の `.env` を Neon の `.env.local` の内容で上書きし、`npx prisma migrate dev` を実行して Neon にテーブルを作る
6. Deployments タブから **Redeploy** する

Vercel 用に追加したファイル：

| ファイル | 役割 |
|---|---|
| `api/index.js` | Vercel の入口。`app.js` をそのまま渡す（ローカルは今までどおり `bin/www`） |
| `vercel.json` | すべての URL を `api/index.js` に回す。`views/` と `public/` も一緒に含める |
| `package.json` の `postinstall` | `npm install` のあとに `prisma generate` を自動で実行する |
