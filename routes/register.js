// routes/register.js  ---  sign up
var express = require("express");
var router = express.Router();
const bcrypt = require("bcryptjs");
const { pool } = require("../db");

// GET /register : show the form
router.get("/", function (req, res, next) {
  res.render("register", { error: null, username: "" });
});

// POST /register : create the user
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
    const exists = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (exists.rows.length > 0) {
      return res.status(400).render("register", { error: "そのユーザー名は既に使われています", username: username });
    }

    // Hash the password: only the hash is saved, never the password itself.
    // 10 = how many times to mix (bigger = slower = harder to crack).
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username",
      [username, passwordHash]
    );

    // Log in right away: remember the user in the session.
    req.session.user = { id: result.rows[0].id, username: result.rows[0].username };
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
