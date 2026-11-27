// routes/answer.js  ---  answers: post / delete / like / best answer
var express = require("express");
var router = express.Router();
const { pool } = require("../db");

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
    const result = await pool.query("SELECT * FROM questions WHERE id = $1", [questionId]);
    if (result.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    const question = result.rows[0];

    // Empty answer -> don't save. Go back and show an error message.
    if (body === "") {
      return res.redirect("/question?id=" + questionId + "&answerError=1");
    }

    // The answerer is the logged-in user.
    await pool.query("INSERT INTO answers (question_id, user_id, body) VALUES ($1, $2, $3)", [
      questionId,
      req.session.user.id,
      body,
    ]);

    // Notification for the question's author (not when answering your own question).
    if (question.user_id !== req.session.user.id) {
      const message =
        req.session.user.username + " さんがあなたの質問「" + question.title + "」に回答しました";
      await pool.query(
        "INSERT INTO notifications (user_id, question_id, message) VALUES ($1, $2, $3)",
        [question.user_id, questionId, message]
      );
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
    const result = await pool.query("SELECT * FROM answers WHERE id = $1", [answerId]);
    if (result.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された回答は存在しません" });
    }
    const answer = result.rows[0];
    if (answer.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の回答だけ削除できます" });
    }

    // If it was the best answer, clear that first.
    await pool.query("UPDATE questions SET best_answer_id = NULL WHERE best_answer_id = $1", [
      answerId,
    ]);
    // Likes on this answer are deleted automatically (ON DELETE CASCADE).
    await pool.query("DELETE FROM answers WHERE id = $1", [answerId]);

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
    const result = await pool.query("SELECT * FROM answers WHERE id = $1", [answerId]);
    if (result.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された回答は存在しません" });
    }

    // Try to remove my like. If nothing was removed, I hadn't liked it yet -> add it.
    // (likes has PRIMARY KEY (user_id, answer_id), so the same pair can never be saved twice.)
    const removed = await pool.query("DELETE FROM likes WHERE user_id = $1 AND answer_id = $2", [
      req.session.user.id,
      answerId,
    ]);
    if (removed.rowCount === 0) {
      await pool.query("INSERT INTO likes (user_id, answer_id) VALUES ($1, $2)", [
        req.session.user.id,
        answerId,
      ]);
    }

    res.redirect("/question?id=" + result.rows[0].question_id + "#answer-" + answerId);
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
    // Find the answer and the question it belongs to.
    const answerResult = await pool.query("SELECT * FROM answers WHERE id = $1", [answerId]);
    if (answerResult.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された回答は存在しません" });
    }
    const questionId = answerResult.rows[0].question_id;
    const questionResult = await pool.query("SELECT * FROM questions WHERE id = $1", [questionId]);
    const question = questionResult.rows[0];

    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "ベストアンサーは質問者だけが選べます" });
    }

    // Clicking the current best answer again removes it (NULL = no best answer).
    let newBest = answerId;
    if (question.best_answer_id === answerId) {
      newBest = null;
    }
    await pool.query("UPDATE questions SET best_answer_id = $1 WHERE id = $2", [
      newBest,
      questionId,
    ]);

    res.redirect("/question?id=" + questionId);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
