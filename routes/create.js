// routes/create.js  ---  CREATE：質問を投稿する
var express = require("express");
var router = express.Router();
const prisma = require("../db");
const categories = require("../categories");

// GET /create : フォームを表示する
router.get("/", function (req, res, next) {
  if (!req.session.user) {
    return res.redirect("/login"); // ログインしている人だけ
  }
  res.render("create", { error: null, title: "", body: "", category: "", categories: categories });
});

// POST /create : フォームが送信されたあとの処理
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }

  // (1) フォームの値を受け取る。<input name="title"> の値 → req.body.title
  const title = (req.body.title || "").trim();
  const body = (req.body.body || "").trim();
  const category = req.body.category || "";

  // (2) サーバー側でチェック。足りないものがあればフォームを再表示する（400 = リクエストが不正）
  if (title === "" || title.length > 100 || body === "" || !categories.includes(category)) {
    return res.status(400).render("create", {
      error: "タイトル（100文字以内）・カテゴリ・本文をすべて入力してください",
      title: title,
      body: body,
      category: category,
      categories: categories,
    });
  }

  try {
    // (3) DBに保存する。投稿者はログイン中のユーザー（req.session.user.id）。
    //     is_resolved は書いていないので、schema.prisma の初期値 false（= 未解決）が入る
    const question = await prisma.question.create({
      data: {
        user_id: req.session.user.id,
        title: title,
        body: body,
        category: category,
      },
    });

    // (4) 新しい質問のページへ移動する。create() は保存した行（新しい id を含む）を返してくれる
    res.redirect("/question?id=" + question.id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
