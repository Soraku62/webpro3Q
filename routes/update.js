// routes/update.js  ---  UPDATE: edit a question / change its resolved status
var express = require("express");
var router = express.Router();
const { pool } = require("../db");
const categories = require("../categories");

// GET /update?id=3 : show the form filled with the current values
router.get("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const id = Number(req.query.id);
  if (!Number.isInteger(id)) {
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    const result = await pool.query("SELECT * FROM questions WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    const question = result.rows[0];
    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ編集できます" });
    }
    res.render("update", { error: null, question: question, categories: categories });
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /update : after the form is submitted
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }

  // (1) WHICH question? The form sends it in <input type="hidden" name="id">.
  const id = Number(req.body.id);
  // (2) The new values.
  const title = (req.body.title || "").trim();
  const body = (req.body.body || "").trim();
  const category = req.body.category || "";
  if (!Number.isInteger(id)) {
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    // (3) Check that the question exists and that I am its author.
    //     (Hiding the edit button is not enough: anyone can send a POST directly.)
    const result = await pool.query("SELECT * FROM questions WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    const question = result.rows[0];
    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ編集できます" });
    }

    // (4) Server-side check of the new values.
    if (title === "" || title.length > 100 || body === "" || !categories.includes(category)) {
      question.title = title;
      question.body = body;
      question.category = category;
      return res.status(400).render("update", {
        error: "タイトル（100文字以内）・カテゴリ・本文をすべて入力してください",
        question: question,
        categories: categories,
      });
    }

    // (5) UPDATE only the row with this id (WHERE id = $4).
    await pool.query(
      "UPDATE questions SET title = $1, body = $2, category = $3, updated_at = NOW() WHERE id = $4",
      [title, body, category, id]
    );

    // (6) Back to the detail page, which now shows the new values.
    res.redirect("/question?id=" + id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /update/status : unresolved <-> resolved (author only)
router.post("/status", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const id = Number(req.body.id);
  if (!Number.isInteger(id)) {
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    const result = await pool.query("SELECT * FROM questions WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    if (result.rows[0].user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ変更できます" });
    }

    // NOT is_resolved : TRUE -> FALSE, FALSE -> TRUE
    await pool.query("UPDATE questions SET is_resolved = NOT is_resolved WHERE id = $1", [id]);
    res.redirect("/question?id=" + id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
