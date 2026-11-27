// routes/delete.js  ---  DELETE: delete a question (and its answers)
var express = require("express");
var router = express.Router();
const { pool } = require("../db");

// POST /delete : the delete button on the question page sends here
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }

  // (1) WHICH question? The form sends it in <input type="hidden" name="id">.
  const id = Number(req.body.id);
  if (!Number.isInteger(id)) {
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    // (2) Check that the question exists and that I am its author.
    const result = await pool.query("SELECT * FROM questions WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    if (result.rows[0].user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ削除できます" });
    }

    // (3) DELETE the question.
    //     Its answers are deleted automatically by the DB, because in schema.sql
    //     answers.question_id is "REFERENCES questions(id) ON DELETE CASCADE".
    //     (Likes on those answers and notifications about this question go the same way.)
    await pool.query("DELETE FROM questions WHERE id = $1", [id]);

    // (4) Back to the list.
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
