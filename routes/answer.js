// routes/answer.js  ---  answers: post / delete / like / best answer
var express = require("express");
var router = express.Router();
const prisma = require("../db");

// POST /answer : post an answer, and notify the question's author
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const questionId = Number(req.body.question_id);
  const body = (req.body.body || "").trim();
  if (!Number.isInteger(questionId)) {
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    const question = await prisma.question.findUnique({ where: { id: questionId } });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }

    // Empty answer -> don't save. Go back and show an error message.
    if (body === "") {
      return res.redirect("/question?id=" + questionId + "&answerError=1");
    }

    // The answerer is the logged-in user.
    await prisma.answer.create({
      data: {
        question_id: questionId,
        user_id: req.session.user.id,
        body: body,
      },
    });

    // Notification for the question's author (not when answering your own question).
    if (question.user_id !== req.session.user.id) {
      await prisma.notification.create({
        data: {
          user_id: question.user_id, // the person who RECEIVES it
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

// POST /answer/delete : delete MY answer
router.post("/delete", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const answerId = Number(req.body.answer_id);
  if (!Number.isInteger(answerId)) {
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

    // If it was the best answer, clear that first. (updateMany = update every row that matches)
    await prisma.question.updateMany({
      where: { best_answer_id: answerId },
      data: { best_answer_id: null },
    });
    // Likes on this answer are deleted automatically (onDelete: Cascade).
    await prisma.answer.delete({ where: { id: answerId } });

    res.redirect("/question?id=" + answer.question_id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /answer/like : like <-> unlike
router.post("/like", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const answerId = Number(req.body.answer_id);
  if (!Number.isInteger(answerId)) {
    return res.status(404).render("error", { message: "指定された回答は存在しません" });
  }

  try {
    const answer = await prisma.answer.findUnique({ where: { id: answerId } });
    if (answer === null) {
      return res.status(404).render("error", { message: "指定された回答は存在しません" });
    }

    // Try to remove my like. If nothing was removed (count 0), I hadn't liked it yet -> add it.
    // (Like has @@id([user_id, answer_id]), so the same pair can never be saved twice.)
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

// POST /answer/best : choose / un-choose the best answer (question's author only)
router.post("/best", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const answerId = Number(req.body.answer_id);
  if (!Number.isInteger(answerId)) {
    return res.status(404).render("error", { message: "指定された回答は存在しません" });
  }

  try {
    // The answer + the question it belongs to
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

    // Clicking the current best answer again removes it (null = no best answer).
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
