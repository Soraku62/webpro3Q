// routes/create.js  ---  CREATE: post a new question
var express = require("express");
var router = express.Router();
const { pool } = require("../db");
const categories = require("../categories");

// GET /create : show the form
router.get("/", function (req, res, next) {
  if (!req.session.user) {
    return res.redirect("/login"); // logged-in users only
  }
  res.render("create", { error: null, title: "", body: "", category: "", categories: categories });
});

// POST /create : after the form is submitted
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }

  // (1) Receive the form values. <input name="title"> -> req.body.title
  const title = (req.body.title || "").trim();
  const body = (req.body.body || "").trim();
  const category = req.body.category || "";

  // (2) Server-side check. If something is missing, show the form again (400 = bad request).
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
    // (3) INSERT. The author is the logged-in user (req.session.user.id).
    //     is_resolved is not written, so the DB default FALSE (= unresolved) is used.
    const result = await pool.query(
      "INSERT INTO questions (user_id, title, body, category) VALUES ($1, $2, $3, $4) RETURNING id",
      [req.session.user.id, title, body, category]
    );

    // (4) Show the new question. RETURNING id gives us the id the DB just made.
    res.redirect("/question?id=" + result.rows[0].id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
