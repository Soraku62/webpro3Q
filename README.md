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
2. `db.js` → `app.js` → `bin/www`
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

## デプロイ（Render）

1. GitHub にこのリポジトリをプッシュ
2. Render で **New → Blueprint** を選び、リポジトリを指定
3. `render.yaml` の内容どおり Web サーバーと PostgreSQL が作られる。
   ビルド時に `prisma generate`、起動前に `prisma migrate deploy`（テーブル作成）が自動で実行される

※ Render の無料 PostgreSQL は作成から一定期間で失効します。
