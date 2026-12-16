// routes/delete.js  ---  DELETE：質問（とその回答）を削除する
var express = require("express");
var router = express.Router();
const prisma = require("../db");

// POST /delete : 質問ページの削除ボタンからここに送られてくる
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }

  // (1) どの質問か？ フォームの <input type="hidden" name="id"> で送られてくる
  const id = Number(req.body.id);
  if (!Number.isInteger(id) || id > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    // (2) 質問が存在するか、自分が投稿者かを確認する
    const question = await prisma.question.findUnique({ where: { id: id } });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ削除できます" });
    }

    // (3) この id の質問を削除する。
    //     回答はDBが自動で削除する。prisma/schema.prisma の Answer の question に
    //     "onDelete: Cascade"（つながっている質問が消えたら一緒に消える）と書いてあるため。
    //     （その回答へのいいね、この質問についての通知も同じ仕組みで消える）
    await prisma.question.delete({ where: { id: id } });

    // (4) 一覧に戻る
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
