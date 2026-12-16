// routes/answer.js  ---  回答：投稿 / 削除 / いいね / ベストアンサー
var express = require("express");
var router = express.Router();
const prisma = require("../db");

// POST /answer : 回答を投稿し、質問者に通知を送る
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const questionId = Number(req.body.question_id);
  const body = (req.body.body || "").trim();
  if (!Number.isInteger(questionId) || questionId > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    const question = await prisma.question.findUnique({ where: { id: questionId } });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }

    // 回答が空なら保存しない。詳細ページに戻してエラーメッセージを出す
    if (body === "") {
      return res.redirect("/question?id=" + questionId + "&answerError=1");
    }

    // 回答者はログイン中のユーザー
    await prisma.answer.create({
      data: {
        question_id: questionId,
        user_id: req.session.user.id,
        body: body,
      },
    });

    // 質問者への通知を作る（自分の質問に自分で回答したときは作らない）
    if (question.user_id !== req.session.user.id) {
      await prisma.notification.create({
        data: {
          user_id: question.user_id, // 通知を「受け取る」人
          question_id: questionId,
          message:
            req.session.user.username + " さんがあなたの質問「" + question.title + "」に回答しました",
        },
      });
    }

    res.redirect("/question?id=" + questionId);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /answer/delete : 自分の回答を削除する
router.post("/delete", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const answerId = Number(req.body.answer_id);
  if (!Number.isInteger(answerId) || answerId > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された回答は存在しません" });
  }

  try {
    const answer = await prisma.answer.findUnique({ where: { id: answerId } });
    if (answer === null) {
      return res.status(404).render("error", { message: "指定された回答は存在しません" });
    }
    if (answer.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の回答だけ削除できます" });
    }

    // ベストアンサーだった場合は、先にその設定を外す（updateMany = 条件に合う行をすべて更新）
    await prisma.question.updateMany({
      where: { best_answer_id: answerId },
      data: { best_answer_id: null },
    });
    // この回答へのいいねは自動で削除される（onDelete: Cascade）
    await prisma.answer.delete({ where: { id: answerId } });

    res.redirect("/question?id=" + answer.question_id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /answer/like : いいね ⇔ いいね取り消し
router.post("/like", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const answerId = Number(req.body.answer_id);
  if (!Number.isInteger(answerId) || answerId > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された回答は存在しません" });
  }

  try {
    const answer = await prisma.answer.findUnique({ where: { id: answerId } });
    if (answer === null) {
      return res.status(404).render("error", { message: "指定された回答は存在しません" });
    }

    // まず自分のいいねを消してみる。消えた数が0なら、まだいいねしていなかった → いいねを追加する
    // （Like は @@id([user_id, answer_id]) なので、同じ組み合わせは2回保存できない）
    const removed = await prisma.like.deleteMany({
      where: { user_id: req.session.user.id, answer_id: answerId },
    });
    if (removed.count === 0) {
      await prisma.like.create({
        data: { user_id: req.session.user.id, answer_id: answerId },
      });
    }

    res.redirect("/question?id=" + answer.question_id + "#answer-" + answerId);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /answer/best : ベストアンサーを選ぶ / 取り消す（質問者だけ）
router.post("/best", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const answerId = Number(req.body.answer_id);
  if (!Number.isInteger(answerId) || answerId > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された回答は存在しません" });
  }

  try {
    // 回答と、その回答が付いている質問を一緒に取ってくる
    const answer = await prisma.answer.findUnique({
      where: { id: answerId },
      include: { question: true },
    });
    if (answer === null) {
      return res.status(404).render("error", { message: "指定された回答は存在しません" });
    }
    const question = answer.question;

    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "ベストアンサーは質問者だけが選べます" });
    }

    // 今のベストアンサーをもう一度押したら取り消す（null = ベストアンサーなし）
    let newBest = answerId;
    if (question.best_answer_id === answerId) {
      newBest = null;
    }
    await prisma.question.update({
      where: { id: question.id },
      data: { best_answer_id: newBest },
    });

    res.redirect("/question?id=" + question.id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
