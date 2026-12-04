// routes/register.js  ---  新規登録
var express = require("express");
var router = express.Router();
const bcrypt = require("bcryptjs");
const prisma = require("../db");

// GET /register : フォームを表示する
router.get("/", function (req, res, next) {
  res.render("register", { error: null, username: "" });
});

// POST /register : ユーザーを作る
router.post("/", async (req, res) => {
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";

  if (username.length < 3 || username.length > 30) {
    return res.status(400).render("register", { error: "ユーザー名は3〜30文字にしてください", username: username });
  }
  if (password.length < 8) {
    return res.status(400).render("register", { error: "パスワードは8文字以上にしてください", username: username });
  }

  try {
    const exists = await prisma.user.findUnique({ where: { username: username } });
    if (exists !== null) {
      return res.status(400).render("register", { error: "そのユーザー名は既に使われています", username: username });
    }

    // パスワードをハッシュ化する。保存するのはハッシュだけで、パスワードそのものは保存しない。
    // 10 = かき混ぜる回数の強さ（大きいほど遅くなり、総当たりで破られにくくなる）
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username: username, password_hash: passwordHash },
    });

    // 登録したらそのままログイン状態にする（セッションに覚えさせる）
    req.session.user = { id: user.id, username: user.username };
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
