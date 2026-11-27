// routes/question.js  ---  READ: question detail
// GET /question?id=3
var express = require("express");
var router = express.Router();
const { pool } = require("../db");

router.get("/", async (req, res) => {
  const id = Number(req.query.id); // "3" (string) -> 3 (number)
  if (!Number.isInteger(id)) {
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    // The question + the author's name (JOIN users)
    const questionResult = await pool.query(
      `SELECT q.*, u.username
         FROM questions q
         JOIN users u ON u.id = q.user_id
        WHERE q.id = $1`,
      [id]
    );
    if (questionResult.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    const question = questionResult.rows[0];

    // Its answers + answerer's name + like count + "did I like it?"
    let myId = null;
    if (req.session.user) {
      myId = req.session.user.id;
    }
    const answersResult = await pool.query(
      `SELECT a.id, a.user_id, a.body, a.created_at, u.username,
              (SELECT COUNT(*) FROM likes l WHERE l.answer_id = a.id) AS like_count,
              EXISTS (SELECT 1 FROM likes l WHERE l.answer_id = a.id AND l.user_id = $2) AS liked
         FROM answers a
         JOIN users u ON u.id = a.user_id
        WHERE a.question_id = $1
        ORDER BY a.created_at`,
      [id, myId]
    );

    res.render("question", {
      question: question,
      answers: answersResult.rows,
      isOwner: myId === question.user_id, // am I the author of this question?
      answerError: req.query.answerError === "1", // set by routes/answer.js when the answer was empty
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
