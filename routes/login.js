// routes/login.js  ---  ログイン
var express = require("express");
var router = express.Router();
const bcrypt = require("bcryptjs");
const prisma = require("../db");

// GET /login : フォームを表示する
router.get("/", function (req, res, next) {
  res.render("login", { error: null, username: "" });
});

// POST /login : ユーザー名とパスワードを確認する
router.post("/", async (req, res) => {
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";

  try {
    const user = await prisma.user.findUnique({ where: { username: username } });

    // bcrypt.compare は、入力されたパスワードを同じ方法でハッシュ化して、保存されたハッシュと比べる
    let ok = false;
    if (user !== null) {
      ok = await bcrypt.compare(password, user.password_hash);
    }
    if (!ok) {
      return res.status(401).render("login", { error: "ユーザー名またはパスワードが違います", username: username });
    }

    // 誰がログインしたかを覚えておく（講座の req.session.xxx と同じ）
    req.session.user = { id: user.id, username: user.username };
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
